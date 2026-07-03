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

  // ─── Init (must be called from user gesture) ────────────────────────────
  function enable() {
    if (_enabled) return true;
    try {
      _ctx = new (window.AudioContext || window.webkitAudioContext)();
      _masterGain = _ctx.createGain();
      _masterGain.gain.value = 0.3;
      _masterGain.connect(_ctx.destination);
      _enabled = true;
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
    playGameMiss: playGameMiss
  };
})();

if (typeof window !== 'undefined') {
  window.AudioEngine = AudioEngine;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AudioEngine;
}
