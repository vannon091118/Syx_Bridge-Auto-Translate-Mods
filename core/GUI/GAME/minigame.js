/**
 * minigame.js — SyxBridge Pipeline Minigame (Guitar-Hero-Dino Layer)
 *
 * STRICTLY SEPARATE from real pipeline.
 * - Own track/zone, NOT same slots as pipeline-translate
 * - Own visual language (different colors/form), immediately distinguishable
 * - Runs ONLY between run-start and run-end events
 * - Note density/speed independent of real batch cadence
 * - Writes nothing to DB, doesn't affect real pipeline
 * - Score is pure skill/time-score, completely separate from pipeline truth
 *
 * Supports TWO modes:
 *   1. Run mode: activated automatically during translation runs (small canvas overlay)
 *   2. Practice mode: user-initiated from Game tab (full-screen canvas)
 *
 * Located at: GUI/GAME/minigame.js (separate from pipeline modules)
 */

'use strict';

var MiniGame = (function() {
  var canvas = null;
  var ctx = null;
  var _listenersAdded = false;
  var W = 0, H = 0;
  var _active = false;
  var _practiceMode = false;
  var _score = 0;
  var _hits = 0;
  var _misses = 0;
  var _totalNotes = 0;
  // NOTE: No combo counter per spec ("Combo-Zähler lass ich trotzdem draußen")
  // Score is per-hit only, no streak multiplier
  var _notes = [];
  var _laneCount = 4;
  var _laneKeys = ['d', 'f', 'j', 'k', 'e', 'w', 'b', 'v']; // primary (Home Row) + legacy fallback for muscle-memory users
  var _laneColors = ['#ff6b9d', '#c084fc', '#67e8f9', '#fbbf24'];
  var _hitLineY = 0;
  var _spawnTimer = 0;
  var _spawnInterval = 800; // ms between note spawns
  var _fallSpeed = 2.5;
  var _multiplier = 1; // increases with batch progress, not combo
  var _frameId = null;
  var _lastTime = 0;
  var _startTime = 0;
  var _keyStates = {};
  var _hitFlash = {};
  var _onScoreUpdate = null;
  var _onHudUpdate = null;
  var _leaderboardData = null;
  var _soundEnabled = true;
  var _practiceDifficulty = 1;
  var _practiceSpawnAccum = 0;
  var _dbPool = [];       // translation strings for note labels
  var _dbPoolLoaded = false;
  // ── Milestone-sound hooks ────────────────────────────────
  // Map MiniGame-runtime events to AudioEngine achievement tracks loaded from /audio/*.mp3.
  // Tracks: 'Quest_Complete' = run/practice end; 'High_Score_Secured' = new localStorage-hi; 'Broken_Minute' = 3+ misses / 6s; 'One_Coin_Left' = practice-remain ≤15s (once).
  var _soundTracksEnabled = true;  // master switch, set via setSoundTracksEnabled()
  var _missTimes = [];              // recent miss timestamps (sliding 6s window for Broken_Minute trigger)
  var _oneCoinPlayed = false;       // idempotent flag for One_Coin_Left
  var HI_SCORE_KEY = 'mini-game-hi-score'; // localStorage key
  var tk = (typeof window !== 'undefined' && window.t) ? window.t : function(k){return k;};

  // Pentatonic lane pitches for hit sounds (via AudioEngine.playGameHit)
  var LANE_PITCHES = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5

  // Trail particles for hit effects
  var _particles = [];

  // ─── Init ───────────────────────────────────────────────────────────────
  function init(canvasEl) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    resize();
    if (!_listenersAdded) {
      window.addEventListener('resize', resize);
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      _listenersAdded = true;
    }
    drawIdleScreen();
  }

  function resize() {
    if (!canvas) return;
    var parent = canvas.parentElement;
    if (!parent) return;
    W = parent.clientWidth;
    H = parent.clientHeight;
    canvas.width = W * (window.devicePixelRatio || 1);
    canvas.height = H * (window.devicePixelRatio || 1);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(window.devicePixelRatio || 1, 0, 0, window.devicePixelRatio || 1, 0, 0);
    _hitLineY = H * 0.82;
  }

  function setSoundEnabled(val) { _soundEnabled = val; }
  function isSoundEnabled() { return _soundEnabled; }
  function setSoundTracksEnabled(val) { _soundTracksEnabled = !!val; }
  function isSoundTracksEnabled() { return _soundTracksEnabled; }
  // ─── Run Lifecycle ──────────────────────────────────────────────────────
  function onRunStart() {
    if (_practiceMode) return; // don't interrupt practice

    var dbCanvas = document.getElementById('minigame-dashboard-canvas');
    if (dbCanvas) {
      dbCanvas.style.display = 'block';
      init(dbCanvas);
    }

    _active = true;
    _score = 0;
    _hits = 0;
    _misses = 0;
    _totalNotes = 0;
    _notes = [];
    _particles = [];
    _spawnTimer = 0;
    _spawnInterval = 800;
    _fallSpeed = 2.5;
    _multiplier = 1;
    _practiceDifficulty = 1;
    _startTime = performance.now();
    _lastTime = _startTime;
    _missTimes = [];
    _oneCoinPlayed = false;
    for (var k in _hitFlash) _hitFlash[k] = 0;
    startLoop();
  }

  function onRunEnd() {
    if (_practiceMode) return;
    _active = false;
    var result = getScore();
    if (_onScoreUpdate) _onScoreUpdate(result);
    // Achievement SFX: Quest_Complete always; High_Score_Secured on localStorage-hi beat.
    _playTrack('Quest_Complete', 0.7);
    if (_isNewHighScore(result.score)) _playTrack('High_Score_Secured', 0.75);

    var dbCanvas = document.getElementById('minigame-dashboard-canvas');
    if (dbCanvas) {
      dbCanvas.style.display = 'none';
    }
  }

  // ─── Practice Mode ─────────────────────────────────────────────────────
  function startPractice() {
    _practiceMode = true;
    _active = true;
    _score = 0;
    _hits = 0;
    _misses = 0;
    _totalNotes = 0;
    _notes = [];
    _particles = [];
    _spawnTimer = 0;
    _spawnInterval = 900;
    _fallSpeed = 2.0;
    _multiplier = 1;
    _practiceDifficulty = 1;
    _practiceSpawnAccum = 0;
    _startTime = performance.now();
    _lastTime = _startTime;
    _missTimes = [];
    _oneCoinPlayed = false;
    for (var k in _hitFlash) _hitFlash[k] = 0;

    // Hide overlays
    var startOv = document.getElementById('game-start-overlay');
    var endOv = document.getElementById('game-end-overlay');
    if (startOv) startOv.style.display = 'none';
    if (endOv) endOv.style.display = 'none';
    var laneLabels = document.getElementById('game-lane-labels');
    if (laneLabels) laneLabels.style.display = 'flex';

    startLoop();
    notifyHud();
  }

  function stopPractice() {
    _practiceMode = false;
    _active = false;
    var result = getScore();

    // Show end overlay
    var endOv = document.getElementById('game-end-overlay');
    if (endOv) {
      endOv.style.display = 'flex';
      var scoreEl = document.getElementById('game-end-score');
      var hitsEl = document.getElementById('game-end-hits');
      var missesEl = document.getElementById('game-end-misses');
      var accEl = document.getElementById('game-end-accuracy');
      var durEl = document.getElementById('game-end-duration');
      if (scoreEl) scoreEl.textContent = result.score;
      if (hitsEl) hitsEl.textContent = result.hits;
      if (missesEl) missesEl.textContent = result.misses;
      if (accEl) accEl.textContent = (result.accuracy * 100).toFixed(0) + '%';
      if (durEl) durEl.textContent = (result.durationMs / 1000).toFixed(1) + 's';
    }

    var laneLabels = document.getElementById('game-lane-labels');
    if (laneLabels) laneLabels.style.display = 'none';

    if (_onScoreUpdate) _onScoreUpdate(result);
    // Achievement SFX: same milestones as run-end, with practice-mode context.
    _playTrack('Quest_Complete', 0.7);
    if (_isNewHighScore(result.score)) _playTrack('High_Score_Secured', 0.75);
  }

  // ─── Input ────────────────────────────────────────────────────
  function onKeyDown(e) {
    if (!_active) return;
    var key = e.key.toLowerCase();
    var index = _laneKeys.indexOf(key);
    if (index === -1) return;
    e.preventDefault();
    var lane = index % 4; // legacy E/W/B/V map onto the same lanes as D/F/J/K
    if (_keyStates[key]) return; // debounce
    _keyStates[key] = true;
    _hitFlash[lane] = 1;
    checkHit(lane);

    // Always flash the canonical Lane-Key card (D/F/J/K), never the literal key pressed.
    // This keeps the on-screen highlight consistent regardless of which binding was used.
    var visualKey = _laneKeys[lane];
    var laneKeyEl = document.getElementById('lane-key-' + visualKey);
    if (laneKeyEl) {
      laneKeyEl.classList.add('flash');
      setTimeout(function() { laneKeyEl.classList.remove('flash'); }, 120);
    }
  }

  function onKeyUp(e) {
    var key = e.key.toLowerCase();
    _keyStates[key] = false;
  }

  function checkHit(lane) {
    var hitZone = 35; // pixels — slightly more forgiving
    var bestNote = null;
    var bestDist = Infinity;

    for (var i = 0; i < _notes.length; i++) {
      var n = _notes[i];
      if (n.lane !== lane || n.hit || n.missed) continue;
      var dist = Math.abs(n.y - _hitLineY);
      if (dist < hitZone && dist < bestDist) {
        bestDist = dist;
        bestNote = n;
      }
    }

    if (bestNote) {
      bestNote.hit = true;
      _hits++;
      // Score: base 10 * multiplier, bonus for accuracy
      var accuracy = 1 - (bestDist / hitZone);
      var points = Math.round(10 * _multiplier * (0.5 + accuracy * 0.5));
      _score += points;

      // Spawn hit particles
      var laneW = W / _laneCount;
      var cx = lane * laneW + laneW / 2;
      for (var p = 0; p < 6; p++) {
        _particles.push({
          x: cx,
          y: _hitLineY,
          vx: (Math.random() - 0.5) * 4,
          vy: -Math.random() * 3 - 1,
          life: 1,
          color: _laneColors[lane]
        });
      }

      _playHitSound(lane);
    } else {
      _misses++;
      _playMissSound();
      _trackMilestoneMiss();
    }

    // Scale multiplier with difficulty in practice mode
    if (_practiceMode) {
      _multiplier = Math.max(1, Math.floor(_practiceDifficulty / 2));
    }

    notifyHud();
  }

  // ─── Render Loop ────────────────────────────────────────────────────────
  function startLoop() {
    if (!canvas || !ctx) return;
    if (_frameId) cancelAnimationFrame(_frameId);
    _frameId = requestAnimationFrame(loop);
  }

  function loop(now) {
    if (!_active && _notes.length === 0 && _particles.length === 0) {
      drawFinalState();
      return;
    }

    var dt = Math.min(now - _lastTime, 33);
    _lastTime = now;

    // Practice mode: gradually increase difficulty
    if (_practiceMode && _active) {
      _practiceSpawnAccum += dt;
      if (_practiceSpawnAccum > 10000) { // every 10s
        _practiceSpawnAccum = 0;
        _practiceDifficulty = Math.min(10, _practiceDifficulty + 1);
        _spawnInterval = Math.max(350, 900 - _practiceDifficulty * 55);
        _fallSpeed = Math.min(5.5, 2.0 + _practiceDifficulty * 0.35);
        _multiplier = Math.max(1, Math.floor(_practiceDifficulty / 2));
      }

      // Stop after 90 seconds
      if (now - _startTime > 90000) {
        stopPractice();
        return;
      }

      // One_Coin_Left: triggered once when remaining time first crosses ≤15s.
      var elapsedSec = (now - _startTime) / 1000;
      var remaining = 90 - elapsedSec;
      // Fire-once via _oneCoinPlayed flag (the 14.6 lower-bound window was too narrow for throttled tabs).
      if (!_oneCoinPlayed && remaining <= 15) {
        _oneCoinPlayed = true;
        _playTrack('One_Coin_Left', 0.65);
      }
    }

    // Spawn notes
    _spawnTimer += dt;
    if (_active && _spawnTimer >= _spawnInterval) {
      _spawnTimer -= _spawnInterval;
      spawnNote();
    }

    // Update notes
    for (var i = _notes.length - 1; i >= 0; i--) {
      var n = _notes[i];
      if (n.hit) {
        n.alpha -= 0.06;
        if (n.alpha <= 0) { _notes.splice(i, 1); continue; }
      } else if (!n.missed) {
        n.y += _fallSpeed * (dt / 16);
        if (n.y > _hitLineY + 45) {
          n.missed = true;
          _misses++;
          _trackMilestoneMiss();
          notifyHud();
        }
      } else {
        n.alpha -= 0.03;
        if (n.alpha <= 0) { _notes.splice(i, 1); continue; }
      }
    }

    // Update particles
    for (var j = _particles.length - 1; j >= 0; j--) {
      var p = _particles[j];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.08; // gravity
      p.life -= 0.03;
      if (p.life <= 0) { _particles.splice(j, 1); }
    }

    draw(now);
    _frameId = requestAnimationFrame(loop);
  }

  function spawnNote() {
    // Deterministic lane selection (no Math.random)
    var lane = (_totalNotes * 7 + 3) % _laneCount;

    // Pick note label from _dbPool if available, otherwise use a simple fallback
    var text = '';
    if (_dbPool.length > 0) {
      var entry = _dbPool[_totalNotes % _dbPool.length];
      var raw = (entry && entry.target) ? entry.target : '';
      // Truncate to 12 chars for display (matches pipeline canvas convention)
      text = raw.length > 12 ? raw.substring(0, 12) : raw;
    }

    _notes.push({
      lane: lane,
      y: -20,
      hit: false,
      missed: false,
      alpha: 1,
      spawnTime: performance.now(),
      text: text
    });
    _totalNotes++;
  }

  // ─── Drawing ────────────────────────────────────────────────────────────
  function draw(now) {
    ctx.clearRect(0, 0, W, H);

    // Background — distinct from pipeline (different palette)
    ctx.fillStyle = '#0a0812';
    ctx.fillRect(0, 0, W, H);

    // Subtle background grid
    ctx.strokeStyle = 'rgba(255,255,255,0.02)';
    ctx.lineWidth = 0.5;
    for (var gx = 0; gx < W; gx += 30) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    }
    for (var gy = 0; gy < H; gy += 30) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }

    var laneW = W / _laneCount;

    // Lane dividers
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (var l = 1; l < _laneCount; l++) {
      ctx.beginPath();
      ctx.moveTo(l * laneW, 0);
      ctx.lineTo(l * laneW, H);
      ctx.stroke();
    }

    // Hit line — glow effect
    ctx.strokeStyle = 'rgba(224,155,61,0.4)';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(224,155,61,0.3)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(0, _hitLineY);
    ctx.lineTo(W, _hitLineY);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Hit zone indicator (subtle)
    ctx.fillStyle = 'rgba(224,155,61,0.03)';
    ctx.fillRect(0, _hitLineY - 35, W, 70);

    // Lane key labels
    ctx.font = '700 16px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    for (var k = 0; k < _laneCount; k++) {
      var kx = k * laneW + laneW / 2;
      // Hit flash
      if (_hitFlash[k] > 0) {
        ctx.fillStyle = hexToRgba(_laneColors[k], _hitFlash[k] * 0.2);
        ctx.fillRect(k * laneW, _hitLineY - 35, laneW, 70);
        _hitFlash[k] -= 0.04;
      }
      ctx.fillStyle = hexToRgba(_laneColors[k], 0.35);
      ctx.fillText(_laneKeys[k].toUpperCase(), kx, _hitLineY + 28);
    }

    // Notes
    for (var i = 0; i < _notes.length; i++) {
      var n = _notes[i];
      var nx = n.lane * laneW + laneW / 2;
      var noteW = laneW * 0.55;
      var noteH = 16;

      ctx.globalAlpha = n.alpha;

      // Glow
      ctx.shadowColor = _laneColors[n.lane];
      ctx.shadowBlur = n.hit ? 20 : 10;

      // Body
      ctx.fillStyle = _laneColors[n.lane];
      roundRect(ctx, nx - noteW / 2, n.y - noteH / 2, noteW, noteH, 5);
      ctx.fill();

      // Inner highlight
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      roundRect(ctx, nx - noteW / 2 + 2, n.y - noteH / 2 + 2, noteW - 4, noteH / 2 - 2, 3);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }

    // Hit particles
    for (var j = 0; j < _particles.length; j++) {
      var pt = _particles[j];
      ctx.globalAlpha = pt.life;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3 * pt.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // HUD — Score (top-right on canvas for run mode)
    if (!_practiceMode) {
      ctx.font = '700 20px JetBrains Mono, monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(_score.toString(), W - 16, 30);

      ctx.font = '10px Inter, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillText(tk('minigame.score'), W - 16, 44);

      // Multiplier
      if (_multiplier > 1) {
        ctx.font = '700 14px JetBrains Mono, monospace';
        ctx.fillStyle = '#67e8f9';
        ctx.textAlign = 'left';
        ctx.fillText(tk('minigame.multiplierPrefix') + _multiplier.toFixed(1), 16, 30);
      }
    }

    // Accuracy (bottom center)
    var total = _hits + _misses;
    if (total > 0) {
      var acc = ((_hits / total) * 100).toFixed(0);
      ctx.font = '11px JetBrains Mono, monospace';
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.textAlign = 'center';
      ctx.fillText(tk('minigame.accuracy').replace('{n}', acc), W / 2, H - 14);
    }

    // Timer (practice mode)
    if (_practiceMode && _active) {
      var elapsed = (performance.now() - _startTime) / 1000;
      var remaining = Math.max(0, 90 - elapsed);
      ctx.font = '11px JetBrains Mono, monospace';
      ctx.fillStyle = remaining < 15 ? 'rgba(248,113,113,0.6)' : 'rgba(255,255,255,0.25)';
      ctx.textAlign = 'right';
      ctx.fillText(tk('minigame.seconds').replace('{n}', Math.floor(remaining)), W - 16, H - 14);
    }
  }

  function drawIdleScreen() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0a0812';
    ctx.fillRect(0, 0, W, H);

    // Subtle grid
    ctx.strokeStyle = 'rgba(255,255,255,0.02)';
    ctx.lineWidth = 0.5;
    for (var gx = 0; gx < W; gx += 30) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    }
    for (var gy = 0; gy < H; gy += 30) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }
  }

  function drawFinalState() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0a0812';
    ctx.fillRect(0, 0, W, H);

    // Subtle grid
    ctx.strokeStyle = 'rgba(255,255,255,0.02)';
    ctx.lineWidth = 0.5;
    for (var gx = 0; gx < W; gx += 30) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    }
    for (var gy = 0; gy < H; gy += 30) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }

    // Only draw canvas final state in run mode (practice mode uses HTML overlay)
    if (!_practiceMode) {
      ctx.textAlign = 'center';
      ctx.font = '700 28px JetBrains Mono, monospace';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(_score.toString(), W / 2, H / 2 - 24);

      ctx.font = '11px Inter, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillText(tk('minigame.finalScore'), W / 2, H / 2 + 2);
      ctx.fillText(_hits + ' ' + tk('minigame.hits') + ' / ' + _misses + ' ' + tk('minigame.misses'), W / 2, H / 2 + 20);
    }
  }

  // ─── HUD Notification ──────────────────────────────────────────────────
  function notifyHud() {
    if (_onHudUpdate) {
      _onHudUpdate({
        score: _score,
        hits: _hits,
        misses: _misses,
        accuracy: _hits + _misses > 0 ? _hits / (_hits + _misses) : 0,
        multiplier: _multiplier
      });
    }

    // Also update DOM directly if Game tab elements exist
    var scoreVal = document.getElementById('game-score-val');
    var hitsEl = document.getElementById('game-hits');
    var missesEl = document.getElementById('game-misses');
    var accEl = document.getElementById('game-accuracy');
    var multiEl = document.getElementById('game-multi');
    if (scoreVal) scoreVal.textContent = _score;
    if (hitsEl) hitsEl.textContent = _hits;
    if (missesEl) missesEl.textContent = _misses;
    if (accEl) {
      var total = _hits + _misses;
      accEl.textContent = total > 0 ? tk('minigame.accuracy').replace('{n}', ((_hits / total) * 100).toFixed(0)) : tk('minigame.emptyAccuracy');
    }
    if (multiEl) multiEl.textContent = tk('minigame.multiplierPrefix') + _multiplier;
  }

  // ─── Score ──────────────────────────────────────────────────────────────
  function getScore() {
    return {
      score: _score,
      hits: _hits,
      misses: _misses,
      totalNotes: _totalNotes,
      accuracy: _hits + _misses > 0 ? _hits / (_hits + _misses) : 0,
      durationMs: _startTime > 0 ? performance.now() - _startTime : 0
    };
  }

  // ─── Sound ─────────────────────────────────────────────────────────────
  // All sounds delegated to AudioEngine (global) — single AudioContext, no duplication.
  // Hit = percussive tone+snare. Miss = descending noise burst.

  function ensureAudio() {
    if (typeof AudioEngine !== 'undefined') {
      if (!AudioEngine.isEnabled()) AudioEngine.enable();
    }
  }

  function _playHitSound(lane) {
    if (!_soundEnabled) return;
    ensureAudio();
    if (typeof AudioEngine !== 'undefined') {
      var pitch = LANE_PITCHES[lane % LANE_PITCHES.length];
      AudioEngine.playGameHit(pitch);
    }
  }

  function _playMissSound() {
    if (!_soundEnabled) return;
    ensureAudio();
    if (typeof AudioEngine !== 'undefined') {
      AudioEngine.playGameMiss();
    }
  }

  // ── Milestone Track Helpers ────────────────────────────────
  // Sliding-window miss counter — fires 'Broken_Minute' when 3+ misses hit in 6s.
  // (No combo counter per spec — this is purely an audio-cue heuristic.)
  function _trackMilestoneMiss() {
    if (!_soundTracksEnabled || typeof AudioEngine === 'undefined') return;
    var now = performance.now();
    var cutoff = now - 6000;
    while (_missTimes.length > 0 && _missTimes[0] < cutoff) _missTimes.shift();
    _missTimes.push(now);
    if (_missTimes.length === 3) _playTrack('Broken_Minute', 0.6); // fire on 3rd miss in window
  }

  function _isNewHighScore(score) {
    if (typeof localStorage === 'undefined') return false;
    try {
      var prev = parseInt(localStorage.getItem(HI_SCORE_KEY), 10) || 0;
      if (score > prev) { localStorage.setItem(HI_SCORE_KEY, String(score)); return true; }
      return false;
    } catch (e) { return false; }
  }

  function _playTrack(name, volume) {
    if (!_soundTracksEnabled) return;
    ensureAudio();
    if (typeof AudioEngine !== 'undefined') {
      AudioEngine.playTrack(name, { volume: volume });
    }
  }

  // ─── Helpers ────────────────────────────────────────────────────────────
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function hexToRgba(hex, alpha) {
    if (!hex) return 'rgba(255,255,255,' + alpha + ')';
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  // ─── DB String Loading ──────────────────────────────────────────────
  function _loadDbStrings() {
    if (_dbPoolLoaded) return;
    try {
      fetch('/api/game/strings?limit=200')
        .then(function(r) { return r.ok ? r.json() : { strings: [] }; })
        .then(function(data) {
          var pool = (data.strings || []).filter(function(s) { return s.target && s.target.trim().length >= 2; });
          if (pool.length > 0) { _dbPool = pool; _dbPoolLoaded = true; }
        }).catch(function() {});
    } catch (e) {}
  }

  // ─── Pipeline Event Handler (only listens to run start/end) ─────────────
  function handlePipelineEvent(data) {
    if (!data || !data.type) return;
    if (data.type === 'status' && data.stats) {
      if (data.stats.isRunning && !_active && !_practiceMode) onRunStart();
      if (!data.stats.isRunning && _active && !_practiceMode) onRunEnd();
    }
  }

  // ─── Callback Setters ──────────────────────────────────────────────
  function setScoreCallback(fn) { _onScoreUpdate = fn; }
  function setHudCallback(fn) { _onHudUpdate = fn; }

  // ─── Public API ─────────────────────────────────────────────────────────
  return {
    init: init,
    handlePipelineEvent: handlePipelineEvent,
    getScore: getScore,
    setScoreCallback: setScoreCallback,
    setHudCallback: setHudCallback,
    setSoundEnabled: setSoundEnabled,
    isSoundEnabled: isSoundEnabled,
    setSoundTracksEnabled: setSoundTracksEnabled,
    isSoundTracksEnabled: isSoundTracksEnabled,
    ensureAudio: ensureAudio,
    _loadDbStrings: _loadDbStrings,
    isActive: function() { return _active; },
    isPracticeMode: function() { return _practiceMode; },
    startPractice: startPractice,
    stopPractice: stopPractice,
    resize: resize,
    // Alias for backwards compat
    onRunStart: onRunStart,
    onRunEnd: onRunEnd
  };
})();

if (typeof window !== 'undefined') {
  window.MiniGame = MiniGame;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = MiniGame;
}
