/**
 * leaderboard.js — SyxBridge Pipeline Leaderboard
 *
 * Local JSON leaderboard (core/data/leaderboard.json).
 * Hall-of-Fame style display on stage edge, Top 10.
 * Score submission shows exactly what is sent.
 * No source/target strings, no file paths in payload without explicit opt-in.
 */

'use strict';

var Leaderboard = (function() {
  var _entries = [];
  var _loading = false;
  var tk = (typeof window !== 'undefined' && window.t) ? window.t : function(k) { return k; };

  // ─── Load from server ───────────────────────────────────────────────────
  function load(callback) {
    if (_loading) return;
    _loading = true;
    apiClient('/api/leaderboard').then(function(data) {
      _entries = (data && data.entries) ? data.entries : [];
      _loading = false;
      if (callback) callback(_entries);
    }).catch(function() {
      _loading = false;
      if (callback) callback([]);
    });
  }

  // ─── Submit score ───────────────────────────────────────────────────────
  function submit(scoreData, callback) {
    // Payload transparency: show exactly what is sent
    var payload = {
      score: scoreData.score || 0,
      hits: scoreData.hits || 0,
      misses: scoreData.misses || 0,
      maxCombo: scoreData.maxCombo || 0,
      totalNotes: scoreData.totalNotes || 0,
      accuracy: scoreData.accuracy || 0,
      durationMs: scoreData.durationMs || 0,
      timestamp: new Date().toISOString(),
      // Provider mix (no keys, no strings, no paths)
      providerMix: scoreData.providerMix || {},
      // Version
      version: 'v0.25.0'
      // NOTE: No source/target strings. No file paths. Explicit opt-in only.
    };

    apiClient('/api/leaderboard', { body: payload }).then(function(result) {
      if (result && result.entries) {
        _entries = result.entries;
      }
      if (callback) callback(result);
    }).catch(function(err) {
      if (callback) callback({ ok: false, error: err.message || tk('leaderboard.networkError') });
    });
  }

  // ─── Get entries ────────────────────────────────────────────────────────
  function getEntries() {
    return _entries.slice(0, 10); // Top 10
  }

  // ─── Render Hall-of-Fame overlay ────────────────────────────────────────
  function renderOverlay(container) {
    if (!container) return;
    var entries = getEntries();
    var html = '';
    html += '<div class="pipeline-overlay-header">';
    html += '<span>' + tk('leaderboard.hallOfFame') + '</span>';
    html += '<span class="txt-xs txt-muted">' + tk('leaderboard.top10') + '</span>';
    html += '</div>';
    html += '<div class="pipeline-overlay-body">';

    if (entries.length === 0) {
      html += '<div class="txt-muted txt-xs" style="text-align:center;padding:16px 0;">' + tk('leaderboard.noEntries') + '</div>';
    } else {
      for (var i = 0; i < entries.length; i++) {
        var e = entries[i];
        var rank = i + 1;
        var medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : rank + '.';
        var date = e.timestamp ? new Date(e.timestamp).toLocaleDateString('de-DE', { day: '2-digit', month: 'short' }) : '-';
        html += '<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.03);font-size:0.68rem;">';
        html += '<span style="width:24px;text-align:center;">' + medal + '</span>';
        html += '<span class="txt-mono" style="flex:1;color:var(--accent);font-weight:600;">' + (e.score || 0) + '</span>';
        html += '<span class="txt-muted txt-xs">' + (e.hits || 0) + '/' + (e.totalNotes || 0) + '</span>';
        html += '<span class="txt-muted txt-xs" style="width:50px;text-align:right;">' + date + '</span>';
        html += '</div>';
      }
    }

    html += '</div>';
    container.innerHTML = html;
  }

  // ─── Render submit dialog ───────────────────────────────────────────────
  function renderSubmitDialog(scoreData) {
    var html = '';
    html += '<div style="background:var(--surface-2);border:1px solid var(--border-hi);border-radius:var(--radius-lg);padding:20px;max-width:400px;width:90%;">';
    html += '<h3 style="color:var(--accent);margin-bottom:12px;">' + tk('leaderboard.submitScore') + '</h3>';
    html += '<div style="background:rgba(255,255,255,0.02);border:1px solid var(--border);border-radius:6px;padding:10px;margin-bottom:12px;font-size:0.72rem;font-family:var(--mono);">';
    html += '<div style="margin-bottom:6px;"><span class="txt-muted">Score:</span> <span class="txt-accent" style="font-weight:700;">' + (scoreData.score || 0) + '</span></div>';
    html += '<div style="margin-bottom:6px;"><span class="txt-muted">' + tk('leaderboard.hits') + ':</span> ' + (scoreData.hits || 0) + ' / ' + (scoreData.totalNotes || 0) + '</div>';
    html += '<div style="margin-bottom:6px;"><span class="txt-muted">Max Combo:</span> ' + (scoreData.maxCombo || 0) + '</div>';
    html += '<div style="margin-bottom:6px;"><span class="txt-muted">' + tk('leaderboard.accuracy') + ':</span> ' + ((scoreData.accuracy || 0) * 100).toFixed(0) + '%</div>';
    html += '<div><span class="txt-muted">' + tk('leaderboard.duration') + ':</span> ' + ((scoreData.durationMs || 0) / 1000).toFixed(1) + 's</div>';
    html += '</div>';
    html += '<div class="txt-xs txt-muted" style="margin-bottom:14px;line-height:1.4;">';
    html += '⚠️ Gesendet werden nur anonymisierte Metriken (Score, Treffer, Combo). ';
    html += 'Keine Übersetzungsinhalte, keine Dateipfade.';
    html += '</div>';
    html += '<div style="display:flex;gap:8px;justify-content:flex-end;">';
    html += '<button onclick="closeLeaderboardSubmit()" class="btn-secondary" style="width:auto;padding:6px 14px;">' + tk('leaderboard.cancel') + '</button>';
    html += '<button onclick="submitLeaderboardScore()" class="btn-primary" style="width:auto;padding:6px 16px;">' + tk('leaderboard.submitAnon') + '</button>';
    html += '</div>';
    html += '</div>';
    return html;
}

  // ─── Export Highscores + Logs as ZIP + mailto ────────────────────────────
  async function exportDataForEmail() {
    try {
      var res = await apiClient('/api/export-bundle');
      if (!res || !res.ok) throw new Error(res?.error || 'Export failed');
      
      // Create blob from base64
      var byteChars = atob(res.bundleBase64);
      var byteNumbers = new Array(byteChars.length);
      for (var i = 0; i < byteChars.length; i++) byteNumbers[i] = byteChars.charCodeAt(i);
      var byteArray = new Uint8Array(byteNumbers);
      var blob = new Blob([byteArray], { type: 'application/zip' });
      
      // Create download link
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'syxbridge-export-' + new Date().toISOString().slice(0,10) + '.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      // Prepare mailto with subject/body
      var subject = encodeURIComponent('SyxBridge Export - ' + new Date().toLocaleDateString('de-DE'));
      var body = encodeURIComponent('Anhang: syxbridge-export.zip\n\nHighscores, Logs und Metriken aus dem letzten Run.\n\n---\nSyxBridge Auto-Export');
      window.location.href = 'mailto:?subject=' + subject + '&body=' + body;
      
      return { ok: true };
    } catch (e) {
      console.error('[Export] Failed:', e);
      alert((window.t || function(k){return k;})('alerts.exportFailed') + ': ' + e.message);
      return { ok: false, error: e.message };
    }
  }
  window.exportDataForEmail = exportDataForEmail;

  // ─── Public API ─────────────────────────────────────────────────────────
  return {
    load: load,
    submit: submit,
    getEntries: getEntries,
    renderOverlay: renderOverlay,
    renderSubmitDialog: renderSubmitDialog,
    exportDataForEmail: exportDataForEmail
  };
})();

if (typeof window !== 'undefined') {
  window.Leaderboard = Leaderboard;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Leaderboard;
}

