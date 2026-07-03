/**
 * cleanup-bak.js — Cleanup script for SyxBridge .bak-* backup inflation.
 *
 * Scans a directory (default: Songs of Syx mods folder) for directories
 * matching *.bak-* (timestamped backups) and optionally removes them.
 * Also reports total disk space consumed by these backups.
 *
 * Usage:
 *   node scripts/cleanup-bak.js [path] [--dry-run]
 *
 * Examples:
 *   node scripts/cleanup-bak.js "C:\Users\Vannon\AppData\Roaming\songsofsyx\mods" --dry-run
 *   node scripts/cleanup-bak.js "C:\Users\Vannon\AppData\Roaming\songsofsyx\mods"
 */

const fs = require('fs');
const fsp = require('fs').promises;
const path = require('path');
const os = require('os');

const ARGS = process.argv.slice(2);
const DRY_RUN = ARGS.includes('--dry-run');
const TARGET_PATH = ARGS.find(a => !a.startsWith('--')) || getDefaultModsPath();

function getDefaultModsPath() {
  return process.platform === 'win32'
    ? path.join(process.env.APPDATA || os.homedir(), 'songsofsyx', 'mods')
    : path.join(os.homedir(), '.local', 'share', 'songsofsyx', 'mods');
}

async function getDirSize(dirPath) {
  let total = 0;
  try {
    const entries = await fsp.readdir(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        total += await getDirSize(fullPath);
      } else if (entry.isFile()) {
        try {
          const stat = await fsp.stat(fullPath);
          total += stat.size;
        } catch (e) { /* ignore */ }
      }
    }
  } catch (e) {
    console.warn(`  [WARN] Could not read ${dirPath}: ${e.message}`);
  }
  return total;
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

async function main() {
  const resolved = path.resolve(TARGET_PATH);
  console.log(`[CLEANUP] Scanning: ${resolved}`);
  console.log(`[CLEANUP] Mode: ${DRY_RUN ? 'DRY RUN (no deletions)' : 'LIVE (will delete)'}`);

  if (!fs.existsSync(resolved)) {
    console.log(`[CLEANUP] Path does not exist: ${resolved} — nothing to do.`);
    process.exit(0);
  }

  const entries = await fsp.readdir(resolved, { withFileTypes: true });
  const bakDirs = entries.filter(e => e.isDirectory() && /\.bak-\d+$/.test(e.name));

  if (bakDirs.length === 0) {
    console.log('[CLEANUP] No .bak-* directories found. Nothing to do.');
    return;
  }

  let totalSize = 0;
  console.log(`[CLEANUP] Found ${bakDirs.length} .bak-* director${bakDirs.length === 1 ? 'y' : 'ies'}:`);

  for (const dir of bakDirs) {
    const fullPath = path.join(resolved, dir.name);
    const size = await getDirSize(fullPath);
    totalSize += size;
    console.log(`  - ${dir.name} (${formatBytes(size)})`);
  }

  console.log(`[CLEANUP] Total size: ${formatBytes(totalSize)}`);

  if (DRY_RUN) {
    console.log('[CLEANUP] DRY RUN complete. Re-run without --dry-run to delete.');
    return;
  }

  let deleted = 0;
  let failed = 0;
  for (const dir of bakDirs) {
    const fullPath = path.join(resolved, dir.name);
    try {
      await fsp.rm(fullPath, { recursive: true, force: true });
      console.log(`  [DELETED] ${dir.name}`);
      deleted++;
    } catch (e) {
      console.error(`  [FAILED]  ${dir.name}: ${e.message}`);
      failed++;
    }
  }

  console.log(`[CLEANUP] Done. Deleted: ${deleted}, Failed: ${failed}, Freed: ${formatBytes(totalSize)}`);
}

main().catch(err => {
  console.error('[CLEANUP] Error:', err.message);
  process.exit(1);
});
