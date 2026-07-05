
(function() {
  var tStart = (window.performance && performance.now) ? performance.now() : Date.now();
  var dismissed = false;
  var backendReady = false;

  function tryDismiss() {
    if (dismissed || !backendReady) return;
    var elapsed = ((window.performance && performance.now) ? performance.now() : Date.now()) - tStart;
    if (elapsed < 2200) {
      setTimeout(tryDismiss, 2200 - elapsed);
      return;
    }
    dismissed = true;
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
      setTimeout(function() { w.classList.remove('boot-shine'); }, 1800);
    }
  }, 400);

  // ── Phase 3: elegant style swap (900ms) — letters → white + gold border
  setTimeout(function() {
    var w = document.getElementById('boot-title-wrap');
    if (w) w.classList.add('boot-elegant');
  }, 1800);

  // ── Phase 4: byline rise (1400ms)
  setTimeout(function() {
    var b = document.getElementById('boot-byline');
    if (b) b.classList.add('boot-byline-visible');
  }, 1700);

  // ── Phase 5: progress bar visibility (1800ms) — show only if backend reports progress
  setTimeout(function() {
    var wrap = document.getElementById('boot-progress-wrap');
    if (wrap) wrap.classList.add('boot-progress-shown');
  }, 1900);

  // ── Safety fallback: 8s timeout in case init_complete never fires
  setTimeout(function() {
    if (!dismissed) {
      backendReady = true;
      tryDismiss();
    }
  }, 10000);
})();
