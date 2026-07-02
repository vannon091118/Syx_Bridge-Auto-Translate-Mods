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
fetchHealth();

// Preflight DB Warning: check every 30s
setInterval(fetchPreflightStatus, 30000);
fetchPreflightStatus();

// Start main render loop
requestAnimationFrame(tick);

// Load config + initial DB data
loadInitialConfig();
searchDb('');

// Keep session alive
setInterval(function() {
  apiClient('/api/session', { body: { sessionId: sessionId } });
}, 30000);

// ── Backups: deferred load ───────────────────────────────────────────
setTimeout(function() {
  loadBackups();
  setInterval(loadBackups, 15000);
}, 2000);

// ── Runtime Score: initial + interval ────────────────────────────────
setTimeout(fetchRuntimeScore, 2000);
setInterval(fetchRuntimeScore, 120000);

// ── Run Self-Evaluation ──────────────────────────────────────────────
setTimeout(fetchRunEvaluation, 5000);
setInterval(fetchRunEvaluation, 30000);

// ── SSE Connection ───────────────────────────────────────────────────
connectLogs();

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
  if (liveStats && liveStats.isRunning) {
    alert((window.t || function(k){return k;})('alerts.settingsLockedDuringRun'));
    return;
  }
  var dropdown = document.getElementById('settings-dropdown');
  var isOpen = dropdown.classList.contains('open');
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
