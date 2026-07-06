#!/usr/bin/env node
/**
 * check_domain_isolation.js — SyxBridge Domain-Isolation Enforcer (v0.26+)
 *
 * Hardens the boundary between four core domains so the Architecture-Principle
 * "obligatorische Trennung zwischen commit-layer / Translation / DB / GUI" nicht
 * nur Verzeichnis-strukturell sondern auch REQUIRE-strukturell gilt.
 *
 * REGELN (gerichtet, source-domain → forbidden target-domains):
 *
 *   source: core/commit-layer/*  → forbidden: Translation, DB
 *   source: core/Translation/*    → forbidden: commit-layer
 *   source: core/DB/*             → forbidden: commit-layer
 *   source: core/GUI/*            → forbidden: (none — GUI darf alle kennen,
 *                                                      ist Presentation-Layer)
 *
 * IMMER erlaubt:
 *   - core/utils/* als geteilte Helper-Schicht (in beide Richtungen)
 *   - Node-Builtins (fs, path, child_process, ...)
 *   - Relative Imports innerhalb derselben Domain (./foo, ../foo bei X/foo.js)
 *   - Diese Audit-Scripts selbst (sie MUESSEN cross-domain inspizieren)
 *
 * USAGE:
 *   node core/scripts/check_domain_isolation.js                       # full repo scan (default)
 *   node core/scripts/check_domain_isolation.js --fixture=<path>      # staged-files-only scan
 *   node core/scripts/check_domain_isolation.js --help                # usage-info
 *
 *   Fixture format: newline-delimited repo-root-relative paths.
 *   Lines starting with `#` are comments (POSIX / .gitignore-Konvention), blank lines
 *   are ignored, CR/LF tolerated. Typical pre-commit-hook integration:
 *
 *       git diff --cached --name-only > /tmp/staged.txt
 *       node core/scripts/check_domain_isolation.js --fixture=/tmp/staged.txt
 *
 * EXIT 0 = sauber | EXIT 1 = mindestens eine Verletzung | EXIT 2 = Fixture-Fehler
 */

'use strict';

const fs = require('fs');
const path = require('path');

// ─── Repo-Root Resolution ────────────────────────────────────────────
function findRepoRoot() {
  let dir = __dirname;
  while (dir !== path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, '.git')) || fs.existsSync(path.join(dir, 'AGENTS.md'))) return dir;
    dir = path.dirname(dir);
  }
  return process.cwd();
}
const REPO_ROOT = findRepoRoot();

// ─── Domain & Boundary Policy ────────────────────────────────────────
const SHARED = 'utils';

// source-domain → set of target-domains that MUST NOT be required
const FORBIDDEN_EDGES = {
  'commit-layer': new Set(['Translation', 'DB']),
  'Translation':  new Set(['commit-layer']),
  'DB':           new Set(['commit-layer']),
  'GUI':          new Set([]),
};

// Audit-Scripts die cross-domain inspizieren MUESSEN (Self-Reference + Drift-Detection + Tests)
// WICHTIG: Pfade als forward-slash-Literale (nicht path.join!) damit sie gegen die
// in scan() normierten relativen Pfade matchen. path.join wuerde auf Windows
// backslashes produzieren und die Set.has()-Hits wuerden scheitern.
const AUDIT_OVERRIDE_FILES = new Set([
  'core/scripts/check_domain_isolation.js',
  'core/scripts/check_verify_agents_drift.js',
  'core/scripts/check_consistency.js',
  'core/scripts/check_ssot_consistency.js',
  'core/tests/domain_isolation.test.js',
]);

// Invarianten-Wache: AUDIT_OVERRIDE_FILES darf NUR forward-slash-Pfade enthalten.
// Ein Maintainer der path.join() verwendet wuerde sonst stillschweigend auf Windows
// backslashes produzieren → Set.has()-Hits scheitern → Audit-Script wuerde FAELSCHLICH
// als Cross-Domain-Verletzung geflaggt. Hard-Fail bei Modul-Load ist besser als
// silent-drift.
for (const p of AUDIT_OVERRIDE_FILES) {
  if (p.includes('\\')) {
    throw new Error(`AUDIT_OVERRIDE_FILES invariant violated: path '${p}' uses backslash-separator. Use forward-slash literal ONLY (path.join forbidden).`);
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────
// Alle Helper akzeptieren einen optionalen `rootDir`-Parameter (Default = REPO_ROOT).
// Damit kann der Scanner gegen synthetische /tmp-Fixture-Repos laufen ohne den
// globalen REPO_ROOT-Anker zu mutieren — Voraussetzung fuer echte End-to-End
// Tests die Scans gegen isolierte Repo-Snapshots brauchen.
function findDomain(absoluteOrRelativePath, rootDir = REPO_ROOT) {
  // Returns the top-level core/<domain>/... segment name, or null if not in core/
  const rel = path.isAbsolute(absoluteOrRelativePath)
    ? path.relative(rootDir, absoluteOrRelativePath)
    : absoluteOrRelativePath;
  // Cross-platform: split on both '/' und '\\' damit Test-Paths (Unix-Stil)
  // und Production-Paths (Windows: backslash separator) beide korrekt segmentiert werden.
  // path.sep allein wuerde auf Windows Unix-Test-Strings nicht splitten.
  const parts = rel.split(/[\\/]+/).filter(Boolean);
  if (parts[0] !== 'core') return null;
  if (FORBIDDEN_EDGES[parts[1]]) return parts[1];
  return null;
}

// Matches require('foo') and require("foo")
const REQUIRE_RE = /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

function extractRequires(content) {
  const out = [];
  let m;
  REQUIRE_RE.lastIndex = 0;
  while ((m = REQUIRE_RE.exec(content))) out.push(m[1]);
  return out;
}

function resolveModuleToDomain(sourceFilePath, moduleSpecifier, rootDir = REPO_ROOT) {
  // Returns target domain name if it resolves into another core domain
  // (or utils), else null. Only handles relative specs starting with './' or '../'.
  if (moduleSpecifier.startsWith('.')) {
    // relative path anchoring at sourceFilePath
    const sourceDir = path.dirname(sourceFilePath);
    const resolved = path.normalize(path.join(sourceDir, moduleSpecifier));
    const dom = findDomain(resolved, rootDir);
    return { domain: dom, resolved };
  }
  return { domain: null, resolved: null };  // Builtin / npm package — out of scope
}

// ─── Recursive .js Walk (skipping node_modules, archive, logs, tests-shared) ───
const SKIP_DIRS = new Set(['node_modules', 'archive', 'logs', '.git']);

function walkJsFiles(rootDir) {
  const out = [];
  function walk(d) {
    if (!fs.existsSync(d)) return;
    const entries = fs.readdirSync(d, { withFileTypes: true });
    for (const e of entries) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (SKIP_DIRS.has(e.name) || e.name.startsWith('.')) continue;
        walk(p);
      } else if (e.isFile() && e.name.endsWith('.js')) {
        out.push(p);
      }
    }
  }
  walk(rootDir);
  return out;
}

// ─── Main Scan (full-repo, recursive) ────────────────────────────────
// Optionaler Parameter `rootDir` (Default = REPO_ROOT) erlaubt den Scan
// gegen synthetische Fixture-Repos (siehe tests/domain_isolation.test.js).
function scan(rootDir = REPO_ROOT) {
  const violations = [];
  const coreDir = path.join(rootDir, 'core');
  for (const filePath of walkJsFiles(coreDir)) {
    // Normalize relative path to forward-slash so AUDIT_OVERRIDE_FILES (literal
    // forward-slash) + Test-Assertions (forward-slash) match cross-platform.
    // path.relative() liefert auf Windows backslashes.
    const rel = path.relative(rootDir, filePath).split(path.sep).join('/');
    if (AUDIT_OVERRIDE_FILES.has(rel)) continue;  // these are allowed to cross-domain

    const sourceDomain = findDomain(rel, rootDir);
    if (!sourceDomain) continue;  // not in a tracked domain (root, utils is shared, etc.)

    const forbidden = FORBIDDEN_EDGES[sourceDomain];
    if (forbidden.size === 0) continue;  // GUI is permissive

    const content = fs.readFileSync(filePath, 'utf8');
    for (const spec of extractRequires(content)) {
      const { domain: targetDomain, resolved } = resolveModuleToDomain(filePath, spec, rootDir);
      if (!targetDomain) continue;
      if (targetDomain === SHARED) continue;  // Always allowed (shared utility layer)
      if (!forbidden.has(targetDomain)) continue;  // No rule against this edge

      violations.push({
        file: rel,
        source: sourceDomain,
        target: targetDomain,
        spec,
        resolved,
        rule: `${sourceDomain}/ darf nicht aus ${targetDomain}/ importieren`,
      });
    }
  }
  return violations;
}

// ─── Targeted Scan (für --fixture CI-flavor) ─────────────────────────
// scanFiles(filePaths) — Prüft NUR die explizit übergebenen Dateien statt
// rekursiv durch core/ zu wandern. Wird vom --fixture CLI-Flag für Pre-Commit-
// Hooks genutzt die nur geänderte Dateien scannen wollen.
//
// filePaths: Array von Repo-Root-relativen Pfaden (z.B. `git diff --cached
//   --name-only` Output) ODER absoluten Pfaden. Forward-slash und Backslash
//   werden im Relativ-Pfad-Normalisierung akzeptiert (cross-platform).
//
// rootDir: Default REPO_ROOT. Override nur für Tests / synthetische Fixture-Repos.
//
// Fehlende Dateien werden stillschweigend übersprungen (z.B. Datei zwischen
// `git diff` und Scan gelöscht — kein crash, keine false-positive).
function scanFiles(filePaths, rootDir = REPO_ROOT) {
  const violations = [];
  for (const filePath of filePaths) {
    const absPath = path.isAbsolute(filePath) ? filePath : path.join(rootDir, filePath);
    if (!fs.existsSync(absPath)) continue;  // silent skip (deleted between git diff and scan)

    // forward-slash normalization konsistent mit scan() — AUDIT_OVERRIDE_FILES
    // erwartet forward-slash Literale (siehe Invariant-Wache oben).
    const rel = path.relative(rootDir, absPath).split(path.sep).join('/');
    if (AUDIT_OVERRIDE_FILES.has(rel)) continue;

    const sourceDomain = findDomain(rel, rootDir);
    if (!sourceDomain) continue;
    const forbidden = FORBIDDEN_EDGES[sourceDomain];
    if (forbidden.size === 0) continue;

    const content = fs.readFileSync(absPath, 'utf8');
    for (const spec of extractRequires(content)) {
      const { domain: targetDomain, resolved } = resolveModuleToDomain(absPath, spec, rootDir);
      if (!targetDomain) continue;
      if (targetDomain === SHARED) continue;
      if (!forbidden.has(targetDomain)) continue;

      violations.push({
        file: rel,
        source: sourceDomain,
        target: targetDomain,
        spec,
        resolved,
        rule: `${sourceDomain}/ darf nicht aus ${targetDomain}/ importieren`,
      });
    }
  }
  return violations;
}

// ─── Fixture-Loader (für --fixture) ──────────────────────────────────
// loadFixtureFile(fixturePath) — Liest newline-delimited Pfade aus einer Datei.
//
// Format (POSIX / .gitignore-konform):
//   - Eine Pfad-Zeile pro Zeile, Repo-Root-relativ (oder absolut).
//   - Zeilen die mit `#` starten sind Kommentare.
//   - Leerzeilen werden ignoriert.
//   - CR/LF/CRLF wird toleriert (`\r?\n`-Split).
//
// Throws wenn die Datei nicht existiert (Caller macht Exit 2 draus).
function loadFixtureFile(fixturePath) {
  if (!fs.existsSync(fixturePath)) {
    throw new Error(`--fixture file not found: ${fixturePath}`);
  }
  const content = fs.readFileSync(fixturePath, 'utf8');
  const paths = [];
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;            // blank line
    if (line.startsWith('#')) continue;  // POSIX / .gitignore-style comment
    paths.push(line);
  }
  return paths;
}

// ─── CLI-Arg-Parser ──────────────────────────────────────────────────
// parseArgs(argv) — minimalistisch, nur die zwei-Options die wir brauchen.
// Wir nehmen argv.slice(2) — der erste Eintrag (Node-Pfad) und der zweite
// (Script-Pfad) werden übersprungen.
function parseArgs(argv) {
  const args = { fixture: null, help: false };
  for (const arg of argv.slice(2)) {
    if (arg === '-h' || arg === '--help') {
      args.help = true;
    } else if (arg.startsWith('--fixture=')) {
      args.fixture = arg.substring('--fixture='.length);
    }
  }
  return args;
}

function printUsage() {
  console.log('Usage:');
  console.log('  node core/scripts/check_domain_isolation.js                       # full repo scan (default)');
  console.log('  node core/scripts/check_domain_isolation.js --fixture=<path>      # staged-files-only scan');
  console.log('  node core/scripts/check_domain_isolation.js --help                # this help');
  console.log('');
  console.log('Fixture format:');
  console.log('  One path per line, repo-root-relative (e.g. core/Translation/foo.js).');
  console.log('  Lines starting with "#" are comments (POSIX / .gitignore-style). Blank lines ignored, CR/LF tolerated.');
  console.log('');
  console.log('Typical pre-commit-hook integration:');
  console.log('  git diff --cached --name-only > /tmp/staged.txt');
  console.log('  node core/scripts/check_domain_isolation.js --fixture=/tmp/staged.txt');
}

// ─── Default Run (full-repo scan) ────────────────────────────────────
function run(rootDir = REPO_ROOT) {
  const violations = scan(rootDir);
  if (violations.length === 0) {
    console.log('✓ Domain-Isolation: 0 Verletzungen (commit-layer ↔ Translation ↔ DB ↔ GUI).');
    console.log('  Erlaubte Cross-Domain-Edges: keine restriktiven Regeln aktiv.');
    console.log('  Audit-Override-Files: ' + AUDIT_OVERRIDE_FILES.size + ' (check_domain_isolation, drift, consistency, ssot, test)');
    process.exit(0);
  }

  console.error('✗ Domain-Isolation: ' + violations.length + ' Verletzung(en):\n');
  for (const v of violations) {
    // Sanitize resolved path via path.relative() (NICHT string-replace!)
    // String-replace koennte Substrings mismatchen wenn rootDir kuerzer ist als
    // eine sibling-Komponente (z.B. rootDir='/tmp/fixture' maskiert auch
    // '/tmp/fixture-OTHER/foo'). path.relative ist deterministisch.
    // Zusaetzlich: normalize zu forward-slash fuer visuelle Konsistenz mit v.file
    // (welches via scan()-Norm bereits forward-slash ist). Sonst sieht der User
    // `v.file = core/commit-layer/foo.js` neben `resolved = <rootDir>\commit-layer\foo.js`
    // und denkt das sei Drift.
    const rootLabel = '<rootDir>';
    const displayPath = rootLabel + '/' + path.relative(rootDir, v.resolved).split(path.sep).join('/');
    console.error('  ' + v.file);
    console.error('    Source-Domain: ' + v.source);
    console.error('    Verletzt:       ' + v.rule);
    console.error('    require():     ' + v.spec);
    console.error('    resolved:      ' + displayPath);
    console.error('');
  }
  console.error('Fix-Empfehlung:');
  console.error('  - Wenn die Cross-Domain-Logik wirklich benoetigt wird: verschieben nach core/utils/.');
  console.error('  - Wenn nicht: lokal in der Source-Domain implementieren (reine Logik, keine Imports).');
  console.error('  - Audit-Override nur fuer Scripts die EXPLIZIT cross-domain inspizieren.');
  process.exit(1);
}

// ─── --fixture Run (targeted scan) ───────────────────────────────────
function runWithFixture(fixturePath) {
  let fixturePaths;
  try {
    fixturePaths = loadFixtureFile(fixturePath);
  } catch (e) {
    console.error('✗ ' + e.message);
    console.error('');
    console.error('Hint: pipe staged paths via `git diff --cached --name-only > fixture.txt`, then:');
    console.error('      node core/scripts/check_domain_isolation.js --fixture=fixture.txt');
    process.exit(2);
  }

  if (fixturePaths.length === 0) {
    console.log('✓ Domain-Isolation (--fixture=' + fixturePath + '): 0 Verletzungen (leere Fixture-Liste — kein Scan noetig).');
    process.exit(0);
  }

  const violations = scanFiles(fixturePaths);
  if (violations.length === 0) {
    console.log('✓ Domain-Isolation (--fixture=' + fixturePath + '): 0 Verletzungen (' + fixturePaths.length + ' Dateien geprueft).');
    process.exit(0);
  }

  console.error('✗ Domain-Isolation (--fixture=' + fixturePath + '): ' + violations.length + ' Verletzung(en) in ' + fixturePaths.length + ' geprueften Dateien:\n');
  for (const v of violations) {
    const displayPath = '<rootDir>/' + path.relative(REPO_ROOT, v.resolved).split(path.sep).join('/');
    console.error('  ' + v.file);
    console.error('    Source-Domain: ' + v.source);
    console.error('    Verletzt:       ' + v.rule);
    console.error('    require():     ' + v.spec);
    console.error('    resolved:      ' + displayPath);
    console.error('');
  }
  console.error('Fix-Empfehlung:');
  console.error('  - Wenn die Cross-Domain-Logik wirklich benoetigt wird: verschieben nach core/utils/.');
  console.error('  - Wenn nicht: lokal in der Source-Domain implementieren (reine Logik, keine Imports).');
  process.exit(1);
}

// ─── CLI-Entry-Hall ──────────────────────────────────────────────────
// Dispatch zwischen Default (Full-Repo-Scan) und --fixture (Targeted-Scan).
if (require.main === module) {
  const args = parseArgs(process.argv);
  if (args.help) {
    printUsage();
    process.exit(0);
  }
  if (args.fixture !== null) {
    runWithFixture(args.fixture);
  } else {
    run();
  }
}

// Module export for jest testability
module.exports = {
  scan,
  scanFiles,
  walkJsFiles,
  findDomain,
  resolveModuleToDomain,
  loadFixtureFile,
  parseArgs,
  FORBIDDEN_EDGES,
  AUDIT_OVERRIDE_FILES,
};
