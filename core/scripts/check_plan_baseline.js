/**
 * check_plan_baseline.js — PLAN.md K-6 Baseline Drift Detection
 *
 * Vergleicht die K-6 Session-Handoff-Marker-Zeile in PLAN.md §Bekannte
 * Einschränkungen gegen den aktuellen git HEAD und warnt bei Drift.
 *
 * Erkennt drei Drift-Klassen:
 *   1. DRIFT         — K-6 verweist auf einen Commit, der N Commits vor HEAD liegt
 *   2. NON_ANCESTOR  — K-6 verweist auf einen Commit, der kein Vorfahre von HEAD ist
 *                       (Force-Push oder Rebase vermutet)
 *   3. NO_K6_ROW     — K-6 Zeile fehlt komplett (nur Info, kein Drift)
 *
 * Verwendung:
 *   node core/scripts/check_plan_baseline.js                      # warn-Mode (default)
 *   node core/scripts/check_plan_baseline.js --enforce            # exit 1 bei Drift
 *   node core/scripts/check_plan_baseline.js --planpath Pfad/PLAN.md  # Synthetisch testen
 *   node core/scripts/check_plan_baseline.js --head abcdef0       # HEAD überschreiben
 *
 * Exit-Codes:
 *   0 = Marker vorhanden + synchron (oder im warn-Mode auch bei Drift)
 *   1 = Drift erkannt (nur im enforce-Mode)
 *
 * SSOT-Anker: PLAN.md §K-6 + `core/scripts/INDEX.md` Chain E (Doc-Consistency)
 * Referenziert von: Handshake-Sessions, CI (optional)
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { execSync, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_PLAN = path.join(ROOT, 'PLAN.md');

const WIN_OPT = process.platform === 'win32'
  ? { windowsHide: true, creationFlags: 0x08000000 }
  : {};

/**
 * Führt ein git-Kommando aus. Liefert null bei Fehler (kein throw).
 *
 * @param {string} cmd
 * @returns {string|null}
 */
function safeExec(cmd) {
  try {
    return execSync(cmd, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], ...WIN_OPT }).trim();
  } catch (e) {
    return null;
  }
}

/**
 * Extrahiert den Hex-Hash aus der K-6 Zeile. Bevorzugt das "HEAD bei"-Pattern
 * (semantisch eindeutig als Marker-Kennzeichnung); Fallback erster Backtick-Hex.
 *
 * @param {string} planText
 * @returns {{hash: string, line: number}|null}
 */
function extractK6Hash(planText) {
  const lines = planText.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (!/^\|\s*K-6\s*\|/.test(lines[i])) continue;

    // Variante 1 (PRIMÄR): erstes Hex nach "HEAD bei" — semantisch der Marker,
    // schützt vor Description-text `legacy abc1234` der vor "HEAD bei def5678" steht.
    const headBeiMatch = lines[i].match(/HEAD bei\s+`?([0-9a-f]{7,40})`?/);
    if (headBeiMatch) return { hash: headBeiMatch[1], line: i + 1 };

    // Variante 2 (FALLBACK): erster backtick-enclosed hex auf der Zeile.
    const backtickMatch = lines[i].match(/`([0-9a-f]{7,40})`/);
    if (backtickMatch) return { hash: backtickMatch[1], line: i + 1 };

    // K-6 Zeile existiert, aber kein Hash erkannt
    return { hash: null, line: i + 1 };
  }
  return null;
}

/**
 * Bestimmt Drift zwischen Marker und HEAD via git rev-list.
 *
 * @param {string} markerHash
 * @param {string} headHash
 * @returns {{equal: boolean, ahead: number, behind: number, error: boolean}}
 */
function compareToHead(markerHash, headHash) {
  if (markerHash === headHash) return { equal: true, ahead: 0, behind: 0, error: false };

  const aheadRaw = safeExec(`git rev-list --count ${markerHash}..${headHash}`);
  const behindRaw = safeExec(`git rev-list --count ${headHash}..${markerHash}`);

  if (aheadRaw === null || behindRaw === null) {
    // -1 signalisiert 'unbekannt' (kein echtes Drift-Maß); nicht 0, das Drift vortäuschen würde
    return { equal: false, ahead: -1, behind: -1, error: true };
  }

  return {
    equal: false,
    ahead: parseInt(aheadRaw, 10) || 0,
    behind: parseInt(behindRaw, 10) || 0,
    error: false,
  };
}

/**
 * Prüft ob Marker ein Vorfahre von HEAD ist (via merge-base).
 *
 * @param {string} markerHash
 * @param {string} headHash
 * @returns {boolean|null}  null wenn git-failure (Hash unbekannt)
 */
function isAncestor(markerHash, headHash) {
  const result = spawnSync('git', ['merge-base', '--is-ancestor', markerHash, headHash], { encoding: 'utf8', ...WIN_OPT });
  if (result.error || result.signal) return false;
  // exit 0 = Vorfahre, alles andere (1 = nicht Vorfahre, 128 = unbekannter Hash, 2+ = Fehler)
  // wird konservativ als 'nicht Vorfahre' gemeldet, weil ein unbekannter Marker
  // semantisch gleichbedeutend mit NON_ANCESTOR ist (Marker zeigt auf nichts Reales).
  return result.status === 0;
}

/**
 * Haupt-Check-Funktion (importierbar für Smoke-Tests).
 *
 * @param {{planPath?: string, headHash?: string, mode?: 'warn'|'enforce'}} [opts]
 * @returns {{ok: boolean, reason?: string, marker?: {hash: string|null, line: number}, head?: string, drift?: object, isAncestor?: boolean|null}}
 */
function checkPlanBaseline(opts = {}) {
  const planPath = opts.planPath || DEFAULT_PLAN;
  const mode = opts.mode || 'warn';
  const headHash = opts.headHash || safeExec('git rev-parse HEAD') || '';

  if (!fs.existsSync(planPath)) {
    console.log(`❌ PLAN.md nicht gefunden: ${planPath}`);
    if (mode === 'enforce') process.exit(1);
    return { ok: false, reason: 'PLAN_MISSING' };
  }

  const planText = fs.readFileSync(planPath, 'utf8');
  const k6 = extractK6Hash(planText);

  if (!k6) {
    console.log('ℹ️  INFO: Keine K-6 Baseline-Marker-Zeile in PLAN.md gefunden.');
    console.log('   ℹ️  Lege einen Session-Handoff-Marker an, um künftige Sessions zu orientieren.');
    console.log(`   ℹ️  Aktueller HEAD (Vorschlag für K-6): ${headHash}`);
    return { ok: false, reason: 'NO_K6_ROW', head: headHash };
  }

  if (k6.hash === null) {
    console.log(`⚠️  WARN: K-6 Zeile vorhanden (Zeile ${k6.line}), aber kein Hash erkannt.`);
    console.log(`   ⚠️  Empfohlene Form: 'Erledigt: HEAD bei \`<hash>\`'`);
    if (mode === 'enforce') process.exit(1);
    return { ok: false, reason: 'NO_HASH_IN_K6', marker: k6, head: headHash };
  }

  console.log('='.repeat(60));
  console.log('  PLAN.md Baseline-Check (K-6 Session-Handoff-Marker)');
  console.log('='.repeat(60));
  console.log(`  Plan-Datei:                 ${planPath}`);
  console.log(`  Marker-Zeile:               ${k6.line}`);
  console.log(`  Marker-Hash:                ${k6.hash}`);
  console.log(`  Aktueller HEAD:             ${headHash}`);
  console.log('');

  // Same hash → perfect sync
  if (k6.hash === headHash) {
    console.log('✅ OK: Marker ist auf HEAD. Kein Drift.');
    return { ok: true, marker: k6, head: headHash };
  }

  // Hashes differ → check ancestry + rev-list
  const ancestry = isAncestor(k6.hash, headHash);

  if (ancestry === false) {
    console.log(`⚠️  WARN: Marker ${k6.hash} ist KEIN Vorfahre von HEAD ${headHash}.`);
    console.log('   ⚠️  Wahrscheinlich Force-Push, Rebase oder orphaned Hash — bitte K-6 auf HEAD aktualisieren.');
    console.log(`   ⚠️  Empfohlene Aktualisierung: HEAD bei \`${headHash}\``);
    if (mode === 'enforce') process.exit(1);
    return { ok: false, reason: 'NON_ANCESTOR', marker: k6, head: headHash, isAncestor: false };
  }

  // ab hier: ancestry === true
  const drift = compareToHead(k6.hash, headHash);

  if (drift.error) {
    // Sollte seit isAncestor-Fix nicht mehr auftreten, aber als Defense-in-Depth bleiben.
    console.log(`⚠️  WARN: git rev-list fehlgeschlagen für Marker ${k6.hash}.`);
    console.log(`   ⚠️  Möglicherweise orphaned commit (Marker nicht im Repo?).`);
    if (mode === 'enforce') process.exit(1);
    return { ok: false, reason: 'REV_LIST_ERROR', marker: k6, head: headHash, isAncestor: ancestry };
  }

  // Richtung erkennen: drift.behind > 0 = Marker AHEAD von HEAD (Force-Reset rückwärts),
  //                     drift.ahead > 0  = Marker HINTER HEAD (normaler Fall).
  const behind = drift.behind > 0;
  const aheadN = drift.ahead;
  const behindN = drift.behind;
  const dirLabel = behind
    ? `${behindN} Commit(s) vor HEAD`
    : `${aheadN} Commit(s) hinter HEAD`;
  console.log(`⚠️  WARN: Marker liegt ${dirLabel} (HEAD ${headHash.substring(0, 7)}).`);
  console.log(`   ⚠️  Aktualisiere PLAN.md §Bekannte Einschränkungen K-6 auf:`);
  console.log(`   ⚠️  HEAD bei \`${headHash}\``);
  console.log(`   ⚠️  Empfehlung: Nach jedem Session-Handshahe den Marker nachziehen.`);
  if (mode === 'enforce') process.exit(1);
  return { ok: false, reason: 'DRIFT', marker: k6, head: headHash, drift, isAncestor: ancestry };
}

// ── CLI ────────────────────────────────────────────────────────────────
if (require.main === module) {
  const args = process.argv.slice(2);
  const opts = { planPath: null, headHash: null, mode: 'warn' };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--enforce') opts.mode = 'enforce';
    else if (args[i] === '--warn') opts.mode = 'warn';
    else if (args[i] === '--planpath' && i + 1 < args.length) opts.planPath = path.resolve(args[++i]);
    else if (args[i] === '--head' && i + 1 < args.length) opts.headHash = args[++i];
    else if (args[i] === '--help' || args[i] === '-h') {
      console.log('Usage: node check_plan_baseline.js [--warn|--enforce] [--planpath PATH] [--head HASH]');
      process.exit(0);
    }
  }

  checkPlanBaseline(opts);
}

module.exports = { extractK6Hash, compareToHead, isAncestor, checkPlanBaseline };
