// =============================================================================
// MODULE: ui-sse.js — SSE connection + log handling + DB samples
// Depends on: state.js, ui-core.js
// =============================================================================
 
/* global evtSource:writable, providerStats:writable, liveStats:writable, logContainer:writable, dbSamplesContainer:writable, termReq:writable, reqProvider:writable, termRes:writable, resTime:writable, setBackgroundState:writable, updatePipeline:writable */
/* exported connectLogs, syxhl */

// =============================================================================
// SYNTAX HIGHLIGHTING — syxhl(text, mode)
// Requirements: 3.1–3.9
// =============================================================================

function syxhl(text, mode) {
    if (text == null) return '';
    var safe = String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    if (safe === '') return '';
    if (mode === 'sos') {
        return safe.replace(
            /^([A-Z_][A-Z0-9_]*)\s*:\s*(".*?"|[^\s].*)$/gm,
            '<span class="hl-key">$1</span>: <span class="hl-str">$2</span>'
        );
    }
    if (mode === 'key-value') {
        return safe.replace(
            /^([^=\s]+)=(.*)$/gm,
            '<span class="hl-key">$1</span>=<span class="hl-val">$2</span>'
        );
    }
    if (mode === 'json') {
        safe = safe.replace(/"([^"]+)"(\s*:)/g, '<span class="hl-key">"$1"</span>$2');
        safe = safe.replace(/:\s*("([^"]*)")/g, ': <span class="hl-str">$1</span>');
        safe = safe.replace(/:\s*(\d+\.?\d*)/g, ': <span class="hl-num">$1</span>');
        return safe;
    }
    if (mode === 'plain') {
        safe = safe.replace(/\[ERROR[^\]]*\]/g, '<span class="hl-err">$&</span>');
        safe = safe.replace(/\[([A-Z_]+)\]/g, '<span class="hl-tag">[$1]</span>');
        safe = safe.replace(/\b(\d+)\b/g, '<span class="hl-num">$1</span>');
        return safe;
    }
    return safe;
}

// =============================================================================

// Pipeline-phase audio tracker — drives AudioEngine.setMode() on transitions.
// Initialised to null so the first phase observation always triggers setMode().
var _lastAudioPhase = null;

function connectLogs() {
  if (evtSource) {
    try { evtSource.close(); } catch (e) {}
  }
  evtSource = new EventSource('/api/logs');

  evtSource.onmessage = function(e) {
    var data;
    try { data = JSON.parse(e.data); } catch (err) { return; }

    if (data.type === 'init_progress') {
      // Delegate to bootscreen sequencer (owns animation timeline)
      if (typeof window._updateBootProgress === 'function') {
        if (data.percent != null) window._updateBootProgress(data.percent, data.message);
      }
      return;
    }

    if (data.type === 'init_complete') {
      // Delegate dismiss/fade-out to the inline bootscreen sequencer
      // (mindestlaufzeit 2200ms enforced there). Hook name matches design doc spec.
      var bar2 = document.getElementById('init-progress-bar');
      if (bar2) bar2.style.width = '100%';
      var txt2 = document.getElementById('init-status-text');
      if (txt2) txt2.textContent = data.message || 'Bereit.';
      if (typeof window._onBootBackendReady === 'function') {
        window._onBootBackendReady();
      } else if (typeof window._playBootSequenceOutro === 'function') {
        // Backwards-compat alias (older sequencer naming)
        window._playBootSequenceOutro();
      } else {
        // Fallback: sequencer not loaded yet (e.g. cache miss) → call _initApp directly
        var overlay2 = document.getElementById('init-overlay');
        if (overlay2) overlay2.style.display = 'none';
        if (window._initApp) window._initApp();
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
      }      var entry = document.createElement('div');
      entry.style.borderLeft = '2px solid #333';
      entry.style.paddingLeft = '5px';
      entry.style.marginBottom = '2px';
      entry.style.fontFamily = 'var(--mono)';
      // Cluster C wire: apply syxhl() so log tags and numbers get color
      entry.innerHTML = syxhl(text.substring(0, 800), 'plain');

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
          // Bass-heavy intro jingle; onComplete advances to TRANSLATE only if no mode has been set yet
          // (avoids double-trigger when SSE phase updates already drove setMode).
          AudioEngine.playJingle('run', function() {
            if (typeof AudioEngine.getCurrentMode === 'function' && AudioEngine.getCurrentMode() === null) {
              if (typeof AudioEngine.setMode === 'function') AudioEngine.setMode('TRANSLATE');
              _lastAudioPhase = 'TRANSLATE';
            }
          });
          AudioEngine.startRuntimeMelody(1000); // emergent DB sonification
        } else if (wasRunning && !liveStats.isRunning) {
          AudioEngine.stopRuntimeMelody();
        }
        // Mode-driven BGM: detect phase transitions and call AudioEngine.setMode(...).
        // Mapping: 'idle'/'scan' → IDLE; 'translate' → TRANSLATE; 'qa' → QA; 'save' → SAVE.
        var ap;
        if (!liveStats.isRunning) ap = 'IDLE';
        else {
          var rawPhase = String(liveStats.activePhase || 'translate').toLowerCase();
          if (rawPhase === 'idle' || rawPhase === 'scan') ap = 'IDLE';
          else if (rawPhase === 'translate') ap = 'TRANSLATE';
          else if (rawPhase === 'qa') ap = 'QA';
          else if (rawPhase === 'save') ap = 'SAVE';
          else ap = 'IDLE'; // unknown phase -> safer fallback (TRANSLATE is jarring out-of-context)
        }
        if (ap !== _lastAudioPhase && typeof AudioEngine.setMode === 'function') {
          _lastAudioPhase = ap;
          AudioEngine.setMode(ap);
        }
        // Feed runtime data for emergent sonification (only while running); errorRate>5% triggers Broken_Minute interrupt in audio-engine.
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
        if (llmReq) llmReq.innerHTML = typeof data.content === 'string' ? data.content.substring(0, 2000) : _syntaxHighlightJson(data.content);
      } else {
        termRes.textContent = data.content;
        resTime.textContent = new Date().toLocaleTimeString();
        var llmTime = document.getElementById('stream-llm-time');
        var llmRes = document.getElementById('stream-llm-res-content');
        if (llmTime) llmTime.textContent = new Date().toLocaleTimeString();
        if (llmRes) llmRes.innerHTML = typeof data.content === 'string' ? data.content.substring(0, 2000) : _syntaxHighlightJson(data.content);
      }
    }

    if (data.type === 'db-sample') {
      if (dbSamplesContainer.querySelector('.stat-label')) {
        dbSamplesContainer.innerHTML = '';
      }
      var card = document.createElement('div');
      card.className = 'sample-card';
      card.style.transition = 'opacity 0.3s';
      // Cluster C wire: apply syxhl() in 'sos' mode for KEY:"value" segments
      // falls back gracefully for plain text.
      var srcShort = data.source.substring(0, 100);
      var tgtShort = data.target.substring(0, 100);
      var srcTail = data.source.length > 100 ? '…' : '';
      var tgtTail = data.target.length > 100 ? '…' : '';
      card.innerHTML =
        '<div class="sample-source">' + syxhl(srcShort, 'sos') + srcTail + '</div>' +
        '<div class="sample-target">' + syxhl(tgtShort, 'sos') + tgtTail + '</div>';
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

// ── JSON Syntax Highlighting ─────────────────────────────────────────
function _syntaxHighlightJson(obj) {
    if (!obj && obj !== 0 && obj !== false) return '';
    var json = typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2);
    if (typeof json !== 'string') return String(json);
    json = json.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return json.replace(/("(\u[a-zA-Z0-9]{4}|\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g, function (match) {
        var cls = 'hl-val';
        if (/^"/.test(match)) {
            if (/:$/.test(match)) { cls = 'hl-key'; }
            else { cls = 'hl-str'; }
        } else if (/true|false|null/.test(match)) { cls = 'hl-key'; }
        return '<span class="' + cls + '">' + match + '</span>';
    });
}
window._syntaxHighlightJson = _syntaxHighlightJson;
