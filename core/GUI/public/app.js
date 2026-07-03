// =============================================================================
// app.js — GUI Bootstrap
// All domain logic is in modules/ — loaded via <script> tags in index.html.
// This file wires up the lifecycle: init, intervals, and window exports.
// =============================================================================
/* global liveStats:writable, sessionId:writable, fetchHealth:writable, fetchPreflightStatus:writable, tick:writable, loadInitialConfig:writable, searchDb:writable, loadBackups:writable, fetchRuntimeScore:writable, fetchRunEvaluation:writable, connectLogs:writable, updateBatchRecommendation:writable, triggerAction:writable, apiClient:writable */

// ── UI Language: sync dropdown to localStorage value ──────────────────
(function() {
  if (window.getUILanguage) {
    var sel = document.getElementById('ui-lang-select');
    if (sel) sel.value = window.getUILanguage();
  }
  if (window.localizeDOM) {
    window.localizeDOM();
  }
  try {
    var onboardingDone = localStorage.getItem('syxbridge-ui-lang-selected');
    if (!onboardingDone) {
      setTimeout(function() {
        var modal = document.getElementById('onboarding-modal');
        if (modal) modal.style.display = 'flex';
      }, 500);
    }
  } catch (e) {}
})();

// ── Insight Panel: restore localStorage state ──────────────────────────
(function() {
  try {
    var insightOpen = localStorage.getItem('syxbridge-insight-open');
    var appBody = document.getElementById('app-body');
    var btn = document.getElementById('insight-toggle-btn');
    if (insightOpen === 'true') {
      if (appBody) appBody.classList.remove('insight-collapsed');
      if (btn) { btn.classList.add('accent'); btn.style.borderColor = 'var(--accent-glow)'; btn.style.color = 'var(--accent)'; btn.style.background = 'var(--accent-dim)'; }
    } else {
      if (appBody) appBody.classList.add('insight-collapsed');
    }
  } catch (e) {}
})();

// ── Lifecycle: Always Active ──────────────────────────────────────────
setInterval(fetchHealth, 5000);

// Preflight DB Warning: check every 30s
setInterval(fetchPreflightStatus, 30000);

// Start main render loop
requestAnimationFrame(tick);

// Keep session alive
setInterval(function() {
  apiClient('/api/session', { body: { sessionId: sessionId } });
}, 30000);

// ── Backups: periodic refresh (initial load deferred to _initApp) ──
setInterval(loadBackups, 15000);

// ── Runtime Score: periodic refresh (initial load deferred to _initApp) ──
setInterval(fetchRuntimeScore, 120000);

// ── Run Self-Evaluation: periodic refresh (initial load deferred to _initApp) ──
setInterval(fetchRunEvaluation, 30000);

// ── Pipeline Stage Init ──────────────────────────────────────────────
(function() {
  var canvas = document.getElementById('pipeline-canvas');
  if (canvas && typeof Pipeline !== 'undefined') {
    Pipeline.init(canvas);
  }
  // Init minigame — Game tab only (Dashboard has no minigame anymore)
  var mgFullCanvas = document.getElementById('minigame-full-canvas');
  if (mgFullCanvas && typeof MiniGame !== 'undefined') {
    MiniGame.init(mgFullCanvas);
    MiniGame._loadDbStrings(); // fetch real DB translation strings for note labels
  }
  // Load game opt-out preference
  try {
    var gameOptOut = localStorage.getItem('syxbridge-game-optout');
    if (gameOptOut === 'true' && typeof MiniGame !== 'undefined') {
      MiniGame.setDisabled(true);
    }
  } catch (e) {}
  // Load leaderboard
  if (typeof Leaderboard !== 'undefined') {
    Leaderboard.load(function(entries) {
      var container = document.getElementById('pipeline-leaderboard-overlay');
      if (container) Leaderboard.renderOverlay(container);
    });
  }
})();

// ── Sound toggle (user opt-in) ────────────────────────────────────────
window.toggleSound = function() {
  if (typeof AudioEngine === 'undefined') return;
  if (AudioEngine.isEnabled()) {
    AudioEngine.disable();
    var btn = document.getElementById('sound-toggle-btn');
    if (btn) { btn.classList.remove('accent'); btn.textContent = '🔇'; }
  } else {
    var ok = AudioEngine.enable();
    if (ok) {
      btn = document.getElementById('sound-toggle-btn');
      if (btn) { btn.classList.add('accent'); btn.textContent = '🔊'; }
      // If enabling sound and already running, start runtime melody
      if (typeof liveStats !== 'undefined' && liveStats && liveStats.isRunning) {
        AudioEngine.startRuntimeMelody();
      }
    }
  }
};

// ── Jingle Preview ────────────────────────────────────────────────────
window.playPreviewJingle = function() {
  if (typeof AudioEngine === 'undefined') return;
  if (!AudioEngine.isEnabled()) AudioEngine.enable();
  if (AudioEngine.isJinglePlaying()) {
    AudioEngine.stopJingle();
    return;
  }
  var btn = document.getElementById('jingle-preview-btn');
  if (btn) { btn.textContent = '⏹ Stop Jingle'; btn.style.color = 'var(--danger)'; }
  AudioEngine.playJingle('game', function() {
    if (btn) { btn.textContent = '🎵 Preview Jingle'; btn.style.color = ''; }
  });
};

// ── Sidebar overlay toggle ────────────────────────────────────────────
window.toggleSidebarOverlay = function() {
  var overlay = document.getElementById('sidebar-overlay');
  if (!overlay) return;
  var isOpen = overlay.classList.toggle('open');
  // Mirror state on header toggle button
  var btn = document.getElementById('sidebar-toggle-btn');
  if (btn) {
    if (isOpen) {
      btn.classList.add('accent');
      btn.style.borderColor = 'var(--accent-glow)';
      btn.style.color = 'var(--accent)';
      btn.style.background = 'var(--accent-dim)';
    } else {
      btn.classList.remove('accent');
      btn.style.borderColor = '';
      btn.style.color = '';
      btn.style.background = '';
    }
  }
};

// ── Game Tab Controls ─────────────────────────────────────────────────
window.startGamePractice = function() {
  if (typeof MiniGame === 'undefined') return;
  ensureAudio();
  // Resize canvas now that Game tab is visible (hidden tabs have 0 dimensions)
  MiniGame.resize();
  MiniGame.startPractice();
  var btn = document.getElementById('game-start-btn');
  if (btn) { btn.textContent = '⏹ Stop'; btn.onclick = function() { stopGamePractice(); }; }
  // Reset submit button for new game
  var submitBtn = document.getElementById('game-submit-btn');
  if (submitBtn) { submitBtn.textContent = '🏆 Submit Score'; submitBtn.disabled = false; }
};
window.stopGamePractice = function() {
  if (typeof MiniGame === 'undefined') return;
  MiniGame.stopPractice();
  var btn = document.getElementById('game-start-btn');
  if (btn) { btn.textContent = '▶ Start Practice'; btn.onclick = function() { startGamePractice(); }; }
};
window.toggleGameSound = function() {
  if (typeof MiniGame === 'undefined') return;
  var enabled = !MiniGame.isSoundEnabled();
  MiniGame.setSoundEnabled(enabled);
  var btn = document.getElementById('game-sound-btn');
  if (btn) btn.textContent = enabled ? '🔊' : '🔇';
};
window.submitGameScore = function() {
  if (typeof MiniGame === 'undefined' || typeof Leaderboard === 'undefined') return;
  var score = MiniGame.getScore();
  if (!score || score.score === 0) return;
  Leaderboard.submit(score, function(result) {
    var btn = document.getElementById('game-submit-btn');
    if (btn) { btn.textContent = '✓ Submitted'; btn.disabled = true; }
    // Refresh leaderboard in dashboard
    Leaderboard.load(function(entries) {
      var container = document.getElementById('pipeline-leaderboard-overlay');
      if (container) Leaderboard.renderOverlay(container);
    });
  });
};
// Ensure AudioContext is created on user gesture
function ensureAudio() {
  if (typeof MiniGame !== 'undefined') {
    MiniGame.ensureAudio();
  }
  try { var ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.close(); } catch(e) {}
}

// ── Game Opt-Out Toggle ───────────────────────────────────────────────
window.toggleGameOptOut = function() {
  if (typeof MiniGame === 'undefined') return;
  var nowDisabled = !MiniGame.isDisabled();
  MiniGame.setDisabled(nowDisabled);
  try { localStorage.setItem('syxbridge-game-optout', nowDisabled ? 'true' : 'false'); } catch (e) {}
  var btn = document.getElementById('game-optout-btn');
  var toggle = document.getElementById('game-optout-toggle');
  if (btn) {
    // Click feedback: brief pulse
    btn.style.transform = 'scale(0.92)';
    btn.textContent = nowDisabled ? '🎮 Minigame: OFF' : '🎮 Minigame: ON';
    setTimeout(function() { btn.style.transform = ''; }, 120);
  }
  if (toggle) toggle.checked = !nowDisabled;
  // Update game tab start overlay opt-out indicator
  var optIndicator = document.getElementById('game-optout-indicator');
  if (optIndicator) optIndicator.textContent = nowDisabled ? 'Game deaktiviert (Opt-Out)' : '';
};

// ── Leaderboard submit flow ───────────────────────────────────────────
window.openLeaderboardSubmit = function() {
  if (typeof MiniGame === 'undefined' || typeof Leaderboard === 'undefined') return;
  var score = MiniGame.getScore();
  if (!score || score.score === 0) return;
  var modal = document.getElementById('leaderboard-submit-modal');
  if (modal) {
    modal.style.display = 'flex';
    modal.innerHTML = Leaderboard.renderSubmitDialog(score);
  }
};
window.closeLeaderboardSubmit = function() {
  var modal = document.getElementById('leaderboard-submit-modal');
  if (modal) modal.style.display = 'none';
};
window.submitLeaderboardScore = function() {
  if (typeof MiniGame === 'undefined' || typeof Leaderboard === 'undefined') return;
  var score = MiniGame.getScore();
  Leaderboard.submit(score, function(result) {
    closeLeaderboardSubmit();
    // Refresh leaderboard display
    Leaderboard.load(function(entries) {
      var container = document.getElementById('pipeline-leaderboard-overlay');
      if (container) Leaderboard.renderOverlay(container);
    });
  });
};

// ── Progressive Loading: check if backend init is complete ──────
function _initApp() {
  if (window._appInitialized) return;
  window._appInitialized = true;
  fetchHealth();
  searchDb('');
  loadInitialConfig();
  // connectLogs() already called when SSE was needed for init_progress.
  // Only connect if not already connected (e.g. page refresh after init).
  if (!evtSource) connectLogs();
  setTimeout(loadBackups, 2000);
  setTimeout(fetchRuntimeScore, 2000);
  setTimeout(fetchRunEvaluation, 5000);
  // Startup jingle: quiet ambient mode, very subtle
  setTimeout(function() {
    if (typeof AudioEngine !== 'undefined') {
      AudioEngine.enable();
      AudioEngine.playJingle('ambient');
    }
  }, 3000);
}
window._initApp = _initApp;

// Check if backend is already ready (e.g. page refresh after init)
fetch('/api/init-status').then(function(r) { return r.json(); }).then(function(data) {
  if (data && data.complete) {
    // Backend already ready — hide overlay and start immediately
    var overlay = document.getElementById('init-overlay');
    if (overlay) { overlay.style.display = 'none'; }
    _initApp();
  } else {
    // Backend still initializing — SSE will handle init_complete event
    connectLogs(); // Connect SSE now so we receive init_progress events
  }
}).catch(function() {
  // Server not reachable yet — retry in 1s
  setTimeout(function() {
    var overlay = document.getElementById('init-overlay');
    if (overlay) overlay.style.display = 'none';
    _initApp();
  }, 1000);
});

// ── Version Pill: hide if already seen ────────────────────────────────
(function() {
  try {
    var seen = localStorage.getItem('syxbridge-version-seen-v0.25.0-alpha');
    var dot = document.querySelector('.new-dot');
    if (seen && dot) dot.style.display = 'none';
  } catch (e) {}
})();

// ── Window Exports (for HTML onclick handlers) ───────────────────────
// (Most are set in their respective modules; these are the remaining ones)
window.toggleSettings = function() {
  var dropdown = document.getElementById('settings-dropdown');
  if (!dropdown) return;
  var isOpen = dropdown.classList.contains('open');
  // During runs: allow opening but show a warning banner (settings are read-only)
  if (liveStats && liveStats.isRunning && !isOpen) {
    // Still allow opening — user may need to see config, check model status, etc.
    // Save buttons are disabled by tick() during runs.
  }
  dropdown.classList.toggle('open');
  if (!isOpen && window.startSettingsPolling) window.startSettingsPolling();
  if (isOpen && window.stopSettingsPolling) window.stopSettingsPolling();
};

window.triggerAction = triggerAction;
window.searchDb = searchDb;
window.updateBatchRecommendation = updateBatchRecommendation;
window.openVersionHighlights = function() {
  document.getElementById('version-modal').classList.add('open');
  try { localStorage.setItem('syxbridge-version-seen-v0.25.0-alpha', 'true'); } catch (e) {}
  var dot = document.querySelector('.new-dot');
  if (dot) dot.style.display = 'none';
};
window.closeVersionHighlights = function() {
  document.getElementById('version-modal').classList.remove('open');
  try { localStorage.setItem('syxbridge-version-seen-v0.25.0-alpha', 'true'); } catch (e) {}
  var dot = document.querySelector('.new-dot');
  if (dot) dot.style.display = 'none';
};

// ESC key handler
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') {
    if (window.closeVersionHighlights) window.closeVersionHighlights();
    if (window.closeKeyModal) window.closeKeyModal();
    if (window.closeRevisionModal) window.closeRevisionModal();
  }
});
