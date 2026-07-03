// =============================================================================
// MODULE: ui-sse.js — SSE connection + log handling + DB samples
// Depends on: state.js, ui-core.js
// =============================================================================
 
/* global evtSource:writable, providerStats:writable, liveStats:writable, logContainer:writable, dbSamplesContainer:writable, termReq:writable, reqProvider:writable, termRes:writable, resTime:writable, setBackgroundState:writable, updatePipeline:writable */
/* exported connectLogs */

function connectLogs() {
  if (evtSource) {
    try { evtSource.close(); } catch (e) {}
  }
  evtSource = new EventSource('/api/logs');

  evtSource.onmessage = function(e) {
    var data;
    try { data = JSON.parse(e.data); } catch (err) { return; }

    if (data.type === 'init_progress') {
      var overlay = document.getElementById('init-overlay');
      if (!overlay || overlay.style.display === 'none') return;
      var bar = document.getElementById('init-progress-bar');
      var txt = document.getElementById('init-status-text');
      if (bar && data.percent) bar.style.width = data.percent + '%';
      if (txt && data.message) txt.textContent = data.message;
      return;
    }

    if (data.type === 'init_complete') {
      var overlay2 = document.getElementById('init-overlay');
      if (overlay2) {
        var bar2 = document.getElementById('init-progress-bar');
        if (bar2) bar2.style.width = '100%';
        setTimeout(function() {
          overlay2.style.opacity = '0';
          setTimeout(function() { overlay2.style.display = 'none'; }, 600);
          if (window._initApp) window._initApp();
        }, 400);
      }
      return;
    }

    if (data.type === 'log') {
      var text = data.text;
      // Extract provider stats from log if possible
      if (text.includes('[DISPATCH]') && text.includes('->')) {
        var parts = text.split('->');
        var provider = parts[1].split('(')[0].trim().toLowerCase();
        if (!providerStats[provider]) providerStats[provider] = { pass: 0, fail: 0 };
        if (text.includes('fehlgeschlagen')) providerStats[provider].fail++;
        else providerStats[provider].pass++;
      }

      var entry = document.createElement('div');
      entry.style.borderLeft = '2px solid #333';
      entry.style.paddingLeft = '5px';
      entry.style.marginBottom = '2px';
      entry.textContent = text;
            
      // Highlight errors
      if (text.includes('[ERROR]') || text.includes('fehlgeschlagen')) {
        entry.style.color = 'var(--danger)';
        if (!liveStats.isRunning) setBackgroundState('error', 5000);
      }

      if (logContainer) {
        logContainer.prepend(entry);
        if (logContainer.childNodes.length > 200) logContainer.removeChild(logContainer.lastChild);
      }
    }

    if (data.type === 'status') {
      var wasRunning = liveStats.isRunning;
      liveStats = Object.assign({}, liveStats, data.stats);
      updatePipeline(liveStats.activePhase || 'Idle');
      if (data.stats && data.stats.lastHeartbeat) liveStats.lastHeartbeat = data.stats.lastHeartbeat;
      // Forward to pipeline and minigame
      if (typeof Pipeline !== 'undefined') Pipeline.handleEvent(data);
      if (typeof MiniGame !== 'undefined') MiniGame.handlePipelineEvent(data);
      // Runtime melody: start on run begin, stop on run end.
      // Run-mode jingle (bass-heavy) also plays at run start.
      if (typeof AudioEngine !== 'undefined') {
        if (!wasRunning && liveStats.isRunning) {
          AudioEngine.playJingle('run');        // bass-heavy intro jingle
          AudioEngine.startRuntimeMelody(1000); // emergent DB sonification
        } else if (wasRunning && !liveStats.isRunning) {
          AudioEngine.stopRuntimeMelody();
        }
        // Feed runtime data for emergent sonification
        if (liveStats.isRunning) {
          AudioEngine.feedRuntimeData({
            qualityScore: liveStats.cacheHits > 0 ? Math.round((liveStats.cacheHits / Math.max(1, liveStats.newTranslations + liveStats.cacheHits)) * 100) : 50,
            stringLength: liveStats.filesScanned > 0 ? Math.round((liveStats.newTranslations / liveStats.filesScanned) * 80 + 10) : 30,
            provider: liveStats.activePhase || 'unknown',
            batchProgress: liveStats.filesScanned > 0 ? (liveStats.newTranslations / Math.max(1, liveStats.filesScanned)) : 0,
            errorRate: liveStats.qaFailures > 0 ? liveStats.qaFailures / Math.max(1, liveStats.newTranslations + liveStats.cacheHits) : 0,
            batchSize: liveStats.totalBatches || 24
          });
        }
      }
    }

    // ── Pipeline Events → Pipeline Engine + Minigame ──────────────
    if (data.type === 'batch_sent' || data.type === 'batch_received' || data.type === 'batch_garbage' || data.type === 'item' || data.type === 'item_saved') {
      if (typeof Pipeline !== 'undefined') Pipeline.handleEvent(data);
      if (typeof MiniGame !== 'undefined') MiniGame.handlePipelineEvent(data);
    }

    if (data.type === 'payload') {
      if (data.payloadType === 'REQUEST') {
        termReq.textContent = data.content;
        reqProvider.textContent = data.provider.toUpperCase();
        termRes.textContent = 'Warte auf Antwort...';
        resTime.textContent = '-';
        var llmProv = document.getElementById('stream-llm-provider');
        var llmReq = document.getElementById('stream-llm-req-content');
        if (llmProv) llmProv.textContent = data.provider.toUpperCase();
        if (llmReq) llmReq.textContent = typeof data.content === 'string' ? data.content.substring(0, 2000) : JSON.stringify(data.content, null, 2).substring(0, 2000);
      } else {
        termRes.textContent = data.content;
        resTime.textContent = new Date().toLocaleTimeString();
        var llmTime = document.getElementById('stream-llm-time');
        var llmRes = document.getElementById('stream-llm-res-content');
        if (llmTime) llmTime.textContent = new Date().toLocaleTimeString();
        if (llmRes) llmRes.textContent = typeof data.content === 'string' ? data.content.substring(0, 2000) : JSON.stringify(data.content, null, 2).substring(0, 2000);
      }
    }

    if (data.type === 'db-sample') {
      if (dbSamplesContainer.querySelector('.stat-label')) {
        dbSamplesContainer.innerHTML = '';
      }
      var card = document.createElement('div');
      card.className = 'sample-card';
      card.style.transition = 'opacity 0.3s';
      card.innerHTML = '<div class="sample-source">' + data.source.substring(0, 100) + (data.source.length > 100 ? '...' : '') + '</div>' +
        '<div class="sample-target">' + data.target.substring(0, 100) + (data.target.length > 100 ? '...' : '') + '</div>';
      dbSamplesContainer.prepend(card);
      if (dbSamplesContainer.childNodes.length > 50) dbSamplesContainer.removeChild(dbSamplesContainer.lastChild);
    }
  };

  evtSource.onerror = function() {
    try { evtSource.close(); } catch (e) {}
    evtSource = null;
    setTimeout(connectLogs, 2000);
  };
}
