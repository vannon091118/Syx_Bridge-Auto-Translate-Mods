
(function() {
  var tStart = (window.performance && performance.now) ? performance.now() : Date.now();
  var dismissed = false;
  var backendReady = false;
  // ── Intro Audio: Quest_Complete.mp3 for boot, dynamically created if absent ──
  var introAudio = document.getElementById('intro-audio');
  if (!introAudio) {
    introAudio = document.createElement('audio');
    introAudio.id = 'intro-audio';
    introAudio.src = '/audio/Quest_Complete.mp3';
    introAudio.preload = 'auto';
    document.body.appendChild(introAudio);
  }
  if (introAudio) {
    introAudio.volume = 0.5;
    introAudio.play().catch(function() {});
  }

  function tryDismiss() {
    if (dismissed || !backendReady) return;
    var elapsed = ((window.performance && performance.now) ? performance.now() : Date.now()) - tStart;
    if (elapsed < 6200) {
      setTimeout(tryDismiss, 6200 - elapsed);
      return;
    }
    dismissed = true;
    // Stop boot audio cleanly before transitioning to mode-playlist BGM.
    // Without this, Quest_Complete (~23s) would overlap with the IDLE playlist.
    if (introAudio) { try { introAudio.pause(); introAudio.currentTime = 0; } catch(e) {} }
    var overlay = document.getElementById('init-overlay');
    if (overlay) {
      overlay.style.opacity = '0';
      setTimeout(function() { overlay.style.display = 'none'; }, 600);
    }
    if (typeof window._initApp === 'function') window._initApp();
  }

  function onBackendReady() {
    if (backendReady) return;
    backendReady = true;
    var bar = document.getElementById('init-progress-bar');
    if (bar) bar.style.width = '100%';
    tryDismiss();
  }
  // Exposed globally so ui-sse.js can hand off the init_complete event
  // Primary hook (design doc spec name) — front-end SSE/JIT ready signal
  window._onBootBackendReady = onBackendReady;
  // Backwards-compat alias (older sequencer naming)
  window._playBootSequenceOutro = onBackendReady;
  // Also expose a direct init-progress updater (used by ui-sse.js)
  window._updateBootProgress = function(pct, msg) {
    var wrap = document.getElementById('boot-progress-wrap');
    if (wrap) wrap.classList.add('boot-progress-shown');
    var bar = document.getElementById('init-progress-bar');
    if (bar && pct != null) bar.style.width = pct + '%';
    var txt = document.getElementById('init-status-text');
    if (txt && msg) txt.textContent = msg;
  };

  // ── Phase 1: letters appear via CSS (0–600ms) — already handled by nth-child delays
  // ── Phase 2: shine-sweep (400–900ms)
  setTimeout(function() {
    var w = document.getElementById('boot-title-wrap');
    if (w) {
      w.classList.add('boot-shine');
      setTimeout(function() { w.classList.remove('boot-shine'); }, 5300);
    }
  }, 400);

  // ── Phase 3: elegant style swap (900ms) — letters → white + gold border
  setTimeout(function() {
    var w = document.getElementById('boot-title-wrap');
    if (w) w.classList.add('boot-elegant');
  }, 5300);

  // ── Phase 4: byline rise (1400ms)
  setTimeout(function() {
    var b = document.getElementById('boot-byline');
    if (b) b.classList.add('boot-byline-visible');
  }, 5200);

  // ── Phase 5: progress bar visibility (1800ms) — show only if backend reports progress
  setTimeout(function() {
    var wrap = document.getElementById('boot-progress-wrap');
    if (wrap) wrap.classList.add('boot-progress-shown');
  }, 5600);

  // ── Safety fallback: 8s timeout in case init_complete never fires
  setTimeout(function() {
    if (!dismissed) {
      backendReady = true;
      tryDismiss();
    }
  }, 15000);
})();
