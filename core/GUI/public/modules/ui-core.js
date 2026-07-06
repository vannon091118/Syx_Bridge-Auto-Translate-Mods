// =============================================================================
// MODULE: ui-core.js — Main render loop, pipeline, provider stats, health, actions
// Depends on: state.js
// =============================================================================
 
/* global frameCount:writable, lastFrameTime:writable, _fps:writable, uiPhase:writable, liveStats:writable, uiModName:writable, statScanned:writable, statCached:writable, statTranslated:writable, statFailed:writable, uiProgress:writable, displayPercent:writable, lastTickTarget:writable, dbSamplesContainer:writable, lastSampleRotation:writable, lastRunningState:writable, statusTimeout:writable, providerStats:writable, apiProviderStatus:writable, currentConfig:writable, stages:writable, connectors:writable, dotArgos:writable, dotOllama:writable, logContainer:writable, _streamViewIsLLM:writable, tickDomCache:writable, _providerMetricsCache:writable, _providerMetricsInterval:writable */
/* exported tick, setBackgroundState, updatePipeline, renderProviderStats, fetchProviderStatus, triggerAction, fetchHealth, toggleStreamView, updateSyncButtonLabel, fetchProviderMetricsDashboard */

// Status-owner persist window — #bridge-status-badge owns success/error display (GUI Phase 0.3)
var _badgePersistState = null;
var _lastProviderStatsHash = '';
var _lastNeonOpacity = null;
var _lastNeonRunning = null;
var _lastSollIstUpdate = 0;

// i18n contract: idle → sidebar.fullAutoSync, running → sidebar.stopBtn (no data-i18n on #btn-sync)
function updateSyncButtonLabel() {
  var runBtn = tickDomCache.runBtn;
  if (runBtn) {
    var tk = (window.t || function(k) { return k; });
    var labelKey = liveStats.isRunning ? 'sidebar.stopBtn' : 'sidebar.fullAutoSync';
    runBtn.textContent = tk(labelKey);
    runBtn.className = liveStats.isRunning ? 'btn-primary stop-btn is-running' : 'btn-primary';
  }
  // Also update header SYNC button — it lives outside sidebar and needs its own update cycle
  updateHdrSyncBtn();
}

// ── Header SYNC Button (always-visible primary CTA) ───────────────────
// Must be called from BOTH tick() (continuous state polling) and switchTab() (tab init).
// Extracted because the old code only ran in switchTab(), missing SSE-driven state changes.
var _lastHdrRunning = null;
function updateHdrSyncBtn() {
  var btn = document.getElementById('hdr-sync-btn');
  if (!btn) return;
  var running = !!(liveStats && liveStats.isRunning);
  // Only update DOM when state actually changes — avoids thrashing on every tick frame
  if (running === _lastHdrRunning && _lastHdrRunning !== null) return;
  _lastHdrRunning = running;
  btn.textContent = running ? '\u23F9 STOP' : '\u25BA SYNC';
  btn.onclick = running
    ? function(){ triggerAction('stop'); }
    : function(){ triggerAction('sync'); };
  btn.classList.toggle('stop-mode', !!running);
}
// Reset cache on tab switch so state is always re-applied
window._resetHdrBtnCache = function() { _lastHdrRunning = null; };

function tick(now) {
  frameCount++;
  var delta = now - lastFrameTime;
  if (delta >= 1000) {
    _fps = Math.round((frameCount * 1000) / delta);
    frameCount = 0;
    lastFrameTime = now;
  }

  // Absolute Value Updates (Every Tick)
  if (uiPhase) uiPhase.textContent = liveStats.activePhase || 'Idle';
  if (uiModName) uiModName.textContent = liveStats.currentMod || '-';
  if (statScanned) statScanned.textContent = liveStats.filesScanned || 0;
  if (statCached) statCached.textContent = liveStats.cacheHits || 0;
  if (statTranslated) statTranslated.textContent = liveStats.newTranslations || 0;
  if (statFailed) statFailed.textContent = liveStats.qaFailures || 0;
    
  if (tickDomCache.threads) tickDomCache.threads.textContent = liveStats.activeThreads || 0;

  if (liveStats.sysLoad && tickDomCache.sysLoad) {
    tickDomCache.sysLoad.textContent = 'CPU: ' + liveStats.sysLoad.cpu + '% | RAM: ' + liveStats.sysLoad.ram + '%';
  }

  // ── Dashboard Hero Card Mirror (pipeline metrics) ─────────────────
  var dashPhase = document.getElementById('dash-pipeline-phase');
  if (dashPhase) dashPhase.textContent = liveStats.isRunning ? (liveStats.activePhase || 'RUNNING').toUpperCase() : 'IDLE';
  var dashMod = document.getElementById('dash-pipeline-mod');
  if (dashMod) dashMod.textContent = liveStats.currentMod || '-';
  var dashScanned = document.getElementById('dash-pipeline-scanned');
  if (dashScanned) dashScanned.textContent = liveStats.filesScanned || 0;
  var dashPassed = document.getElementById('dash-pipeline-passed');
  if (dashPassed) dashPassed.textContent = liveStats.newTranslations || 0;
  var dashFailed = document.getElementById('dash-pipeline-failed');
  if (dashFailed) dashFailed.textContent = liveStats.qaFailures || 0;
  // System load dashboard mirror
  if (liveStats.sysLoad) {
    var dashSysLoad = document.getElementById('dash-sys-load');
    if (dashSysLoad) dashSysLoad.textContent = 'CPU ' + liveStats.sysLoad.cpu + '% / RAM ' + liveStats.sysLoad.ram + '%';
  }

  // Status Badge — #bridge-status-badge owned by setBackgroundState during persist; tick only updates idle/running
  var badge = tickDomCache.badge;
  if (badge && !_badgePersistState) {
    var tk = (window.t || function(k) { return k; });
    if (liveStats.isRunning) {
      badge.textContent = tk('health.running');
      badge.className = 'status-badge active';
    } else {
      badge.textContent = tk('health.idle');
      badge.className = 'status-badge';
    }
  }
  updateSyncButtonLabel();

  // SOLL/IST Indikator (every 5 seconds via throttled tick)
  if (now - _lastSollIstUpdate > 5000) {
    if (typeof renderSollIst === 'function') renderSollIst();
    _lastSollIstUpdate = now;
  }

  // SubPhase indicator
  var subPhaseEl = tickDomCache.subPhase;
  if (subPhaseEl) {
    if (liveStats.isRunning && liveStats.subPhase) {
      tk = (window.t || function(k){return k;});
      var phaseLabels = {
        caching: tk('phaseLabels.caching'),
        native: tk('phaseLabels.native'),
        translating: liveStats.totalBatches > 0
          ? 'LLM Batch ' + liveStats.batchN + '/' + liveStats.totalBatches + '...'
          : tk('phaseLabels.translating'),
        polishing: tk('phaseLabels.polishing'),
        writing: tk('phaseLabels.writing')
      };
      subPhaseEl.textContent = phaseLabels[liveStats.subPhase] || '';
      subPhaseEl.style.display = 'block';
    } else {
      subPhaseEl.textContent = '';
      subPhaseEl.style.display = 'none';
    }
  }

  // Input lock — only disable save/submit buttons during runs, not all inputs
  // Users need to SEE their config during runs (read-only), just can't change it
  if (!tickDomCache.settingsInputs) {
    tickDomCache.settingsInputs = document.querySelectorAll('#settings-dropdown input, #settings-dropdown select, #settings-dropdown button');
  }
  tickDomCache.settingsInputs.forEach(function(el) {
    // Only lock the save/apply buttons, not informational selects/inputs
    var isSaveBtn = el.onclick && el.onclick.toString().indexOf('saveConfig') !== -1;
    var isApplyBtn = el.classList.contains('btn-primary') && el.textContent.indexOf('SPEICHERN') !== -1;
    if (isSaveBtn || isApplyBtn) {
      el.disabled = liveStats.isRunning;
      el.style.opacity = liveStats.isRunning ? '0.4' : '1';
    }
  });

  // Heartbeat staleness
  var heartbeatAge = liveStats.lastHeartbeat ? (performance.now() - liveStats.lastHeartbeat) : 0;
  if (liveStats.isRunning && heartbeatAge > 8000) {
    if (subPhaseEl) {
      subPhaseEl.textContent = (window.t || function(k){return k;})('phaseLabels.waitingBackend');
      subPhaseEl.style.color = 'var(--danger)';
    }
  } else if (subPhaseEl) {
    subPhaseEl.style.color = '';
  }

  // Progress bar with smoothing
  if (uiProgress) {
    var total = liveStats.totalFiles || 1;
    var current = liveStats.filesScanned || 0;
    var targetPercent = Math.min(100, (current / total) * 100);
    
    if (liveStats.isRunning) {
      if (Math.abs(displayPercent - targetPercent) > 0.5) {
        displayPercent += (targetPercent - displayPercent) * 0.12;
      } else {
        displayPercent = targetPercent;
      }
    } else {
      displayPercent = targetPercent;
    }
    lastTickTarget = targetPercent;
    
    uiProgress.style.width = displayPercent + '%';
        
    var progressText = tickDomCache.progressText;
    if (progressText) {
      if (!liveStats.isRunning && current === 0) {
        progressText.textContent = (window.t || function(k){return k;})('health.ready');
      } else {
        progressText.textContent = Math.round(displayPercent) + '% (' + current + ' / ' + (liveStats.totalFiles || 0) + ')';
      }
    }

    if (!liveStats.isRunning) {
      uiProgress.style.backgroundImage = 'none';
      if (uiProgress.style.background !== 'var(--success)' && displayPercent < 100) {
        uiProgress.style.background = 'var(--muted)';
      }
    } else {
      uiProgress.style.backgroundImage = '';
      uiProgress.style.background = 'linear-gradient(90deg, var(--accent), #ffb961)';
    }

    var neonRect = tickDomCache.neonRect;
    if (neonRect) {
      var targetOpacity = liveStats.isRunning ? Math.max(0.2, displayPercent / 100) : 0;
      var runningChanged = _lastNeonRunning !== liveStats.isRunning;
      var opacityChanged = _lastNeonOpacity === null || Math.abs(targetOpacity - _lastNeonOpacity) > 0.05;
      if (runningChanged || opacityChanged) {
        neonRect.style.opacity = String(targetOpacity);
        _lastNeonOpacity = targetOpacity;
        _lastNeonRunning = liveStats.isRunning;
      }
    }
  }

  // Sequential Sample Rotation
  if (dbSamplesContainer && now - lastSampleRotation > 5000) {
    var samples = dbSamplesContainer.querySelectorAll('.sample-card');
    if (samples.length > 1) {
      var first = samples[0];
      first.style.opacity = '0';
      setTimeout(function() {
        dbSamplesContainer.appendChild(first);
        first.style.opacity = '1';
      }, 300);
      lastSampleRotation = now;
    }
  }

  renderProviderStats();
  updateBackgroundStatus();

  if (liveStats.isRunning || Math.abs(displayPercent - lastTickTarget) > 0.5) {
    requestAnimationFrame(tick);
  } else {
    setTimeout(tick, 250, performance.now());
  }
}

// ── Background States ─────────────────────────────────────────────────
// Status-owner: #bridge-status-badge (classes + text); body.state-* = subtle tint only
function setBackgroundState(state, duration) {
  if (statusTimeout) {
    clearTimeout(statusTimeout);
    statusTimeout = null;
  }
  document.body.classList.remove('state-running', 'state-success', 'state-error');
  if (state) {
    document.body.classList.add('state-' + state);
  }

  var badge = tickDomCache.badge;
  var tk = (window.t || function(k) { return k; });
  if (badge) {
    badge.classList.remove('active', 'state-success', 'state-error', 'blink-danger');
    if (state === 'running') {
      _badgePersistState = null;
      badge.textContent = tk('health.running');
      badge.classList.add('active');
    } else if (state === 'success') {
      _badgePersistState = 'success';
      badge.textContent = tk('health.success') || 'OK';
      badge.classList.add('state-success');
    } else if (state === 'error') {
      _badgePersistState = 'error';
      badge.textContent = tk('health.error') || 'ERROR';
      badge.classList.add('state-error', 'blink-danger');
    } else {
      _badgePersistState = null;
      badge.textContent = tk('health.idle');
    }
  }

  if (duration) {
    var persistState = state;
    statusTimeout = setTimeout(function() {
      document.body.classList.remove('state-' + persistState);
      _badgePersistState = null;
      if (!liveStats.isRunning && badge) {
        badge.classList.remove('state-success', 'state-error', 'blink-danger', 'active');
        badge.textContent = tk('health.idle');
        badge.className = 'status-badge';
      }
      statusTimeout = null;
    }, duration);
  }
}

function updateBackgroundStatus() {
  var isRunning = liveStats.isRunning;

  // Run just started → auto-switch to terminal (only if user hasn't navigated away intentionally)
  if (!lastRunningState && isRunning) {
    if (typeof switchTab === 'function') {
      switchTab('terminal');
    }
    if (typeof MiniGame !== 'undefined' && MiniGame.onRunStart) {
      MiniGame.onRunStart();
    }
    // BUG C1 FIX: Mod-Manager beim Run-Start aktualisieren.
    // refreshMods() wird normalerweise nur bei Tab-Switch aufgerufen —
    // aber wenn der Sync startet bevor der User den Mods-Tab öffnet,
    // zeigt er 'Noch keine Mods geladen' obwohl der Scan bereits läuft.
    if (typeof window.refreshMods === 'function') {
      setTimeout(window.refreshMods, 2000);
    }
  }

  if (lastRunningState && !isRunning) {
    if (liveStats.qaFailures === 0) {
      setBackgroundState('success', 5000);
    } else {
      setBackgroundState('error', 8000);
    }
    if (typeof MiniGame !== 'undefined' && MiniGame.onRunEnd) {
      MiniGame.onRunEnd();
    }
  }
  if (isRunning) {
    setBackgroundState('running');
  }
  lastRunningState = isRunning;
}

// ── Pipeline Visualizer ───────────────────────────────────────────────
function updatePipeline(phase) {
  var phases = ['SCAN', 'LLM', 'QA', 'SAVE'];
  var currentIdx = phases.indexOf(phase.toUpperCase());
  var stageKeys = ['scan', 'trans', 'polish', 'export'];

  Object.values(stages).forEach(function(s) { s.className = 'pipeline-stage'; });
  Object.values(connectors).forEach(function(c) { c.className = 'pipeline-connector'; });

  if (currentIdx === -1) return;

  var activeKey = stageKeys[currentIdx];
  if (stages[activeKey]) stages[activeKey].className = 'pipeline-stage active';

  for (var i = 0; i < currentIdx; i++) {
    if (stages[stageKeys[i]]) stages[stageKeys[i]].className = 'pipeline-stage done';
    var connKey = 'c' + (i + 1);
    if (connectors[connKey]) connectors[connKey].className = 'pipeline-connector active';
  }
}

// ── Provider Stats ────────────────────────────────────────────────────
function _hashProviderStats() {
  return JSON.stringify({
    ps: providerStats,
    api: apiProviderStatus,
    googleFree: !!currentConfig.GOOGLE_FREE_ENABLED
  });
}function renderProviderStats() {
  var result = renderProviderStatsSorted('success', 'desc');
  renderDashboardProviders();
  return result;
}
window.renderProviderStatsSorted = function(sortKey, sortDir) {
  var container = tickDomCache.providerContainer;
  if (!container) return;
  var direction = sortDir === 'asc' ? 'asc' : 'desc';

  var hash = _hashProviderStats();
  if (hash === _lastProviderStatsHash && container.innerHTML !== '') return;
  _lastProviderStatsHash = hash;

  var html = '';
  var providers = new Set();
  Object.keys(providerStats).forEach(function(p) { providers.add(p); });
  Object.keys(apiProviderStatus).forEach(function(p) { providers.add(p); });

  // Cluster D: build sortable provider rows array, sort, then render.
  // Note: still iterates `providers` set; sorting here is opt-in via explicit sortKey/dir.
  // Default behavior in tick() restores the original ordering for the next render.
  var providerItems = [];
  providers.forEach(function(provider) {
    providerItems.push({ provider: provider, reqs: providerStats[provider] || { pass: 0, fail: 0 } });
  });
  if (sortKey === 'success' || sortKey === 'requests' || sortKey === 'availability') {
    providerItems.sort(function(a, b) {
      var aRate = (a.reqs.pass + a.reqs.fail) > 0 ? (a.reqs.pass / (a.reqs.pass + a.reqs.fail)) : 1;
      var bRate = (b.reqs.pass + b.reqs.fail) > 0 ? (b.reqs.pass / (b.reqs.pass + b.reqs.fail)) : 1;
      var aReqs = a.reqs.pass + a.reqs.fail;
      var bReqs = b.reqs.pass + b.reqs.fail;
      var aAvail = (apiProviderStatus[a.provider] && apiProviderStatus[a.provider].availability_pct != null) ? apiProviderStatus[a.provider].availability_pct : 100;
      var bAvail = (apiProviderStatus[b.provider] && apiProviderStatus[b.provider].availability_pct != null) ? apiProviderStatus[b.provider].availability_pct : 100;
      if (sortKey === 'success')      return direction === 'asc' ? aRate - bRate : bRate - aRate;
      if (sortKey === 'requests')     return direction === 'asc' ? aReqs - bReqs : bReqs - aReqs;
      if (sortKey === 'availability') return direction === 'asc' ? aAvail - bAvail : bAvail - aAvail;
      return 0;
    });
  } else if (sortKey === 'name') {
    providerItems.sort(function(a, b) {
      return direction === 'asc' ? a.provider.localeCompare(b.provider) : b.provider.localeCompare(a.provider);
    });
  }

  var providerLabels = {
    openrouter: 'OpenRouter — Cloud-API mit vielen Modellen (Free/Paid). Grün = Key gültig.',
    gemini: 'Google Gemini — Texterkennung & Übersetzung. Rate-Limit bei 429.',
    groq: 'Groq Cloud — schnelle Inferenz mit Llama-Modellen. Kostenlos mit Account.',
    ollama: 'Ollama — Lokale KI-Modelle. Kein Cloud-Key nötig.',

    openai: 'OpenAI — GPT-4o, GPT-4o-mini, etc. API-Key von platform.openai.com.',
    custom_api: 'Custom API — Beliebiger OpenAI-kompatibler Endpoint (LM Studio, vLLM, Oobabooga, etc.).',
    nvidia: 'NVIDIA NIM — NeMo & Nemotron Modelle. nvapi-Key von build.nvidia.com.'
  };

  providerItems.forEach(function(item) {
    var provider = item.provider;

    if (provider === 'google_free' && !currentConfig.GOOGLE_FREE_ENABLED) return;

    var reqs = providerStats[provider] || { pass: 0, fail: 0 };
    var api = apiProviderStatus[provider] || { valid: 0, total: 0, rateLimited: false, availability_pct: null };
    var total = reqs.pass + reqs.fail;
    // v0.26 UX-CLARITY (sub-fix a + c):
    //   Erfolgsrate ist null wenn keine Requests. Sonst zeigt der Default 100%
    //   fuer ungenutzte Provider ein misleading Ergebnis. Render: '—'.
    var successRate = total > 0 ? Math.round((reqs.pass / total) * 100) : null;
    // v0.26 UX-CLARITY (sub-fix b):
    //   Color-coded Cloud-vs-Lokal-Trennung. typeBadge visuell distinkt — ein
    //   Wolken-Look fuer Key-basierte Provider, neutraler Tag fuer lokale.
    var typeBadge = api.total > 0
      ? '<span style="background:var(--accent-dim); color:var(--accent); padding:0 4px; border-radius:3px; font-size:0.55rem; margin-right:4px;">Cloud</span>'
      : '<span style="background:rgba(255,255,255,0.10); color:var(--muted); padding:0 4px; border-radius:3px; font-size:0.55rem; margin-right:4px;">Lokal</span>';
    var keyLabel = api.total > 0 ? api.valid + '/' + api.total + ' Keys' : '(Lokal/Kein Key)';
    var limitLabel = api.rateLimited ? '<span style="color:var(--danger)">[429 LIMIT]</span>' : '';
    var statusColor = api.rateLimited ? 'var(--danger)' : (api.total > 0 && api.valid === 0 ? 'var(--warning)' : 'var(--success)');
    // Derived display-Strings (entkoppelt von der Raw-Number):
    var rateLabel = successRate !== null ? successRate + '%' : '—';
    var barWidth = successRate !== null ? successRate : 0;
    var barColor = successRate === null ? 'var(--muted)' : (successRate > 80 ? 'var(--success)' : (successRate > 40 ? 'var(--warning)' : 'var(--danger)'));

    // Provider-Uptime aus DB model_task_metrics (availability_pct)
    var availLabel = '';
    if (api.availability_pct != null && api.availability_pct !== 100) {
      var availColor = api.availability_pct >= 90 ? 'var(--success)' : (api.availability_pct >= 70 ? 'var(--warning)' : 'var(--danger)');
      availLabel = '<span style="color:' + availColor + '; margin-left:6px;">↑' + api.availability_pct + '%</span>';
    }

    html += '<div style="margin-bottom:10px; padding:6px; background: rgba(255,255,255,0.02); border-radius:4px;" title="' + (providerLabels[provider] || 'Provider: ' + provider + ' — ' + keyLabel) + '">' +
      '<div style="display:flex; justify-content:space-between; font-size:0.65rem; margin-bottom:4px;">' +
        '<span style="font-weight:bold;">' + provider.toUpperCase() + availLabel + '</span>' +
        '<span>' + limitLabel + typeBadge + ' <span style="color:' + statusColor + '">' + keyLabel + '</span></span>' +
      '</div>' +
      '<div style="display:flex; justify-content:space-between; font-size:0.6rem; color:var(--muted);">' +
        '<span>Erfolgsrate: ' + rateLabel + '</span>' +
        '<span>OK: ' + reqs.pass + ' | ERR: ' + reqs.fail + '</span>' +
      '</div>' +
      '<div class="progress-bar" style="height:2px; margin-top:4px;">' +
        '<div class="progress-fill" style="width:' + barWidth + '%; background:' + barColor + '"></div>' +
      '</div></div>';
  });
  container.innerHTML = html || '<div class="stat-label">' + ((window.t || function(k){return k;})('providerStats.empty')) + '</div>';
};

function fetchProviderStatus() {
  apiClient('/api/provider-status')
    .then(function(data) { if (data) apiProviderStatus = data; });
}

// ── Provider Metrics Fetch (Scoring) ──────────────────────────────────
var _providerMetricsCache = {};
function fetchProviderMetricsDashboard() {
  apiClient('/api/provider-metrics')
    .then(function(data) {
      if (data) _providerMetricsCache = data;
      renderDashboardProviders(); // Re-render with scoring data
    });
}

// ── Dashboard Provider Render ───────────────────────────────────────
// Renders provider stats into #dash-provider-container with compact cards.
function renderDashboardProviders() {
  var container = document.getElementById('dash-provider-container');
  if (!container) return;
  var html = '';
  var providers = new Set();
  Object.keys(providerStats).forEach(function(p) { providers.add(p); });
  Object.keys(apiProviderStatus).forEach(function(p) { providers.add(p); });

  var items = [];
  providers.forEach(function(p) { items.push({ id: p, reqs: providerStats[p] || { pass: 0, fail: 0 } }); });
  // Sort by total requests descending
  items.sort(function(a, b) {
    var aTotal = a.reqs.pass + a.reqs.fail;
    var bTotal = b.reqs.pass + b.reqs.fail;
    return bTotal - aTotal;
  });

  items.forEach(function(item) {
    var p = item.id;
    if (p === 'google_free') return;
    var reqs = item.reqs;
    var total = reqs.pass + reqs.fail;
    // v0.26 UX-CLARITY (sub-fix a + c + b): rate null-bei-leeren-Requests, dann
    // '—' rendern. barWidth=0 damit die Progress-Bar leer aussieht statt bei 100%.
    // typeTag fuer Cloud/Lokal-Trennung im Dashboard-Render.
    var rate = total > 0 ? Math.round((reqs.pass / total) * 100) : null;
    var api = apiProviderStatus[p] || {};
    var metrics = _providerMetricsCache[p] || {};
    var barWidth = rate !== null ? rate : 0;
    var barColor = rate === null ? 'var(--muted)' : (rate > 90 ? 'var(--success)' : (rate > 60 ? 'var(--accent)' : 'var(--danger)'));
    var rateLabel = rate !== null ? rate + '%' : '—';
    var typeTag = api.total > 0
      ? ' <span style="background:var(--accent-dim); color:var(--accent); padding:0 4px; border-radius:3px; font-size:0.55rem; margin-left:4px;">Cloud</span>'
      : ' <span style="background:rgba(255,255,255,0.10); color:var(--muted); padding:0 4px; border-radius:3px; font-size:0.55rem; margin-left:4px;">Lokal</span>';
    var availStr = '';
    if (api.availability_pct != null && api.availability_pct < 100) {
      availStr = ' <span style="color:var(--muted);font-size:0.55rem;">\u2191' + api.availability_pct + '%</span>';
    }
    // Scoring indicator from metrics cache
    var scoreStr = '';
    var bestScore = metrics.metrics?.bestScore;
    if (bestScore != null) {
      var scoreColor = bestScore >= 80 ? 'var(--success)' : (bestScore >= 60 ? 'var(--accent)' : 'var(--danger)');
      scoreStr = ' <span style="color:' + scoreColor + ';font-weight:700;font-family:var(--mono);font-size:0.6rem;">●' + bestScore.toFixed(0) + '</span>';
    }
    html += '<div style="margin-bottom:8px;cursor:pointer;transition:border-color 0.15s ease;" onclick="openProviderMetricsModal(\'' + p + '\')" onmouseover="this.style.borderLeft=\'2px solid var(--accent)\'" onmouseout="this.style.borderLeft=\'\'" title="Klick für Metrics & Scoring: ' + p.toUpperCase() + '">' +
      '<div style="display:flex;justify-content:space-between;font-size:0.62rem;margin-bottom:3px;">' +
        '<span style="font-weight:700;color:var(--text);">' + p.toUpperCase() + availStr + typeTag + scoreStr + '</span>' +
        '<span style="color:' + barColor + ';font-family:var(--mono);">' + rateLabel + '</span>' +
      '</div>' +
      '<div class="progress-bar" style="height:3px;">' +
        '<div class="progress-fill" style="width:' + barWidth + '%;background:' + barColor + ';"></div>' +
      '</div>' +
      '<div style="font-size:0.56rem;color:var(--muted);margin-top:2px;display:flex;justify-content:space-between;">' +
        '<span>' + reqs.pass + ' OK / ' + reqs.fail + ' ERR</span>' +
        (api.rateLimited ? '<span style="color:var(--danger);">[429]</span>' : '') +
      '</div>' +
    '</div>';
  });
  container.innerHTML = html || '<div class="txt-muted txt-xs" style="text-align:center;padding:8px 0;">Keine Provider-Daten.</div>';
}

// ── Provider Metrics Modal (Scoring + Details) ──────────────────────────
function openProviderMetricsModal(provider) {
  var modal = document.getElementById('provider-metrics-modal');
  if (!modal) {
    modal = createProviderMetricsModal();
    document.body.appendChild(modal);
  }
  var titleEl = document.getElementById('pm-title');
  var contentEl = document.getElementById('pm-content');
  if (titleEl) titleEl.textContent = '📡 ' + provider.toUpperCase() + ' — Metrics & Scoring';
  if (contentEl) contentEl.innerHTML = '<div style="text-align:center;color:var(--muted);padding:20px;">Lade Metriken...</div>';
  modal.style.display = 'flex';
  fetchProviderMetrics(provider);
}
window.openProviderMetricsModal = openProviderMetricsModal;

function closeProviderMetricsModal() {
  var modal = document.getElementById('provider-metrics-modal');
  if (modal) modal.style.display = 'none';
}
window.closeProviderMetricsModal = closeProviderMetricsModal;

function createProviderMetricsModal() {
  var modal = document.createElement('div');
  modal.id = 'provider-metrics-modal';
  modal.className = 'modal-overlay';
  modal.style.display = 'none';
  modal.innerHTML = '<div class="modal-content" style="width:520px;max-width:90vw;max-height:80vh;overflow-y:auto;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">' +
    '  <h3 id="pm-title" style="margin:0;color:var(--accent);">Provider Metrics</h3>' +
    '  <button onclick="closeProviderMetricsModal()" class="micro-btn" style="padding:4px 10px;">✕</button>' +
    '</div>' +
    '<div id="pm-content" style="font-size:0.72rem;"></div>' +
    '</div>';
  modal.onclick = function(e) { if (e.target === modal) closeProviderMetricsModal(); };
  return modal;
}

async function fetchProviderMetrics(provider) {
  try {
    var res = await apiClient('/api/provider-metrics');
    if (!res) return;
    var data = res[provider] || {};
    var contentEl = document.getElementById('pm-content');
    if (!contentEl) return;
    var tk = window.t || function(k) { return k; };
    var metrics = data.metrics || {};
    var models = data.models || [];
    var scores = data.scores || {};
    var status = data.status || {};
    var routerStats = data.routerStats || {};
    var html = '';
    // Summary
    html += '<div style="background:rgba(255,255,255,0.02);border:1px solid var(--border);border-radius:6px;padding:12px;margin-bottom:12px;">';
    html += '<div style="font-weight:700;margin-bottom:8px;color:var(--accent);">' + provider.toUpperCase() + ' Summary</div>';
    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:0.65rem;">';
    html += '<div><span style="color:var(--muted);">Status:</span> <span style="color:' + (status.rateLimited ? 'var(--danger)' : (status.valid > 0 ? 'var(--success)' : 'var(--warning)')) + ';">' + (status.rateLimited ? '🔴 Rate Limited (429)' : (status.valid > 0 ? '🟢 Active' : '🟡 No Valid Keys')) + '</span></div>';
    html += '<div><span style="color:var(--muted);">Keys:</span> <span>' + (status.valid || 0) + '/' + (status.total || 0) + ' valid</span></div>';
    html += '<div><span style="color:var(--muted);">Requests:</span> <span>' + (metrics.pass || 0) + ' OK / ' + (metrics.fail || 0) + ' ERR</span></div>';
    html += '<div><span style="color:var(--muted);">Success Rate:</span> <span style="color:' + ((metrics.pass + metrics.fail) > 0 ? (metrics.pass / (metrics.pass + metrics.fail) > 0.8 ? 'var(--success)' : (metrics.pass / (metrics.pass + metrics.fail) > 0.5 ? 'var(--accent)' : 'var(--danger)')) : 'var(--muted)') + ';">' + ((metrics.pass + metrics.fail) > 0 ? Math.round((metrics.pass / (metrics.pass + metrics.fail)) * 100) + '%' : '—') + '</span></div>';
    if (status.availability_pct != null) {
      html += '<div><span style="color:var(--muted);">Availability:</span> <span style="color:' + (status.availability_pct >= 90 ? 'var(--success)' : (status.availability_pct >= 70 ? 'var(--accent)' : 'var(--danger)')) + ';">' + status.availability_pct + '%</span></div>';
    }
    if (status.last429) {
      html += '<div><span style="color:var(--muted);">Last 429:</span> <span style="color:var(--danger);">' + new Date(status.last429).toLocaleString() + '</span></div>';
    }
    html += '</div>';
    // Models & Scoring
    if (models.length > 0 || Object.keys(scores).length > 0) {
      html += '<div style="margin-bottom:8px;"><span style="font-weight:700;color:var(--text);">Models & Dynamic Scoring</span> <span style="color:var(--muted);font-size:0.6rem;">(Higher = Better for Translation)</span></div>';
      var allModels = new Set([...models, ...Object.keys(scores[provider] || {})]);
      html += '<div style="display:flex;flex-direction:column;gap:6px;">';
      for (var model of allModels) {
        var score = scores[provider]?.[model] || null;
        var mMetrics = metrics[model] || { avg_quality: 0, total_calls: 0, success_count: 0, fail_count: 0 };
        var scoreColor = score != null ? (score >= 80 ? 'var(--success)' : (score >= 60 ? 'var(--accent)' : 'var(--danger)')) : 'var(--muted)';
        var quality = mMetrics.avg_quality || 0;
        var totalCalls = mMetrics.total_calls || 0;
        var successRate = totalCalls > 0 ? Math.round((mMetrics.success_count / totalCalls) * 100) : null;
        html += '<div style="background:rgba(255,255,255,0.02);border:1px solid var(--border);border-radius:4px;padding:8px;">';
        html += '  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">';
        html += '    <span style="font-weight:600;font-family:var(--mono);font-size:0.65rem;">' + model + '</span>';
        html += '    <span style="color:' + scoreColor + ';font-weight:700;font-family:var(--mono);font-size:0.75rem;">' + (score != null ? score.toFixed(1) : '—') + '</span>';
        html += '  </div>';
        html += '  <div style="font-size:0.6rem;color:var(--muted);display:flex;gap:12px;">';
        html += '    <span>Avg Quality: <span style="color:' + (quality >= 70 ? 'var(--success)' : (quality >= 40 ? 'var(--accent)' : 'var(--danger)')) + ';">' + quality.toFixed(1) + '</span></span>';
        html += '    <span>Calls: ' + totalCalls + '</span>';
        html += '    <span>Success: ' + (successRate != null ? successRate + '%' : '—') + '</span>';
        html += '  </div>';
        html += '</div>';
      }
      html += '</div>';
    }
    // Router stats
    if (routerStats && routerStats.inCooldown !== undefined) {
      html += '<div style="margin-top:12px;padding:8px;background:rgba(255,255,255,0.02);border:1px solid var(--border);border-radius:4px;">';
      html += '  <div style="font-weight:700;color:var(--accent);margin-bottom:6px;">Router State</div>';
      html += '  <div style="font-size:0.65rem;color:var(--muted);display:flex;gap:16px;">';
      html += '    <span>Cooldown: ' + (routerStats.inCooldown ? '<span style="color:var(--danger);">YES</span>' : '<span style="color:var(--success);">NO</span>') + '</span>';
      html += '    <span>Failures: ' + (routerStats.failureCount || 0) + '</span>';
      html += '    <span>Last Error: ' + (routerStats.lastErrorStatus || '—') + ' (' + (routerStats.lastErrorMeaning || '—') + ')</span>';
      html += '  </div>';
      html += '</div>';
    }
    contentEl.innerHTML = html;
  } catch (e) {
    console.error('Failed to fetch provider metrics:', e);
    var contentEl = document.getElementById('pm-content');
    if (contentEl) contentEl.innerHTML = '<div style="color:var(--danger);text-align:center;padding:20px;">Fehler beim Laden der Metriken: ' + e.message + '</div>';
  }
}

// ── Actions ───────────────────────────────────────────────────────────
var _actionFeedbackTimers = {};
function triggerAction(action) {
  // Immediate click feedback: pulse the hdr-sync-btn
  var btn = document.getElementById('hdr-sync-btn');
  if (btn) {
    btn.style.transform = 'scale(0.94)';
    btn.style.filter = 'brightness(1.4)';
    setTimeout(function() {
      btn.style.transform = '';
      btn.style.filter = '';
    }, 150);
    // Show loading indicator on badge
    var badge = tickDomCache.badge;
    if (badge) {
      var origText = badge.textContent;
      badge.textContent = '⏳';
      badge.className = 'status-badge active';
      clearTimeout(_actionFeedbackTimers[action]);
      _actionFeedbackTimers[action] = setTimeout(function() {
        if (badge.textContent === '⏳') {
          badge.textContent = origText;
          badge.className = liveStats && liveStats.isRunning ? 'status-badge active' : 'status-badge';
        }
      }, 3000);
    }
  }
  // Server expects POST (see core/GUI/server-routes.js: prefix('POST', '/api/action/', ...))
  // — Sending as GET hits the Main-404 fallback and never invokes handlers.handleAction().
  apiClient('/api/action/' + action, { method: 'POST', raw: true })
    .then(function(res) {
      if (!res || !res.ok) {
        alert((window.t || function(k){return k;})('alerts.actionFailed'));
      }
    });
}

// ── Health ────────────────────────────────────────────────────────────
function fetchHealth() {
  apiClient('/api/system-health')
    .then(function(health) {
      if (!health) return;
      _applyHealthDOM(health);
    });

  apiClient('/api/db/stats?mode=live')
    .then(function(stats) {
      if (!stats || stats.error || !stats.meta) return;
      _applyDbStatsDOM(stats);
    });

  // ── Preflight Dashboard Mirror ─────────────────────────────────────
  apiClient('/api/preflight-status')
    .then(function(warning) {
      _applyPreflightDOM(warning);
    });
}

// ── SSE-driven DOM updates (called from ui-sse.js events) ────────────
// These replace the polling intervals — DOM updates happen in real-time via SSE.

window._applyHealthSSE = function(data) {
  _applyHealthDOM(data);
};

window._applyDbStatsSSE = function(stats) {
  _applyDbStatsDOM(stats);
};

// Internal DOM helpers (used by both fetchHealth and SSE events)
function _applyHealthDOM(health) {
  if (!health) return;
  if (dotArgos) dotArgos.className = health.argos ? 'status-dot online' : 'status-dot';
  if (dotOllama) dotOllama.className = health.ollama ? 'status-dot online' : 'status-dot';
  var dotNv = document.getElementById('dot-nvidia');
  if (dotNv) dotNv.className = (currentConfig.NVIDIA_KEYS && currentConfig.NVIDIA_KEYS.length > 0) ? 'status-dot online' : 'status-dot';
  var dbTotalEl = document.getElementById('stat-db-total');
  if (dbTotalEl) dbTotalEl.textContent = health.dbTotal || 0;
  var dashDotArgos = document.getElementById('dash-dot-argos');
  if (dashDotArgos) dashDotArgos.className = health.argos ? 'status-dot online' : 'status-dot';
  var dashDotOllama = document.getElementById('dash-dot-ollama');
  if (dashDotOllama) dashDotOllama.className = health.ollama ? 'status-dot online' : 'status-dot';
  var dashDotNv = document.getElementById('dash-dot-nvidia');
  if (dashDotNv) dashDotNv.className = (currentConfig.NVIDIA_KEYS && currentConfig.NVIDIA_KEYS.length > 0) ? 'status-dot online' : 'status-dot';
}

function _applyDbStatsDOM(stats) {
  var flaggedEl = document.getElementById('stat-db-flagged');
  var avgEl = document.getElementById('stat-db-avg-score');
  var processedEl = document.getElementById('stat-db-processed');
  var dbTotalEl = document.getElementById('stat-db-total');
  if (dbTotalEl && stats.meta.total != null) { dbTotalEl.textContent = stats.meta.total; window._dbTotal = stats.meta.total; }
  if (flaggedEl) flaggedEl.textContent = stats.meta.flagged != null ? stats.meta.flagged : '-';
  if (avgEl) avgEl.textContent = stats.meta.avg_score != null ? stats.meta.avg_score : '-';
  if (processedEl) processedEl.textContent = stats.processed_files != null ? stats.processed_files : '-';
  var dashTotal = document.getElementById('dash-db-total');
  if (dashTotal && stats.meta.total != null) dashTotal.textContent = stats.meta.total;
  var dashFlagged = document.getElementById('dash-db-flagged');
  if (dashFlagged) dashFlagged.textContent = stats.meta.flagged != null ? stats.meta.flagged : '0';
  var dashAvg = document.getElementById('dash-db-avg');
  if (dashAvg) dashAvg.textContent = stats.meta.avg_score != null ? Number(stats.meta.avg_score).toFixed(1) : '0.0';
  var dashFiles = document.getElementById('dash-db-files');
  if (dashFiles) dashFiles.textContent = stats.processed_files != null ? stats.processed_files : '0';
}

function _applyPreflightDOM(warning) {
  var dashPreflight = document.getElementById('dash-preflight');
  if (!dashPreflight) return;
  if (!warning || !warning.blinkTier) {
    dashPreflight.textContent = 'OK';
    dashPreflight.className = 'status-val txt-mono txt-xs success';
  } else {
    dashPreflight.textContent = warning.criticalIssues + ' issues';
    dashPreflight.className = 'status-val txt-mono txt-xs danger';
  }
}

// ── Stream View Toggle ────────────────────────────────────────────────
function toggleStreamView() {
  _streamViewIsLLM = !_streamViewIsLLM;
  var dbView = document.getElementById('db-samples');
  var llmView = document.getElementById('stream-llm-view');
  var btn = document.getElementById('stream-toggle-btn');
  if (!dbView || !llmView || !btn) return;
  if (_streamViewIsLLM) {
    dbView.style.display = 'none';
    llmView.style.display = 'flex';
    btn.textContent = '← DB';
    btn.title = 'Zurück zur DB-Livestream-Ansicht';
  } else {
    dbView.style.display = 'flex';
    llmView.style.display = 'none';
    btn.textContent = 'LLM →';
    btn.title = 'Umschalten zur LLM Output-Ansicht';
  }
}
window.toggleStreamView = toggleStreamView;

// ── Navigate to Settings with Provider pre-selected ──────────────────
window.openSettingsForProvider = function(provider) {
  // Open settings panel
  var dropdown = document.getElementById('settings-dropdown');
  if (dropdown && !dropdown.classList.contains('open')) {
    if (typeof toggleSettings === 'function') toggleSettings();
  }
  // Pre-select the provider in the dropdown
  setTimeout(function() {
    var select = document.getElementById('cfg-provider');
    if (select) {
      select.value = provider;
      if (typeof onProviderChange === 'function') onProviderChange();
    }
  }, 200);
};

function toggleInsightPanel() {
  var panel = document.getElementById('insight-panel');
  var btn = document.getElementById('insight-toggle-btn');
  if (!panel) return;
  var isOpen = panel.classList.contains('open');
  if (!isOpen) {
    panel.classList.add('open');
    try { localStorage.setItem('syxbridge-insight-open', 'true'); } catch (e) {}
    if (btn) { btn.classList.add('accent'); btn.style.borderColor = 'var(--accent-glow)'; btn.style.color = 'var(--accent)'; btn.style.background = 'var(--accent-dim)'; }
  } else {
    panel.classList.remove('open');
    try { localStorage.removeItem('syxbridge-insight-open'); } catch (e) {}
    if (btn) { btn.classList.remove('accent'); btn.style.borderColor = ''; btn.style.color = ''; btn.style.background = ''; }
  }
}
window.toggleInsightPanel = toggleInsightPanel;

if (typeof window !== 'undefined') {
  window.addEventListener('uilangchange', function() {
    updateSyncButtonLabel();
    if (!_badgePersistState && tickDomCache.badge) {
      var tk = (window.t || function(k) { return k; });
      tickDomCache.badge.textContent = liveStats.isRunning ? tk('health.running') : tk('health.idle');
    }
  });
}

// ── Auto-Update Check (GitHub Releases) ───────────────────────────────
// Checks for new releases on GitHub and shows a popup with changelog if available.
// Runs once on startup and then every 6 hours.
var _updateCheckInterval = null;
var _lastUpdateCheck = 0;

async function checkForUpdates(showModalIfAvailable = true) {
  if (!_updateCheckInterval) return;
  try {
    var res = await apiClient('/api/check-update');
    if (!res) return;
    if (res.updateAvailable && showModalIfAvailable) {
      showUpdateModal(res);
    }
    return res;
  } catch (e) {
    console.warn('[Auto-Update] Check failed:', e.message);
    return { error: e.message, updateAvailable: false };
  }
}

function showUpdateModal(data) {
  var modal = document.getElementById('update-modal');
  if (!modal) {
    modal = createUpdateModal();
    document.body.appendChild(modal);
  }
  var titleEl = document.getElementById('um-title');
  var bodyEl = document.getElementById('um-body');
  var changelogEl = document.getElementById('um-changelog');
  var btnUpdate = document.getElementById('um-btn-update');
  var btnLater = document.getElementById('um-btn-later');
  
  var tk = window.t || function(k) { return k; };
  if (titleEl) titleEl.textContent = tk('updateModal.title') || '🎉 Update verfügbar!';
  
  var currentV = data.currentVersion || '?';
  var latestV = data.latestVersion || '?';
  var releaseName = data.releaseName || 'v' + latestV;
  var releaseUrl = data.releaseUrl || '#';
  var publishedAt = data.publishedAt ? new Date(data.publishedAt).toLocaleDateString() : 'unbekannt';
  
  if (bodyEl) {
    bodyEl.innerHTML = '<div style="margin-bottom:12px;">' +
      '<strong>' + currentV + '</strong> → <strong style="color:var(--success);">' + latestV + '</strong>' +
      ' (' + releaseName + ')' +
      '<br><span style="font-size:0.7rem;color:var(--muted);">Veröffentlicht: ' + publishedAt + '</span>' +
    '</div>';
  }
  
  if (changelogEl && data.releaseNotes) {
    var notes = data.releaseNotes.replace(/\n/g, '<br>');
    changelogEl.innerHTML = '<div style="font-size:0.7rem;color:var(--muted);margin-bottom:8px;">' + tk('updateModal.changelog') + ':</div>' +
      '<div style="background:rgba(255,255,255,0.02);border:1px solid var(--border);border-radius:4px;padding:10px;max-height:200px;overflow-y:auto;white-space:pre-wrap;font-family:var(--mono);font-size:0.65rem;">' + notes + '</div>';
  }
  
  if (btnUpdate) {
    btnUpdate.onclick = function() {
      window.open(releaseUrl, '_blank');
      closeUpdateModal();
    };
  }
  if (btnLater) {
    btnLater.onclick = closeUpdateModal;
  }
  
  modal.style.display = 'flex';
}
window.showUpdateModal = showUpdateModal;

function closeUpdateModal() {
  var modal = document.getElementById('update-modal');
  if (modal) modal.style.display = 'none';
}
window.closeUpdateModal = closeUpdateModal;

function createUpdateModal() {
  var modal = document.createElement('div');
  modal.id = 'update-modal';
  modal.className = 'modal-overlay';
  modal.style.display = 'none';
  modal.innerHTML = '<div class="modal-content" style="width:480px;max-width:90vw;max-height:80vh;overflow-y:auto;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">' +
    '  <h3 id="um-title" style="margin:0;color:var(--accent);">Update verfügbar</h3>' +
    '  <button onclick="closeUpdateModal()" class="micro-btn" style="padding:4px 10px;">✕</button>' +
    '</div>' +
    '<div id="um-body" style="margin-bottom:12px;"></div>' +
    '<div id="um-changelog" style="margin-bottom:16px;"></div>' +
    '<div style="display:flex;gap:8px;justify-content:flex-end;">' +
    '  <button id="um-btn-later" class="btn-secondary" style="width:auto;padding:6px 14px;">Später</button>' +
    '  <button id="um-btn-update" class="btn-primary" style="width:auto;padding:6px 16px;">Zur Release-Seite</button>' +
    '</div>' +
    '</div>';
  modal.onclick = function(e) { if (e.target === modal) closeUpdateModal(); };
  return modal;
}

function startUpdateChecks() {
  if (_updateCheckInterval) return;
  // Check immediately on startup (with modal)
  checkForUpdates(true);
  // Then check every 6 hours (21600000 ms) without modal (silent)
  _updateCheckInterval = setInterval(function() { checkForUpdates(false); }, 6 * 60 * 60 * 1000);
}
window.startUpdateChecks = startUpdateChecks;

function stopUpdateChecks() {
  if (_updateCheckInterval) {
    clearInterval(_updateCheckInterval);
    _updateCheckInterval = null;
  }
}
window.stopUpdateChecks = stopUpdateChecks;

// ── SOLL/IST Indikator (User Settings vs. Actual Runtime) ─────────────
// Zeigt Abweichungen zwischen konfigurierten Werten (SOLL) und tatsächlicher
// Laufzeit (IST). Aktualisiert sich bei Config-Änderungen und Run-State-Changes.
function renderSollIst() {
  var container = document.getElementById('soll-ist-container');
  if (!container) return;
  var tk = window.t || function(k) { return k; };
  var cfg = currentConfig || {};
  
  // Get actual runtime state from liveStats and router
  var actualProvider = liveStats?.currentProvider || '—';
  var actualModel = liveStats?.currentModel || '—';
  var actualBatchSize = liveStats?.currentBatchSize || '—';
  var isRunning = liveStats?.isRunning || false;
  
  // Determine match/mismatch
  var providerMatch = (cfg.PRIMARY_PROVIDER && actualProvider && cfg.PRIMARY_PROVIDER === actualProvider) ? 'match' : 'mismatch';
  var modelMatch = (cfg.PRIMARY_MODEL && actualModel && cfg.PRIMARY_MODEL === actualModel) ? 'match' : 'mismatch';
  var batchMatch = (cfg.BATCH_SIZE && actualBatchSize && String(cfg.BATCH_SIZE) === String(actualBatchSize)) ? 'match' : 'mismatch';
  var patchMatch = (cfg.PATCH_MODE_ENABLED && cfg.NATIVE_MODE === false) ? 'match' : 'mismatch'; // Patch mode active = Native=false
  var localMatch = (cfg.LOCAL_MODELS_ENABLED && actualProvider === 'ollama') ? 'match' : 'mismatch';
  
  function statusBadge(type) {
    if (type === 'match') return '<span style="color:var(--success);font-weight:700;">✓ ' + tk('sollIst.match') + '</span>';
    if (type === 'mismatch') return '<span style="color:var(--danger);font-weight:font-weight:700;">✗ ' + tk('sollIst.mismatch') + '</span>';
    return '<span style="color:var(--muted);">' + tk('sollIst.unknown') + '</span>';
  }
  
  function formatVal(val, fallback) {
    return val && val !== '—' ? val : '<span style="color:var(--muted);">' + (fallback || tk('sollIst.unknown')) + '</span>';
  }
  
  var html = '<div style="font-size:0.65rem;">';
  
  // Provider
  html += '<div style="margin-bottom:8px;padding:8px;background:rgba(255,255,255,0.02);border:1px solid var(--border);border-radius:4px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
    '  <span style="font-weight:600;">' + tk('sollIst.provider') + '</span>' +
    '  <span>' + statusBadge(providerMatch) + '</span>' +
    '</div>' +
    '<div style="display:flex;gap:16px;font-size:0.6rem;color:var(--muted);">' +
    '  <span>SOLL: <span style="color:var(--text);">' + formatVal(cfg.PRIMARY_PROVIDER) + '</span></span>' +
    '  <span>IST: <span style="color:var(--accent);">' + formatVal(actualProvider) + '</span></span>' +
    '</div>' +
  '</div>';
  
  // Model
  html += '<div style="margin-bottom:8px;padding:8px;background:rgba(255,255,255,0.02);border:1px solid var(--border);border-radius:4px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
    '  <span style="font-weight:600;">' + tk('sollIst.model') + '</span>' +
    '  <span>' + statusBadge(modelMatch) + '</span>' +
    '</div>' +
    '<div style="display:flex;gap:16px;font-size:0.6rem;color:var(--muted);">' +
    '  <span>SOLL: <span style="color:var(--text);">' + formatVal(cfg.PRIMARY_MODEL) + '</span></span>' +
    '  <span>IST: <span style="color:var(--accent);">' + formatVal(actualModel) + '</span></span>' +
    '</div>' +
  '</div>';
  
  // Batch Size
  html += '<div style="margin-bottom:8px;padding:8px;background:rgba(255,255,255,0.02);border:1px solid var(--border);border-radius:4px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
    '  <span style="font-weight:600;">' + tk('sollIst.batchSize') + '</span>' +
    '  <span>' + statusBadge(batchMatch) + '</span>' +
    '</div>' +
    '<div style="display:flex;gap:16px;font-size:0.6rem;color:var(--muted);">' +
    '  <span>SOLL: <span style="color:var(--text);">' + formatVal(cfg.BATCH_SIZE) + '</span></span>' +
    '  <span>IST: <span style="color:var(--accent);">' + formatVal(actualBatchSize) + '</span></span>' +
    '</div>' +
  '</div>';
  
  // Target Language
  html += '<div style="margin-bottom:8px;padding:8px;background:rgba(255,255,255,0.02);border:1px solid var(--border);border-radius:4px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
    '  <span style="font-weight:600;">' + tk('sollIst.targetLang') + '</span>' +
    '  <span>' + (cfg.TARGET_LANG ? '<span style="color:var(--success);">✓ ' + tk('sollIst.match') + '</span>' : '<span style="color:var(--danger);">✗ ' + tk('sollIst.mismatch') + '</span>') + '</span>' +
    '</div>' +
    '<div style="display:flex;gap:16px;font-size:0.6rem;color:var(--muted);">' +
    '  <span>SOLL: <span style="color:var(--text);">' + formatVal(cfg.TARGET_LANG) + '</span></span>' +
    '  <span>IST: <span style="color:var(--accent);">' + formatVal(liveStats?.currentTargetLang || '—') + '</span></span>' +
    '</div>' +
  '</div>';
  
  // Patch Mode
  var patchSoll = cfg.PATCH_MODE_ENABLED && cfg.NATIVE_MODE === false;
  var patchIst = liveStats?.patchModeActive || false;
  var patchMatch2 = (patchSoll === patchIst) ? 'match' : 'mismatch';
  html += '<div style="margin-bottom:8px;padding:8px;background:rgba(255,255,255,0.02);border:1px solid var(--border);border-radius:4px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
    '  <span style="font-weight:600;">' + tk('sollIst.patchMode') + '</span>' +
    '  <span>' + statusBadge(patchMatch2) + '</span>' +
    '</div>' +
    '<div style="display:flex;gap:16px;font-size:0.6rem;color:var(--muted);">' +
    '  <span>SOLL: <span style="color:var(--text);">' + (patchSoll ? tk('sollIst.enabled') : tk('sollIst.disabled') + ' (Native)') + '</span></span>' +
    '  <span>IST: <span style="color:var(--accent);">' + (patchIst ? tk('sollIst.enabled') : tk('sollIst.disabled') + ' (Native)') + '</span></span>' +
    '</div>' +
  '</div>';
  
  // Local Models
  var localSoll = cfg.LOCAL_MODELS_ENABLED === true;
  var localIst = actualProvider === 'ollama';
  var localMatch2 = (localSoll === localIst) ? 'match' : 'mismatch';
  html += '<div style="margin-bottom:8px;padding:8px;background:rgba(255,255,255,0.02);border:1px solid var(--border);border-radius:4px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
    '  <span style="font-weight:600;">' + tk('sollIst.localModels') + '</span>' +
    '  <span>' + statusBadge(localMatch2) + '</span>' +
    '</div>' +
    '<div style="display:flex;gap:16px;font-size:0.6rem;color:var(--muted);">' +
    '  <span>SOLL: <span style="color:var(--text);">' + (localSoll ? tk('sollIst.enabled') : tk('sollIst.disabled')) + '</span></span>' +
    '  <span>IST: <span style="color:var(--accent);">' + (localIst ? tk('sollIst.enabled') + ' (Ollama)' : tk('sollIst.disabled')) + '</span></span>' +
    '</div>' +
  '</div>';
  
  // Run State indicator
  html += '<div style="margin-top:8px;padding:8px;background:' + (isRunning ? 'rgba(100,213,196,0.1)' : 'rgba(255,255,255,0.02)') + ';border:1px solid ' + (isRunning ? 'var(--success)' : 'var(--border)') + ';border-radius:4px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;">' +
    '  <span style="font-weight:600;">Pipeline Status</span>' +
    '  <span style="color:' + (isRunning ? 'var(--success)' : 'var(--muted)') + ';font-weight:700;">' + (isRunning ? '🟢 ' + tk('health.running') : '⚪ ' + tk('health.idle')) + '</span>' +
    '</div>' +
  '</div>';
  
  html += '</div>';
  container.innerHTML = html;
}
window.renderSollIst = renderSollIst;

function refreshSollIst() {
  renderSollIst();
}
window.refreshSollIst = refreshSollIst;
