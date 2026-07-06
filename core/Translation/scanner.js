const fs = require('fs').promises;
const path = require('path');

// ─── FAIL-CLOSE: Commit-Layer SSoT Protection ────────────────────────────
// Diese Dateien sind auto-managed, deterministisch, und duerfen NIEMALS
// gescannt / uebersetzt / zurueckgeschrieben werden (siehe AGENTS.md
// SSOT §Commit-Layer Regeln + verify_commit_msg.js AUTO_MANAGED_FILES).
// Wenn scanner.js sie antrifft, ist das ein kritischer Konfigurationsfehler
// (z.B. MOD_ROOT zeigt aufs SyxBridge-Repo statt aufs Mod-Verzeichnis).
// Sofortiger Throw ist die einzige sichere Antwort — silent skip wuerde
// den Fehler verbergen und im Worst-Case narrative SSOT-Files korrumpieren.
const _PROTECTED_BASENAMES = new Set([
  'CHANGELOG.md',
  'PLOT_LORE.md',
  'plotlore.md',
  'plotchain.json',
  'frozen_plotchain.json',
  'composite_chain.json',
  '.body_text.txt'
]);
const _PROTECTED_DIRS = new Set(['commit-layer', 'commit_lore']);

/**
 * Returns true if any segment of the given path matches a protected name
 * (directory or basename). Path-normalisiert: akzeptiert sowohl
 * POSIX-/ als auch Windows-\\-Separatoren.
 *
 * @param {string} inputPath
 * @returns {boolean}
 */
function isProtectedPath(inputPath) {
  if (!inputPath) return false;
  const normalized = String(inputPath).replace(/\\/g, '/');
  const segments = normalized.split('/').filter(Boolean);
  for (const seg of segments) {
    if (_PROTECTED_BASENAMES.has(seg)) return true;
    if (_PROTECTED_DIRS.has(seg)) return true;
  }
  return false;
}

function _failClose(relativePath, label) {
  throw new Error(
    `[scanner] FAIL-CLOSE: Versuch, geschuetzten Commit-Layer-SSoT zu verarbeiten — ` +
    `${label}="${relativePath}". ` +
    `Commit-Layer-Files (CHANGELOG.md, PLOT_LORE.md, plotchain.json, ` +
    `composite_chain.json, etc. + core/commit-layer/) duerfen niemals ` +
    `gescannt/uebersetzt werden. Siehe AGENTS.md SSOT §Commit-Layer Regeln ` +
    `+ core/commit-layer/verify_commit_msg.js AUTO_MANAGED_FILES. ` +
    `Pruefe config.MOD_ROOT — er darf nicht ins SyxBridge-Repo zeigen.`
  );
}

/**
 * Classifies a file based on its relative path and extension.
 * Delegates to the adapter's classifyFile().
 *
 * @param {string} relativePath
 * @param {object} adapter  GameAdapter (or GamePlugin) instance — required
 */
function classifyFile(relativePath, adapter) {
  if (!adapter) throw new Error('[scanner] classifyFile: Kein Adapter angegeben. Ein Plugin muss einen Adapter bereitstellen.');
  // FAIL-CLOSE: Schutz greift schon hier, falls ein Caller classifyFile direkt aufruft.
  if (isProtectedPath(relativePath)) _failClose(relativePath, 'relativePath');
  return adapter.classifyFile(relativePath);
}

/**
 * Scans a directory for a mod structure.
 * Delegates to the adapter's scanMod().
 *
 * @param {string} modDir
 * @param {object} adapter  GameAdapter (or GamePlugin) instance — required
 */
async function scanMod(modDir, adapter) {
  if (!adapter) throw new Error('[scanner] scanMod: Kein Adapter angegeben. Ein Plugin muss einen Adapter bereitstellen.');
  // FAIL-CLOSE: modDir-Wurzel selbst darf nicht im geschuetzten Bereich liegen.
  if (isProtectedPath(modDir)) _failClose(modDir, 'modDir');
  return adapter.scanMod(modDir);
}

/**
 * Recursively collects files from a directory.
 *
 * @param {string} dir
 * @param {string} baseDir
 * @param {object} adapter  GameAdapter (or GamePlugin) instance — required
 */
async function collectFiles(dir, baseDir = dir, adapter) {
  if (!adapter) throw new Error('[scanner] collectFiles: Kein Adapter angegeben. Ein Plugin muss einen Adapter bereitstellen.');
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = await Promise.all(entries.map(async (entry) => {
    const fullPath = path.join(dir, entry.name);

    // FAIL-CLOSE: Pruefung VOR jedem Schritt — auch Verzeichnis-Eintraege.
    // 'commit-layer' als dir-Name wird genauso geblockt wie 'CHANGELOG.md' als Dateiname.
    if (isProtectedPath(entry.name)) _failClose(entry.name, 'entry.name');

    const relativePath = path.relative(baseDir, fullPath);
    if (isProtectedPath(relativePath)) _failClose(relativePath, 'relativePath');

    if (entry.isDirectory()) {
      return collectFiles(fullPath, baseDir, adapter);
    } else {
      return {
        fullPath,
        relativePath,
        type: adapter.classifyFile(relativePath),
        name: entry.name
      };
    }
  }));
  return files.flat();
}

module.exports = {
  scanMod,
  collectFiles,
  classifyFile,
  isProtectedPath,
  PROTECTED_BASENAMES: _PROTECTED_BASENAMES,
  PROTECTED_DIRS: _PROTECTED_DIRS
};
