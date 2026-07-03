'use strict';
const fs = require('fs');
const path = require('path');

function resolveRunsPath() {
  // All runtime logs in core/logs/ — keeps core/ root clean.
  const logsDir = path.join(__dirname, '..', 'logs');
  try { if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true }); } catch (_) {}
  return path.join(logsDir, 'runs.jsonl');
}
const RUNS_PATH = resolveRunsPath();

function createGateCounter(opts) {
  const o = opts || {};
  const logger = o.logger || null;
  const dryRun = !!o.dryRun;
  const source = String(o.source || 'unknown');

  const buckets = new Map();
  const startedAt = new Date().toISOString();
  const runId = 'gcrun-' + Date.now().toString(36);

  // safeLog — reduces 4x DRY violation in flush() (reviewer #3).
  function safeLog(type, data) {
    if (logger && typeof logger.logPayload === 'function') {
      try { logger.logPayload('gate_counter', type, data); } catch (_) {}
    }
  }

  function record(gateId, action, meta) {
    if (!dryRun) return;
    const a = String(action || 'unknown');
    const key = String(gateId) + '|' + a;
    let b = buckets.get(key);
    if (!b) {
      b = { gateId: String(gateId), action: a, n: 0, firstAt: new Date().toISOString(), lastAt: null, lastMeta: null };
      buckets.set(key, b);
    }
    b.n += 1;
    b.lastAt = new Date().toISOString();
    if (meta && typeof meta === 'object' && Object.keys(meta).length > 0) {
      b.lastMeta = Object.assign({}, meta);
    }
  }

  function summarize() {
    const list = Array.from(buckets.values());
    list.sort(function (x, y) { return (x.gateId + x.action).localeCompare(y.gateId + y.action); });
    const total = list.reduce(function (a, x) { return a + x.n; }, 0);
    return { runId: runId, startedAt: startedAt, source: source, dryRun: dryRun, total: total, gates: list };
  }

  function reset() { buckets.clear(); }

  function flush() {
    if (!dryRun) return null;
    const s = summarize();
    // newline (0x0A) via fromCharCode — no literal '\n' to avoid heredoc/escape-parser corruption in build pipelines (see docs/plans/HARDENING-DRY-RUN-GATE-COUNTER_2026-06-16.md §6). Do not revert to '\n'.
    const nl = String.fromCharCode(10);
    let fd = -1;
    try {
      fd = fs.openSync(RUNS_PATH, 'a');
      const obj = Object.assign({ kind: 'gate_counter_summary' }, s);
      const line = JSON.stringify(obj) + nl;
      const buf = Buffer.from(line, 'utf8');
      fs.writeSync(fd, buf, 0, buf.length, null);
      try { fs.fsyncSync(fd); } catch (e) { safeLog('fsync_warn', { err: String((e && e.message) || e) }); }
    } catch (err) {
      safeLog('flush_error', { err: String((err && err.message) || err) });
      return null;
    } finally {
      if (fd >= 0) { try { fs.closeSync(fd); } catch (_) {} }
    }
    safeLog('summary', s);
    return s;
  }

  return { record: record, summarize: summarize, reset: reset, flush: flush, runId: runId };
}

let _singleton = null;
function getGateCounter(opts) {
  if (!_singleton) _singleton = createGateCounter(opts || {});
  return _singleton;
}
function resetGateCounter() { _singleton = null; }

/**
 * safeRecord — fire-and-forget wrapper for getGateCounter().record().
 * Eliminates the `try { getGateCounter().record(...) } catch (_) {}` pattern
 * that was duplicated across dispatcher.js, exporter.js, and validator.js.
 * @param {string} gateId
 * @param {string} action
 * @param {object} [meta]
 */
function safeRecord(gateId, action, meta) {
  try { getGateCounter().record(gateId, action, meta || {}); } catch (_) {}
}

// ── OPT-5: GateCounter-Trends — Shield-Leak-Rate über Runs hinweg tracken ──
function computeShieldLeakTrend(options) {
  var opts = options || {};
  var maxRuns = opts.maxRuns || 10;
  var runsPath = opts.runsPath || RUNS_PATH;
  if (!fs.existsSync(runsPath)) return { trend: 'unknown', current: 0, previous: 0, delta: 0, runs: 0 };

  try {
    var content = fs.readFileSync(runsPath, 'utf8');
    var lines = content.split('\n').filter(function(l) { return l.trim(); });
    // Parse gate_counter_summary entries
    var summaries = [];
    for (var i = lines.length - 1; i >= 0 && summaries.length < maxRuns; i--) {
      try {
        var entry = JSON.parse(lines[i]);
        if (entry && entry.kind === 'gate_counter_summary' && entry.gates) {
          summaries.push(entry);
        }
      } catch (_) { /* skip malformed lines */ }
    }
    if (summaries.length < 2) return { trend: 'unknown', current: 0, previous: 0, delta: 0, runs: summaries.length };

    // Neuester Run zuerst (wir haben rückwärts geparst)
    summaries.reverse();
    var latest = summaries[summaries.length - 1];
    var prev = summaries[summaries.length - 2];

    function leakRate(summary) {
      var total = summary.total || 0;
      if (total === 0) return 0;
      var leaks = 0;
      for (var j = 0; j < summary.gates.length; j++) {
        var gate = summary.gates[j];
        if (gate.action === 'shield_leak' || gate.action === 'leak' || (gate.gateId && gate.gateId.indexOf('shield') !== -1)) {
          leaks += gate.n;
        }
      }
      return (leaks / total) * 100;
    }

    var currentRate = leakRate(latest);
    var previousRate = leakRate(prev);
    var delta = currentRate - previousRate;
    var trend = delta > 5 ? 'rising' : (delta < -5 ? 'falling' : 'stable');

    return { trend: trend, current: Math.round(currentRate * 10) / 10, previous: Math.round(previousRate * 10) / 10, delta: Math.round(delta * 10) / 10, runs: summaries.length };
  } catch (e) {
    return { trend: 'error', current: 0, previous: 0, delta: 0, runs: 0, error: e.message };
  }
}

function checkAndEscalateTrend(options) {
  var result = computeShieldLeakTrend(options);
  if (result.trend === 'rising' && result.current > 5) {
    console.warn('[GATE-COUNTER] ⚠️  Shield-Leak-Rate steigt: ' + result.previous + '% → ' + result.current + '% (+' + result.delta + '%). Eskalation empfohlen.');
  } else if (result.trend === 'stable' && result.current > 15) {
    console.warn('[GATE-COUNTER] ⚠️  Shield-Leak-Rate persistently hoch: ' + result.current + '%.');
  }
  return result;
}

module.exports = { createGateCounter: createGateCounter, getGateCounter: getGateCounter, resetGateCounter: resetGateCounter, safeRecord: safeRecord, RUNS_PATH: RUNS_PATH, computeShieldLeakTrend: computeShieldLeakTrend, checkAndEscalateTrend: checkAndEscalateTrend };
