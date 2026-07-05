// =============================================================================
// MODULE: ui-sse.js — SSE connection + log handling + DB samples
// Depends on: state.js, ui-core.js
// =============================================================================
 
/* global evtSource:writable, providerStats:writable, liveStats:writable, logContainer:writable, dbSamplesContainer:writable, termReq:writable, reqProvider:writable, termRes:writable, resTime:writable, setBackgroundState:writable, updatePipeline:writable */
/* exported connectLogs, syxhl, escHtml */

// =============================================================================
// SHARED UTILITY — HTML escaping (used by ui-sse, ui-data, and others)
// =============================================================================

/**
 * Escapes HTML special characters. Used by syxhl(), _renderJsonTree, and ui-data.js.
 * @param {*} val - Value to escape
 * @param {boolean} [quotes=false] - Also escape " and '
 * @returns {string}
 */
function escHtml(val, quotes) {
  if (val == null) return '';
  var s = String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  if (quotes) {
    s = s.replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }
  return s;
}
window.escHtml = escHtml;

// =============================================================================
// SYNTAX HIGHLIGHTING — syxhl(text, mode)
// Requirements: 3.1–3.9
// =============================================================================

function syxhl(text, mode) {
  if (text == null) return '';
  var safe = escHtml(text);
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
  evtSource = new EventSource('/api/logs?session=' + encodeURIComponent(sessionId || ''));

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

    // ── SSE Data Broadcasts (replaces frontend polling) ────────────
    if (data.type === 'health') {
      if (window._applyHealthSSE) window._applyHealthSSE(data);
    }

    if (data.type === 'db_stats') {
      if (window._applyDbStatsSSE) window._applyDbStatsSSE(data.stats);
    }

    if (data.type === 'preflight') {
      if (window._applyPreflightSSE) window._applyPreflightSSE(data.warning);
    }

    if (data.type === 'backups') {
      if (window._applyBackupsSSE) window._applyBackupsSSE(data.mods);
    }

    if (data.type === 'runtime_score') {
      if (window._applyRuntimeScoreSSE) window._applyRuntimeScoreSSE(data.data);
    }

    // ── Pipeline Events → Pipeline Engine + Minigame ──────────────
    if (data.type === 'batch_sent' || data.type === 'batch_received' || data.type === 'batch_garbage' || data.type === 'item' || data.type === 'item_saved') {
      if (typeof Pipeline !== 'undefined') Pipeline.handleEvent(data);
      if (typeof MiniGame !== 'undefined') MiniGame.handlePipelineEvent(data);
    }

    if (data.type === 'payload') {
      // BUG C2 FIX: Parse pipeline stage from payloadType.
      // client-factory.js sends staged types like 'REQUEST [translate]',
      // 'RESPONSE [polish]' etc. Extract stage for request/response correlation.
      var _stageMatch = String(data.payloadType || '').match(/\[([^\]]+)\]/);
      var _payloadStage = _stageMatch ? _stageMatch[1].toLowerCase() : null;

      if (String(data.payloadType || '').indexOf('REQUEST') === 0) {
        // Track active stage (not provider) so we can correlate with the response.
        // Provider fallback (Groq→OpenRouter) is legitimate and must not be rejected.
        window._activePayloadStage = _payloadStage;
        window._activePayloadProvider = data.provider;
        window._activePayloadTime = Date.now();

        // Parse content to object for tree-view; fall back to raw text
        var parsedContent = _jtParseContent(data.content);
        if (termReq) termReq.innerHTML = _renderJsonTree(parsedContent, 2);
        if (reqProvider) reqProvider.textContent = data.provider.toUpperCase() + (_payloadStage ? ' [' + _payloadStage + ']' : '');
        if (termRes) termRes.textContent = (window.t || function(k){return k;})('sse.waitingForResponse');
        if (resTime) resTime.textContent = '-';
        var llmProv = document.getElementById('stream-llm-provider');
        var llmReq = document.getElementById('stream-llm-req-content');
        if (llmProv) llmProv.textContent = data.provider.toUpperCase();
        if (llmReq) llmReq.innerHTML = _renderJsonTree(parsedContent, 2);
      } else {
        var parsedRes = _jtParseContent(data.content);
        if (termRes) termRes.innerHTML = _renderJsonTree(parsedRes, 2);
        if (resTime) resTime.textContent = new Date().toLocaleTimeString();

        // Stage-mismatch warning: if the response stage differs from the active
        // request stage, show a visual indicator instead of dropping the response.
        // This handles the case where a translate-phase request is displayed
        // alongside a polish-phase response — both are shown, but the user
        // sees they don't belong together.
        var _resStage = _payloadStage;
        var _reqStage = window._activePayloadStage;
        if (_reqStage && _resStage && _reqStage !== _resStage) {
          var _resContainer = document.getElementById('term-res');
          if (_resContainer) {
            _resContainer.style.borderLeft = '3px solid var(--warning, #f0ad4e)';
            _resContainer.title = 'Stage mismatch: request [' + _reqStage + '] ≠ response [' + _resStage + ']';
          }
          // Also show stage in the response provider label
          var resProvider = document.getElementById('res-provider');
          if (resProvider) resProvider.textContent = data.provider.toUpperCase() + ' [' + _resStage + ']';
        } else {
          var _resContainerClear = document.getElementById('term-res');
          if (_resContainerClear) {
            _resContainerClear.style.borderLeft = '';
            _resContainerClear.title = '';
          }
        }
        var llmTime = document.getElementById('stream-llm-time');
        var llmRes = document.getElementById('stream-llm-res-content');
        if (llmTime) llmTime.textContent = new Date().toLocaleTimeString();
        if (llmRes) llmRes.innerHTML = _renderJsonTree(parsedRes, 2);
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
      // Clickable: open Database tab with source text pre-filled in search
      card.setAttribute('data-source', data.source || '');
      card.onclick = function() {
        var src = this.getAttribute('data-source') || '';
        if (typeof switchTab === 'function') switchTab('database');
        setTimeout(function() {
          var searchEl = document.getElementById('db-search');
          if (searchEl) {
            searchEl.value = src.substring(0, 80);
            if (typeof searchDb === 'function') searchDb();
          }
        }, 200);
      };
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
  json = escHtml(json);
  return        json.replace(/("(\u[a-zA-Z0-9]{4}|\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g, function (match) {
    var cls = 'hl-val';
    if (/^"/.test(match)) {
      if (/:$/.test(match)) { cls = 'hl-key'; }
      else { cls = 'hl-str'; }
    } else if (/true|false|null/.test(match)) { cls = 'hl-key'; }
    return '<span class="' + cls + '">' + match + '</span>';
  });
}
window._syntaxHighlightJson = _syntaxHighlightJson;

// ── Parse content for JSON tree ─────────────────────────────────────
function _jtParseContent(content) {
  if (typeof content === 'string') {
    try { return JSON.parse(content); } catch(e) { return content; }
  }
  return content;
}

// ── JSON Tree View — collapsible like DevTools Network tab ──────────
// Renders any JS value as an interactive tree with collapse/expand
// and copy-to-clipboard buttons on every leaf value.
// collapsedDepth: auto-collapse nodes at this depth and beyond (default 2)
function _renderJsonTree(obj, collapsedDepth) {
  if (collapsedDepth === undefined) collapsedDepth = 2;
  var uid = '_jt_' + (++_jtUid);
  var nodeCounter = 0; // safe counter-based IDs (avoids querySelector issues with special chars)

  function esc(s) { return escHtml(s, true); }

  function renderVal(val, key, depth) {
    if (val === null) {
      return '<span class="jt-key">' + esc(key) + '</span>: <span class="jt-null">null</span>';
    }
    var t = typeof val;
    if (t === 'boolean') {
      return '<span class="jt-key">' + esc(key) + '</span>: <span class="jt-bool">' + val + '</span>';
    }
    if (t === 'number') {
      return '<span class="jt-key">' + esc(key) + '</span>: <span class="jt-num">' + val + '</span>';
    }
    if (t === 'string') {
      var raw = String(val);
      var display = esc(val);
      var tooLong = display.length > 80;
      var short = tooLong ? display.substring(0, 77) + '…' : display;
      var titleAttr = tooLong ? ' title="' + esc(val) + '"' : '';
      return '<span class="jt-key">' + esc(key) + '</span>: <span class="jt-str"' + titleAttr + '>"' + short + '"</span>' +
                '<span class="jt-copy" data-copy-raw="' + esc(raw) + '" title="Kopieren">📋</span>';
    }
    if (Array.isArray(val)) {
      return renderContainer(val, key, depth, '[', ']');
    }
    if (t === 'object') {
      return renderContainer(val, key, depth, '{', '}');
    }
    return '<span class="jt-key">' + esc(key) + '</span>: <span class="jt-str">"' + esc(String(val)) + '"</span>';
  }

  function renderContainer(obj, key, depth, openBracket, closeBracket) {
    var nodeId = uid + '_n' + (++nodeCounter);
    var keys = Object.keys(obj);
    var isRoot = (key === undefined || key === null);
    var entryCount = keys.length;
    var childDepth = depth + 1; // always increment depth (FIX: was isRoot ? depth : depth + 1)
    var shouldCollapse = (collapsedDepth > 0 && childDepth > collapsedDepth) || entryCount > 20;
    var toggleClass = 'jt-toggle ' + (shouldCollapse ? 'collapsed' : 'expanded');
    var childrenClass = 'jt-children' + (shouldCollapse ? ' collapsed' : '');

    var header = '';
    if (!isRoot) {
      header = '<span class="jt-toggle ' + toggleClass + '" data-node="' + nodeId + '"></span>' +
                '<span class="jt-key">' + esc(key) + '</span>: <span class="jt-bracket">' + openBracket + '</span>' +
                (shouldCollapse ? ' <span class="jt-count">' + entryCount + ' items</span>' : '');
    }

    var lines = '';
    if (!shouldCollapse) {
      lines = keys.map(function(k, i) {
        var comma = (i < keys.length - 1) ? '<span class="jt-comma">,</span>' : '';
        return '<div class="jt-line" style="padding-left:' + (isRoot ? 0 : 16) + 'px">' +
                    renderVal(obj[k], k, childDepth) + comma + '</div>';
      }).join('');
    }

    var footer = '<span class="jt-bracket">' + closeBracket + '</span>';
    var cls = isRoot ? 'jt-node jt-node-root' : 'jt-node';

    if (isRoot) {
      // Root: toggle + bracket ABOVE children
      return '<div class="' + cls + '">' +
                '<div class="jt-line"><span class="jt-toggle ' + toggleClass + '" data-node="' + nodeId + '"></span>' +
                '<span class="jt-bracket">' + openBracket + '</span>' +
                (shouldCollapse ? ' <span class="jt-count">' + entryCount + ' items</span>' : '') + '</div>' +
                '<div class="' + childrenClass + '" data-children="' + nodeId + '">' + lines + '</div>' +
                '<div class="jt-line"><span class="jt-bracket">' + closeBracket + '</span></div>' +
                '</div>';
    }
    // Non-root: header line above children, bracket closes after
    return '<div class="' + cls + '">' +
            '<div class="jt-line">' + header + '</div>' +
            '<div class="' + childrenClass + '" data-children="' + nodeId + '">' + lines + '</div>' +
            '<div class="jt-line">' + footer + '</div>' +
            '</div>';
  }

  // ── Handle top-level ──────────────────────────────────────────
  if (obj === null) return '<div class="jt-container"><span class="jt-null">null</span></div>';
  if (obj === undefined) return '<div class="jt-container"><span class="jt-null">undefined</span></div>';
  var t = typeof obj;
  if (t === 'string') {
    var sRaw = String(obj);
    var sDisplay = esc(obj);
    var sTooLong = sDisplay.length > 80;
    var sShort = sTooLong ? sDisplay.substring(0, 77) + '…' : sDisplay;
    var sTitle = sTooLong ? ' title="' + esc(obj) + '"' : '';
    return '<div class="jt-container"><span class="jt-str"' + sTitle + '>"' + sShort + '"</span>' +
            '<span class="jt-copy" data-copy-raw="' + esc(sRaw) + '" title="Kopieren">📋</span></div>';
  }
  if (t === 'number') return '<div class="jt-container"><span class="jt-num">' + obj + '</span></div>';
  if (t === 'boolean') return '<div class="jt-container"><span class="jt-bool">' + obj + '</span></div>';

  try {
    return '<div class="jt-container" onclick="_jtHandleTreeClick(event)">' +
            renderContainer(obj, null, 0, Array.isArray(obj) ? '[' : '{', Array.isArray(obj) ? ']' : '}') +
            '</div>';
  } catch(e) {
    return '<div class="jt-container"><span class="jt-str">' + esc(String(obj)) + '</span></div>';
  }
}
var _jtUid = 0;

// ── Tree click handler (delegated) ──────────────────────────────────
function _jtHandleTreeClick(e) {
  var target = e.target;
  // Collapse / expand toggle
  if (target.classList.contains('jt-toggle')) {
    var nodeId = target.getAttribute('data-node');
    var children = document.querySelector('[data-children="' + nodeId + '"]');
    if (!children) return;
    var isCollapsed = children.classList.toggle('collapsed');
    target.classList.toggle('expanded', !isCollapsed);
    target.classList.toggle('collapsed', isCollapsed);
    // Update count display visibility in parent line
    var parentLine = target.closest('.jt-line');
    var countEl = parentLine ? parentLine.querySelector('.jt-count') : null;
    if (countEl) countEl.style.display = isCollapsed ? 'inline' : 'none';
    return;
  }
  // Copy button — uses data-copy-raw for unescaped clipboard text
  if (target.classList.contains('jt-copy')) {
    var copyVal = target.getAttribute('data-copy-raw');
    if (!copyVal) return;
    // Decode HTML entities for clipboard
    var txt = document.createElement('textarea');
    txt.innerHTML = copyVal;
    var decoded = txt.value;
    navigator.clipboard.writeText(decoded).then(function() {
      target.classList.add('copied');
      setTimeout(function() { target.classList.remove('copied'); }, 1200);
    }).catch(function() {
      // Fallback for older browsers
      var ta = document.createElement('textarea');
      ta.value = decoded;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      target.classList.add('copied');
      setTimeout(function() { target.classList.remove('copied'); }, 1200);
    });
    return;
  }
}
window._jtHandleTreeClick = _jtHandleTreeClick;
window._renderJsonTree = _renderJsonTree;
