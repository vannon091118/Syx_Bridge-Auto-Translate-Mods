/**
 * scanner_protection.test.js
 * ─────────────────────────────────────────────────────────────────────
 * FAIL-CLOSE protection test for core/Translation/scanner.js.
 *
 * Locked-down behavior:
 *   1. isProtectedPath() recognizes commit-layer / commit_lore dirs
 *      + verify_commit_msg.js AUTO_MANAGED_FILES as basenames.
 *   2. collectFiles() throws immediately when an entry matches protected.
 *   3. scanMod() throws when the modDir argument itself is protected.
 *   4. classifyFile() throws when called directly on a protected path.
 *   5. Normal mod structures are NOT blocked (no false positives).
 *   6. PROTECTED_BASENAMES export is in sync with verify_commit_msg.js
 *      AUTO_MANAGED_FILES (SSOT drift-detector).
 *
 * Related SSOT: AGENTS.md §Commit-Layer Regeln + core/commit-layer/INDEX.md
 * (Meta-Files sind auto-managed).
 */
const path = require('path');
const fsp = require('fs').promises;
const os = require('os');

const scanner = require('../Translation/scanner');

// Minimaler Stub-Adapter (egal welche Methode — Tests testen das Verhalten,
// nicht die Adapter-Logik).
const stubAdapter = {
  classifyFile: () => 'TEST_TYPE',
  scanMod: async () => ({})
};

/**
 * Erstellt ein Temp-Verzeichnis mit den gegebenen Files.
 * @param {Array<{relPath: string, content?: string}>} files
 * @returns {Promise<string>}  absolute root path
 */
async function makeTmpTree(files) {
  const root = await fsp.mkdtemp(path.join(os.tmpdir(), 'syx-scanner-'));
  for (const f of files) {
    const full = path.join(root, f.relPath);
    await fsp.mkdir(path.dirname(full), { recursive: true });
    await fsp.writeFile(full, f.content || '');
  }
  return root;
}

describe('scanner FAIL-CLOSE: commit-layer SSoT protection (v0.26)', () => {
  let tmpRoot;

  afterEach(async () => {
    if (tmpRoot) {
      await fsp.rm(tmpRoot, { recursive: true, force: true });
      tmpRoot = null;
    }
  });

  // ─── UNIT: isProtectedPath ────────────────────────────────────────────
  describe('isProtectedPath (unit)', () => {
    test('blocks commit-layer / commit_lore directory segments', () => {
      expect(scanner.isProtectedPath('core/commit-layer/author_system.js')).toBe(true);
      expect(scanner.isProtectedPath('core\\commit-layer\\verify_commit_msg.js')).toBe(true);
      // commit_lore wird in arc-Snapshots auch ohne commit-layer-Prefix gefunden:
      expect(scanner.isProtectedPath('some/dir/commit_lore/data.json')).toBe(true);
      // Windows-Mischseparierer:
      expect(scanner.isProtectedPath('mixed\\slashes/commit-layer\\file.js')).toBe(true);
    });

    test('blocks protected narrative SSOT basenames (auch tief eingebettet)', () => {
      expect(scanner.isProtectedPath('CHANGELOG.md')).toBe(true);
      expect(scanner.isProtectedPath('nested/dir/PLOT_LORE.md')).toBe(true);
      expect(scanner.isProtectedPath('plotlore.md')).toBe(true);
      expect(scanner.isProtectedPath('plotchain.json')).toBe(true);
      expect(scanner.isProtectedPath('arcs/a1/frozen_plotchain.json')).toBe(true);
      expect(scanner.isProtectedPath('arcs/a5/frozen_plotchain.json')).toBe(true);
      expect(scanner.isProtectedPath('commit_lore/composite_chain.json')).toBe(true);
      expect(scanner.isProtectedPath('.body_text.txt')).toBe(true);
    });

    test('allows normal mod files (keine Falsch-Positiven)', () => {
      expect(scanner.isProtectedPath('V70/init/room/room.txt')).toBe(false);
      expect(scanner.isProtectedPath('Localization/English/UI.txt')).toBe(false);
      expect(scanner.isProtectedPath('About/SomeMod/About.xml')).toBe(false);
      // Exakte Basename nur — kein Substring-Match:
      expect(scanner.isProtectedPath('some_random_changelog.txt')).toBe(false);
      expect(scanner.isProtectedPath('my_plotchain.json.bak')).toBe(false);
      // Edge cases:
      expect(scanner.isProtectedPath('')).toBe(false);
      expect(scanner.isProtectedPath(null)).toBe(false);
      expect(scanner.isProtectedPath(undefined)).toBe(false);
    });

    test('Path-Normalisierung (Windows \\ vs POSIX /)', () => {
      expect(scanner.isProtectedPath('a\\b\\commit-layer\\c.txt')).toBe(true);
      expect(scanner.isProtectedPath('a/b/commit-layer/c.txt')).toBe(true);
      expect(scanner.isProtectedPath('a\\CHANGELOG.md')).toBe(true);
      expect(scanner.isProtectedPath('a/CHANGELOG.md')).toBe(true);
    });
  });

  // ─── BEHAVIOR: collectFiles wirft FAIL-CLOSE mit deterministischer Message
  // Tests legen protected Files an die Root des Trees (Option A): so feuert
  // der entry.name-Check deterministisch auf den Filename — nicht auf ein
  // parent-Verzeichnis. Regression-Schutz fuer parent-dir-Schutz ist
  // separat in den isProtectedPath-Unit-Tests oben verankert.
  describe('collectFiles wirft FAIL-CLOSE bei protected entries', () => {
    test('commit-layer directory an root triggert throw', async () => {
      tmpRoot = await makeTmpTree([{ relPath: 'commit-layer/narrative.txt', content: 'x' }]);
      await expect(scanner.collectFiles(tmpRoot, tmpRoot, stubAdapter))
        .rejects.toThrow(/FAIL-CLOSE.*commit-layer/);
    });

    test('CHANGELOG.md an root triggert throw', async () => {
      tmpRoot = await makeTmpTree([{ relPath: 'CHANGELOG.md', content: '# changelog' }]);
      await expect(scanner.collectFiles(tmpRoot, tmpRoot, stubAdapter))
        .rejects.toThrow(/FAIL-CLOSE.*CHANGELOG\.md/);
    });

    test('frozen_plotchain.json an root triggert throw (Arc-Snapshot-Schutz)', async () => {
      tmpRoot = await makeTmpTree([{ relPath: 'frozen_plotchain.json', content: '[]' }]);
      await expect(scanner.collectFiles(tmpRoot, tmpRoot, stubAdapter))
        .rejects.toThrow(/FAIL-CLOSE.*frozen_plotchain\.json/);
    });

    test('composite_chain.json an root triggert throw (Composite-SSoT-Schutz)', async () => {
      tmpRoot = await makeTmpTree([{ relPath: 'composite_chain.json', content: '{}' }]);
      await expect(scanner.collectFiles(tmpRoot, tmpRoot, stubAdapter))
        .rejects.toThrow(/FAIL-CLOSE.*composite_chain\.json/);
    });

    test('plotchain.json an root triggert throw (Live-Plotchain-Schutz)', async () => {
      tmpRoot = await makeTmpTree([{ relPath: 'plotchain.json', content: '[]' }]);
      await expect(scanner.collectFiles(tmpRoot, tmpRoot, stubAdapter))
        .rejects.toThrow(/FAIL-CLOSE.*plotchain\.json/);
    });

    test('PLOT_LORE.md an root triggert throw', async () => {
      tmpRoot = await makeTmpTree([{ relPath: 'PLOT_LORE.md', content: '# lore' }]);
      await expect(scanner.collectFiles(tmpRoot, tmpRoot, stubAdapter))
        .rejects.toThrow(/FAIL-CLOSE.*PLOT_LORE\.md/);
    });

    test('.body_text.txt triggert throw (auto-managed aber ausserhalb commit-layer)', async () => {
      tmpRoot = await makeTmpTree([{ relPath: '.body_text.txt', content: 'body' }]);
      await expect(scanner.collectFiles(tmpRoot, tmpRoot, stubAdapter))
        .rejects.toThrow(/FAIL-CLOSE.*\.body_text\.txt/);
    });

    test('normale Mod-Struktur bleibt ungeblockt (Regression-Schutz)', async () => {
      tmpRoot = await makeTmpTree([
        { relPath: 'init/room/room.txt', content: 'NAME "Tavern"' },
        { relPath: 'text/wiki/page.txt', content: 'NAME "Wiki"' },
        { relPath: 'About/About.xml', content: '<modMetadata />' }
      ]);
      const result = await scanner.collectFiles(tmpRoot, tmpRoot, stubAdapter);
      expect(result).toHaveLength(3);
      const names = result.map(r => r.name).sort();
      expect(names).toEqual(['About.xml', 'page.txt', 'room.txt']);
      // Alle relativePaths sind unguarded:
      for (const r of result) {
        expect(scanner.isProtectedPath(r.relativePath)).toBe(false);
      }
    });

    test('Error-Message enthaelt Hinweis auf AGENTS.md und verify_commit_msg.js (Diagnose)', async () => {
      tmpRoot = await makeTmpTree([{ relPath: 'commit-layer/x.js', content: '' }]);
      await expect(scanner.collectFiles(tmpRoot, tmpRoot, stubAdapter))
        .rejects.toThrow(/AGENTS\.md.*verify_commit_msg\.js/);
    });
  });

  // ─── BEHAVIOR: scanMod bewacht die modDir-Wurzel
  describe('scanMod wirft FAIL-CLOSE bei protected modDir', () => {
    test('modDir im commit-layer triggert throw BEVOR adapter.scanMod aufgerufen wird', async () => {
      let adapterCalled = false;
      const guardedAdapter = {
        classifyFile: () => 'X',
        scanMod: async () => { adapterCalled = true; return {}; }
      };
      await expect(scanner.scanMod('core/commit-layer/some-narrative.js', guardedAdapter))
        .rejects.toThrow(/FAIL-CLOSE.*modDir.*commit-layer/);
      expect(adapterCalled).toBe(false);
    });

    test('modDir zeigt auf CHANGELOG.md-Pfad triggert throw', async () => {
      await expect(scanner.scanMod('CHANGELOG.md', stubAdapter))
        .rejects.toThrow(/FAIL-CLOSE.*modDir.*CHANGELOG\.md/);
    });
  });

  // ─── BEHAVIOR: classifyFile bewacht direkten Aufruf
  describe('classifyFile wirft FAIL-CLOSE bei protected relativePath', () => {
    test('PLOT_LORE.md direkt triggert throw ohne Adapter-Aufruf', () => {
      const guardedAdapter = { classifyFile: jest.fn() };
      expect(() => scanner.classifyFile('docs/PLOT_LORE.md', guardedAdapter))
        .toThrow(/FAIL-CLOSE.*PLOT_LORE\.md/);
      expect(guardedAdapter.classifyFile).not.toHaveBeenCalled();
    });
  });

  // ─── SSOT-Sync: Konstanten sind exportiert und entsprechen verify_commit_msg.js AUTO_MANAGED_FILES
  describe('SSOT-Sync mit verify_commit_msg.js AUTO_MANAGED_FILES', () => {
    test('PROTECTED_BASENAMES enthaelt alle AUTO_MANAGED_FILES (exkl. plotlore.md/lowercase + Metas)', () => {
      // verify_commit_msg.js:408: ['CHANGELOG.md', 'plotchain.json', 'composite_chain.json',
      //                              'PLOT_LORE.md', 'plotlore.md', '.body_text.txt']
      const EXPECTED = [
        'CHANGELOG.md',
        'plotchain.json',
        'composite_chain.json',
        'PLOT_LORE.md',
        'plotlore.md',
        '.body_text.txt'
      ];
      for (const name of EXPECTED) {
        expect(scanner.PROTECTED_BASENAMES.has(name))
          .toBe(true);
      }
      // frozen_plotchain.json ist scanner-spezifisch (Arc-Variante):
      expect(scanner.PROTECTED_BASENAMES.has('frozen_plotchain.json')).toBe(true);
    });

    test('PROTECTED_DIRS enthaelt commit-layer + commit_lore', () => {
      expect(scanner.PROTECTED_DIRS.has('commit-layer')).toBe(true);
      expect(scanner.PROTECTED_DIRS.has('commit_lore')).toBe(true);
    });
  });
});
