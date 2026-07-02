// =============================================================================
// MODULE: ui-pipeline.js — Pipeline Stage Visualization
// 4 zones: SCAN (radar), TRANSLATE (Guitar Hero), QA (sweep), SAVE (Tetris)
// Plus: minigame typing layer, Web Audio sound, score/leaderboard
// Depends on: state.js (liveStats, evtSource)
// =============================================================================
/* global liveStats:writable, evtSource:writable, apiClient:writable */
/* exported Pipeline */

var Pipeline = (function() {
  'use strict';

  // ═══════════════════════════════════════════════════════════
  // DESIGN TOKENS (mirror CSS variables)
  // ═══════════════════════════════════════════════════════════
  var COLORS = {
    bg:         '#0c0d12',
    surface:    '#13141b',
    accent:     '#e09b3d',
    accent2:    '#6c8cff',
    success:    '#34d399',
    danger:     '#f87171',
    warning:    '#fbbf24',
    muted:      '#6e7191',
    text:       '#e8e8f0',
    gridLine:   'rgba(224,155,61,0.06)',
    scanBeam:   'rgba(224,155,61,0.9)',
    scanGlow:   'rgba(224,155,61,0.8)',
    translate:  '#6c8cff',
    translateGlow: 'rgba(108,140,255,0.9)',
    quarantine: 'rgba(248,113,113,0.08)',
    quarantineLine: 'rgba(248,113,113,0.4)'
  };

  // ═══════════════════════════════════════════════════════════
  // STATE
  // ═══════════════════════════════════════════════════════════
  var canvas, ctx;
  var W = 0, H = 0;
  var running = false;
  var rafId = null;
  var lastTime = 0;
  var dpr = 1;

  // Zone boundaries (computed on resize)
  var zones = {
    scan:      { x: 0, y: 0, w: 0, h: 0 },
    translate: { x: 0, y: 0, w: 0, h: 0 },
    qa:        { x: 0, y: 0, w: 0, h: 0 },
    save:      { x: 0, y: 0, w: 0, h: 0 }
  };
  // Flex ratios: scan:1, translate:1.6, qa:1, save:1
  var FLEX = [1, 1.6, 1, 1];
  var FLEX_SUM = 4.6;

  // Zone height ratios
  var ZONE_TOP_H = 0.78; // main zone height
  var QUARANTINE_H = 0.22; // bottom quarantine tray

  // ── SCAN state ──
  var scanLineX = 0;
  var scanBlips = []; // { x, y, radius, alpha, born }

  // ── TRANSLATE state ──
  var notes = []; // { x, y, w, h, vy, text, source, target, batchId, provider, phase:'falling'|'hit'|'done', color, alpha, born }
  var hitLineY = 0;
  var noteColor = COLORS.translate;
  var activeBatchId = null;

  // ── QA state ──
  var qaBeamX = 0;
  var qaItems = []; // { x, y, w, h, source, target, passed, falling, alpha, vy }
  var quarantineTray = [];

  // ── SAVE state ──
  var saveGrid = []; // { col, row, color, alpha, born }
  var saveCols = 3;
  var saveCellW = 0;
  var saveCellH = 0;
  var nextSaveCol = 0;
  var nextSaveRow = 0;

  // ── Minigame state ──
  var minigameActive = false;
  var minigameNotes = []; // { x, y, vy, text, lane, w, h, alpha, born, scored }
  var minigameInput = '';
  var minigameScore = 0;
  var minigameHits = 0;
  var minigameMisses = 0;
  var minigameStartTime = 0;
  var minigameRunDuration = 0;
  var minigameDifficulty = 1; // 1-10, scales with run progress
  var minigameLanes = 6; // 3x2 grid
  var minigameWords = [];
  var minigameSpawnTimer = 0;

  // ── Sound ──
  var audioCtx = null;
  var soundEnabled = true;
  // Pentatonic scale (C major pentatonic, octave 4-6)
  var PENTA = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00];

  // ── Score & Leaderboard ──
  var totalScore = 0;
  var runDuration = 0;
  var hitCount = 0;
  var totalNotes = 0;
  var leaderboard = [];
  var LB_KEY = 'syxbridge-leaderboard';

  // ── Overlay / Idle state ──
  var isRunActive = false;
  var idlePulse = 0;

  // ═══════════════════════════════════════════════════════════
  // INIT
  // ═══════════════════════════════════════════════════════════
  function init(canvasEl) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    dpr = window.devicePixelRatio || 1;
    resize();
    window.addEventListener('resize', resize);
    canvas.addEventListener('click', onCanvasClick);
    canvas.addEventListener('pointermove', onCanvasHover);
    document.addEventListener('keydown', onKeyDown);
    loadLeaderboard();
    startLoop();
  }

  function resize() {
    var parent = canvas.parentElement;
    if (!parent) return;
    W = parent.clientWidth;
    H = parent.clientHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    computeZoneBounds();
  }

  function computeZoneBounds() {
    var mainH = H * ZONE_TOP_H;
    var qH = H * QUARANTINE_H;
    var totalFlex = FLEX_SUM;
    var xOff = 0;
    var keys = ['scan', 'translate', 'qa', 'save'];
    for (var i = 0; i < keys.length; i++) {
      var w = (FLEX[i] / totalFlex) * W;
      zones[keys[i]] = { x: xOff, y: 0, w: w, h: mainH };
      xOff += w;
    }
    // Quarantine tray spans full width at bottom
    zones.quarantine = { x: 0, y: mainH, w: W, h: qH };
    hitLineY = mainH - 30;
    // Save grid cell size
    saveCols = Math.max(2, Math.min(5, Math.floor(zones.save.w / 36)));
    saveCellW = (zones.save.w - 16) / saveCols;
    saveCellH = 24;
  }

  // ═══════════════════════════════════════════════════════════
  // MAIN LOOP
  // ═══════════════════════════════════════════════════════════
  function startLoop() {
    if (running) return;
    running = true;
    lastTime = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function stopLoop() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
  }

  function loop(now) {
    if (!running) return;
    var dt = Math.min((now - lastTime) / 1000, 0.1); // cap at 100ms
    lastTime = now;
    update(dt, now);
    render();
    rafId = requestAnimationFrame(loop);
  }

  // ═══════════════════════════════════════════════════════════
  // UPDATE (physics)
  // ═══════════════════════════════════════════════════════════
  function update(dt, now) {
    idlePulse += dt;
    isRunActive = !!(liveStats && liveStats.isRunning);

    updateScan(dt, now);
    updateTranslate(dt, now);
    updateQA(dt, now);
    updateSave(dt, now);
    updateMinigame(dt, now);
  }

  // ── SCAN ──────────────────────────────────────────────────
  function updateScan(dt) {
    var z = zones.scan;
    scanLineX += dt * z.w * 0.4;
    if (scanLineX > z.w) scanLineX = 0;

    // Fade old blips
    for (var i = scanBlips.length - 1; i >= 0; i--) {
      scanBlips[i].alpha -= dt * 0.8;
      if (scanBlips[i].alpha <= 0) scanBlips.splice(i, 1);
    }
  }

  function spawnScanBlip() {
    var z = zones.scan;
    scanBlips.push({
      x: z.x + 8 + Math.random() * (z.w - 16),
      y: z.y + 20 + Math.random() * (z.h - 40),
      radius: 3 + Math.random() * 3,
      alpha: 1,
      born: performance.now()
    });
  }

  // ── TRANSLATE ─────────────────────────────────────────────
  function updateTranslate(dt) {
    var z = zones.translate;
    var speed = 40 + minigameDifficulty * 8; // pixels/sec

    for (var i = notes.length - 1; i >= 0; i--) {
      var n = notes[i];
      if (n.phase === 'done') continue;
      if (n.phase === 'hit') {
        n.alpha -= dt * 3;
        if (n.alpha <= 0) { notes.splice(i, 1); }
        continue;
      }
      n.y += n.vy * dt;
      // Past hit line = hit
      if (n.y >= hitLineY) {
        n.phase = 'hit';
        n.y = hitLineY;
        playNote(n);
        totalNotes++;
      }
      // Off screen
      if (n.y > H + 20) {
        notes.splice(i, 1);
      }
    }
  }

  function spawnNote(data) {
    var z = zones.translate;
    var noteW = 22;
    var lane = Math.floor(Math.random() * 3);
    var laneW = z.w / 3;
    var x = z.x + lane * laneW + (laneW - noteW) / 2;
    var text = (data.source || '').substring(0, 30);
    var speed = 40 + minigameDifficulty * 8;
    notes.push({
      x: x,
      y: z.y + 10,
      w: noteW,
      h: 8,
      vy: speed,
      text: text,
      source: data.source || '',
      target: data.target || '',
      batchId: data.batchId || '',
      provider: data.provider || '',
      phase: 'falling',
      color: noteColor,
      alpha: 1,
      born: performance.now()
    });
  }

  // ── QA ────────────────────────────────────────────────────
  function updateQA(dt) {
    var z = zones.qa;
    qaBeamX += dt * z.w * 0.3;
    if (qaBeamX > z.w) qaBeamX = 0;

    // Falling items
    for (var i = qaItems.length - 1; i >= 0; i--) {
      var item = qaItems[i];
      if (item.falling) {
        item.vy += dt * 400;
        item.y += item.vy * dt;
        item.alpha -= dt * 1.5;
        if (item.y > zones.quarantine.y || item.alpha <= 0) {
          quarantineTray.push({ text: (item.source || '').substring(0, 20), alpha: 1 });
          if (quarantineTray.length > 8) quarantineTray.shift();
          qaItems.splice(i, 1);
        }
      } else if (item.passed) {
        item.x += dt * 200;
        item.alpha -= dt * 2;
        if (item.alpha <= 0 || item.x > z.x + z.w) {
          qaItems.splice(i, 1);
        }
      }
    }

    // Fade quarantine
    for (var j = quarantineTray.length - 1; j >= 0; j--) {
      quarantineTray[j].alpha -= dt * 0.1;
      if (quarantineTray[j].alpha <= 0) quarantineTray.splice(j, 1);
    }
  }

  function addQAItem(data, passed) {
    var z = zones.qa;
    var idx = qaItems.length;
    qaItems.push({
      x: z.x + 10 + (idx % 4) * 30,
      y: z.y + 20 + Math.floor(idx / 4) * 18,
      w: 20,
      h: 6,
      source: data.source || '',
      target: data.target || '',
      passed: passed,
      falling: !passed,
      alpha: 1,
      vy: 0
    });
    playQA(passed);
  }

  // ── SAVE ──────────────────────────────────────────────────
  function updateSave(dt) {
    for (var i = saveGrid.length - 1; i >= 0; i--) {
      var cell = saveGrid[i];
      if (cell.alpha < 1) {
        cell.alpha = Math.min(1, cell.alpha + dt * 3);
      }
    }
  }

  function addSaveBlock(data) {
    var z = zones.save;
    var color = COLORS.success;
    if (data.qualityScore) {
      if (data.qualityScore >= 80) color = COLORS.success;
      else if (data.qualityScore >= 50) color = COLORS.accent;
      else color = COLORS.warning;
    }
    saveGrid.push({
      col: nextSaveCol,
      row: nextSaveRow,
      color: color,
      alpha: 0,
      born: performance.now(),
      source: (data.source || '').substring(0, 20),
      target: (data.target || '').substring(0, 20)
    });
    nextSaveCol++;
    if (nextSaveCol >= saveCols) {
      nextSaveCol = 0;
      nextSaveRow++;
    }
    playSave();
  }

  // ── MINIGAME ──────────────────────────────────────────────
  var MINIGAME_WORD_LIST = [
    'sword', 'shield', 'dragon', 'castle', 'knight', 'forest', 'river', 'mountain',
    'village', 'soldier', 'farmer', 'merchant', 'king', 'queen', 'battle', 'victory',
    'harvest', 'trade', 'build', 'research', 'defend', 'attack', 'retreat', 'explore',
    'mine', 'forge', 'temple', 'market', 'harbor', 'tower', 'wall', 'gate',
    'plague', 'famine', 'drought', 'storm', 'flood', 'fire', 'earthquake',
    'alliance', 'treaty', 'war', 'peace', 'rebellion', 'revolution'
  ];

  function updateMinigame(dt) {
    if (!minigameActive) return;

    // Scale difficulty with run progress
    if (liveStats && liveStats.isRunning) {
      var total = liveStats.totalFiles || 1;
      var scanned = liveStats.filesScanned || 0;
      minigameDifficulty = 1 + Math.floor((scanned / total) * 9);
      minigameRunDuration += dt;
    }

    // Spawn timer
    minigameSpawnTimer += dt;
    var spawnInterval = Math.max(0.4, 2.0 - minigameDifficulty * 0.15);
    if (minigameSpawnTimer >= spawnInterval) {
      minigameSpawnTimer = 0;
      spawnMinigameNote();
    }

    // Update notes
    var speed = 60 + minigameDifficulty * 15;
    for (var i = minigameNotes.length - 1; i >= 0; i--) {
      var n = minigameNotes[i];
      n.y += speed * dt;
      if (n.y > H * ZONE_TOP_H - 20 && !n.scored) {
        // Missed
        n.scored = true;
        minigameMisses++;
        playMiss();
      }
      if (n.y > H) {
        minigameNotes.splice(i, 1);
      }
    }
  }

  function spawnMinigameNote() {
    var word = MINIGAME_WORD_LIST[Math.floor(Math.random() * MINIGAME_WORD_LIST.length)];
    var laneIdx = Math.floor(Math.random() * minigameLanes);
    var z = zones.translate;
    var laneW = z.w / 3;
    var subLaneW = laneW / 2;
    var row = Math.floor(laneIdx / 3);
    var col = laneIdx % 3;
    var x = z.x + col * laneW + row * subLaneW + subLaneW / 2;
    minigameNotes.push({
      x: x,
      y: z.y,
      text: word,
      lane: laneIdx,
      w: 0,
      h: 0,
      alpha: 1,
      born: performance.now(),
      scored: false
    });
  }

  function onKeyDown(e) {
    if (!minigameActive) return;
    if (e.key === 'Backspace') {
      minigameInput = minigameInput.slice(0, -1);
      return;
    }
    if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
    var ch = e.key.toLowerCase();
    minigameInput += ch;

    // Check against active minigame notes
    for (var i = 0; i < minigameNotes.length; i++) {
      var n = minigameNotes[i];
      if (n.scored) continue;
      if (n.text === minigameInput) {
        // Hit!
        n.scored = true;
        n.alpha = 0;
        var points = 100 + Math.floor(minigameDifficulty * 25);
        // Longer words = more points
        points += n.text.length * 10;
        minigameScore += points;
        minigameHits++;
        totalScore += points;
        hitCount++;
        playMinigameHit();
        minigameInput = '';
        return;
      }
    }

    // Auto-clear if no partial match possible
    var hasPartial = minigameNotes.some(function(n) {
      return !n.scored && n.text.startsWith(minigameInput);
    });
    if (!hasPartial) {
      minigameInput = '';
    }
  }

  function startMinigame() {
    minigameActive = true;
    minigameScore = 0;
    minigameHits = 0;
    minigameMisses = 0;
    minigameInput = '';
    minigameNotes = [];
    minigameSpawnTimer = 0;
    minigameDifficulty = 1;
    minigameStartTime = performance.now();
    minigameRunDuration = 0;
    totalScore = 0;
    hitCount = 0;
    totalNotes = 0;
  }

  function stopMinigame() {
    minigameActive = false;
    // Save to leaderboard
    if (totalScore > 0) {
      var entry = {
        score: totalScore,
        duration: Math.round(minigameRunDuration),
        hitRate: totalNotes > 0 ? Math.round((hitCount / totalNotes) * 100) : 0,
        date: new Date().toISOString(),
        hits: minigameHits,
        misses: minigameMisses
      };
      leaderboard.push(entry);
      leaderboard.sort(function(a, b) { return b.score - a.score; });
      if (leaderboard.length > 10) leaderboard.length = 10;
      saveLeaderboard();
    }
  }

  // ═══════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════
  function render() {
    ctx.clearRect(0, 0, W, H);

    if (!isRunActive && notes.length === 0 && qaItems.length === 0 && saveGrid.length === 0 && scanBlips.length === 0 && minigameNotes.length === 0) {
      renderIdle();
      return;
    }

    renderScan();
    renderTranslate();
    renderQA();
    renderSave();
    renderQuarantine();
    renderMinigameOverlay();
    renderScore();
    renderZoneLabels();
  }

  // ── IDLE ──────────────────────────────────────────────────
  function renderIdle() {
    var cx = W / 2;
    var cy = H / 2;
    var pulse = 0.4 + Math.sin(idlePulse * 1.5) * 0.3;
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(224,155,61,' + pulse + ')';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(224,155,61,' + (pulse * 0.3) + ')';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Subtle grid
    ctx.strokeStyle = COLORS.gridLine;
    ctx.lineWidth = 0.5;
    for (var gx = 0; gx < W; gx += 22) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    }
    for (var gy = 0; gy < H; gy += 22) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }
  }

  // ── SCAN ──────────────────────────────────────────────────
  function renderScan() {
    var z = zones.scan;
    // Grid
    ctx.save();
    ctx.beginPath();
    ctx.rect(z.x, z.y, z.w, z.h);
    ctx.clip();
    ctx.strokeStyle = COLORS.gridLine;
    ctx.lineWidth = 0.5;
    for (var gx = z.x; gx < z.x + z.w; gx += 22) {
      ctx.beginPath(); ctx.moveTo(gx, z.y); ctx.lineTo(gx, z.y + z.h); ctx.stroke();
    }
    for (var gy = z.y; gy < z.y + z.h; gy += 22) {
      ctx.beginPath(); ctx.moveTo(z.x, gy); ctx.lineTo(z.x + z.w, gy); ctx.stroke();
    }
    // Scanline
    var sx = z.x + scanLineX;
    ctx.beginPath();
    ctx.moveTo(sx, z.y);
    ctx.lineTo(sx, z.y + z.h);
    ctx.strokeStyle = COLORS.scanBeam;
    ctx.lineWidth = 2;
    ctx.shadowColor = COLORS.scanGlow;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Blips
    for (var i = 0; i < scanBlips.length; i++) {
      var b = scanBlips[i];
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(224,155,61,' + b.alpha + ')';
      ctx.fill();
    }
    ctx.restore();
  }

  // ── TRANSLATE ─────────────────────────────────────────────
  function renderTranslate() {
    var z = zones.translate;
    ctx.save();
    ctx.beginPath();
    ctx.rect(z.x, z.y, z.w, z.h);
    ctx.clip();

    // Background
    ctx.fillStyle = '#0f1017';
    ctx.fillRect(z.x, z.y, z.w, z.h);

    // Hit line
    ctx.beginPath();
    ctx.moveTo(z.x, hitLineY);
    ctx.lineTo(z.x + z.w, hitLineY);
    ctx.strokeStyle = 'rgba(224,155,61,0.4)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Notes
    for (var i = 0; i < notes.length; i++) {
      var n = notes[i];
      ctx.globalAlpha = n.alpha;
      if (n.phase === 'falling') {
        // Glowing dot
        ctx.beginPath();
        ctx.arc(n.x + n.w / 2, n.y + n.h / 2, 4, 0, Math.PI * 2);
        ctx.fillStyle = n.color;
        ctx.shadowColor = COLORS.translateGlow;
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0;
        // Text preview
        ctx.font = '9px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.textAlign = 'center';
        ctx.fillText(n.text.substring(0, 12), n.x + n.w / 2, n.y - 6);
      } else if (n.phase === 'hit') {
        // Expand + fade bar
        ctx.fillStyle = COLORS.success;
        ctx.fillRect(n.x - 4, n.y - 2, n.w + 8, n.h + 4);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // ── QA ────────────────────────────────────────────────────
  function renderQA() {
    var z = zones.qa;
    ctx.save();
    ctx.beginPath();
    ctx.rect(z.x, z.y, z.w, z.h);
    ctx.clip();

    // Spotlight beam
    var bx = z.x + qaBeamX;
    var grad = ctx.createRadialGradient(bx, z.y + z.h / 2, 0, bx, z.y + z.h / 2, 60);
    grad.addColorStop(0, 'rgba(108,140,255,0.18)');
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(z.x, z.y, z.w, z.h);

    // QA items
    for (var i = 0; i < qaItems.length; i++) {
      var item = qaItems[i];
      ctx.globalAlpha = item.alpha;
      var color = item.passed ? COLORS.success : COLORS.danger;
      ctx.fillStyle = color;
      ctx.fillRect(item.x, item.y, item.w, item.h);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // ── SAVE ──────────────────────────────────────────────────
  function renderSave() {
    var z = zones.save;
    ctx.save();
    ctx.beginPath();
    ctx.rect(z.x, z.y, z.w, z.h);
    ctx.clip();

    // Grid background
    ctx.strokeStyle = 'rgba(52,211,153,0.08)';
    ctx.lineWidth = 0.5;
    for (var c = 0; c <= saveCols; c++) {
      var gx = z.x + 8 + c * saveCellW;
      ctx.beginPath(); ctx.moveTo(gx, z.y + 8); ctx.lineTo(gx, z.y + z.h - 8); ctx.stroke();
    }
    var maxRows = Math.floor((z.h - 16) / saveCellH);
    for (var r = 0; r <= maxRows; r++) {
      var gy = z.y + 8 + r * saveCellH;
      ctx.beginPath(); ctx.moveTo(z.x + 8, gy); ctx.lineTo(z.x + z.w - 8, gy); ctx.stroke();
    }

    // Saved blocks
    for (var i = 0; i < saveGrid.length; i++) {
      var cell = saveGrid[i];
      var cx = z.x + 8 + cell.col * saveCellW + 2;
      var cy = z.y + 8 + cell.row * saveCellH + 2;
      ctx.globalAlpha = cell.alpha;
      ctx.fillStyle = cell.color;
      ctx.fillRect(cx, cy, saveCellW - 4, saveCellH - 4);
      // Border
      ctx.strokeStyle = 'rgba(52,211,153,0.4)';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx, cy, saveCellW - 4, saveCellH - 4);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // ── QUARANTINE ────────────────────────────────────────────
  function renderQuarantine() {
    var z = zones.quarantine;
    ctx.fillStyle = COLORS.quarantine;
    ctx.fillRect(z.x, z.y, z.w, z.h);
    ctx.strokeStyle = COLORS.quarantineLine;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(z.x, z.y);
    ctx.lineTo(z.x + z.w, z.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.danger;
    ctx.textAlign = 'left';
    ctx.fillText('QUARANTÄNE', z.x + 8, z.y + 14);

    for (var i = 0; i < quarantineTray.length; i++) {
      var q = quarantineTray[i];
      ctx.globalAlpha = q.alpha;
      ctx.fillStyle = 'rgba(248,113,113,0.15)';
      var qx = z.x + 90 + i * 80;
      ctx.fillRect(qx, z.y + 4, 70, 18);
      ctx.fillStyle = COLORS.danger;
      ctx.font = '8px "JetBrains Mono", monospace';
      ctx.fillText(q.text, qx + 4, z.y + 16);
      ctx.globalAlpha = 1;
    }
  }

  // ── MINIGAME OVERLAY ──────────────────────────────────────
  function renderMinigameOverlay() {
    if (!minigameActive) return;
    var z = zones.translate;

    // Minigame notes (different visual style — orange-tinted)
    for (var i = 0; i < minigameNotes.length; i++) {
      var n = minigameNotes[i];
      if (n.scored) continue;
      ctx.globalAlpha = 0.9;
      // Word as falling text
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillStyle = COLORS.accent;
      ctx.textAlign = 'center';
      ctx.fillText(n.text, n.x, n.y);
      ctx.globalAlpha = 1;
    }

    // Input display
    ctx.fillStyle = 'rgba(12,13,18,0.85)';
    ctx.fillRect(z.x + z.w / 2 - 80, z.y + z.h - 40, 160, 24);
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 1;
    ctx.strokeRect(z.x + z.w / 2 - 80, z.y + z.h - 40, 160, 24);
    ctx.font = '13px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.accent;
    ctx.textAlign = 'center';
    ctx.fillText(minigameInput + '▌', z.x + z.w / 2, z.y + z.h - 23);
  }

  // ── SCORE ─────────────────────────────────────────────────
  function renderScore() {
    if (!minigameActive && totalScore === 0) return;
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.accent;
    ctx.textAlign = 'right';
    ctx.fillText('SCORE: ' + totalScore, W - 12, 20);
    if (minigameActive) {
      ctx.fillStyle = COLORS.muted;
      ctx.fillText('HIT: ' + minigameHits + '  MISS: ' + minigameMisses, W - 12, 34);
    }
  }

  // ── ZONE LABELS ───────────────────────────────────────────
  function renderZoneLabels() {
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.textAlign = 'left';
    ctx.fillText('SCAN', zones.scan.x + 8, zones.scan.y + 14);
    ctx.fillText('TRANSLATE', zones.translate.x + 8, zones.translate.y + 14);
    ctx.fillText('QA', zones.qa.x + 8, zones.qa.y + 14);
    ctx.fillText('SAVE', zones.save.x + 8, zones.save.y + 14);
  }

  // ═══════════════════════════════════════════════════════════
  // SOUND (Web Audio API — Pentatonik)
  // ═══════════════════════════════════════════════════════════
  function ensureAudio() {
    if (audioCtx) return;
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      soundEnabled = false;
    }
  }

  function playTone(freq, duration, type, volume) {
    if (!soundEnabled || !audioCtx) return;
    try {
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(volume || 0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (duration || 0.2));
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + (duration || 0.2));
    } catch (e) {}
  }

  function freqFromStringLength(text) {
    // Map string length to pentatonic scale index
    var len = (text || '').length;
    var idx = Math.min(PENTA.length - 1, Math.floor(len / 4));
    return PENTA[idx];
  }

  function playNote(note) {
    ensureAudio();
    var freq = freqFromStringLength(note.text || note.source);
    // Translate zone = pluck (triangle, short)
    playTone(freq, 0.15, 'triangle', 0.06);
  }

  function playQA(passed) {
    ensureAudio();
    if (passed) {
      // QA pass = low-pass damped (sine, medium)
      playTone(PENTA[2], 0.2, 'sine', 0.05);
    } else {
      // QA fail = descending dissonance
      playTone(PENTA[0], 0.3, 'sawtooth', 0.04);
      setTimeout(function() { playTone(PENTA[0] * 0.9, 0.2, 'sawtooth', 0.03); }, 100);
    }
  }

  function playSave() {
    ensureAudio();
    // Save = dry/hard (square, short)
    playTone(PENTA[4], 0.08, 'square', 0.04);
  }

  function playMiss() {
    ensureAudio();
    // Miss = descending dissonance (outside scale)
    playTone(PENTA[0] * 0.85, 0.25, 'sawtooth', 0.03);
  }

  function playMinigameHit() {
    ensureAudio();
    // Minigame hit = bright pluck
    var idx = Math.floor(Math.random() * PENTA.length);
    playTone(PENTA[idx], 0.12, 'triangle', 0.07);
  }

  // Garbage reject = descending dissonance (outside scale)
  function playGarbageReject() {
    ensureAudio();
    playTone(PENTA[0] * 0.7, 0.4, 'sawtooth', 0.05);
    setTimeout(function() { playTone(PENTA[0] * 0.6, 0.3, 'sawtooth', 0.04); }, 150);
  }

  // ═══════════════════════════════════════════════════════════
  // LEADERBOARD (localStorage)
  // ═══════════════════════════════════════════════════════════
  function loadLeaderboard() {
    try {
      var data = localStorage.getItem(LB_KEY);
      if (data) leaderboard = JSON.parse(data);
    } catch (e) { leaderboard = []; }
  }

  function saveLeaderboard() {
    try {
      localStorage.setItem(LB_KEY, JSON.stringify(leaderboard));
    } catch (e) {}
  }

  function getLeaderboard() {
    return leaderboard.slice(0, 10);
  }

  // ═══════════════════════════════════════════════════════════
  // INTERACTION (hover, click)
  // ═══════════════════════════════════════════════════════════
  var hoveredNote = null;

  function onCanvasHover(e) {
    var rect = canvas.getBoundingClientRect();
    var mx = e.clientX - rect.left;
    var my = e.clientY - rect.top;
    hoveredNote = null;
    canvas.style.cursor = 'default';
    for (var i = 0; i < notes.length; i++) {
      var n = notes[i];
      if (n.phase !== 'falling') continue;
      if (Math.abs(mx - n.x - n.w/2) < 12 && Math.abs(my - n.y - n.h/2) < 12) {
        hoveredNote = n;
        canvas.style.cursor = 'pointer';
        break;
      }
    }
  }

  function onCanvasClick(e) {
    ensureAudio(); // Unlock audio on first interaction
  }

  // ═══════════════════════════════════════════════════════════
  // SSE EVENT HANDLERS
  // ═══════════════════════════════════════════════════════════
  function handleSSE(data) {
    switch (data.type) {
    case 'batch_sent':
      activeBatchId = data.batchId;
      for (var i = 0; i < (data.itemCount || 3); i++) {
        spawnNote({
          source: 'item-' + i,
          target: '',
          batchId: data.batchId,
          provider: data.provider
        });
      }
      spawnScanBlip();
      break;

    case 'batch_received':
      // Mark notes from this batch as received
      for (var j = 0; j < notes.length; j++) {
        if (notes[j].batchId === data.batchId && notes[j].phase === 'hit') {
          notes[j].color = COLORS.success;
        }
      }
      break;

    case 'batch_garbage':
      // Reverse notes from this batch
      for (var k = notes.length - 1; k >= 0; k--) {
        if (notes[k].batchId === data.batchId) {
          notes[k].vy = -Math.abs(notes[k].vy) * 0.5;
          notes[k].color = COLORS.danger;
        }
      }
      playGarbageReject();
      break;

    case 'item':
      if (data.phase === 'scan') {
        spawnScanBlip();
      } else if (data.phase === 'qa') {
        addQAItem(data, data.status !== 'fail');
      } else if (data.phase === 'save') {
        addSaveBlock(data);
      }
      break;

    case 'item_saved':
      addSaveBlock(data);
      break;

    case 'status':
      if (data.stats) {
        var wasRunning = isRunActive;
        isRunActive = !!data.stats.isRunning;
        if (isRunActive && !wasRunning) {
          startMinigame();
        } else if (!isRunActive && wasRunning) {
          stopMinigame();
        }
      }
      break;
    }
  }

  // ═══════════════════════════════════════════════════════════
  // PUBLIC API
  // ═══════════════════════════════════════════════════════════
  return {
    init: init,
    handleSSE: handleSSE,
    startMinigame: startMinigame,
    stopMinigame: stopMinigame,
    getLeaderboard: getLeaderboard,
    getScore: function() { return totalScore; },
    resize: resize,
    toggleSound: function() {
      soundEnabled = !soundEnabled;
      return soundEnabled;
    }
  };
})();
