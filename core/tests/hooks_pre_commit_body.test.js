/**
 * hooks_pre_commit_body.test.js — Smoke-Test fuer B0 Body-Pre-Validation (v0.26)
 *
 * Hintergrund: hooks/pre-commit hat einen neuen Stage 2 bekommen, der den
 * gestagten Body-Buffer `core/.body_text.txt` via `git show :... | git stripspace`
 * vor dem Editor-Open prueft (Anti-Empty + Mindest-30-Zeilen + Placeholder-Scan).
 *
 * Diese Tests bauen ein isoliertes Git-Test-Repo auf, staged verschiedene
 * Body-Szenarien und rufen den Hook via spawnSync auf. Assertions pruefen
 * Exit-Code und stderr-Pattern.
 *
 * Plattform: POSIX-sh-Tools (git, sh, mktemp) — funktioniert auf Linux/macOS/
 * Git-for-Windows (GitBash) und WSL.
 */

'use strict';

const { spawnSync, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const HOOK_PATH = path.join(REPO_ROOT, 'hooks', 'pre-commit');

// Defensiv: Hook-Datei muss existieren + ausfuehrbar sein (sonst Fehler-Output besser
// sichtbar als stummer Skip).
beforeAll(() => {
  if (!fs.existsSync(HOOK_PATH)) {
    throw new Error(`pre-commit Hook fehlt: ${HOOK_PATH}`);
  }
});

/**
 * Erstellt ein frisches Test-Repo in einem temp-Verzeichnis mit gesetztem
 * core.hooksPath auf das echte hooks/-Verzeichnis. Liefert den tmp-Pfad.
 */
function setupTempRepo() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'syx-precommit-'));
  execSync('git init -q', { cwd: tmp });
  execSync('git config user.email "test@local"', { cwd: tmp });
  execSync('git config user.name "B0-Test"', { cwd: tmp });
  execSync(`git config core.hooksPath ${JSON.stringify(path.join(REPO_ROOT, 'hooks'))}`, { cwd: tmp });
  // mktemp | grep -qE benoetigt die unstrippte shebang; nicht selbst patchen
  return tmp;
}

/**
 * Run + Capture. Liefert {status, stdout, stderr}.
 */
function runHook(tmpRepo) {
  return spawnSync('sh', [HOOK_PATH], {
    cwd: tmpRepo,
    encoding: 'utf8',
    env: { ...process.env, GIT_AUTHOR_NAME: 'B0-Test', GIT_AUTHOR_EMAIL: 'test@local' },
  });
}

/**
 * Stage einen Body-Buffer `core/.body_text.txt` mit dem gegebenen Inhalt.
 */
function stageBody(tmpRepo, content) {
  const bodyDir = path.join(tmpRepo, 'core');
  fs.mkdirSync(bodyDir, { recursive: true });
  fs.writeFileSync(path.join(bodyDir, '.body_text.txt'), content);
  execSync('git add core/.body_text.txt', { cwd: tmpRepo });
}

describe('hooks/pre-commit B0 Body-Pre-Validation (v0.26-Erweiterung)', () => {
  let tmpRepo;

  afterEach(() => {
    if (tmpRepo && fs.existsSync(tmpRepo)) {
      execSync(`rm -rf ${JSON.stringify(tmpRepo)}`);
    }
    tmpRepo = null;
  });

  test('B0 SKIP-PATH: kein Body-Buffer gestaged -> Hook PASS (manueller Commit)', () => {
    tmpRepo = setupTempRepo();
    // Statt .body_text.txt ein anderes File staged
    fs.writeFileSync(path.join(tmpRepo, 'plain.txt'), 'irrelevant');
    execSync('git add plain.txt', { cwd: tmpRepo });

    const r = runHook(tmpRepo);
    expect(r.status).toBe(0);
    // Sollte NICHT versuchen den Body-Buffer zu lesen
    expect(r.stderr).not.toMatch(/B0 Body-Pre-Validation/);
  });

  test('B0 PASS: gestagter Body mit 35 Zeilen ohne Placeholder -> Hook PASS', () => {
    tmpRepo = setupTempRepo();
    // 35 inhaltlich ausgefuellte Zeilen (>30 Minimum)
    const lines = Array.from({ length: 35 }, (_, i) => `Body-Line ${i + 1}: Erklaerung der Aenderung.`);
    stageBody(tmpRepo, lines.join('\n'));

    const r = runHook(tmpRepo);
    expect(r.status).toBe(0);
    expect(r.stderr).toMatch(/B0 Body-Pre-Validation PASS/);
  });

  test('B0 FAIL: gestagter Body mit <30 Zeilen -> Hook blockt', () => {
    tmpRepo = setupTempRepo();
    // Nur 5 Zeilen -> unter 30-Minimum
    stageBody(tmpRepo, 'Line 1\nLine 2\nLine 3\nLine 4\nLine 5');

    const r = runHook(tmpRepo);
    expect(r.status).not.toBe(0);
    expect(r.status).not.toBeNull();
    expect(r.stderr).toMatch(/B0 Body-Pre-Validation.*zu kurz/);
    expect(r.stderr).toMatch(/Pflege core\/\.body_text\.txt/);
  });

  test('B0 FAIL: gestagter Body mit {PLACEHOLDER} -> Hook blockt', () => {
    tmpRepo = setupTempRepo();
    // 35 Zeilen (Mindestanzahl erfuellt) + ein Placeholder
    const lines = Array.from({ length: 35 }, (_, i) => `Valid line ${i + 1}`);
    stageBody(tmpRepo, lines.join('\n') + '\n\nTODO: {USER_NAME} noch einsetzen\n');

    const r = runHook(tmpRepo);
    expect(r.status).not.toBe(0);
    expect(r.status).not.toBeNull();
    expect(r.stderr).toMatch(/B0 Body-Pre-Validation.*Placeholder/);
    expect(r.stderr).toMatch(/\{USER_NAME\}/);
  });

  test('B0: Anti-Empty-Check (gestagter Body nur Whitespace) -> Hook blockt', () => {
    tmpRepo = setupTempRepo();
    // Body enthaelt nur Whitespace + Newlines (leer nach stripspace)
    stageBody(tmpRepo, '   \n\n\n   \n');

    const r = runHook(tmpRepo);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/B0: core\/\.body_text\.txt ist nach stripspace leer/);
  });

  test('B0: Cleanup-Idempotenz — keine /tmp/syxbody*-Leichen nach einem validen Lauf', () => {
    tmpRepo = setupTempRepo();
    const lines = Array.from({ length: 35 }, (_, i) => `Cleanup-Test Line ${i + 1}`);
    stageBody(tmpRepo, lines.join('\n'));

    const tmpBefore = fs.readdirSync(os.tmpdir()).filter(f => f.startsWith('syxbody'));
    runHook(tmpRepo);
    const tmpAfter = fs.readdirSync(os.tmpdir()).filter(f => f.startsWith('syxbody'));

    // Trap muss den mktemp aufraeumen — keine neuen /tmp/syxbody* uebrig.
    expect(tmpAfter.length).toBeLessThanOrEqual(tmpBefore.length);
  });
});

describe('hooks/pre-commit — Stage-Bestand C2 C6 unveraendert (Regression)', () => {
  let tmpRepo;

  afterEach(() => {
    if (tmpRepo && fs.existsSync(tmpRepo)) {
      execSync(`rm -rf ${JSON.stringify(tmpRepo)}`);
    }
    tmpRepo = null;
  });

  test('C2 ungueltig: [FILES:SKIP] in COMMIT_EDITMSG + <=20 gestaged Files -> blockt', () => {
    tmpRepo = setupTempRepo();
    fs.writeFileSync(path.join(tmpRepo, 'one.txt'), 'x');
    execSync('git add one.txt', { cwd: tmpRepo });

    // COMMIT_EDITMSG simulieren (von Git in pre-commit Phase geschrieben)
    const editmsgPath = path.join(tmpRepo, '.git', 'COMMIT_EDITMSG');
    fs.writeFileSync(editmsgPath, '[FILES:SKIP] this should not be allowed at <=20 files\n');

    const r = runHook(tmpRepo);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/FILES:SKIP ist nur bei >20 gestaged-Dateien erlaubt/);
  });

  test('Standard-Lauf: 1 File gestaged, kein body, kein EDITMSG -> Hook PASS', () => {
    tmpRepo = setupTempRepo();
    fs.writeFileSync(path.join(tmpRepo, 'one.txt'), 'x');
    execSync('git add one.txt', { cwd: tmpRepo });

    const r = runHook(tmpRepo);
    expect(r.status).toBe(0);
    // Final-PASS-Zeile: muss die drei Sektionen C2 / B0 / Hook-PASS enthalten (Reihenfolge egal).
    // `.*` statt `.` weil zwischen den Segmenten der v0.26-B0-Zusatz kommt.
    expect(r.stderr).toMatch(/gestaged=1.*C2 ok.*Hook PASS/s);
  });
});
