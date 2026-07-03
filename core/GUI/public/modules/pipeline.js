/**
 * pipeline.js — SyxBridge Pipeline Stage Engine
 *
 * ACTIVE Pipeline renderer — do not duplicate.
 * This exports the global `Pipeline` object used by app.js via Pipeline.init().
 * See modules/ui-pipeline.js for an alternative/unused renderer (not loaded in index.html).
 *
 * Event-driven canvas renderer for 4 pipeline zones:
 *   SCAN → TRANSLATE → QA → SAVE
 *
 * RULES:
 *   - No frame rendered without real SSE event
 *   - No setInterval idle loop, no deco batches, no fake progress
 *   - Without active run: dark stage, one breathing dot
 *   - Each string keeps consistent trail color from spawn to save
 *
 * Architecture: Pipeline class manages zones, physics bodies, and render loop.
 * SSE events from ui-sse.js call Pipeline.handleEvent(data).
 * The render loop ONLY runs while activeParticles.length > 0.
 */

// ACTIVE Pipeline renderer — do not duplicate
'use strict';

// ─── Constants ──────────────────────────────────────────────────────────────
var ZONE = {
  SCAN:      { x: 0.00, w: 0.18, label: 'SCAN' },
  TRANSLATE: { x: 0.20, w: 0.38, label: 'TRANSLATE' },
  QA:        { x: 0.60, w: 0.18, label: 'QA' },
  SAVE:      { x: 0.80, w: 0.20, label: 'SAVE' }
};

var PENTATONIC_MIDI = [60, 63, 65, 67, 70, 72, 75, 77, 79, 84]; // C minor pentatonic octaves 3-5

var STATE = {
  IDLE: 'idle',
  SCANNING: 'scanning',
  FALLING: 'falling',
  HIT: 'hit',
  QA_WAIT: 'qa_wait',
  QA_PASS: 'qa_pass',
  QA_FAIL: 'qa_fail',
  SAVE_LOCK: 'save_lock',
  GARBAGE_REJECT: 'garbage_reject',
  DONE: 'done'
};

// ─── Pipeline Class ─────────────────────────────────────────────────────────
var Pipeline = (function() {
  var canvas = null;
  var ctx = null;
  var W = 0, H = 0;
  var isAnimating = false;
  var activeParticles = [];
  var doneParticles = []; // trail ghosts
  var scanAngle = 0;
  var scanBlips = [];
  var qaSweepX = 0;
  var saveGrid = []; // locked cells in save zone
  var breathingDot = { alpha: 0, dir: 1 };
  var soundEngine = null; // set via setSoundEngine()
  var _onScoreUpdate = null; // callback for minigame score display
  var _batchCounter = 0;
  var _maxBatches = 0;
  var _runActive = false;
  var _lastFrameTime = 0;
  var _frameId = null;
  var _dirty = false;

  // Color palette per provider (consistent trail color)
  var PROVIDER_COLORS = {
    openrouter: '#6c8cff',
    groq:       '#f59e0b',
    gemini:     '#34d399',
    nvidia:     '#76b900',
    openai:     '#10b981',
    ollama:     '#a78bfa',
    argos:      '#f87171',
    google_free:'#4285f4',
    custom_api: '#e879f9',
    puter:      '#ff6b9d'
  };
  var _colorIndex = 0;
  var _fallbackColors = ['#e09b3d','#6c8cff','#34d399','#f87171','#a78bfa','#f59e0b','#4285f4','#e879f9'];

  function getProviderColor(provider) {
    if (provider && PROVIDER_COLORS[provider]) return PROVIDER_COLORS[provider];
    var c = _fallbackColors[_colorIndex % _fallbackColors.length];
    _colorIndex++;
    return c;
  }

  // ─── Init ───────────────────────────────────────────────────────────────
  function init(canvasEl) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    drawIdleState();
  }

  function resize() {
    if (!canvas) return;
    var rect = canvas.parentElement.getBoundingClientRect();
    W = rect.width;
    H = rect.height;
    canvas.width = W * (window.devicePixelRatio || 1);
    canvas.height = H * (window.devicePixelRatio || 1);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(window.devicePixelRatio || 1, 0, 0, window.devicePixelRatio || 1, 0, 0);
    if (!isAnimating) drawIdleState();
  }

  function setSoundEngine(engine) {
    soundEngine = engine;
  }

  function setScoreCallback(fn) {
    _onScoreUpdate = fn;
  }

  // ─── Idle State ─────────────────────────────────────────────────────────
  // Per spec: "Ohne aktiven Run: dunkle Bühne, ein atmender Punkt, sonst nichts."
  // The breathing dot is rendered via CSS animation (no rAF loop).
  // We draw the static dark stage + zone labels ONCE, then stop.
  function drawIdleState() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0c0d12';
    ctx.fillRect(0, 0, W, H);
    drawZoneLabels();
    // Cluster F (req 6.6, 6.7): draw a faint dot per zone (4 dots) at center Y
    // with time-offset pulse so each zone breathes at a different cadence.
    drawIdleZonePulse(performance.now());
    // Show CSS breathing dot overlay, hide canvas idle content
    var dot = document.getElementById('pipeline-idle-dot');
    if (dot) dot.style.display = 'block';
    // NO requestAnimationFrame loop — event-only rendering
  }

  // Cluster F helper — 4-zone idle pulse (req 6.6, Property 10)
  // Strictly independent of any rendering of note strings / trails.
  function drawIdleZonePulse(now) {
    var zones = [ZONE.SCAN, ZONE.TRANSLATE, ZONE.QA, ZONE.SAVE];
    var centerY = H * 0.5;
    var colors = ['#6c8cff', '#a78bfa', '#34d399', '#e09b3d'];
    for (var i = 0; i < zones.length; i++) {
      var z = zones[i];
      var cx = (z.x + z.w / 2) * W;
      var phase = now * 0.0015 + (i * Math.PI / 2);
      var alpha = 0.18 + Math.sin(phase) * 0.12;
      ctx.beginPath();
      ctx.arc(cx, centerY, 4, 0, Math.PI * 2);
      ctx.fillStyle = colors[i];
      ctx.globalAlpha = alpha;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function drawZoneLabels() {
    ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'center';
    var zones = [ZONE.SCAN, ZONE.TRANSLATE, ZONE.QA, ZONE.SAVE];
    for (var i = 0; i < zones.length; i++) {
      var z = zones[i];
      var cx = (z.x + z.w / 2) * W;
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillText(z.label, cx, H / 2 + 30);
    }
  }

  // ─── Event Handler (called from ui-sse.js) ──────────────────────────────
  function handleEvent(data) {
    if (!data || !data.type) return;

    switch (data.type) {
    case 'status':
      if (data.stats) {
        var wasRunning = _runActive;
        _runActive = !!data.stats.isRunning;
        if (_runActive && !wasRunning) {
          onRunStart(data.stats);
        } else if (!_runActive && wasRunning) {
          onRunEnd();
        }
      }
      break;

    case 'batch_sent':
      onBatchSent(data);
      break;

    case 'batch_received':
      onBatchReceived(data);
      break;

    case 'batch_garbage':
      onBatchGarbage(data);
      break;

    case 'item':
      onItemEvent(data);
      break;

    case 'item_saved':
      onItemSaved(data);
      break;
    }
  }

  // ─── Run Lifecycle ──────────────────────────────────────────────────────
  function onRunStart(stats) {
    // Stop idle animation
    if (_frameId) { cancelAnimationFrame(_frameId); _frameId = null; }
    activeParticles = [];
    doneParticles = [];
    scanBlips = [];
    saveGrid = [];
    _batchCounter = 0;
    _maxBatches = stats.totalBatches || 0;
    _colorIndex = 0;
    startRenderLoop();
  }

  function onRunEnd() {
    _runActive = false;
    // Let remaining particles finish, then stop
    // The render loop will stop itself when activeParticles.length === 0
  }

  // ─── SSE Event Handlers ─────────────────────────────────────────────────
  function onBatchSent(data) {
    _batchCounter++;
    var color = getProviderColor(data.provider);
    var batchId = data.batchId || ('b-' + _batchCounter);
    var itemCount = data.itemCount || 1;
    var itemIds = data.itemIds || [];

    // Spawn falling notes in TRANSLATE zone for each item
    var zoneX = ZONE.TRANSLATE.x * W;
    var zoneW = ZONE.TRANSLATE.w * W;
    var cols = 6;
    var colW = zoneW / cols;

    for (var i = 0; i < Math.min(itemCount, cols); i++) {
      var col = i % cols;
      var itemSource = (data.itemIds && data.itemIds[i]) || '';
      var p = {
        id: batchId + '-' + i,
        source: itemSource,
        batchId: batchId,
        state: STATE.FALLING,
        x: zoneX + col * colW + colW / 2,
        y: -20 - (i * 30), // stagger spawn
        _spawnY: -20 - (i * 30), // Cluster F: trail start (set once at spawn)
        vy: 1.2 + (i * 0.1), // deterministic stagger
        targetY: H * 0.85, // hit line
        color: color,
        provider: data.provider,
        model: data.model,
        target: '',
        alpha: 1,
        width: colW * 0.7,
        height: 18,
        col: col,
        batchProgress: _batchCounter / Math.max(1, _maxBatches || 10),
        createdAt: Date.now()
      };
      activeParticles.push(p);
    }

    ensureAnimating();
    if (soundEngine) soundEngine.playTranslateSpawn(color, itemCount);
  }

  function onBatchReceived(data) {
    var batchId = data.batchId;
    // Mark all particles in this batch as HIT — they transform
    for (var i = 0; i < activeParticles.length; i++) {
      var p = activeParticles[i];
      if (p.batchId === batchId && (p.state === STATE.FALLING || p.state === STATE.HIT)) {
        p.state = STATE.HIT;
        // Source+Target now visible (after hit-line)
        p.target = data.target || p.target || '✓';
        if (soundEngine) soundEngine.playQATone(p.color, p.source ? p.source.length : 10);
      }
    }
    // Move hit particles to QA zone
    setTimeout(function() {
      moveToQA(batchId);
    }, 600);
  }

  function onBatchGarbage(data) {
    var batchId = data.batchId;
    // Garbage reject: entire batch reverses direction
    for (var i = 0; i < activeParticles.length; i++) {
      var p = activeParticles[i];
      if (p.batchId === batchId) {
        p.state = STATE.GARBAGE_REJECT;
        p.vy = -2.5; // fly back up
        p.alpha = 0.7;
      }
    }
    if (soundEngine) soundEngine.playGarbageReject();
  }

  function onItemEvent(data) {
    if (data.phase === 'scan') {
      // Spawn sonar blip in SCAN zone
      var zx = ZONE.SCAN.x * W;
      var zw = ZONE.SCAN.w * W;
      scanBlips.push({
        x: zx + ((scanBlips.length * 37 + 13) % Math.floor(zw)),
        y: H * 0.3 + ((scanBlips.length * 53 + 7) % Math.floor(H * 0.4)),
        radius: 0,
        maxRadius: 15 + Math.random() * 10,
        alpha: 1,
        createdAt: Date.now()
      });
      if (soundEngine) soundEngine.playScanBlip();
    }
  }

  function onItemSaved(data) {
    // Crystallize into SAVE zone grid
    var zx = ZONE.SAVE.x * W;
    var zw = ZONE.SAVE.w * W;
    var cellW = zw / 4;
    var cellH = 22;
    var col = saveGrid.length % 4;
    var row = Math.floor(saveGrid.length / 4);

    saveGrid.push({
      x: zx + col * cellW + 4,
      y: 40 + row * (cellH + 3),
      w: cellW - 8,
      h: cellH,
      color: getProviderColor(data.provider),
      source: data.source || '',
      target: data.target || '',
      locked: true,
      createdAt: Date.now()
    });

    // Move matching particle to save
    for (var i = activeParticles.length - 1; i >= 0; i--) {
      var p = activeParticles[i];
      if (p.id === data.id || (p.source === data.source && (p.state === STATE.QA_PASS || p.state === STATE.QA_WAIT || p.state === STATE.HIT))) {
        p.state = STATE.SAVE_LOCK;
        p.targetX = zx + col * cellW + cellW / 2;
        p.targetY = 40 + row * (cellH + 3) + cellH / 2;
        break;
      }
    }

    if (soundEngine) soundEngine.playSaveLock(data.source ? data.source.length : 10);
  }

  // ─── Zone Transitions ───────────────────────────────────────────────────
  function moveToQA(batchId) {
    var qaX = ZONE.QA.x * W;
    var qaW = ZONE.QA.w * W;
    var count = 0;
    for (var i = 0; i < activeParticles.length; i++) {
      var p = activeParticles[i];
      if (p.batchId === batchId && p.state === STATE.HIT) {
        p.state = STATE.QA_WAIT;
        p.targetX = qaX + 20 + (count % 3) * (qaW / 3);
        p.targetY = 60 + Math.floor(count / 3) * 30;
        p.vy = 0;
        count++;
      }
    }
  }

  // ─── Render Loop ────────────────────────────────────────────────────────
  function startRenderLoop() {
    if (isAnimating) return;
    isAnimating = true;
    _lastFrameTime = performance.now();
    _frameId = requestAnimationFrame(renderLoop);
  }

  function renderLoop(now) {
    if (!isAnimating || !ctx) return;

    var dt = Math.min(now - _lastFrameTime, 33); // cap at ~30fps delta
    _lastFrameTime = now;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0c0d12';
    ctx.fillRect(0, 0, W, H);

    // Draw zone backgrounds
    drawZoneBackgrounds();

    // Draw SCAN zone
    drawScanZone(now, dt);

    // Draw TRANSLATE zone (hit line, falling notes)
    drawTranslateZone(now, dt);

    // Draw QA zone (sweep beam, waiting items)
    drawQAZone(now, dt);

    // Draw SAVE zone (grid, crystallizing blocks)
    drawSaveZone(now, dt);

    // Update physics
    updatePhysics(dt);

    // Draw done particle trails
    drawTrails();

    // Draw active particles
    drawParticles(now);

    // Cleanup
    cleanupParticles();

    // Zone separator lines
    drawZoneSeparators();

    // Zone labels
    drawZoneLabelsActive();

    // Continue or stop
    if (activeParticles.length === 0 && !_runActive) {
      isAnimating = false;
      drawIdleState();
      return;
    }

    _frameId = requestAnimationFrame(renderLoop);
  }

  function ensureAnimating() {
    if (!isAnimating) startRenderLoop();
  }

  // ─── Zone Drawing ───────────────────────────────────────────────────────
  function drawZoneBackgrounds() {
    var zones = [ZONE.SCAN, ZONE.TRANSLATE, ZONE.QA, ZONE.SAVE];
    var bgColors = [
      'rgba(10,15,30,0.4)',   // SCAN: deep blue tint
      'rgba(15,10,25,0.3)',   // TRANSLATE: purple tint
      'rgba(10,20,15,0.3)',   // QA: green tint
      'rgba(20,15,10,0.3)'    // SAVE: warm tint
    ];
    for (var i = 0; i < zones.length; i++) {
      var z = zones[i];
      ctx.fillStyle = bgColors[i];
      ctx.fillRect(z.x * W, 0, z.w * W, H);
    }
  }

  function drawZoneSeparators() {
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    var zones = [ZONE.SCAN, ZONE.TRANSLATE, ZONE.QA, ZONE.SAVE];
    for (var i = 1; i < zones.length; i++) {
      var x = zones[i].x * W;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
  }

  function drawZoneLabelsActive() {
    ctx.font = '600 9px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.letterSpacing = '1px';
    var zones = [ZONE.SCAN, ZONE.TRANSLATE, ZONE.QA, ZONE.SAVE];
    for (var i = 0; i < zones.length; i++) {
      var z = zones[i];
      var cx = (z.x + z.w / 2) * W;
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillText(z.label, cx, 18);
    }
  }

  // ─── SCAN Zone ──────────────────────────────────────────────────────────
  function drawScanZone(now, dt) {
    var zx = ZONE.SCAN.x * W;
    var zw = ZONE.SCAN.w * W;
    var cx = zx + zw / 2;
    var cy = H / 2;

    // Coordinate grid
    ctx.strokeStyle = 'rgba(108,140,255,0.04)';
    ctx.lineWidth = 0.5;
    for (var gx = zx; gx < zx + zw; gx += 20) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    }
    for (var gy = 0; gy < H; gy += 20) {
      ctx.beginPath(); ctx.moveTo(zx, gy); ctx.lineTo(zx + zw, gy); ctx.stroke();
    }

    // Radar sweep line
    scanAngle += 0.02;
    if (scanAngle > Math.PI * 2) scanAngle -= Math.PI * 2;
    var sweepLen = Math.min(zw, H) * 0.4;
    ctx.strokeStyle = 'rgba(108,140,255,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(scanAngle) * sweepLen, cy + Math.sin(scanAngle) * sweepLen);
    ctx.stroke();

    // Sweep trail (fading arc)
    ctx.strokeStyle = 'rgba(108,140,255,0.08)';
    ctx.lineWidth = sweepLen;
    ctx.beginPath();
    ctx.arc(cx, cy, sweepLen / 2, scanAngle - 0.5, scanAngle, false);
    ctx.stroke();

    // Sonar blips
    for (var i = scanBlips.length - 1; i >= 0; i--) {
      var b = scanBlips[i];
      var age = now - b.createdAt;
      b.radius = (age / 800) * b.maxRadius;
      b.alpha = Math.max(0, 1 - age / 1200);

      if (b.alpha <= 0) { scanBlips.splice(i, 1); continue; }

      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(108,140,255,' + b.alpha + ')';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Center dot
      ctx.beginPath();
      ctx.arc(b.x, b.y, 2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(108,140,255,' + b.alpha + ')';
      ctx.fill();
    }
  }

  // ─── TRANSLATE Zone ─────────────────────────────────────────────────────
  function drawTranslateZone(now, dt) {
    var zx = ZONE.TRANSLATE.x * W;
    var zw = ZONE.TRANSLATE.w * W;

    // Hit line (horizontal)
    var hitY = H * 0.85;
    ctx.strokeStyle = 'rgba(224,155,61,0.3)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(zx, hitY);
    ctx.lineTo(zx + zw, hitY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Hit line label
    ctx.font = '9px JetBrains Mono, monospace';
    ctx.fillStyle = 'rgba(224,155,61,0.2)';
    ctx.textAlign = 'right';
    ctx.fillText('HIT LINE', zx + zw - 8, hitY - 4);

    // 3x2 grid column guides (faint)
    var cols = 6;
    var colW = zw / cols;
    ctx.strokeStyle = 'rgba(255,255,255,0.02)';
    ctx.lineWidth = 0.5;
    for (var c = 1; c < cols; c++) {
      ctx.beginPath();
      ctx.moveTo(zx + c * colW, 20);
      ctx.lineTo(zx + c * colW, hitY);
      ctx.stroke();
    }
  }

  // ─── QA Zone ────────────────────────────────────────────────────────────
  function drawQAZone(now, dt) {
    var zx = ZONE.QA.x * W;
    var zw = ZONE.QA.w * W;

    // Sweep beam (periodic horizontal line)
    qaSweepX += 0.8;
    if (qaSweepX > zw) qaSweepX = 0;

    ctx.strokeStyle = 'rgba(52,211,153,0.15)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(zx + qaSweepX, 30);
    ctx.lineTo(zx + qaSweepX, H - 30);
    ctx.stroke();

    // Sweep glow
    var grad = ctx.createLinearGradient(zx + qaSweepX - 20, 0, zx + qaSweepX + 20, 0);
    grad.addColorStop(0, 'rgba(52,211,153,0)');
    grad.addColorStop(0.5, 'rgba(52,211,153,0.05)');
    grad.addColorStop(1, 'rgba(52,211,153,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(zx + qaSweepX - 20, 30, 40, H - 60);

    // Quarantine area (bottom of QA zone)
    ctx.fillStyle = 'rgba(248,113,113,0.03)';
    ctx.fillRect(zx + 4, H * 0.75, zw - 8, H * 0.2);
    ctx.font = '8px Inter, sans-serif';
    ctx.fillStyle = 'rgba(248,113,113,0.15)';
    ctx.textAlign = 'center';
    ctx.fillText('QUARANTÄNE', zx + zw / 2, H * 0.75 + 14);
  }

  // ─── SAVE Zone ──────────────────────────────────────────────────────────
  function drawSaveZone(now, dt) {
    // Draw locked grid cells
    for (var i = 0; i < saveGrid.length; i++) {
      var cell = saveGrid[i];
      var age = now - cell.createdAt;
      var scale = age < 300 ? 0.5 + (age / 300) * 0.5 : 1; // crystallization pop-in

      ctx.save();
      ctx.translate(cell.x + cell.w / 2, cell.y + cell.h / 2);
      ctx.scale(scale, scale);
      ctx.translate(-(cell.x + cell.w / 2), -(cell.y + cell.h / 2));

      // Cell background
      ctx.fillStyle = hexToRgba(cell.color, 0.15);
      ctx.strokeStyle = hexToRgba(cell.color, 0.4);
      ctx.lineWidth = 1;
      roundRect(ctx, cell.x, cell.y, cell.w, cell.h, 3);
      ctx.fill();
      ctx.stroke();

      // Cell text (truncated source)
      if (cell.source) {
        ctx.font = '9px JetBrains Mono, monospace';
        ctx.fillStyle = hexToRgba(cell.color, 0.8);
        ctx.textAlign = 'left';
        ctx.fillText(truncate(cell.source, 12), cell.x + 4, cell.y + cell.h / 2 + 3);
      }

      ctx.restore();
    }
  }

  // ─── Physics ────────────────────────────────────────────────────────────
  function updatePhysics(dt) {
    var factor = dt / 16; // normalize to 60fps

    for (var i = 0; i < activeParticles.length; i++) {
      var p = activeParticles[i];

      switch (p.state) {
      case STATE.FALLING:
        p.y += p.vy * factor;
        // Keep falling through — don't stall at hit line
        // Transform happens while still moving (batch_received changes state)
        break;

      case STATE.HIT:
        // Continue falling slowly while waiting for batch_received
        p.y += 0.3 * factor;
        break;

      case STATE.QA_WAIT:
        // Ease toward QA position
        if (p.targetX !== undefined) {
          p.x += (p.targetX - p.x) * 0.05 * factor;
          p.y += (p.targetY - p.y) * 0.05 * factor;
        }
        // Auto-transition to QA_PASS after settling (2s dwell time)
        if (!p._qaWaitStart) p._qaWaitStart = Date.now();
        if (Date.now() - p._qaWaitStart > 2000) {
          p.state = STATE.QA_PASS;
        }
        break;

      case STATE.QA_PASS:
        // Slide right toward SAVE zone
        p.x += 2 * factor;
        if (p.x > ZONE.SAVE.x * W) {
          p.state = STATE.SAVE_LOCK;
        }
        break;

      case STATE.QA_FAIL:
        // Fall into quarantine
        p.y += 1.5 * factor;
        p.alpha -= 0.01 * factor;
        if (p.alpha <= 0) p.state = STATE.DONE;
        break;

      case STATE.SAVE_LOCK:
        // Ease toward save grid cell
        if (p.targetX !== undefined) {
          p.x += (p.targetX - p.x) * 0.08 * factor;
          p.y += (p.targetY - p.y) * 0.08 * factor;
          var dist = Math.abs(p.x - p.targetX) + Math.abs(p.y - p.targetY);
          if (dist < 2) {
            p.state = STATE.DONE;
            doneParticles.push({ x: p.x, y: p.y, color: p.color, alpha: 0.3, createdAt: Date.now() });
          }
        } else {
          p.state = STATE.DONE;
        }
        break;

      case STATE.GARBAGE_REJECT:
        p.y += p.vy * factor;
        p.alpha -= 0.015 * factor;
        if (p.alpha <= 0 || p.y < -30) p.state = STATE.DONE;
        break;
      }
    }
  }

  // ─── Drawing ────────────────────────────────────────────────────────────
  function drawParticles(now) {
    for (var i = 0; i < activeParticles.length; i++) {
      var p = activeParticles[i];
      if (p.state === STATE.DONE) continue;
      if (p.alpha <= 0) continue;

      // Cluster F (Canvas Context State Invariant — Property 9):
      // Save ctx state before any shadowBlur / globalAlpha mutation, restore after.
      ctx.save();

      // Color-trail line (req 6.5): thin gradient from spawn-Y to current Y
      if (p.state === STATE.FALLING && p._spawnY != null && p._spawnY < p.y - 4) {
        var grad = ctx.createLinearGradient(p.x, p._spawnY, p.x, p.y);
        grad.addColorStop(0, hexToRgba(p.color, 0));
        grad.addColorStop(1, hexToRgba(p.color, 0.18));
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x, p._spawnY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }

      ctx.globalAlpha = p.alpha;

      // Glow
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;

      // Body
      ctx.fillStyle = p.color;
      roundRect(ctx, p.x - p.width / 2, p.y - p.height / 2, p.width, p.height, 4);
      ctx.fill();

      ctx.shadowBlur = 0;

      // Source text (before hit-line)
      if (p.state === STATE.FALLING && p.source) {
        ctx.font = '9px JetBrains Mono, monospace';
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.textAlign = 'center';
        ctx.fillText(truncate(p.source, 15), p.x, p.y + 3);
      }

      // Source+Target text (after hit-line)
      if ((p.state === STATE.HIT || p.state === STATE.QA_WAIT || p.state === STATE.QA_PASS) && p.source) {
        ctx.font = '8px JetBrains Mono, monospace';
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.textAlign = 'left';
        ctx.fillText(truncate(p.source, 10), p.x - p.width / 2 + 2, p.y - 2);
        if (p.target) {
          ctx.fillStyle = hexToRgba(p.color, 0.9);
          ctx.fillText(truncate(p.target, 10), p.x - p.width / 2 + 2, p.y + 10);
        }
      }

      ctx.restore();
    }
  }

  function drawTrails() {
    var now = Date.now();
    for (var i = doneParticles.length - 1; i >= 0; i--) {
      var t = doneParticles[i];
      var age = now - t.createdAt;
      t.alpha = Math.max(0, 0.3 - age / 5000);
      if (t.alpha <= 0) { doneParticles.splice(i, 1); continue; }
      ctx.fillStyle = hexToRgba(t.color, t.alpha);
      ctx.fillRect(t.x - 2, t.y - 2, 4, 4);
    }
  }

  // ─── Cleanup ────────────────────────────────────────────────────────────
  function cleanupParticles() {
    for (var i = activeParticles.length - 1; i >= 0; i--) {
      if (activeParticles[i].state === STATE.DONE) {
        activeParticles.splice(i, 1);
      }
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
    if (!hex || hex.charAt(0) !== '#') return 'rgba(255,255,255,' + alpha + ')';
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function truncate(str, len) {
    if (!str) return '';
    return str.length > len ? str.slice(0, len) + '…' : str;
  }



  // ─── Public API ─────────────────────────────────────────────────────────
  return {
    init: init,
    handleEvent: handleEvent,
    setSoundEngine: setSoundEngine,
    setScoreCallback: setScoreCallback,
    resize: resize,
    ZONE: ZONE,
    STATE: STATE,
    getActiveParticles: function() { return activeParticles; },
    isRunning: function() { return _runActive; },
    getBatchProgress: function() { return _batchCounter / Math.max(1, _maxBatches || 1); }
  };
})();

if (typeof window !== 'undefined') {
  window.Pipeline = Pipeline;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Pipeline;
}
