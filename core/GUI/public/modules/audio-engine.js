/**
 * audio-engine.js — SyxBridge Pipeline Sound System
 *
 * Web Audio API, MIDI Pentatonic scale.
 * Pitch/duration derived from DB data (string length → scale step).
 * Timbre varies per zone: Translate=Pluck, QA=LowPass, Save=Dry/Hard.
 * Garbage-reject = only sound outside the scale (descending dissonance).
 *
 * v0.25.1: Jingle system (3 modes: ambient/game/run) + Runtime DB melody sonification.
 *
 * REQUIRES user opt-in (click) to satisfy browser autoplay policy.
 */

'use strict';

var AudioEngine = (function() {
  var _ctx = null;      // AudioContext
  var _enabled = false;
  var _masterGain = null;
  var _scanCounter = 0; // deterministic counter for scan blip frequency
  var _jinglePlaying = false;
  var _jingleNodes = []; // track active oscillators for jingle (allows early stop)
  var _runtimeMelodyActive = false;
  var _runtimeTimer = null;
  var _runtimeSeed = 0;
  var _runtimeData = null; // latest batch data for sonification
  var _lastProgress = 0;    // track progress delta for dynamic interval
  var _lastFeedTime = 0;    // timestamp of last feedRuntimeData call
  var _currentInterval = 1000; // dynamic note interval (200ms hectic ↔ 2000ms meditative)

  // C Minor Pentatonic: C3, Eb3, F3, G3, Bb3, C4, Eb4, F4, G4, Bb4, C5
  var PENTATONIC = [
    130.81, 155.56, 174.61, 196.00, 233.08,  // octave 3
    261.63, 311.13, 349.23, 392.00, 466.16,  // octave 4
    523.25, 622.25, 698.46, 783.99, 932.33   // octave 5
  ];

  // Bass octave (C1-Eb2) for run-mode jingle
  var PENTA_BASS = [
    65.41, 77.78, 87.31, 98.00, 116.54,
    130.81, 155.56, 174.61, 196.00, 233.08
  ];

  // ══════════════════════════════════════════════════════════════════════
  // JINGLE: Pre-composed pentatonic melody (~16s ambient, ~11s game)
  // Each entry: [noteIndex, durationMs, velocity, octaveOffset]
  // noteIndex: 0-14 in PENTATONIC, octaveOffset shifts -1 (bass) or 0 (normal)
  // ══════════════════════════════════════════════════════════════════════
  var JINGLE_SEQUENCE = [
    // ── Intro phrase (ascending, gentle) ──
    [4, 400, 0.6, 0],   // Bb3 — calm start
    [0, 250, 0.5, 0],   // C3 pause
    [4, 350, 0.7, 0],   // Bb3
    [5, 500, 0.8, 0],   // C4 — rising hope
    [7, 350, 0.7, 0],   // F4
    [9, 600, 0.9, 0],   // Bb4 — peak
    // ── Descending cascade ──
    [8, 300, 0.7, 0],   // G4
    [6, 300, 0.6, 0],   // Eb4
    [5, 400, 0.7, 0],   // C4
    [3, 450, 0.6, 0],   // G3
    [2, 500, 0.5, 0],   // F3 — resolves
    // ── Rhythmic interlude ──
    [7, 200, 0.7, 0], [6, 150, 0.6, 0], [7, 200, 0.7, 0], [9, 300, 0.8, 0],
    [8, 150, 0.5, 0], [7, 150, 0.5, 0], [6, 200, 0.5, 0],
    [5, 400, 0.6, 0],   // C4
    // ── Second ascent (brighter) ──
    [0, 200, 0.5, 0],   // C3
    [5, 350, 0.7, 0],   // C4
    [7, 300, 0.8, 0],   // F4
    [10, 400, 0.8, 0],  // C5 — high point
    [11, 350, 0.7, 0],  // Eb5
    [12, 500, 0.9, 0],  // F5 — climax
    // ── Gentle fade-out ──
    [10, 400, 0.7, 0],  // C5
    [9, 400, 0.6, 0],   // Bb4
    [7, 500, 0.5, 0],   // F4
    [5, 600, 0.5, 0],   // C4
    [3, 500, 0.3, 0],   // G3
    [2, 800, 0.2, 0]    // F3 — final rest, trails off
  ];

  // ─── MP3 Track Cache (Achievement / Run-Event audio) ──────────────────
  // Lazy-loaded once per session. Key = filename w/o ".mp3".
  // Decoded via AudioContext.decodeAudioData → AudioBuffer → BufferSource on play.
  // Failures (404 / decode) are NOT cached — re-attempted each call (server-side fix should propagate).
  var _trackCache = {};   // { 'Quest_Complete': AudioBuffer }
  var _trackInFlight = {}; // { 'Name': Promise<AudioBuffer> } — dedupe concurrent loads

  /**
   * Play an MP3/M4A file from /audio/  (e.g. playTrack('Quest_Complete', { volume: 0.7 })).
   * Auto-appends ".mp3" or ".m4a". Decodes once, caches AudioBuffer, creates fresh
   * AudioBufferSourceNode per call (single-use). Resumes suspended ctx.
   * @param {string} name — filename stem (no extension)
   * @param {object} [opts] — { volume=0.7, fadeIn=0, onComplete=null, basePath='/audio/' }
   * @returns {Promise<boolean>} true if playback started
   */
  function playTrack(name, opts) {
    // Contract: caller must have invoked AudioEngine.enable() under a user gesture
    // (otherwise the AudioContext stays 'suspended' and src.start() queues inaudible).
    if (!_enabled || !_ctx) return Promise.resolve(false);
    if (!name) return Promise.resolve(false);
    var o = opts || {};
    var basePath = o.basePath || '/audio/';
    var volume = (typeof o.volume === 'number') ? Math.max(0, Math.min(1, o.volume)) : 0.7;
    var fadeIn = (typeof o.fadeIn === 'number') ? Math.max(0, o.fadeIn) : 0;
    var rawName = String(name);
    var ext = rawName.match(/\.(mp3|m4a)$/i) ? '' : '.mp3';
    var stem = rawName.replace(/\.(mp3|m4a)$/i, '');
    var url = basePath + encodeURIComponent(stem) + ext;

    var p;
    if (_trackCache[stem]) {
      p = Promise.resolve(_trackCache[stem]);
    } else if (_trackInFlight[stem]) {
      p = _trackInFlight[stem];
    } else {
      _trackInFlight[stem] = fetch(url)
        .then(function(r) {
          if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + url);
          return r.arrayBuffer();
        })
        .then(function(buf) { return _ctx.decodeAudioData(buf); })
        .then(function(audioBuf) {
          _trackCache[stem] = audioBuf;
          delete _trackInFlight[stem];
          return audioBuf;
        })
        .catch(function(e) {
          delete _trackInFlight[stem];
          // Silent on 404 — optional sound packs are allowed to be missing. Surface other errors (decode/IO).
          if (e && e.message && !/^HTTP 404/.test(e.message)) {
            console.warn('[AUDIO] playTrack decode failed "' + stem + '":', e.message);
          }
          throw e;
        });
      p = _trackInFlight[stem];
    }

    return p.then(function(audioBuf) {
      if (!_enabled || !_ctx) return false;
      // Resume suspended ctx (returns Promise). If browser refuses without a user gesture,
      // ctx.state stays 'suspended' — we surface that as false instead of silently queuing.
      var resumeP = (_ctx.state === 'suspended') ? _ctx.resume() : Promise.resolve();
      return resumeP.then(function() {
        if (_ctx.state !== 'running') {
          console.warn('[AUDIO] playTrack skipped "' + stem + '" \u2014 AudioContext not running');
          return false;
        }
        var src = _ctx.createBufferSource();
        src.buffer = audioBuf;
        var g = _ctx.createGain();
        if (fadeIn > 0) {
          g.gain.setValueAtTime(0, _ctx.currentTime);
          g.gain.linearRampToValueAtTime(volume, _ctx.currentTime + fadeIn);
        } else {
          g.gain.value = volume;
        }
        src.connect(g);
        g.connect(_masterGain || _ctx.destination);
        src.start(0);
        if (typeof o.onComplete === 'function') {
          src.onended = function() { try { o.onComplete(); } catch (e) {} };
        }
        return true;
      });
    }).catch(function() { return false; });
  }

  // ─── Init (must be called from user gesture) ────────────────────────────
  function enable() {
    if (_enabled) return true;
    try {
      _ctx = new (window.AudioContext || window.webkitAudioContext)();
      _masterGain = _ctx.createGain();
      _masterGain.gain.value = 0.3;
      _masterGain.connect(_ctx.destination);
      _enabled = true;
      _initBgmGain();
      return true;
    } catch (e) {
      console.warn('[AUDIO] Web Audio API not available:', e.message);
      return false;
    }
  }

  function disable() {
    _enabled = false;
    stopRuntimeMelody();
    stopJingle();
    _stopBgm();
    if (_masterGain) _masterGain.gain.value = 0;
  }

  function isEnabled() { return _enabled; }

  // ─── Pitch Mapping (from real data) ─────────────────────────────────────
  // String length → pentatonic scale step
  function stringToPitch(str) {
    if (!str) return PENTATONIC[4]; // default Bb3
    var len = str.length;
    // Map: short strings = low notes, long strings = high notes
    var idx = Math.floor((len / 150) * (PENTATONIC.length - 1));
    idx = Math.max(0, Math.min(idx, PENTATONIC.length - 1));
    return PENTATONIC[idx];
  }

  // String length → duration (seconds)
  function stringToDuration(str) {
    if (!str) return 0.15;
    var len = str.length;
    // <20 chars = 0.1s, >100 chars = 0.6s
    return Math.max(0.1, Math.min(0.6, len / 200));
  }

  // ─── Oscillator Factories (zone-specific timbre) ────────────────────────

  // SCAN: Sine wave, short envelope
  function playScanBlip() {
    if (!_enabled || !_ctx) return;
    var now = _ctx.currentTime;
    var osc = _ctx.createOscillator();
    var gain = _ctx.createGain();
    osc.type = 'sine';
    // Deterministic frequency from current time (no Math.random)
    osc.frequency.value = 880 + ((_scanCounter * 137 + 41) % 440);
    _scanCounter++;
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(_masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  // TRANSLATE: Pluck (Sawtooth with fast exponential decay)
  function playTranslateSpawn(color, itemCount) {
    if (!_enabled || !_ctx) return;
    var now = _ctx.currentTime;
    // Play a short arpeggio for batches
    var count = Math.min(itemCount || 1, 4);
    for (var i = 0; i < count; i++) {
      _playPluck(now + i * 0.08, PENTATONIC[4 + i] || PENTATONIC[4]);
    }
  }

  function _playPluck(when, freq) {
    var osc = _ctx.createOscillator();
    var gain = _ctx.createGain();
    var filter = _ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    filter.type = 'lowpass';
    filter.frequency.value = 2000;
    filter.Q.value = 2;
    gain.gain.setValueAtTime(0.12, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.25);
    filter.frequency.exponentialRampToValueAtTime(200, when + 0.25);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(_masterGain);
    osc.start(when);
    osc.stop(when + 0.3);
  }

  // QA: Low-pass dampened tone
  function playQATone(color, strLen) {
    if (!_enabled || !_ctx) return;
    var now = _ctx.currentTime;
    var freq = stringToPitch('x'.repeat(strLen || 10));
    var dur = 0.2;
    var osc = _ctx.createOscillator();
    var gain = _ctx.createGain();
    var filter = _ctx.createBiquadFilter();
    osc.type = 'square';
    osc.frequency.value = freq;
    filter.type = 'lowpass';
    filter.frequency.value = 400; // muffled
    filter.Q.value = 1;
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(_masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  // SAVE: Dry/hard triangle with punchy attack
  function playSaveLock(strLen) {
    if (!_enabled || !_ctx) return;
    var now = _ctx.currentTime;
    var freq = stringToPitch('x'.repeat(strLen || 10));
    var dur = stringToDuration('x'.repeat(strLen || 10));
    var osc = _ctx.createOscillator();
    var gain = _ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.setValueAtTime(0.15, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(_masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  // GARBAGE REJECT: Descending dissonance (outside pentatonic)
  function playGarbageReject() {
    if (!_enabled || !_ctx) return;
    var now = _ctx.currentTime;
    // Dissonant cluster: C + C# together, descending
    var freqs = [440, 466.16, 370, 349.23]; // A, Bb, F#, F — outside pentatonic
    for (var i = 0; i < freqs.length; i++) {
      var osc = _ctx.createOscillator();
      var gain = _ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freqs[i], now + i * 0.06);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.7, now + i * 0.06 + 0.2);
      gain.gain.setValueAtTime(0.05, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.25);
      osc.connect(gain);
      gain.connect(_masterGain);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.3);
    }
  }

  // ══════════════════════════════════════════════════════════════════════
  // JINGLE PLAYER — Pre-composed melody with 3 modes
  // ══════════════════════════════════════════════════════════════════════

  /**
   * Play the SyxBridge jingle in one of three modes.
   * @param {'ambient'|'game'|'run'} mode — affects volume, timbre, tempo, octave
   * @param {function} [onComplete] — callback when jingle finishes
   */
  function playJingle(mode, onComplete) {
    if (!_enabled || !_ctx) {
      if (onComplete) onComplete();
      return;
    }
    // Resume AudioContext if suspended (browser autoplay policy)
    if (_ctx.state === 'suspended') {
      _ctx.resume().then(function() { _scheduleJingle(mode, onComplete); });
      return;
    }
    _scheduleJingle(mode, onComplete);
  }

  function _scheduleJingle(mode, onComplete) {
    // Stop any previous jingle
    stopJingle();
    _jinglePlaying = true;
    _jingleNodes = [];

    var now = _ctx.currentTime;
    var modeConfig = {
      ambient: { gain: 0.06, tempo: 1.4,  wave: 'sine',      lowpass: 800,  octaveShift: 0,  detune: 0 },
      game:    { gain: 0.22, tempo: 1.0,  wave: 'triangle',   lowpass: 3000, octaveShift: 0,  detune: 2 },
      run:     { gain: 0.10, tempo: 0.85, wave: 'triangle',   lowpass: 500,  octaveShift: -1, detune: 4 }
    };
    var cfg = modeConfig[mode] || modeConfig.ambient;

    // Create a dedicated gain node for the jingle (not masterGain)
    var jingleGain = _ctx.createGain();
    jingleGain.gain.value = cfg.gain;
    jingleGain.connect(_masterGain || _ctx.destination);
    _jingleNodes.push(jingleGain);

    // Low-pass filter for warmth/ambience
    var filter = null;
    if (cfg.lowpass < 20000) {
      filter = _ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cfg.lowpass;
      filter.Q.value = 0.7;
      filter.connect(jingleGain);
      _jingleNodes.push(filter);
    }

    var totalDuration = 0;
    var lastEndTime = now;

    JINGLE_SEQUENCE.forEach(function(note, idx) {
      var noteIdx = note[0];
      var duration = note[1] / 1000 * cfg.tempo; // ms → seconds with tempo scaling
      var velocity = note[2];
      var octaveOff = (note[3] || 0) + cfg.octaveShift;

      // Calculate actual frequency from pentatonic scale + octave shift
      var baseFreq = PENTATONIC[noteIdx] || PENTATONIC[4];
      var freq = octaveOff < 0 ? baseFreq / Math.pow(2, Math.abs(octaveOff))
        : octaveOff > 0 ? baseFreq * Math.pow(2, octaveOff)
          : baseFreq;

      var startTime = lastEndTime;
      var noteGain = velocity * cfg.gain;

      // Create oscillator
      var osc = _ctx.createOscillator();
      var noteGainNode = _ctx.createGain();
      osc.type = cfg.wave;
      osc.frequency.value = freq;
      if (cfg.detune > 0) {
        osc.detune.value = (Math.sin(idx * 0.7) * cfg.detune); // subtle pitch variation
      }

      // Envelope: quick attack, slight sustain, release tail
      var envDuration = duration * 1.3; // add release tail
      noteGainNode.gain.setValueAtTime(0, startTime);
      noteGainNode.gain.linearRampToValueAtTime(noteGain, startTime + 0.02);
      noteGainNode.gain.setValueAtTime(noteGain, startTime + duration * 0.7);
      noteGainNode.gain.exponentialRampToValueAtTime(0.001, startTime + envDuration);

      var dest = filter || jingleGain;
      osc.connect(noteGainNode);
      noteGainNode.connect(dest);
      osc.start(startTime);
      osc.stop(startTime + envDuration + 0.05);

      _jingleNodes.push(osc, noteGainNode);
      lastEndTime = startTime + duration * 0.95; // slight overlap for legato
      totalDuration = startTime + envDuration;
    });

    // Schedule completion
    var completeDelay = (totalDuration - _ctx.currentTime) * 1000 + 200;
    setTimeout(function() {
      _jinglePlaying = false;
      cleanupJingleNodes();
      if (onComplete) onComplete();
    }, Math.max(100, completeDelay));

    return totalDuration;
  }

  function stopJingle() {
    cleanupJingleNodes();
    _jinglePlaying = false;
  }

  function isJinglePlaying() { return _jinglePlaying; }

  function cleanupJingleNodes() {
    _jingleNodes.forEach(function(node) {
      try { if (node.stop) node.stop(0); } catch(e) {}
      try { if (node.disconnect) node.disconnect(); } catch(e) {}
    });
    _jingleNodes = [];
  }

  // ══════════════════════════════════════════════════════════════════════
  // RUNTIME MELODY — DB Data Sonification
  // Emergent melody that translates DB metrics into musical notes.
  // Long strings → long notes, quality scores → pitch, deterministic patterns.
  // ══════════════════════════════════════════════════════════════════════

  /**
   * Start the runtime melody loop. Feeds off pipeline events from SSE.
   * @param {number} intervalMs — how often to play a note (default 800ms)
   */
  function startRuntimeMelody(initialIntervalMs) {
    if (!_enabled || !_ctx || _runtimeMelodyActive) return;
    _runtimeMelodyActive = true;
    _runtimeSeed = Date.now() % 10000;
    _currentInterval = initialIntervalMs || 1000;
    _lastProgress = 0;
    _lastFeedTime = performance.now();
    _runtimeData = { qualityScore: 70, stringLength: 40, provider: 'idle', batchProgress: 0 };

    // Dynamic tick: reads _currentInterval each iteration — adapts in real-time
    var tick = function() {
      if (!_runtimeMelodyActive || !_enabled) return;
      playRuntimeNote();
      _runtimeTimer = setTimeout(tick, _currentInterval);
    };
    tick();
  }

  function stopRuntimeMelody() {
    _runtimeMelodyActive = false;
    if (_runtimeTimer) { clearTimeout(_runtimeTimer); _runtimeTimer = null; }
  }

  function isRuntimeMelodyActive() { return _runtimeMelodyActive; }

  /**
   * Feed pipeline data into the runtime melody generator.
   * @param {object} data — { qualityScore, stringLength, provider, batchProgress, errorRate }
   */
  function feedRuntimeData(data) {
    if (!data) return;
    _runtimeData = {
      qualityScore: data.qualityScore != null ? data.qualityScore : (_runtimeData ? _runtimeData.qualityScore : 70),
      stringLength: data.stringLength != null ? data.stringLength : (_runtimeData ? _runtimeData.stringLength : 40),
      provider: data.provider || (_runtimeData ? _runtimeData.provider : 'unknown'),
      batchProgress: data.batchProgress != null ? data.batchProgress : (_runtimeData ? _runtimeData.batchProgress : 0),
      errorRate: data.errorRate != null ? data.errorRate : (_runtimeData ? _runtimeData.errorRate : 0),
      batchSize: data.batchSize != null ? data.batchSize : (_runtimeData ? _runtimeData.batchSize : 24)
    };

    // ── Dynamic Interval: progress-delta driven ──
    // Fast batches → short interval (hectic). Slow/idle → long interval (meditative).
    var now = performance.now();
    var progressDelta = 0;
    if (_lastFeedTime > 0 && data.batchProgress != null) {
      var timeDelta = (now - _lastFeedTime) / 1000; // seconds since last feed
      if (timeDelta > 0.1) {
        progressDelta = Math.abs(data.batchProgress - _lastProgress) / timeDelta;
      }
    }
    _lastProgress = data.batchProgress != null ? data.batchProgress : _lastProgress;
    _lastFeedTime = now;
    _adaptRuntimeInterval(progressDelta, _runtimeData.batchSize);

    // Rising-edge >5% errorRate → crossfade-interrupt current BGM with Broken_Minute.
    if (typeof _runtimeData.errorRate === 'number' && _runtimeData.errorRate > 0.05) {
      _interruptWithBrokenMinute();
    }
  }

  /**
   * Deterministic pseudo-random number from seed.
   * Mulberry32 — fast, good distribution, no Math.random().
   */
  function _prng() {
    _runtimeSeed = (_runtimeSeed * 1664525 + 1013904223) | 0;
    return (_runtimeSeed >>> 0) / 4294967296;
  }

  /**
   * Adapt the runtime melody interval based on pipeline throughput.
   * Progress delta (items/sec between SSE updates) drives tempo:
   *   - delta=0 (idle)     → ~1800ms (meditative, sparse notes)
   *   - delta<0.02 (crawl)  → ~1400ms (slow)
   *   - delta<0.05 (slow)   → ~1000ms (relaxed)
   *   - delta<0.12 (normal) → ~600ms (groovy)
   *   - delta<0.25 (fast)   → ~350ms (hectic)
   *   - delta>0.25 (frenzy) → ~200ms (frenetic staccato)
   * Smooth transition: 30% toward target each update to avoid jarring jumps.
   * Fewer batches remaining = slightly faster tempo ("sprint to finish" effect).
   * @param {number} progressDelta — items processed per second (0.0–1.0+)
   * @param {number} batchSize — remaining batch count (fewer = faster tempo)
   */
  function _adaptRuntimeInterval(progressDelta, batchSize) {
    var targetInterval;
    if (progressDelta <= 0)           targetInterval = 1800; // idle → meditative
    else if (progressDelta < 0.02)    targetInterval = 1400; // crawl → slow
    else if (progressDelta < 0.05)    targetInterval = 1000; // slow → relaxed
    else if (progressDelta < 0.12)    targetInterval = 600;  // normal → groovy
    else if (progressDelta < 0.25)    targetInterval = 350;  // fast → hectic
    else                              targetInterval = 200;  // frenzy → staccato

    // Batch-size scaling: larger batches = slightly more urgent tempo
    if (batchSize && batchSize > 0) {
      var batchFactor = Math.max(0.5, Math.min(1.5, 24 / Math.max(12, batchSize)));
      targetInterval = Math.round(targetInterval * batchFactor);
    }

    // Smooth transition: blend 30% toward target (avoids jarring tempo jumps)
    _currentInterval = Math.round(_currentInterval * 0.7 + targetInterval * 0.3);
    _currentInterval = Math.max(150, Math.min(2000, _currentInterval)); // hard clamp
  }

  /**
   * Play a single note based on current DB data.
   * Emergent behavior:
   *   - String length → note duration (short=staccato, long=legato)
   *   - Quality score → pitch within pentatonic (high=pleasant high notes)
   *   - Provider → timbre variation
   *   - Error rate → subtle detuning for tension
   *   - Batch progress + batch size → note density (dynamic interval)
   *   - Pseudo-random walk → melodic contour that feels emergent
   */
  function playRuntimeNote() {
    if (!_enabled || !_ctx || !_runtimeData) return;
    // Resume if suspended
    if (_ctx.state === 'suspended') { _ctx.resume(); return; }

    var d = _runtimeData;
    var now = _ctx.currentTime;

    // ── Duration: string length driven ──
    // Short strings (<30 chars) → staccato 0.08-0.15s
    // Medium strings (30-80) → normal 0.15-0.35s
    // Long strings (>80) → legato 0.35-0.7s
    var len = d.stringLength || 40;
    var duration = Math.max(0.08, Math.min(0.7, len / 250));

    // ── Pitch: quality-score driven, pentatonic ──
    // High quality → brighter/lower risk → upper pentatonic
    // Low quality → deeper, minor feel → lower pentatonic
    var qScore = d.qualityScore || 70;
    var baseIdx = Math.floor((qScore / 100) * (PENTATONIC.length - 1));
    // Add deterministic walk for emergent melodic contour
    var walk = Math.round((_prng() - 0.5) * 4);
    var noteIdx = Math.max(0, Math.min(PENTATONIC.length - 1, baseIdx + walk));
    var freq = PENTATONIC[noteIdx];

    // Occasional bass note (every 6-8 notes) for depth
    if ((_runtimeSeed & 7) === 0) {
      freq = PENTA_BASS[noteIdx % PENTA_BASS.length];
    }

    // ── Timbre: provider-driven ──
    var provider = (d.provider || 'unknown').toLowerCase();
    var waveType = 'sine';
    var filterFreq = 2000;
    if (provider.indexOf('nvidia') !== -1 || provider.indexOf('groq') !== -1) {
      waveType = 'triangle';  // brighter, faster providers
      filterFreq = 4000;
    } else if (provider.indexOf('ollama') !== -1) {
      waveType = 'sawtooth';  // warm, local
      filterFreq = 1200;
    } else if (provider.indexOf('argos') !== -1 || provider.indexOf('google') !== -1) {
      waveType = 'square';    // digital, free tier
      filterFreq = 1800;
    }

    // ── Detune: error-rate driven (subtle tension) ──
    var errorRate = d.errorRate || 0;
    var detuneCents = 0;
    if (errorRate > 0.05) {
      detuneCents = Math.min(30, Math.round(errorRate * 200)); // up to 30 cents off
    }

    // ── Volume: subtle ambient level ──
    var volume = 0.04 + (_prng() * 0.03); // subtle variation

    // ── Create and play the note ──
    var osc = _ctx.createOscillator();
    var noteGain = _ctx.createGain();
    var filter = _ctx.createBiquadFilter();

    osc.type = waveType;
    osc.frequency.value = freq;
    if (detuneCents > 0) osc.detune.value = detuneCents * (_prng() > 0.5 ? 1 : -1);

    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.5;

    // Envelope with gentle attack and release
    var envDur = duration * 1.2;
    noteGain.gain.setValueAtTime(0, now);
    noteGain.gain.linearRampToValueAtTime(volume, now + 0.015);
    noteGain.gain.setValueAtTime(volume * 0.6, now + duration * 0.7);
    noteGain.gain.exponentialRampToValueAtTime(0.001, now + envDur);

    osc.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(_masterGain || _ctx.destination);

    osc.start(now);
    osc.stop(now + envDur + 0.05);

    // Auto-cleanup after note finishes
    var cleanupMs = envDur * 1000 + 100;
    setTimeout(function() {
      try { osc.disconnect(); } catch(e) {}
      try { noteGain.disconnect(); } catch(e) {}
      try { filter.disconnect(); } catch(e) {}
    }, cleanupMs);
  }

  // ══════════════════════════════════════════════════════════════════════
  // PERCUSSION SYNTHESIS — Low-poly soundtrack elements
  // No samples, all synthesized: kick (low sine), snare (noise+body),
  // clap (layered noise bursts), hi-hat (filtered noise)
  // ══════════════════════════════════════════════════════════════════════

  /** Deep kick: fast pitch-drop sine + subtle click transient */
  function playKick(volume) {
    if (!_enabled || !_ctx) return;
    var now = _ctx.currentTime;
    var vol = volume || 0.22;
    var osc = _ctx.createOscillator();
    var gain = _ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.12);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(_masterGain || _ctx.destination);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  /** Snare: noise burst + tonal body at 180Hz */
  function playSnare(volume) {
    if (!_enabled || !_ctx) return;
    var now = _ctx.currentTime;
    var vol = volume || 0.15;
    // Noise component
    var bufferSize = _ctx.sampleRate * 0.15;
    var noiseBuffer = _ctx.createBuffer(1, bufferSize, _ctx.sampleRate);
    var data = noiseBuffer.getChannelData(0);
    for (var i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    var noise = _ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    var noiseFilter = _ctx.createBiquadFilter();
    noiseFilter.type = 'highpass';
    noiseFilter.frequency.value = 1000;
    var noiseGain = _ctx.createGain();
    noiseGain.gain.setValueAtTime(vol * 0.8, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(_masterGain || _ctx.destination);
    noise.start(now);
    noise.stop(now + 0.15);
    // Body: short sine burst
    var body = _ctx.createOscillator();
    var bodyGain = _ctx.createGain();
    body.type = 'triangle';
    body.frequency.value = 180;
    bodyGain.gain.setValueAtTime(vol * 0.6, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    body.connect(bodyGain);
    bodyGain.connect(_masterGain || _ctx.destination);
    body.start(now);
    body.stop(now + 0.1);
  }

  /** Clap: 3 staggered noise bursts simulating handclap layers */
  function playClap(volume) {
    if (!_enabled || !_ctx) return;
    var now = _ctx.currentTime;
    var vol = volume || 0.12;
    for (var layer = 0; layer < 3; layer++) {
      var delay = layer * 0.015;
      var bufferSize = _ctx.sampleRate * 0.08;
      var buf = _ctx.createBuffer(1, bufferSize, _ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < bufferSize; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      var src = _ctx.createBufferSource();
      src.buffer = buf;
      var filt = _ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 2000 + layer * 500;
      filt.Q.value = 0.8;
      var g = _ctx.createGain();
      g.gain.setValueAtTime(vol * (0.7 - layer * 0.15), now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.07);
      src.connect(filt);
      filt.connect(g);
      g.connect(_masterGain || _ctx.destination);
      src.start(now + delay);
      src.stop(now + delay + 0.1);
    }
  }

  /** Hi-hat: short high-pass filtered noise */
  function playHihat(volume) {
    if (!_enabled || !_ctx) return;
    var now = _ctx.currentTime;
    var vol = volume || 0.06;
    var bufferSize = _ctx.sampleRate * 0.05;
    var buf = _ctx.createBuffer(1, bufferSize, _ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < bufferSize; i++) d[i] = Math.random() * 2 - 1;
    var src = _ctx.createBufferSource();
    src.buffer = buf;
    var hp = _ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 8000;
    var g = _ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    src.connect(hp);
    hp.connect(g);
    g.connect(_masterGain || _ctx.destination);
    src.start(now);
    src.stop(now + 0.06);
  }

  /** Game hit: layered tone + snare for satisfying "thwack" */
  function playGameHit(lanePitch) {
    if (!_enabled || !_ctx) return;
    var now = _ctx.currentTime;
    var freq = lanePitch || 440;
    var osc = _ctx.createOscillator();
    var gain = _ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(_masterGain || _ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
    // Layer a subtle snare for percussive attack
    playSnare(0.08);
  }

  /** Game miss: descending noise burst + detuned tone for clear error feedback */
  function playGameMiss() {
    if (!_enabled || !_ctx) return;
    var now = _ctx.currentTime;
    // Descending dissonant tone
    var osc = _ctx.createOscillator();
    var gain = _ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(200, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.3);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(_masterGain || _ctx.destination);
    osc.start(now);
    osc.stop(now + 0.35);
    // Noise burst for impact
    playHihat(0.05);
  }

  // ══════════════════════════════════════════════════════════════════════
  // MODE PLAYLISTS — 4-mode context-sensitive background music
  // IDLE / TRANSLATE / QA / SAVE → each maps to a curated cluster of /audio/*.mp3 tracks.
  // Single BGM gain node isolates crossfading from one-shot SFX (which still flows via masterGain).
  // ui-sse.js drives setMode() on phase changes from the liveStats.activePhase stream.
  // ══════════════════════════════════════════════════════════════════════
  var MODE_PLAYLISTS = {
    // IDLE: Ambient/reflective when no run is in progress.
    IDLE: [
      'Ewigkeit_brennt',
      'Der_Gipfel_ruft',
      'When_the_Logic_Ends',
      'Beneath_the_Iron_Crown'
    ],
    // TRANSLATE: Boss/combat cluster for high-energy translation runs.
    TRANSLATE: [
      'Iron_Pulse_Requiem',
      'Im_Takt_der_Turbine',
      'Sturm_\u00FCber_der_Arkade',
      'Gewitter_und_Stahl',
      'The_Final_Boss_Sprint',
      'Veni_Sanctus_Machina'
    ],
    // QA: reflective/tense cluster (user did not specify → sensible mid-pressure default).
    QA: [
      'Ewigkeit_brennt',
      'Schrei_nach_reiner_Kraft (1)',
      'When_the_Logic_Ends'
    ],
    // SAVE: Achievement cluster celebrating successful locks.
    SAVE: [
      'Quest_Complete',
      'High_Score_Secured',
      'Gloria_Victoria',
      'Last_Gate_Opened',
      'Dawn_of_the_First_Gate',
      'One_Coin_Left'
    ]
  };

  // BGM slot state — at most ONE active source. Outgoing tracks moved to _dyingBgmSources.
  var _bgmGainNode = null;
  var _currentBgmSource = null;     // { src, gain, name, onEndedFn }
  var _dyingBgmSources = [];         // force-stopped on each new transition (avoids orphan pile-up)
  var _currentMode = null;           // 'IDLE'/'TRANSLATE'/'QA'/'SAVE' or null when silent
  var _playlistIndex = 0;
  var _playlistIndexMap = {};          // per-mode resume index: { 'TRANSLATE': 3, 'QA': 1, ... }
  var _crossfadeSecs = 1.5;
  var _brokenMinuteCooldownMs = 30000;
  var _lastBrokenMinuteMs = 0;
  var _preInterruptMode = null;      // saved currentMode before Broken_Minute interrupt

  // INIT BGM gain node (called from enable(); idempotent)
  function _initBgmGain() {
    if (_bgmGainNode || !_ctx) return;
    _bgmGainNode = _ctx.createGain();
    _bgmGainNode.gain.value = 0.45;
    _bgmGainNode.connect(_masterGain || _ctx.destination);
  }

  // Resume ctx if suspended (returns Promise<boolean> where true=resumed+state==='running')
  function _bgmResumeIfNeeded() {
    if (!_ctx) return Promise.resolve(false);
    if (_ctx.state === 'running') return Promise.resolve(true);
    if (_ctx.state === 'closed') return Promise.resolve(false);
    return _ctx.resume().then(function() { return _ctx.state === 'running'; });
  }

  // PUBLIC: setMode(modeName) — select a playlist mode and crossfade into its first track.
  // If mode === current mode, restart from index 0. Otherwise fade-out + fade-in.
  function setMode(modeName) {
    if (!_enabled || !_ctx) return;
    var mode = (typeof modeName === 'string') ? modeName.toUpperCase() : null;
    if (!mode || !MODE_PLAYLISTS[mode]) {
      console.warn('[AUDIO] setMode: unknown mode "' + modeName + '"');
      return;
    }
    _initBgmGain();
    // FIX: Save current mode's playlist index before switching, then resume
    // the target mode from where it left off. This prevents the first track
    // from replaying on every phase transition (TRANSLATE→QA→SAVE→TRANSLATE).
    if (_currentMode) {
      _playlistIndexMap[_currentMode] = _playlistIndex;
    }
    _currentMode = mode;
    _playlistIndex = _playlistIndexMap[mode] || 0;
    // Clamp: ensure index is within bounds (playlist might have changed)
    var pl = MODE_PLAYLISTS[mode];
    if (_playlistIndex >= pl.length) _playlistIndex = 0;
    _playBgmTrack(pl[_playlistIndex], { fadeSec: _crossfadeSecs });
  }

  // PUBLIC: setCrossfade(secs) — adjust crossfade overlap duration.
  function setCrossfade(secs) {
    _crossfadeSecs = Math.max(0, Math.min(10, Number(secs) || 1.5));
  }

  function getCurrentMode() { return _currentMode; }
  function isBgmPlaying() { return _currentBgmSource !== null; }

  // INTERNAL: _playBgmTrack(name, opts) — load track, fade in via _bgmGainNode, fade out prior.
  // opts: { fadeSec, volume, onEnded }
  function _playBgmTrack(name, opts) {
    if (!_enabled || !_ctx) return;
    if (!name) return;
    var o = opts || {};
    var fade = (typeof o.fadeSec === 'number') ? Math.max(0, o.fadeSec) : _crossfadeSecs;
    var vol = (typeof o.volume === 'number') ? Math.max(0, Math.min(1, o.volume)) : 1.0;
    var stem = String(name).replace(/\.mp3$/i, '');
    var url = '/audio/' + encodeURIComponent(stem) + '.mp3';

    // GENTLE CLEANUP: 0.3s fade-out before stop on orphaned dying sources.
    // v0.25.1: was hard `src.stop(0)` which caused audible clicks on rapid
    // TRANSLATE→QA→SAVE→TRANSLATE mode switching. Fade-out allows final overlap.
    var outNow = _ctx.currentTime;
    var fadeOutAt = outNow + 0.3;
    while (_dyingBgmSources.length > 0) {
      var d = _dyingBgmSources.shift();
      try {
        if (d.gain && d.gain.gain) {
          d.gain.gain.cancelScheduledValues(outNow);
          d.gain.gain.setValueAtTime(d.gain.gain.value, outNow);
          d.gain.gain.linearRampToValueAtTime(0.0001, fadeOutAt);
        }
        d.src.stop(fadeOutAt + 0.05);
      } catch (e) {}
      // Schedule disconnect after fade completes (350ms safety margin)
      (function(node) {
        setTimeout(function() {
          try { node.gain.disconnect(); } catch (e) {}
          try { node.src.disconnect(); } catch (e) {}
        }, 350);
      })(d);
    }

    var p;
    if (_trackCache[stem]) p = Promise.resolve(_trackCache[stem]);
    else if (_trackInFlight[stem]) p = _trackInFlight[stem];
    else {
      _trackInFlight[stem] = fetch(url)
        .then(function(r) {
          if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + url);
          return r.arrayBuffer();
        })
        .then(function(buf) { return _ctx.decodeAudioData(buf); })
        .then(function(audioBuf) {
          _trackCache[stem] = audioBuf;
          delete _trackInFlight[stem];
          return audioBuf;
        })
        .catch(function(e) {
          delete _trackInFlight[stem];
          // Silent on 404 — optional track leaves the playlist one slot short. Surface other errors (decode/IO).
          if (e && e.message && !/^HTTP 404/.test(e.message)) {
            console.warn('[AUDIO] BGM decode failed "' + stem + '":', e.message);
          }
          throw e;
        });
      p = _trackInFlight[stem];
    }

    p.then(function(audioBuf) {
      if (!_enabled || !_ctx) return;
      _bgmResumeIfNeeded().then(function(resumed) {
        if (!_enabled || !_ctx || !resumed) return;
        var now = _ctx.currentTime;
        var src = _ctx.createBufferSource();
        src.buffer = audioBuf;
        var g = _ctx.createGain();
        // Incoming: 0 → vol over `fade`.
        g.gain.setValueAtTime(0, now);
        if (fade > 0) g.gain.linearRampToValueAtTime(vol, now + fade);
        else g.gain.value = vol;
        src.connect(g);
        g.connect(_bgmGainNode);
        src.start(0);

        var prior = _currentBgmSource;
        _currentBgmSource = { src: src, gain: g, name: stem };

        // Outgoing: ramp prior down. If a fade is enabled, let it ring out; else stop fast.
        if (prior && prior.src !== src) {
          try {
            prior.gain.gain.cancelScheduledValues(now);
            prior.gain.gain.setValueAtTime(prior.gain.gain.value, now);
            if (fade > 0) prior.gain.gain.linearRampToValueAtTime(0.0001, now + fade);
            else prior.gain.gain.setValueAtTime(0.0001);
            prior.src.stop(now + fade + 0.05);
          } catch (e) {}
          _dyingBgmSources.push(prior);
        }

        // Track-end handler: only fire if this slot is still current (avoids stale callback after interrupt).
        src.onended = function() {
          if (_currentBgmSource && _currentBgmSource.src === src) {
            _currentBgmSource = null;
            if (typeof o.onEnded === 'function') { try { o.onEnded(); } catch (e) {} }
            if (_currentMode) _nextInPlaylist();
          }
        };
      });
    }).catch(function() { /* console.warn already in fetch chain */ });
  }

  // INTERNAL: advance playlist index and play next (loop on overflow). Short crossfade.
  function _nextInPlaylist() {
    if (!_currentMode || !MODE_PLAYLISTS[_currentMode]) return;
    var pl = MODE_PLAYLISTS[_currentMode];
    _playlistIndex = (_playlistIndex + 1) % pl.length;
    // Keep mode-index map in sync so switching away and back resumes correctly
    _playlistIndexMap[_currentMode] = _playlistIndex;
    _playBgmTrack(pl[_playlistIndex], { fadeSec: 0.4 });
  }

  // INTERNAL: crossfade-out current BGM and fade-in Broken_Minute (rising-edge + 30s cooldown).
  function _interruptWithBrokenMinute() {
    if (!_enabled || !_ctx) return;
    var now = performance.now();
    if ((now - _lastBrokenMinuteMs) < _brokenMinuteCooldownMs) return;
    if (_currentBgmSource && _currentBgmSource.name === 'Broken_Minute') return;
    _lastBrokenMinuteMs = now;
    _preInterruptMode = _currentMode;
    _playBgmTrack('Broken_Minute', { fadeSec: 0.5, onEnded: function() {
      if (_preInterruptMode && MODE_PLAYLISTS[_preInterruptMode]) {
        _currentMode = _preInterruptMode;
        var pl = MODE_PLAYLISTS[_preInterruptMode];
        _playlistIndex = (_playlistIndex + 1) % pl.length;
        _playBgmTrack(pl[_playlistIndex] || pl[0], { fadeSec: _crossfadeSecs });
      }
    }});
  }

  // INTERNAL: stop all BGM activity (called from disable()).
  function _stopBgm() {
    // Disconnect/null the BGM gain node so enable->disable->enable cycles do not leak a stale AudioNode.
    if (_bgmGainNode) { try { _bgmGainNode.disconnect(); } catch (e) {} _bgmGainNode = null; }
    if (_currentBgmSource) {
      try { _currentBgmSource.src.stop(0); } catch (e) {}
      _currentBgmSource = null;
    }
    while (_dyingBgmSources.length > 0) {
      var d = _dyingBgmSources.shift();
      try { d.src.stop(0); } catch (e) {}
    }
    _currentMode = null;
    _playlistIndex = 0;
    _playlistIndexMap = {};
  }

  // ─── Public API ─────────────────────────────────────────────────────────
  return {
    enable: enable,
    disable: disable,
    isEnabled: isEnabled,
    playScanBlip: playScanBlip,
    playTranslateSpawn: playTranslateSpawn,
    playQATone: playQATone,
    playSaveLock: playSaveLock,
    playGarbageReject: playGarbageReject,
    playJingle: playJingle,
    stopJingle: stopJingle,
    isJinglePlaying: isJinglePlaying,
    startRuntimeMelody: startRuntimeMelody,
    stopRuntimeMelody: stopRuntimeMelody,
    isRuntimeMelodyActive: isRuntimeMelodyActive,
    feedRuntimeData: feedRuntimeData,
    stringToPitch: stringToPitch,
    stringToDuration: stringToDuration,
    PENTATONIC: PENTATONIC,
    // Percussion
    playKick: playKick,
    playSnare: playSnare,
    playClap: playClap,
    playHihat: playHihat,
    playGameHit: playGameHit,
    playGameMiss: playGameMiss,
    // MP3 track player (Achievement / Run-Event SFX from /audio/*.mp3)
    playTrack: playTrack,
    // Mode-playlist engine (4-mode crossfade BGM)
    setMode: setMode,
    setCrossfade: setCrossfade,
    getCurrentMode: getCurrentMode,
    isBgmPlaying: isBgmPlaying
  };
})();

if (typeof window !== 'undefined') {
  window.AudioEngine = AudioEngine;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AudioEngine;
}
