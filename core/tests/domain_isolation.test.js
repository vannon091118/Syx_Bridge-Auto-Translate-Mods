/**
 * domain_isolation.test.js — Regression-Test fuer check_domain_isolation.js (v0.26+)
 *
 * Prueft:
 *  1. Der aktuelle Repository-Zustand hat 0 Domain-Isolation-Verletzungen
 *     (commit-layer ↔ Translation ↔ DB ↔ GUI).
 *  2. End-to-End scan() auf einem /tmp-Synthese-Repo erkennt Verletzungen
 *     exakt (Insight #1 des Vorgaenger-Reviewers adressiert — Policy-Only
 *     wird durch realen resolveModuleToDomain-Flow ersetzt).
 *  3. Policy-Direkt-Checks: FORBIDDEN_EDGES-Matrix ist dokumentierend getestet.
 *  4. Audit-Override-Files (Self-Reference, Drift-Detector, Consistency, SSOT,
 *     Domain-Isolation-Test selbst) sind von der Pruefung befreit.
 *  5. Shared core/utils/ ist explizit als Cross-Domain-OK zugelassen.
 */

'use strict';

const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawnSync } = require('child_process');

// Direkter Aufruf der Scanner-Funktion (kein Subprocess-Overhead)
const isolation = require('../commit-layer/../scripts/check_domain_isolation.js');
const { scan, findDomain, resolveModuleToDomain, FORBIDDEN_EDGES, AUDIT_OVERRIDE_FILES } = isolation;

describe('check_domain_isolation — Repo-Scan (Production Invariante)', () => {
  test('Aktueller Repo-Zustand: 0 Domain-Isolation-Verletzungen', () => {
    const violations = scan();
    if (violations.length > 0) {
      const report = violations.map(v =>
        `  - ${v.file}\n    ${v.rule}\n    require('${v.spec}')\n    resolved: ${v.resolved}`
      ).join('\n\n');
      throw new Error(
        `Domain-Isolation verletzt (${violations.length}). Fix-Vorschlaege:\n` +
        `  - Wenn die Cross-Domain-Logik benoetigt: nach core/utils/ verschieben\n` +
        `  - Wenn nicht: Logik lokal in ` +
        `der Source-Domain implementieren\n\nVerletzungen:\n${report}`
      );
    }
    expect(violations).toEqual([]);
  });

  test('CLI-Entry: exit 0 wenn keine Verletzungen (production case)', () => {
    const scriptPath = path.resolve(__dirname, '..', 'scripts', 'check_domain_isolation.js');
    const r = spawnSync(process.execPath, [scriptPath], { encoding: 'utf8' });
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/0 Verletzungen/);
  });
});

// ════════════════════════════════════════════════════════════════════════
// End-to-End Fixture-Repo Tests (Insight #1 Vorgaenger-Reviewer)
// ════════════════════════════════════════════════════════════════════════
//
// Echte scan()-Roundtrips gegen ein synthetisches Repo in os.tmpdir().
// Ersetzt die "Policy-Only-Checks"-Limitation: scan(fixtureRoot) laeuft jetzt
// komplett End-to-End inkl. require-Extraktion + resolveModuleToDomain +
// AUDIT_OVERRIDE-Handling + tidy Output-Format.

// ── Fixture-Setup ─────────────────────────────────────────────────────
let fixtureRoot;
let F;  // Shortcut-Helper: F.<relative-path> = absolute path inside fixture

function mk(relPath, content) {
  const abs = path.join(fixtureRoot, relPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf-8');
}

beforeAll(() => {
  fixtureRoot = path.join(os.tmpdir(), 'syxbridge-isolation-fixture-' + Date.now());
  fs.mkdirSync(fixtureRoot, { recursive: true });
  F = (rel) => path.join(fixtureRoot, rel);

  // ── 1. Erlaubte Cross-Domain Kante: Translation → utils (shared = OK) ──
  mk('core/Translation/legit_imports_utils.js',
     'const norm = require("../utils/path-fixer");\n');

  // ── 2. Verbotene Cross-Domain Kante: Translation → commit-layer ──────
  mk('core/Translation/forbidden_to_commitlayer.js',
     'const detour = require("../commit-layer/something");\n');

  // ── 3. Verbotene Cross-Domain Kante: commit-layer → DB ───────────────
  mk('core/commit-layer/forbidden_to_db.js',
     'const leak = require("../DB/admin-db");\n');

  // ── 4. Self-Domain Relativ: commit-layer → commit-layer ──────────────
  mk('core/commit-layer/sibling_a.js', 'const x = require("./sibling_b");\n');
  mk('core/commit-layer/sibling_b.js', 'module.exports = 42;\n');

  // ── 5. Outside-Domain: nichts in core/ → kein Source-Domain-Match ────
  mk('core/index.js', 'const x = require("./core/Translation/internal");\n');  // sourceDomain=null (top-level core ist nicht tracked)

  // ── 6. Node-Builtin: DB → fs (builtin, kein Domain-Resolve) ──────────
  mk('core/DB/uses_builtin.js',
     'const fs = require("fs");\nconst path = require("path");\n');

  // ── 7. NPM-Package: DB → lodash (out of scope, kein Domain-Resolve) ──
  mk('core/DB/uses_npm.js',
     'const _ = require("lodash");\nconst { x } = require("@scope/pkg");\n');

  // ── 8. GUI-Permissive: GUI → DB (FORBIDDEN_EDGES[GUI] ist leer) ──────
  mk('core/GUI/imports_db.js',
     'const db = require("../DB/admin-db");\n');

  // ── 9. Audit-Override: scripts/check_domain_isolation.js darf cross-domain sein
  mk('core/scripts/check_domain_isolation.js',
     'const inspectCommitLayer = require("../commit-layer/inspector");\nmodule.exports = {};\n');
});

afterAll(() => {
  if (fixtureRoot && fs.existsSync(fixtureRoot)) {
    fs.rmSync(fixtureRoot, { recursive: true, force: true });
  }
});

describe('check_domain_isolation — End-to-End Fixture-Repo (scan mit rootDir)', () => {
  test('helper: scan(fixtureRoot) laeuft ohne crash und return ein Array', () => {
    const violations = scan(fixtureRoot);
    expect(Array.isArray(violations)).toBe(true);
  });

  test('Scan findet GENAU 2 Verletzungen (Translation→commit-layer, commit-layer→DB)', () => {
    const violations = scan(fixtureRoot);
    const actualFiles = violations.map(v => v.file).sort();
    // Erwartet exakt 2 Cross-Domain-Verletzungen — nicht mehr, nicht weniger.
    // arrayContaining ist order-independent (toEqual auf sortierten wuerde
    // ASCII-Sortierung 'T' < 'c' nicht replizieren — false-positive in audit).
    expect(actualFiles).toEqual(expect.arrayContaining([
      'core/Translation/forbidden_to_commitlayer.js',
      'core/commit-layer/forbidden_to_db.js'
    ]));
    expect(actualFiles.length).toBe(2);
  });

  test('Translation → commit-layer: rule + spec + resolved korrekt', () => {
    const v = scan(fixtureRoot).find(v => v.file === 'core/Translation/forbidden_to_commitlayer.js');
    expect(v).toBeDefined();
    expect(v.source).toBe('Translation');
    expect(v.target).toBe('commit-layer');
    expect(v.spec).toBe('../commit-layer/something');
    expect(v.resolved).toMatch(/[\\/]commit-layer[\\/]something$/);
    expect(v.rule).toContain('Translation/ darf nicht aus commit-layer/ importieren');
  });

  test('commit-layer → DB: rule + spec + resolved korrekt', () => {
    const v = scan(fixtureRoot).find(v => v.file === 'core/commit-layer/forbidden_to_db.js');
    expect(v).toBeDefined();
    expect(v.source).toBe('commit-layer');
    expect(v.target).toBe('DB');
    expect(v.spec).toBe('../DB/admin-db');
    expect(v.resolved).toMatch(/[\\/]DB[\\/]admin-db$/);
    expect(v.rule).toContain('commit-layer/ darf nicht aus DB/ importieren');
  });

  test('Erlaubt: Translation → utils erzeugt KEINE Verletzung (shared layer)', () => {
    const violations = scan(fixtureRoot);
    expect(violations.find(v => v.file === 'core/Translation/legit_imports_utils.js')).toBeUndefined();
  });

  test('Erlaubt: commit-layer self-relative (./sibling_b) erzeugt KEINE Verletzung', () => {
    const violations = scan(fixtureRoot);
    expect(violations.find(v => v.file === 'core/commit-layer/sibling_a.js')).toBeUndefined();
  });

  test('Erlaubt: GUI → DB erzeugt KEINE Verletzung (FORBIDDEN_EDGES[GUI] = empty)', () => {
    const violations = scan(fixtureRoot);
    expect(violations.find(v => v.file === 'core/GUI/imports_db.js')).toBeUndefined();
  });

  test('Erlaubt: Node-Builtins (fs, path) erzeugen KEINE Verletzung', () => {
    const violations = scan(fixtureRoot);
    expect(violations.find(v => v.file === 'core/DB/uses_builtin.js')).toBeUndefined();
  });

  test('Erlaubt: NPM-Packages erzeugen KEINE Verletzung (out-of-scope)', () => {
    const violations = scan(fixtureRoot);
    expect(violations.find(v => v.file === 'core/DB/uses_npm.js')).toBeUndefined();
  });

  test('Erlaubt: Audit-Override-Script mit Cross-Import erzeugt KEINE Verletzung', () => {
    const violations = scan(fixtureRoot);
    expect(violations.find(v => v.file === 'core/scripts/check_domain_isolation.js')).toBeUndefined();
  });

  test('Helper: findDomain(path, fixtureRoot) erkennt Domains innerhalb der Fixture', () => {
    expect(findDomain(F('core/Translation/foo.js'), fixtureRoot)).toBe('Translation');
    expect(findDomain(F('core/commit-layer/foo.js'), fixtureRoot)).toBe('commit-layer');
    expect(findDomain(F('core/DB/foo.js'), fixtureRoot)).toBe('DB');
    expect(findDomain(F('core/GUI/server.js'), fixtureRoot)).toBe('GUI');
    expect(findDomain(F('core/utils/safe.js'), fixtureRoot)).toBeNull();  // utils is shared
  });

  test('Helper: resolveModuleToDomain(filePath, spec, fixtureRoot) folgt Cross-Domain-Resolution', () => {
    const sourceFile = F('core/Translation/a.js');
    expect(resolveModuleToDomain(sourceFile, '../commit-layer/x', fixtureRoot).domain).toBe('commit-layer');
    expect(resolveModuleToDomain(sourceFile, '../DB/x', fixtureRoot).domain).toBe('DB');
    expect(resolveModuleToDomain(sourceFile, '../utils/x', fixtureRoot).domain).toBeNull();  // utils = shared
    expect(resolveModuleToDomain(sourceFile, './sibling', fixtureRoot).domain).toBe('Translation');  // self-resolves into source domain
    expect(resolveModuleToDomain(sourceFile, 'lodash', fixtureRoot).domain).toBeNull();  // npm is out of scope
  });

  test('Out-Of-Tree: core/index.js erzeugt KEINE Violation (Source-Domain ist null)', () => {
    // CANARY-TEST (nicht entfernen!): Wenn jemand spaeter `core` (top-level) als
    // tracked-source-domain hinzufuegt, schlaegt dieser Test fehl und zwingt zu
    // einer bewussten Entscheidung: ist `core/index.js` jetzt eine auditable
    // Cross-Domain-Quelle? Falls ja: Assertion umstellen + Fixture um cross-Domain
    // core→<domain> Import erweitern. Falls nein: Testgruend dokumentieren.
    //
    // Mechanik: `core/index.js` erfordert `core/Translation/internal` — Source-Pfad
    // ist `core/` (top-level), nicht `core/<tracked-domain>/`. findDomain returnt
    // null fuer Source-Domain → keine Audit-Regel feuert → expect.toBeUndefined
    // wird erfuellt.
    const violations = scan(fixtureRoot);
    expect(violations.find(v => v.file === 'core/index.js')).toBeUndefined();
  });

  test('Helper: Backwards-Compat (kein rootDir-Argument) nutzt REPO_ROOT wie bisher', () => {
    // Diese Assertion verifiziert dass die alten Signaturen weiterhin funktionieren
    // — implizit via scan() ohne Argument (was im Production-Invariante-Test bereits geprueft wird)
    // Hier zusaetzlich: auch findDomain mit altem Aufruf-Style ohne rootDir.
    expect(findDomain('core/Translation/legacy.js')).toBe('Translation');
    // Erwartet mit REPO_ROOT (egal welches Repo) als Anchor
  });

  test('Scan mit unbekanntem rootDir-Path returnt leeres Array (kein Crash)', () => {
    const ghostRoot = path.join(os.tmpdir(), 'syxbridge-ghost-' + Date.now());
    // WICHTIG: NICHT mkdirSync — wir testen dass scan() nicht crashed auf nicht-existente roots
    // (walk ruft fs.existsSync und returnt stillschweigend, kein exception).
    const violations = scan(ghostRoot);
    expect(violations).toEqual([]);
  });
});

describe('check_domain_isolation — Policy-Direkt-Checks (FORBIDDEN_EDGES-Matrix)', () => {
  // Dokumentierende Tests fuer die FORBIDDEN_EDGES-Matrix. Bleiben erhalten
  // als Single-Source-of-Truth-Definition unabhaengig vom Scan-Loop, weil sie
  // explizit benennen welche edges verboten sind.

  test('Policy: commit-layer verbietet Translation-Import', () => {
    expect(FORBIDDEN_EDGES['commit-layer'].has('Translation')).toBe(true);
  });

  test('Policy: commit-layer verbietet DB-Import', () => {
    expect(FORBIDDEN_EDGES['commit-layer'].has('DB')).toBe(true);
  });

  test('Policy: Translation verbietet commit-layer-Import', () => {
    expect(FORBIDDEN_EDGES['Translation'].has('commit-layer')).toBe(true);
  });

  test('Policy: DB verbietet commit-layer-Import', () => {
    expect(FORBIDDEN_EDGES['DB'].has('commit-layer')).toBe(true);
  });

  test('Policy: GUI hat keinen Forbidden-Set (Presentation darf alles)', () => {
    expect(FORBIDDEN_EDGES['GUI'].size).toBe(0);
  });

  test('Policy: utils ist shared (KEINE Source-Domain fuer-prueft)', () => {
    // utils ist nicht als Source-Domain tracked weil beide Richtungen erlaubt sind.
    expect(FORBIDDEN_EDGES['utils']).toBeUndefined();
    // und in keinem Forbidden-Set als target vertreten:
    for (const targets of Object.values(FORBIDDEN_EDGES)) {
      expect(targets.has('utils')).toBe(false);
    }
  });
});

describe('check_domain_isolation — Domain-Classifier (Helpers)', () => {
  test('findDomain: relative path "core/X/foo.js" → tracked-source-domain X', () => {
    expect(findDomain('core/commit-layer/foo.js')).toBe('commit-layer');
    expect(findDomain('core/Translation/bar.js')).toBe('Translation');
    expect(findDomain('core/DB/db.js')).toBe('DB');
    expect(findDomain('core/GUI/server.js')).toBe('GUI');
  });

  test('findDomain: utils-Pfade returnen null (utils ist shared-layer, nicht source-tracked)', () => {
    expect(findDomain('core/utils/string-utils.js')).toBeNull();
    expect(findDomain('core/utils/fs-utils.js')).toBeNull();
    expect(findDomain('core/utils/uid.js')).toBeNull();
  });

  test('findDomain: nicht-in-core-Pfade returnen null', () => {
    expect(findDomain('start.js')).toBeNull();
    expect(findDomain('README.md')).toBeNull();
    expect(findDomain('hooks/pre-commit')).toBeNull();
  });

  test('findDomain: cross-platform Pfad-Split (Unix + Windows Separatoren)', () => {
    // Unix-style (forward-slashes) — auch auf Windows korrekt segmentiert
    expect(findDomain('core/Translation/bar.js')).toBe('Translation');
    // Windows-style (backslashes) — durch Regex-Split korrekt behandelt
    expect(findDomain('core\\Translation\\bar.js')).toBe('Translation');
  });
});

describe('check_domain_isolation — Audit-Override Mechanismus', () => {
  test('Self-Override: check_domain_isolation.js ist von der Pruefung befreit', () => {
    expect(AUDIT_OVERRIDE_FILES.has('core/scripts/check_domain_isolation.js')).toBe(true);
  });

  test('Test-Self-Override: domain_isolation.test.js ist ebenfalls befreit', () => {
    expect(AUDIT_OVERRIDE_FILES.has('core/tests/domain_isolation.test.js')).toBe(true);
  });

  test('Drift-Detector + Consistency-Checks sind von der Pruefung befreit', () => {
    expect(AUDIT_OVERRIDE_FILES.has('core/scripts/check_verify_agents_drift.js')).toBe(true);
    expect(AUDIT_OVERRIDE_FILES.has('core/scripts/check_consistency.js')).toBe(true);
    expect(AUDIT_OVERRIDE_FILES.has('core/scripts/check_ssot_consistency.js')).toBe(true);
  });
});

// ═════════════════════════════════════════════════════════════════════
// --fixture CI-flavor (Pre-Commit-Hook Integration, v0.26-Round-2)
// ═════════════════════════════════════════════════════════════════════
//
// Fixture-Modus targetiert NUR die im Fixture-File gelisteten Dateien statt
// das gesamte core/-Verzeichnis zu wandern. Designed fuer `git diff --cached
// --name-only` Output als Pre-Commit-Hook-Stdin-Ersatz.

const { scanFiles, loadFixtureFile, parseArgs } = require('../scripts/check_domain_isolation.js');

describe('check_domain_isolation — --fixture CLI-Flag (parseArgs + Argument-Parsing)', () => {
  test('parseArgs: --fixture=<path> parsed correctly', () => {
    expect(parseArgs(['node', 'script.js', '--fixture=/tmp/foo.txt']))
      .toEqual({ fixture: '/tmp/foo.txt', help: false });
  });

  test('parseArgs: leeres Argumente-Set returnt beide Flags als null/false', () => {
    expect(parseArgs(['node', 'script.js'])).toEqual({ fixture: null, help: false });
  });

  test('parseArgs: --help setzt help=true', () => {
    expect(parseArgs(['node', 'script.js', '--help'])).toEqual({ fixture: null, help: true });
    expect(parseArgs(['node', 'script.js', '-h'])).toEqual({ fixture: null, help: true });
  });

  test('parseArgs: unbekannte Flags werden ignoriert (graceful forward-compat)', () => {
    expect(parseArgs(['node', 'script.js', '--future-flag=42']))
      .toEqual({ fixture: null, help: false });
  });
});

describe('check_domain_isolation — loadFixtureFile (Parser)', () => {
  test('Parst newline-delimited Pfade, stripped # Kommentare + Leerzeilen', () => {
    const tmp = path.join(os.tmpdir(), 'syxbridge-fixture-parse-' + Date.now() + '.txt');
    fs.writeFileSync(tmp,
      '# Header-Kommentar (POSIX/gitignore-Stil)\n' +
      '\n' +                      // Leerzeile
      'core/Translation/foo.js\n' +
      '  core/Translation/bar.js  \n' +    // Trim-Test
      '# Ein weiterer Kommentar\n' +
      'core/commit-layer/baz.js\n');
    const paths = loadFixtureFile(tmp);
    fs.rmSync(tmp);
    expect(paths).toEqual([
      'core/Translation/foo.js',
      'core/Translation/bar.js',
      'core/commit-layer/baz.js',
    ]);
  });

  test('CRLF-Toleranz (Windows-Zeilenenden)', () => {
    const tmp = path.join(os.tmpdir(), 'syxbridge-fixture-crlf-' + Date.now() + '.txt');
    fs.writeFileSync(tmp, 'core/Translation/crlf1.js\r\ncore/Translation/crlf2.js\r\n');
    const paths = loadFixtureFile(tmp);
    fs.rmSync(tmp);
    expect(paths).toEqual(['core/Translation/crlf1.js', 'core/Translation/crlf2.js']);
  });

  test('Missing File wirft Error mit klarer Message', () => {
    const ghost = path.join(os.tmpdir(), 'syxbridge-fixture-ghost-' + Date.now() + '.txt');
    expect(() => loadFixtureFile(ghost)).toThrow(/--fixture file not found/);
  });

  test('Empty Fixture (nur Kommentare + Leerzeilen) returnt leeres Array ohne Crash', () => {
    const tmp = path.join(os.tmpdir(), 'syxbridge-fixture-empty-' + Date.now() + '.txt');
    fs.writeFileSync(tmp, '# nur Kommentar\n\n# noch einer\n');
    expect(loadFixtureFile(tmp)).toEqual([]);
    fs.rmSync(tmp);
  });
});

describe('check_domain_isolation — scanFiles (Targeted Scan gegen Fixture-Repo)', () => {
  let fixtureRoot;
  function mk(rel, content) {
    const abs = path.join(fixtureRoot, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, 'utf-8');
  }
  beforeAll(() => {
    fixtureRoot = path.join(os.tmpdir(), 'syxbridge-scanfiles-' + Date.now());
    mk('core/Translation/clean.js',     'const x = require("./sibling"); module.exports = x;\n');
    mk('core/Translation/sibling.js',   'module.exports = 42;\n');
    mk('core/Translation/violation.js', 'const detour = require("../commit-layer/something");\n');
    mk('core/utils/shared.js',          'module.exports = {};\n');
    mk('core/commit-layer/also_clean.js','const y = require("../utils/shared"); module.exports = y;\n');
    mk('README/root_md.js',            'module.exports = 1;\n');
  });
  afterAll(() => {
    if (fixtureRoot && fs.existsSync(fixtureRoot)) {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  test('Violation in Fixture-Liste wird erkannt (Translation→commit-layer)', () => {
    const violations = scanFiles(['core/Translation/violation.js'], fixtureRoot);
    expect(violations.length).toBeGreaterThanOrEqual(1);
    const v = violations.find(x => x.file === 'core/Translation/violation.js');
    expect(v).toBeDefined();
    expect(v.source).toBe('Translation');
    expect(v.target).toBe('commit-layer');
  });

  test('Clean Self-Domain-File (relative require) erzeugt KEINE Violation', () => {
    expect(scanFiles(['core/Translation/clean.js'], fixtureRoot)).toEqual([]);
  });

  test('cross-domain → core/utils/shared ist explizit erlaubt (keine Violation)', () => {
    // commit-layer → utils/shared: shared layer ist immer OK (FORBIDDEN_EDGES[...] target = utils nie verboten)
    expect(scanFiles(['core/commit-layer/also_clean.js'], fixtureRoot)).toEqual([]);
  });

  test('Missing Files (z.B. gelöscht zwischen git diff und scan) still-skip ohne Crash', () => {
    expect(scanFiles(['core/Translation/does-not-exist.js'], fixtureRoot)).toEqual([]);
  });

  test('Leere Path-Liste returnt leeres Violations-Array', () => {
    expect(scanFiles([], fixtureRoot)).toEqual([]);
  });

  test('Path außerhalb von core/ (README/root_md.js) triggert KEINE Violation', () => {
    expect(scanFiles(['README/root_md.js'], fixtureRoot)).toEqual([]);
  });

  test('Mehrere Pfade: gemischte Clean/Violation-Auswahl', () => {
    const violations = scanFiles([
      'core/Translation/clean.js',
      'core/Translation/violation.js',
      'core/commit-layer/also_clean.js',
    ], fixtureRoot);
    expect(violations.length).toBe(1);
    expect(violations[0].file).toBe('core/Translation/violation.js');
  });
});

// ─── CLI-Subprocess Smoke-Tests (echter process.execPath-Spawn) ──────
describe('check_domain_isolation — CLI --fixture Subprocess Smoke', () => {
  const scriptPath = () => path.resolve(__dirname, '..', 'scripts', 'check_domain_isolation.js');

  test('CLI: --help exits 0 + druckt USAGE-Block mit --fixture-Referenz', () => {
    const r = spawnSync(process.execPath, [scriptPath(), '--help'], { encoding: 'utf8' });
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/Usage/);
    expect(r.stdout).toMatch(/--fixture=/);
  });

  test('CLI: --fixture=<missing-file> exits 2 (Fixture-Fehler) + stderr-Message', () => {
    const ghost = path.join(os.tmpdir(), 'syxbridge-cli-ghost-' + Date.now() + '.txt');
    const r = spawnSync(process.execPath, [scriptPath(), '--fixture=' + ghost], { encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/file not found/);
  });

  test('CLI: --fixture=<empty-after-comments> exits 0 (no-op)', () => {
    const tmp = path.join(os.tmpdir(), 'syxbridge-cli-empty-' + Date.now() + '.txt');
    fs.writeFileSync(tmp, '# nur Kommentare\n\n# noch einer\n');
    const r = spawnSync(process.execPath, [scriptPath(), '--fixture=' + tmp], { encoding: 'utf8' });
    fs.rmSync(tmp);
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/leere Fixture-Liste/);
  });

  test('CLI: --fixture=<real-repo-clean-utils-path> exits 0 (kein Cross-Domain-Import in utility-file)', () => {
    // core/utils/*.js ist per Definition shared layer (kein Source-Domain) → 0 Violations garantiert.
    const tmp = path.join(os.tmpdir(), 'syxbridge-cli-clean-' + Date.now() + '.txt');
    fs.writeFileSync(tmp, 'core/utils/string-utils.js\n');
    const r = spawnSync(process.execPath, [scriptPath(), '--fixture=' + tmp], { encoding: 'utf8' });
    fs.rmSync(tmp);
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/1 Dateien geprueft/);
  });

  test('CLI: kein Argument → Default-Verhalten (full repo scan, exit 0 erwartet im aktuellen sauberen Repo)', () => {
    const r = spawnSync(process.execPath, [scriptPath()], { encoding: 'utf8' });
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/0 Verletzungen/);
  });
});

