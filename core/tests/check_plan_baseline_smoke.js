/**
 * check_plan_baseline_smoke.js — Smoke-Tests für PLAN.md Baseline-Checker
 *
 * Strategie: ruft `checkPlanBaseline()` direkt auf (kein Subprocess-Spawn)
 * mit Mock-Console + Mock-Process-Exit. Eliminiert die Pipe-Closure-Flakes
 * die bei der vorherigen Subprocess-Variante auftraten.
 *
 * Cases:
 *   Unit (4):  extractK6Hash — backtick/bare/no-row/no-hash
 *   E2E  (5):  A K-6 == HEAD     → kein Drift, exit 0
 *              B K-6 N hinter     → Drift-Warn, exit 0
 *              C K-6 N hinter     → Drift-Enforce, exit 1
 *              D keine K-6 Zeile   → INFO, exit 0
 *              E orphan Hash       → NON_ANCESTOR, exit 0
 *
 * Exit: 0 = alle Cases PASS, 1 = mindestens ein FAIL
 */

'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const { extractK6Hash, checkPlanBaseline } = require('../scripts/check_plan_baseline');

const WIN_OPT = process.platform === 'win32'
  ? { windowsHide: true, creationFlags: 0x08000000, encoding: 'utf8' }
  : { encoding: 'utf8' };

let _pass = 0;
let _fail = 0;
const _checks = [];

function record(name, ok, detail) {
  _checks.push({ name, ok, detail });
  if (ok) _pass++; else _fail++;
}

function check(name, fn) {
  try {
    fn();
    record(name, true, 'PASS');
  } catch (e) {
    record(name, false, `THREW: ${e.message || e}`);
  }
}

function expect(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error(`${msg}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

/**
 * Mockt console.log + process.exit und führt fn() aus.
 * Returnt { captured: string, exitCode: number }.
 * Wenn process.exit(N) gerufen wird, wird der Throw durch Pattern abgefangen.
 */
function captureRun(fn) {
  const origLog = console.log;
  const origExit = process.exit;
  let captured = '';
  console.log = (...args) => { captured += args.join(' ') + '\n'; };
  process.exit = (code) => { throw new Error('__EXIT_' + code + '__'); };
  try {
    fn();
    return { captured, exitCode: 0 };
  } catch (e) {
    const m = e.message || '';
    const exitMatch = m.match(/^__EXIT_(\d+)__$/);
    if (exitMatch) return { captured, exitCode: parseInt(exitMatch[1], 10) };
    throw e;
  } finally {
    console.log = origLog;
    process.exit = origExit;
  }
}

// Echte Hashes via spawnSync — mit WIN_OPT (sonst Windows-Flappe)
const realHead = spawnSync('git', ['rev-parse', 'HEAD'], WIN_OPT).stdout.trim();
const realGrandParent = spawnSync('git', ['rev-parse', 'HEAD~2'], WIN_OPT).stdout.trim();
const orphanHash = '0'.repeat(40);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plnbaseline-'));
function fixture(name, content) {
  const fp = path.join(tmp, name);
  fs.writeFileSync(fp, content);
  return fp;
}

console.log('============================================');
console.log('  PLAN.md Baseline-Check — Smoke (4 unit + 5 e2e)');
console.log('============================================\n');

// ── Unit tests ─────────────────────────────────────────────────────────
check('unit: extractK6Hash mit Backtick-Hex', () => {
  const r = extractK6Hash('| K-6 | HEAD bei `abc1234` |');
  expect(r.hash, 'abc1234', 'hash');
  expect(r.line, 1, 'line');
});

check('unit: extractK6Hash ohne Backtick (Bare-Hex nach HEAD bei)', () => {
  const r = extractK6Hash('| K-6 | HEAD bei def5678 (kein Backtick) |');
  expect(r.hash, 'def5678', 'hash');
});

check('unit: extractK6Hash: keine K-6 Zeile → null', () => {
  const r = extractK6Hash('| K-2 | something |\n| K-3 | another |');
  expect(r, null, 'ganzes return');
});

check('unit: extractK6Hash: K-6 Zeile vorhanden, kein Hash → hash=null aber line gesetzt', () => {
  const r = extractK6Hash('| K-6 | header ohne Hash |');
  expect(r.line, 1, 'line');
  expect(r.hash, null, 'hash');
});

// ── End-to-end via direct function call ────────────────────────────────
check('A-K6-EQUALS-HEAD: Marker == HEAD → "Kein Drift", exit 0', () => {
  const fp = fixture('A.md', `| K-6 | HEAD bei \`${realHead}\` |`);
  const out = captureRun(() => checkPlanBaseline({ planPath: fp, headHash: realHead, mode: 'warn' }));
  if (!out.captured.includes('Kein Drift')) throw new Error('stdin: ' + out.captured.slice(0, 200));
  if (out.exitCode !== 0) throw new Error('exit code = ' + out.exitCode);
});

check('B-K6-DRIFT-WARN: Marker 2 Commits hinter HEAD → Drift-Warn, exit 0', () => {
  const fp = fixture('B.md', `| K-6 | HEAD bei \`${realGrandParent}\` |`);
  const out = captureRun(() => checkPlanBaseline({ planPath: fp, headHash: realHead, mode: 'warn' }));
  if (out.exitCode !== 0) throw new Error('exit code = ' + out.exitCode + ' (should be 0 in warn)');
  if (!out.captured.includes('hinter HEAD') && !out.captured.includes('vor HEAD')) {
    throw new Error('missing drift direction');
  }
});

check('C-K6-DRIFT-ENFORCE: Marker 2 Commits hinter HEAD → exit 1', () => {
  const fp = fixture('C.md', `| K-6 | HEAD bei \`${realGrandParent}\` |`);
  const out = captureRun(() => checkPlanBaseline({ planPath: fp, headHash: realHead, mode: 'enforce' }));
  if (out.exitCode !== 1) throw new Error('exit code = ' + out.exitCode + ' (should be 1 in enforce)');
});

check('D-NO-K6-ROW: keine K-6 Zeile → INFO-Message, exit 0', () => {
  const fp = fixture('D.md', '| K-2 | something |\n| K-3 | another |');
  const out = captureRun(() => checkPlanBaseline({ planPath: fp, headHash: realHead, mode: 'warn' }));
  if (!out.captured.includes('Keine K-6 Baseline-Marker-Zeile')) throw new Error('INFO missing in: ' + out.captured.slice(0, 200));
});

check('E-NON-ANCESTOR: orphan Hash 0{40} → "KEIN Vorfahre", exit 0', () => {
  const fp = fixture('E.md', `| K-6 | HEAD bei \`${orphanHash}\` |`);
  const out = captureRun(() => checkPlanBaseline({ planPath: fp, headHash: realHead, mode: 'warn' }));
  if (!out.captured.includes('KEIN Vorfahre')) throw new Error('NON_ANCESTOR missing in: ' + out.captured.slice(0, 200));
});

// ── Results ────────────────────────────────────────────────────────────
console.log(`${'─'.repeat(60)}`);
console.log(`  ${_pass}/${_checks.length} PASS, ${_fail} FAIL`);
console.log(`${'─'.repeat(60)}\n`);
if (_fail > 0) {
  for (const c of _checks.filter(c => !c.ok)) {
    console.log(`  ❌ ${c.name}: ${c.detail}`);
  }
  console.log('❌ Smoke-Test FEHLGESCHLAGEN');
  process.exit(1);
}
console.log('✅ Smoke-Test alle Cases PASS');

fs.rmSync(tmp, { recursive: true, force: true });
process.exit(0);
