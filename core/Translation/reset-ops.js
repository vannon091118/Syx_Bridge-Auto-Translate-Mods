// =============================================================================
// MODULE: reset-ops.js — Reset, Backup-Restore, Legacy-Cleanup, Integrity, Polish
// Extracted from index.js (S-010 Modularisierung)
// =============================================================================
'use strict';

const fs = require('fs');
const fsp = require('fs').promises;
const path = require('path');
const prompts = require('prompts');
const { restoreBackup } = require('../GUI/backup-utils');

function printHeader(text) {
  const line = '='.repeat(50);
  console.log(`\n${line}\n  ${text.toUpperCase()}\n${line}`);
}

/**
 * Factory — receives all dependencies via DI.
 * @param {object} deps - { config, dbRun, dbAll, ensureTranslations, syncLauncherSettings, parseSoSConfig, stringifySoSConfig, SETTINGS_PATH, translationLooksSafe, UI }
 * @returns {object} { restoreAllBackups, fullReset, cleanupLegacyFolders, runIntegrityAudit, runPolishOnly }
 */
function createResetOps(deps) {
  const {
    config, dbRun, dbAll, ensureTranslations, syncLauncherSettings,
    parseSoSConfig, stringifySoSConfig, SETTINGS_PATH, translationLooksSafe, UI
  } = deps;

  async function restoreAllBackups() {
    if (!fs.existsSync(config.BACKUP_ROOT)) return;
    const entries = await fsp.readdir(config.BACKUP_ROOT, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory() && entry.name.startsWith('.backup_') && entry.name.endsWith('_ORIGINAL')) {
        const backupDir = path.join(config.BACKUP_ROOT, entry.name);

        let originalPath = null;
        const infoJsonPath = path.join(backupDir, '.backup_info.json');
        if (fs.existsSync(infoJsonPath)) {
          try {
            const info = JSON.parse(await fsp.readFile(infoJsonPath, 'utf-8'));
            if (info && info.originalPath) {
              originalPath = info.originalPath;
            }
          } catch (e) {
            console.warn(`[WARN] Fehler beim Lesen von .backup_info.json in ${entry.name}: ${e.message}`);
          }
        }

        if (!originalPath) {
          const match = entry.name.match(/^\.backup_(.+?)_ORIGINAL$/);
          if (match) {
            const backupId = match[1];
            originalPath = path.join(config.MOD_ROOT, backupId);
          }
        }

        if (originalPath) {
          console.log(`[INFO] Restoriere Backup für Mod: ${path.basename(originalPath)} nach ${originalPath}...`);
          await restoreBackup(backupDir, originalPath);
        }
      }
    }
  }

  async function fullReset() {
    printHeader('Vollständiger Reset');
    let isSure;
    if (process.argv.includes('--gui')) {
      isSure = true;
    } else {
      const confirm = await prompts({ type: 'confirm', name: 'sure', message: 'Bist du sicher? Alle lokalen Patches werden gelöscht.', initial: false });
      isSure = !!(confirm && confirm.sure);
    }
    if (!isSure) return;
    try {
      console.log('[INFO] Stelle alle Originaldateien aus Backups wieder her...');
      await restoreAllBackups();

      if (fs.existsSync(config.GAME_MOD_ROOT)) {
        const mods = await fsp.readdir(config.GAME_MOD_ROOT, { withFileTypes: true });
        for (const m of mods) {
          if (m.isDirectory() && (m.name.endsWith(`_${config.TARGET_LANG}`) || m.name === 'BridgeCore' || m.name.startsWith('.backup_'))) {
            await fsp.rm(path.join(config.GAME_MOD_ROOT, m.name), { recursive: true, force: true });
          }
        }
      }
      if (fs.existsSync(config.PATCH_ROOT)) await fsp.rm(config.PATCH_ROOT, { recursive: true, force: true });
      if (fs.existsSync(config.BACKUP_ROOT)) await fsp.rm(config.BACKUP_ROOT, { recursive: true, force: true });
      if (fs.existsSync(SETTINGS_PATH)) {
        const content = await fsp.readFile(SETTINGS_PATH, 'utf-8');
        const { mods } = parseSoSConfig(content);
        const cleanMods = mods.filter(m => !m.endsWith(`_${config.TARGET_LANG}`) && m !== 'BridgeCore');
        await fsp.writeFile(SETTINGS_PATH, stringifySoSConfig(content, cleanMods), 'utf-8');
      }
      await dbRun('DELETE FROM processed_files');
      console.log('\n[FERTIG] Reset abgeschlossen.');
    } catch (e) {
      console.error(`[!] Fehler beim Reset: ${e.message}`);
    }
  }

  async function cleanupLegacyFolders() {
    if (!fs.existsSync(config.GAME_MOD_ROOT)) return;
    const entries = await fsp.readdir(config.GAME_MOD_ROOT, { withFileTypes: true });
    const targets = entries.filter(e => e.isDirectory() && (e.name.startsWith('.backup_') || (e.name.endsWith(`_${config.TARGET_LANG}`) && e.name !== 'BridgeCore')));
    if (targets.length === 0) return;

    const needsBackup = targets.some(e => e.name.startsWith('.backup_'));
    const needsPatch = targets.some(e => !e.name.startsWith('.backup_'));
    if (needsBackup && !fs.existsSync(config.BACKUP_ROOT)) await fsp.mkdir(config.BACKUP_ROOT, { recursive: true });
    if (needsPatch && !fs.existsSync(config.PATCH_ROOT)) await fsp.mkdir(config.PATCH_ROOT, { recursive: true });

    const results = await Promise.allSettled(targets.map(async (entry) => {
      const isBackup = entry.name.startsWith('.backup_');
      const targetRoot = isBackup ? config.BACKUP_ROOT : config.PATCH_ROOT;
      const oldPath = path.join(config.GAME_MOD_ROOT, entry.name);
      const newPath = path.join(targetRoot, entry.name);
      if (fs.existsSync(newPath)) await fsp.rm(oldPath, { recursive: true, force: true });
      else await fsp.rename(oldPath, newPath);
    }));
    const failures = results.filter(r => r.status === 'rejected');
    if (failures.length > 0) {
      console.warn(`[CLEANUP] ${failures.length}/${targets.length} Legacy-Ordner konnten nicht verschoben werden: ${failures[0].reason?.message || 'unknown'}`);
    }

    const coreExists = fs.existsSync(path.join(config.GAME_MOD_ROOT, 'BridgeCore'));
    await syncLauncherSettings({ activePatchesCount: coreExists ? 1 : 0, targetLang: config.TARGET_LANG, nativeMode: config.NATIVE_MODE });
  }

  async function runIntegrityAudit() {
    printHeader('Integritaets-Audit');
    console.log(`[INFO] Scanne Datenbank fuer Sprache: ${config.TARGET_LANG}...`);

    const rows = await dbAll('SELECT source_text, translation, audit_stage FROM translations WHERE target_lang = ?', [config.TARGET_LANG]);
    let corruptedCount = 0;

    for (const row of rows) {
      if (!translationLooksSafe(row.source_text, row.translation)) {
        corruptedCount++;
        await dbRun('UPDATE translations SET flagged = 1, flag_reason = ? WHERE source_text = ? AND target_lang = ?',
          ['integrity_failure', row.source_text, config.TARGET_LANG]);
      }
    }

    console.log('\n[FERTIG] Audit abgeschlossen.');
    console.log(`  Geprueft: ${rows.length}`);
    console.log(`  Korrupt:  ${corruptedCount}`);

    if (corruptedCount > 0) {
      let startRepair;
      if (process.argv.includes('--gui')) {
        startRepair = true;
      } else {
        startRepair = await UI.confirm(`${corruptedCount} fehlerhafte Eintraege gefunden. Reparatur mit Tier-A KI starten?`, true);
      }
      if (startRepair) {
        const corrupted = await dbAll('SELECT source_text as source FROM translations WHERE target_lang = ? AND flag_reason = ?', [config.TARGET_LANG, 'integrity_failure']);
        await ensureTranslations(corrupted, { forcePolish: true });
      }
    }
  }

  async function runPolishOnly() {
    printHeader('Deep Polish Only');
    const mods = await dbAll('SELECT DISTINCT mod_id FROM files WHERE file_type IN (\'TEXT_FILE\',\'WIKI_TEXT\')');
    if (mods.length === 0) {
      console.log('[INFO] Keine Mods mit Text-Dateien in der DB.');
      return;
    }
    console.log(`[INFO] Lade Übersetzungen für ${mods.length} Mods...`);
    const texts = await dbAll('SELECT DISTINCT source_text as source FROM translations WHERE target_lang = ?', [config.TARGET_LANG]);
    if (texts.length === 0) {
      console.log('[INFO] Keine Übersetzungen in der DB — zuerst --auto laufen lassen.');
      return;
    }
    console.log(`[INFO] Polish-only für ${texts.length} Texte...`);
    await ensureTranslations(texts.map(t => t.source), { skipPolish: false, forcePolish: true });
    console.log('\n[FERTIG] Deep Polish abgeschlossen.');
  }

  return { restoreAllBackups, fullReset, cleanupLegacyFolders, runIntegrityAudit, runPolishOnly };
}

module.exports = { createResetOps };
