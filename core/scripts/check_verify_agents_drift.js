#!/usr/bin/env node
/**
 * check_verify_agents_drift.js · v0.30
 *
 * Drift-Detection zwischen verify_commit_msg.js ↔ AGENTS.md.
 *
 * Pflicht-Sync-Bedingung (siehe AGENTS.md §„Verify-Regeln"):
 *
 *   1. VERSION:  verify_commit_msg.js exportiert `VERIFY_COMMIT_MSG_VERSION`.
 *                Dieser String muss in dem in AGENTS.md Header deklarierten
 *                Versions-Range (`vX.YY.Z → vX.YY.Z+1`) liegen.
 *                Beispiel: v0.30 liegt in `v0.25.0 → v0.30`.
 *                Liegt die VERIFIER-Version außerhalb der Range → DRIFT (exit 1).
 *
 *   2. KEYWORDS: Eine Reihe semantischer Schlüsselwörter aus AGENTS.md
 *                müssen im verify_commit_msg.js-Sourcecode nachweisbar sein
 *                (proof-of-implementation). Kein Vorkommen → DRIFT (exit 1).
 *                Schlüsselwörter: `Kausalität`, `CHANGELOG-Anker`,
 *                `Datei-Referenz`, `Impulse-Integration`, `AUTO_MANAGED_FILES`.
 *
 *   3. NARRATOR: `AGENTS.md` listet die NARRATOR-Whitelist. verify_commit_msg.js
 *                MUSS diese Whitelist enthalten (sonst wäre ein gültiger
 *                NARRATOR fälschlich blockiert). Kein vollständiger Match → WARN.
 *
 * Auto-Modus für CI: ohne Argumente → exit 1 bei Drift, exit 0 wenn Sync.
 * Info-Modus:       `[--json]`           → JSON-Report auf stdout.
 * Help-Modus:       `[--help|-h]`        → Usage.
 *
 * @version v0.30
 * @see     AGENTS.md §„Verify-Regeln (verify_commit_msg.js)"
 * @see     ROADMAP.md → v0.30 Polish-Pass
 */

'use strict';
const fs   = require('fs');
const path = require('path');

const VERSION = 'v0.30';

// ─── CLI args ─────────────────────────────────────────────────────
const args = process.argv.slice(2);
const JSON_OUT = args.includes('--json');
const HELP = args.includes('--help') || args.includes('-h');
if (HELP) {
  console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 10).join('\n'));
  process.exit(0);
}

// ─── Pfad-Lokalisierung ───────────────────────────────────────────
let repoRoot;
try {
  const { execSync } = require('child_process');
  repoRoot = execSync('git rev-parse --show-toplevel', { encoding: 'utf8' }).trim();
} catch (_) {
  console.error('❌ check_verify_agents_drift: nicht in einem Git-Repo');
  process.exit(2);
}

const VERIFIER = path.join(repoRoot, 'core/commit-layer/verify_commit_msg.js');
const AGENTS   = path.join(repoRoot, 'AGENTS.md');

if (!fs.existsSync(VERIFIER)) {
  console.error('❌ check_verify_agents_drift: ' + VERIFIER + ' fehlt');
  process.exit(2);
}
if (!fs.existsSync(AGENTS)) {
  console.error('❌ check_verify_agents_drift: ' + AGENTS + ' fehlt');
  process.exit(2);
}

const verifierSrc = fs.readFileSync(VERIFIER, 'utf8');
const agentsSrc   = fs.readFileSync(AGENTS,   'utf8');

// ─── Drift-Check 1: VERSION ───────────────────────────────────────
const versionRegex = /\bVERIFY_COMMIT_MSG_VERSION\s*=\s*['"]([^'"]+)['"]/;
const versionMatch = verifierSrc.match(versionRegex);
const verifierVersion = versionMatch ? versionMatch[1] : null;

const agentsHeaderMatch = agentsSrc.match(/^\s*>\s*\*\*Version:\*\*\s*(.+?)\s*$/m);
const agentsVersionLine = agentsHeaderMatch ? agentsHeaderMatch[1] : null;

// Parse "vX.YY.Z → vX.YY.Z+k" → [low, high]
function parseVersionRange(line) {
  if (!line) return null;
  const m = line.match(/(v\d+\.\d+(\.\d+)?)\s*(?:→|->|to)\s*(v\d+\.\d+(\.\d+)?)/i);
  if (!m) return null;
  const low  = m[1];
  const high = m[3];
  // Simple semver-string compare is unsafe for newest patterns; we accept
  // presence-in-range as: low ≤ v ≤ high if versions are equal-prefixed.
  const lowNum  = low.replace(/^v/, '').split('.').map(Number);
  const highNum = high.replace(/^v/, '').split('.').map(Number);
  return { low, high, lowNum, highNum };
}
function inRange(v, range) {
  if (!range) return false;
  const vNum = v.replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < Math.max(vNum.length, range.lowNum.length); i++) {
    const a = vNum[i] || 0;
    const b = range.lowNum[i] || 0;
    if (a < b) return false;
    if (a > b) break;
  }
  for (let i = 0; i < Math.max(vNum.length, range.highNum.length); i++) {
    const a = vNum[i] || 0;
    const b = range.highNum[i] || 0;
    if (a > b) return false;
    if (a < b) break;
  }
  return true;
}

// ─── Drift-Check 2: KEYWORDS ──────────────────────────────────────
const requiredKeywords = [
  { key: 'Kausalität',           agtReg: /Kausalitä[t]|: .*weil.*deshalb/,                srcKind: 'causalityRegex' },
  { key: 'CHANGELOG-Anker',      agtReg: /CHANGELOG-Anker/,                               srcKind: 'CHANGELOG'         },
  { key: 'Datei-Referenz',        agtReg: /Datei-Referenzen/,                             srcKind: '[FILES]'           },
  { key: 'Impulse-Integration',  agtReg: /Impulse-Integration/,                          srcKind: 'IMPULSE-INTEGRATION' },
  { key: 'AUTO_MANAGED_FILES',    agtReg: /Auto-Managed Files/,                           srcKind: 'AUTO_MANAGED_FILES' }
];

// ─── Drift-Check 3: NARRATOR-WHITELIST ────────────────────────────
// AGENTS.md benutzt abstrakte Notation `[NARRATOR:Name]` — keine 14
// expliziten Namen noetig. Source-of-Truth fuer die Whitelist ist
// character_sheets.json (SSOT). Wir prüfen:
//   (a) character_sheets.json lesbar + enthaelt Narratoren
//   (b) jeder Name in verifier_src vorhanden (NARRATOR-RegEx)
//   (c) jeder Name in agents_src erwaehnt → SOFT-WARN (nicht FAIL)
//       → AGENTS.md darf die Namen der Charaktere abstrakt zitieren.
const characterSheetsPath = path.join(repoRoot, 'core/commit-layer/commit_lore/character_sheets.json');
let canonicalNarrators = [];
let characterSheetsAvailable = false;
let characterSheetsReadError = null;
try {
  if (fs.existsSync(characterSheetsPath)) {
    const cs = JSON.parse(fs.readFileSync(characterSheetsPath, 'utf8'));
    if (cs.characters && typeof cs.characters === 'object') {
      canonicalNarrators = Object.values(cs.characters)
        .filter(c => c && typeof c.name === 'string')
        .map(c => c.name);
    }
    characterSheetsAvailable = canonicalNarrators.length > 0;
  }
} catch (e) {
  characterSheetsReadError = e.message;
}
const missingInVerifier = characterSheetsAvailable
  ? canonicalNarrators.filter(n => !verifierSrc.includes(n))
  : [];
const missingInAgents   = characterSheetsAvailable
  ? canonicalNarrators.filter(n => !agentsSrc.includes(n))
  : [];

// ─── Bericht zusammenstellen ──────────────────────────────────────
const range = parseVersionRange(agentsVersionLine);
const versionInRange = verifierVersion ? inRange(verifierVersion, range) : false;

const keywordResults = requiredKeywords.map(({ key, srcKind }) => {
  const found = verifierSrc.includes(srcKind) || verifierSrc.includes(srcKind.replace(/\[|\]/g, '\\$&'));
  return { key, srcKind, found };
});

const report = {
  tool: 'check_verify_agents_drift',
  version: VERSION,
  timestamp: new Date().toISOString(),
  verifier: path.relative(repoRoot, VERIFIER),
  agents:   path.relative(repoRoot, AGENTS),
  checks: {
    VERSION: {
      verifier: verifierVersion,
      agentsHeaderLine: agentsVersionLine,
      agentsRange: range ? `${range.low} → ${range.high}` : null,
      inRange: versionInRange,
      ok: !!verifierVersion && versionInRange
    },
    KEYWORDS: {
      results: keywordResults,
      allPresent: keywordResults.every(k => k.found),
      ok: keywordResults.every(k => k.found)
    },
    NARRATOR_WHITELIST: {
      source: 'core/commit-layer/commit_lore/character_sheets.json',
      expected: canonicalNarrators.length,
      canonical: canonicalNarrators,
      missingInVerifier,
      missingInAgents,
      sourceAvailable: characterSheetsAvailable,
      softWarn: true,
      ok: missingInVerifier.length === 0
    }
  }
};
// NARRATOR-WHITELIST ist SOFT-WARN — AGENTS.md darf die Namen
// abstrakt zitieren. Hardfail nur wenn character_sheets-Namen nicht
// im verifier nachweisbar sind (= echter Drift in der Implementierung).
report.checks.NARRATOR_WHITELIST.softWarn = true;
report.ok = report.checks.VERSION.ok && report.checks.KEYWORDS.ok && missingInVerifier.length === 0;

// ─── Ausgabe ──────────────────────────────────────────────────────
if (JSON_OUT) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ok ? 0 : 1);
}

const fmt = (ok) => ok ? '✅' : '❌';
console.log('\n═══════ check_verify_agents_drift · ' + VERSION + ' ═══════\n');
console.log('  ' + fmt(report.checks.VERSION.ok) + '  VERSION');
console.log('        verify_commit_msg.js → ' + (verifierVersion || '(none)'));
console.log('        AGENTS.md header     → ' + (agentsVersionLine || '(none)'));
if (range) console.log('        AGENTS.md range      → ' + range.low + ' → ' + range.high);
console.log('        in-range             → ' + (versionInRange ? 'YES' : 'NO'));
console.log();

console.log('  ' + fmt(report.checks.KEYWORDS.ok) + '  KEYWORDS (AGENTS → verifier)');
for (const kr of keywordResults) {
  console.log('        ' + (kr.found ? '✅' : '❌') + '  ' + kr.key.padEnd(22) + '  →  expects: ' + kr.srcKind);
}
console.log();

console.log('  ' + (missingInVerifier.length === 0 ? '✅' : '❌') + '  NARRATOR-IMPLEMENTIERUNG (character_sheets.js → verifier)');
console.log('        source             → ' + 'character_sheets.json (' + canonicalNarrators.length + ' Narratoren)');
if (!characterSheetsAvailable) {
  console.log('        ⚠️  source nicht lesbar — Check nicht durchgeführt');
}
if (missingInVerifier.length) console.log('        ❌ missing in verify_commit_msg.js: ' + missingInVerifier.join(', '));
if (missingInAgents.length && JSON_OUT) {
  console.log('        ⚠️  (SOFT) missing in AGENTS.md: ' + missingInAgents.join(', '));
}
if (!missingInVerifier.length && characterSheetsAvailable) {
  console.log('        ✅ all ' + canonicalNarrators.length + ' Narrator-Namen in verifier nachweisbar');
}
console.log();
console.log('═══════ ' + (report.ok ? 'SYNC OK' : 'DRIFT DETECTED') + ' ═══════\n');
console.log('Run with --json for machine-readable output, --help for usage.\n');

process.exit(report.ok ? 0 : 1);

// ─── Diagnostics ─────────────────────────────────────────────────
// Bei leerem Range warnen statt still fehlschlagen — der User soll
// wissen dass AGENTS.md die Versions-Zeile verloren hat.
if (JSON_OUT === false && !report.checks.VERSION.agentsHeaderLine) {
  console.error('  ⚠️  AGENTS.md hat KEINE "**Version:**" Header-Zeile — Range-Vergleich kann nicht stattfinden.');
}
if (characterSheetsReadError) {
  console.error('  ⚠️  character_sheets.json Lesen fehlgeschlagen: ' + characterSheetsReadError);
}
if (!characterSheetsAvailable) {
  console.error('  ⚠️  character_sheets.json nicht gefunden oder leer — NARRATOR-WHITELIST-Check nicht möglich.');
}
