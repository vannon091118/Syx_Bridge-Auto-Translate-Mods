#!/usr/bin/env node
'use strict';

/**
 * check_ssot_consistency.js — SSOT Consistency Validator
 *
 * Prüft automatisch:
 * 1. Dateianzahlen: INDEX.md Claims vs. tatsächliche Dateien auf Disk (REKURSIV)
 * 2. Tote Referenzen: Verweis auf gelöschte Dateien in .md-Dateien
 * 3. Versionskonsistenz: v0.30a (veraltet) in aktuellen Docs
 * 4. Syntax-Check Badge Konsistenz
 *
 * Usage: node core/scripts/check_ssot_consistency.js
 * Exit: 0 = alles konsistent, 1 = Inkonsistenzen gefunden
 * Exit: 2 = Script-Fehler (nicht genug Daten)
 *
 * Erstellt: 2026-07-05 (SSOT-Audit Feedback)
 * WICHTIG: scannedDirs MUSS mit check_syntax.js SCANNED_DIRS übereinstimmen.
 *          Änderungen NUR in beiden Dateien gleichzeitig vornehmen.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
let exitCode = 0;
const issues = [];

function log(level, msg) {
  const prefix = { OK: '✅', WARN: '🟡', ERROR: '🔴', INFO: 'ℹ️' }[level] || '•';
  console.log(`${prefix} ${msg}`);
  if (level === 'ERROR') exitCode = 1;
}

function addIssue(category, file, detail) {
  issues.push({ category, file, detail });
  log('ERROR', `[${category}] ${file}: ${detail}`);
}

// ══════════════════════════════════════════════════════════════════════
// REKURSIVE HILFSFUNKTIONEN
// ══════════════════════════════════════════════════════════════════════

/**
 * Rekursiv .js/.mjs Dateien zählen (inkl. Unterordner).
 * Zählt NICHT: node_modules, .git, backups, archive, release.
 */
function countJsRecursive(dir, skipDirs) {
  skipDirs = skipDirs || ['node_modules', '.git', 'backups', 'release', 'archive', '.DB backups'];
  let count = 0;
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (skipDirs.includes(entry.name)) continue;
        count += countJsRecursive(full, skipDirs);
      } else if ((entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) && !entry.name.startsWith('.')) {
        count++;
      }
    }
  } catch { /* Verzeichnis nicht gefunden */ }
  return count;
}

/**
 * Rekursiv Zeilen zählen in .js/.mjs Dateien.
 */
function countLinesRecursive(dir, skipDirs) {
  skipDirs = skipDirs || ['node_modules', '.git', 'backups', 'release', 'archive', '.DB backups'];
  let total = 0;
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (skipDirs.includes(entry.name)) continue;
        total += countLinesRecursive(full, skipDirs);
      } else if ((entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) && !entry.name.startsWith('.')) {
        try {
          const content = fs.readFileSync(full, 'utf8');
          total += content.split('\n').length;
        } catch { /* Lesefehler ignorieren */ }
      }
    }
  } catch { /* Verzeichnis nicht gefunden */ }
  return total;
}

// ══════════════════════════════════════════════════════════════════════
// 1. DATEIANZAHL-CHECKS (rekursiv)
// ══════════════════════════════════════════════════════════════════════

function checkFileCounts() {
  log('INFO', '--- Dateianzahl-Checks (rekursiv) ---');

  // Erwartete Werte — werden aus INDEX.md gelesen oder hier hardcoded
  const domains = [
    { name: 'Translation', dir: 'core/Translation' },
    { name: 'GUI', dir: 'core/GUI' },
    { name: 'DB', dir: 'core/DB' },
    { name: 'scripts', dir: 'core/scripts' },
    { name: 'commit-layer', dir: 'core/commit-layer' },
    { name: 'utils', dir: 'core/utils' },
  ];

  // Lese Master INDEX.md Claims
  const masterIndex = path.join(ROOT, 'INDEX.md');
  if (!fs.existsSync(masterIndex)) {
    log('ERROR', 'INDEX.md nicht gefunden — keine Claims zum Vergleichen.');
    return;
  }
  const indexContent = fs.readFileSync(masterIndex, 'utf8');

  // Regex: "| Name | `path` | ZAHL |" — matchet die 3. Spalte (Dateianzahl)
  const tableRegex = /\|\s*([\w][\w\s/-]*?)\s*\|\s*`([^`]+)`\s*\|\s*(\d+)\s*\|/g;
  let match;
  const claims = {};
  while ((match = tableRegex.exec(indexContent)) !== null) {
    const name = match[1].trim();
    const count = parseInt(match[3], 10);
    claims[name] = count;
  }

  for (const domain of domains) {
    const actualPath = path.join(ROOT, domain.dir);
    const actual = countJsRecursive(actualPath);
    const claimed = claims[domain.name] || null;

    if (claimed === null) {
      log('WARN', `${domain.name}: Kein Claim in INDEX.md gefunden (actual: ${actual})`);
      continue;
    }
    if (claimed !== actual) {
      addIssue('FILE_COUNT', `INDEX.md → ${domain.name}`,
        `Claimed: ${claimed}, Actual: ${actual} (rekursiv .js/.mjs in ${domain.dir})`);
    } else {
      log('OK', `${domain.name}: ${actual} files ✅`);
    }
  }
}

// ══════════════════════════════════════════════════════════════════════
// 2. TOTE REFERENZEN
// ══════════════════════════════════════════════════════════════════════

function checkStaleRefs() {
  log('INFO', '--- Tote Referenzen ---');

  const deletedFiles = [
    'gui-handlers.js',
    'db_repair.js',
    'inline_1.js',
    'inline_3.js',
    'lang-strings.js',
  ];

  // Nur aktuelle Docs prüfen (nicht Archive, nicht CHANGELOG, nicht PLOT_LORE)
  const docFiles = [
    'README.md', 'PLAN.md', 'ROADMAP.md', 'VISION.md',
    'AGENTS.md', 'ARCHITECTURE.md', 'RULES.md', 'WORKFLOWS.md',
    'INDEX.md',
    'core/Translation/INDEX.md',
    'core/GUI/INDEX.md',
    'core/DB/INDEX.md',
    'core/data/INDEX.md',
    'core/Translation/plugins/INDEX.md',
    'core/commit-layer/INDEX.md',
  ];

  let staleCount = 0;
  for (const docFile of docFiles) {
    const fullPath = path.join(ROOT, docFile);
    if (!fs.existsSync(fullPath)) continue;
    const content = fs.readFileSync(fullPath, 'utf8');
    for (const deleted of deletedFiles) {
      const lines = content.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line.includes(deleted)) continue;

        // Skip historische/kontextuelle/Provenance-Referenzen
        const skipPatterns = [
          'gelöscht', 'geloescht', 'entfernt', 'eliminiert',
          'ehem.', 'extrahiert aus', 'Extrahiert aus', 'merged aus',
          'Merge', 'gemerged', '→admin-db',
          'wurde 2026', 'NEU:', 'archiviert', 'RESOLVED',
          'Extraction', 'Importiert von', 'via require',
          'Letztes Update', 'GUI-Refactoring', 'Monolith',
          'AUDIT-003', 'eliminiert', 'Elimination',
        ];
        if (skipPatterns.some(p => line.includes(p))) continue;

        staleCount++;
        addIssue('STALE_REF', `${docFile}:${i + 1}`,
          `Referenz auf gelöschte Datei "${deleted}": ${line.trim().substring(0, 100)}`);
      }
    }
  }
  if (staleCount === 0) log('OK', 'Keine toten Referenzen auf gelöschte Dateien.');
}

// ══════════════════════════════════════════════════════════════════════
// 3. VERSIONS-KONSISTENZ
// ══════════════════════════════════════════════════════════════════════

function checkVersionConsistency() {
  log('INFO', '--- Versions-Konsistenz ---');

  const currentDocs = [
    'README.md', 'PLAN.md', 'ROADMAP.md', 'VISION.md', 'ARCHITECTURE.md',
  ];

  let versionIssues = 0;
  for (const docFile of currentDocs) {
    const fullPath = path.join(ROOT, docFile);
    if (!fs.existsSync(fullPath)) continue;
    const content = fs.readFileSync(fullPath, 'utf8');
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('v0.30a')) {
        // Kontextuell ok wenn "existiert nicht mehr" o.ä.
        const isContextual = lines[i].includes('existiert nicht') ||
                             lines[i].includes('nicht mehr') ||
                             lines[i].includes('veraltet');
        if (isContextual) {
          log('OK', `${docFile}:${i + 1}: v0.30a Erwähnung (kontextuell: "${lines[i].trim().substring(0, 80)}")`);
        } else {
          versionIssues++;
          addIssue('VERSION_DRIFT', `${docFile}:${i + 1}`,
            `Veraltete Version "v0.30a": ${lines[i].trim().substring(0, 100)}`);
        }
      }
    }
  }
  if (versionIssues === 0) log('OK', 'Keine veralteten v0.30a Referenzen.');
}

// ══════════════════════════════════════════════════════════════════════
// 4. SYNTAX-CHECK BADGE KONSISTENZ
// ══════════════════════════════════════════════════════════════════════

function checkSyntaxBadges() {
  log('INFO', '--- Syntax-Check Badge Konsistenz ---');

  // MUSS mit check_syntax.js domainDirs+scripts übereinstimmen.
  // check_syntax.js scannt: DB, Translation, GUI (domainDirs) + scripts + core/index.js
  // NICHT: core/utils/, core/tests/, core/data/, core/commit-layer/
  // Änderungen NUR in beiden Dateien gleichzeitig vornehmen.
  // MUSS mit check_syntax.js domainDirs übereinstimmen (DB, Translation, GUI + scripts + index.js)
  const scannedDirs = [
    'core/DB', 'core/Translation', 'core/GUI',
    'core/scripts',
  ];
  let totalJs = 0;
  for (const dir of scannedDirs) {
    totalJs += countJsRecursive(path.join(ROOT, dir));
  }
  if (fs.existsSync(path.join(ROOT, 'core', 'index.js'))) totalJs++;

  const expected = `${totalJs}/${totalJs}`;
  log('INFO', `Tatsächliche Syntax-Check-Dateien (rekursiv): ${expected}`);

  const docFiles = ['README.md', 'PLAN.md'];
  let badgeIssues = 0;
  for (const docFile of docFiles) {
    const fullPath = path.join(ROOT, docFile);
    if (!fs.existsSync(fullPath)) continue;
    const content = fs.readFileSync(fullPath, 'utf8');
    // Match "NNN/NNN Syntax-Checks" oder "NNN/NNN syntax" — NICHT "NNN/NNN PASS" (Test-Ergebnisse)
    const badgeRegex = /(\d+)\/\1 (?:Syntax-Checks?|syntax).*/gi;
    let match;
    while ((match = badgeRegex.exec(content)) !== null) {
      const found = parseInt(match[1], 10);
      if (found !== totalJs) {
        badgeIssues++;
        addIssue('BADGE_DRIFT', docFile,
          `Badge sagt "${found}/${found}" aber tatsächlich sind es ${expected} Dateien`);
      }
    }
  }
  if (badgeIssues === 0) log('OK', `Alle Syntax-Badges stimmen mit ${expected} überein.`);
}

// ══════════════════════════════════════════════════════════════════════
// MAIN
// ══════════════════════════════════════════════════════════════════════

console.log('\n🔍 SSOT Consistency Check — SyxBridge\n');
checkFileCounts();
checkStaleRefs();
checkVersionConsistency();
checkSyntaxBadges();

console.log('\n' + '═'.repeat(60));
if (issues.length === 0) {
  log('OK', 'Alle Checks bestanden. Keine Inkonsistenzen gefunden.');
} else {
  log('ERROR', `${issues.length} Inkonsistenz(en) gefunden:`);
  for (const issue of issues) {
    console.log(`  🔴 [${issue.category}] ${issue.file}: ${issue.detail}`);
  }
}
console.log('═'.repeat(60) + '\n');
process.exit(exitCode);
