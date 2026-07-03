/**
 * check-backup-config.js — Diagnostic script for BACKUP_ROOT vs GAME_MOD_ROOT.
 *
 * Loads the active SyxBridge configuration (same way the app does) and prints
 * BACKUP_ROOT, GAME_MOD_ROOT, and MOD_ROOT. Warns if BACKUP_ROOT overlaps
 * with GAME_MOD_ROOT (which would cause backup pollution in the mods folder).
 *
 * Usage:
 *   node scripts/check-backup-config.js
 */

const path = require('path');

// Load .env so process.env values are available (same way SyxBridge does)
try {
  require('dotenv').config({ path: path.join(__dirname, '..', 'core', '.env'), quiet: true });
} catch (e) {
  // dotenv not installed — fall back to system env only
}

// Load config the same way SyxBridge does
const { buildConfig } = require('../core/Translation/config-builder');
const { createPlugin, DEFAULT_GAME } = require('../core/Translation/plugin-registry');

const plugin = createPlugin(process.env.GAME || DEFAULT_GAME);
const config = buildConfig(plugin);

const resolvedBackup = path.resolve(config.BACKUP_ROOT);
const resolvedGameRoot = path.resolve(config.GAME_MOD_ROOT);
const resolvedModRoot = path.resolve(config.MOD_ROOT);

console.log('========================================');
console.log('  SyxBridge Backup Config Diagnostic');
console.log('========================================\n');

console.log(`BACKUP_ROOT:      ${resolvedBackup}`);
console.log(`GAME_MOD_ROOT:    ${resolvedGameRoot}`);
console.log(`MOD_ROOT:         ${resolvedModRoot}`);
console.log(`TARGET_LANG:      ${config.TARGET_LANG}`);
console.log(`NATIVE_MODE:      ${config.NATIVE_MODE}`);
console.log('');

const overlap = resolvedBackup.startsWith(resolvedGameRoot + path.sep) || resolvedBackup === resolvedGameRoot;
const reverseOverlap = resolvedGameRoot.startsWith(resolvedBackup + path.sep) || resolvedGameRoot === resolvedBackup;

if (overlap || reverseOverlap) {
  console.log('⚠️  WARNUNG: BACKUP_ROOT und GAME_MOD_ROOT überlappen!');
  console.log('   Das erklärt, warum .bak-* Ordner in deinem Mods-Verzeichnis landen.');
  console.log('   BACKUP_ROOT sollte ein separater Ordner sein (z.B. core/backups/).');
  process.exit(1);
} else {
  console.log('✅ OK: BACKUP_ROOT und GAME_MOD_ROOT sind getrennt.');
  console.log('   Die .bak-* Ordner in deinem Mods-Verzeichnis stammen von einer');
  console.log('   anderen Quelle (z.B. manuelle Kopie, alter Code, oder externes Tool).');
  process.exit(0);
}
