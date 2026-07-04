// =============================================================================
// MODULE: sync-controller.js — Sync Orchestration + Patch Management
// Extracted from index.js (CI-3 Modularisierung)
// =============================================================================
'use strict';

const fs = require('fs');
const fsp = require('fs').promises;
const path = require('path');
const prompts = require('prompts');
const { createPreflight } = require('../DB/preflight');

function printHeader(text) {
  const line = '='.repeat(50);
  console.log(`\n${line}\n  ${text.toUpperCase()}\n${line}`);
}

/**
 * Factory — receives all dependencies via DI.
 * @param {object} deps
 *   - config            {object}   CONFIG object (shared reference)
 *   - dbGet             {function} DB read helper
 *   - dbRun             {function} DB write helper
 *   - dbManager         {object}   DB manager (for checkpointWal)
 *   - getActiveMods     {function} async — returns active mod names
 *   - syncLauncherSettings {function} async — syncs launcher settings
 *   - getRuntimeOps     {function} returns current runtimeOps instance
 * @returns {object} { synchronize, managePatches }
 */
function createSyncController(deps) {
  const {
    config, dbGet, dbRun, dbManager,
    getActiveMods, syncLauncherSettings,
    getRuntimeOps
  } = deps;

  /**
   * Main synchronization orchestrator.
   * Runs RECOVERY, PREFLIGHT, mod scanning, planner, merge, and WAL checkpoint.
   */
  async function synchronize(planner, options = {}) {
    printHeader(options.dryRun ? 'Simulation (Dry Run)' : 'Automatische Synchronisation');

    // ── RECOVERY: Stale processed_files when patches/ is missing ──────
    // Scenario: fullReset() or manual deletion removed patches/
    // but processed_files still has 401+ entries claiming "already written".
    // Fix: auto-detect and clear the table so files are rewritten this sync.
    if (!options.dryRun && !fs.existsSync(config.PATCH_ROOT)) {
      const pfCount = await dbGet('SELECT COUNT(*) as cnt FROM processed_files');
      if (pfCount && pfCount.cnt > 0) {
        console.warn(`[RECOVERY] patches/ existiert nicht, aber ${pfCount.cnt} processed_files-Eintraege gefunden.`);
        console.warn('[RECOVERY] Loesche processed_files — Dateien werden in diesem Sync neu geschrieben.');
        await dbRun('DELETE FROM processed_files');
        console.log(`[RECOVERY] ${pfCount.cnt} Eintraege geloescht.`);
      }
    }

    // ── PREFLIGHT ANALYSIS ────────────────────────────────────────────
    // Runs before every non-dry-run sync to check DB health.
    // Repairs common issues automatically (<5% threshold).
    // At >5%: warns but does NOT block — GUI shows repair button.
    if (!options.dryRun) {
      const preflight = createPreflight(dbManager);
      const pfResult = await preflight.runPreflight({ gui: process.argv.includes('--gui') });
      // Store warning for GUI access (e.g., blinking repair button)
      if (pfResult.report && pfResult.report.dbWarning) {
        global._preflightWarning = pfResult.report.dbWarning;
        console.warn('[!] PREFLIGHT DB-Warnung — GUI-Repair-Button verfuegbar.');
      } else {
        global._preflightWarning = null;
      }
      // Only block on true critical (integrity check failure, not the >5% threshold)
      if (!pfResult.ok) {
        console.error('[!] Sync blockiert — PREFLIGHT hat kritische DB-Probleme gefunden.');
        return;
      }
    }
    const activeMods = await getActiveMods();
    const modsToPatch = activeMods.filter(m => !m.endsWith(`_${config.TARGET_LANG}`) && m !== 'BridgeCore');
    if (modsToPatch.length === 0) {
      console.log('[INFO] Keine aktiven Mods zum Patchen gefunden.');
      return;
    }
    console.log(`[INFO] Erstelle Patches für ${modsToPatch.length} Mods...`);
    const createdPatches = [];
    const plannerMods = [];
    for (const m of modsToPatch) {
      const workshopDir = path.join(config.MOD_ROOT, m);
      const localDir = path.join(config.GAME_MOD_ROOT, m);
      const modDir = fs.existsSync(workshopDir) ? workshopDir : (fs.existsSync(localDir) ? localDir : null);
          
      if (modDir) {
        plannerMods.push({ id: m, path: modDir, source: 'active' });
        const info = await fsp.readFile(path.join(modDir, '_Info.txt'), 'utf-8');
        const nameMatch = info.match(/NAME:\s*"([^"]+)"/);
        createdPatches.push(`${(nameMatch ? nameMatch[1] : m).replace(/[^a-z0-9]/gi, '_')}_${config.TARGET_LANG}`);
      }
    }
    if (plannerMods.length > 0) await planner.run('sync', plannerMods, options);
      
    if (!options.dryRun) {
      const runtimeOps = getRuntimeOps();
      if (config.NATIVE_MODE) {
        await syncLauncherSettings({ activePatchesCount: 0, targetLang: config.TARGET_LANG, nativeMode: config.NATIVE_MODE });
      } else {
        await runtimeOps.mergePatchesToCore(createdPatches);
        await syncLauncherSettings({ activePatchesCount: createdPatches.length, targetLang: config.TARGET_LANG, nativeMode: config.NATIVE_MODE });
      }
    }
    // P8-6: Truncate WAL after sync completes — keeps translations.db-wal small
    if (!options.dryRun && typeof dbManager.checkpointWal === 'function') {
      try {
        await dbManager.checkpointWal('TRUNCATE');
      } catch (e) {
        console.warn(`[DB] WAL checkpoint nach Sync fehlgeschlagen: ${e.message}`);
      }
    }

    printHeader(options.dryRun ? 'Simulation abgeschlossen' : 'Synchronisation abgeschlossen');
  }

  /**
   * Interactive patch management — select which patches to activate in BridgeCore.
   */
  async function managePatches() {
    printHeader('Patch Management');
    const patches = (await fsp.readdir(config.PATCH_ROOT, { withFileTypes: true }))
      .filter(d => d.isDirectory() && d.name.endsWith(`_${config.TARGET_LANG}`) && d.name !== 'BridgeCore')
      .map(d => d.name);
          
    if (patches.length === 0) {
      console.log('[INFO] Keine Patches gefunden.');
      return;
    }

    let selected;
    if (process.argv.includes('--gui')) {
      selected = patches;
      console.log('[GUI] Aktiviere alle verfügbaren Patches in BridgeCore...');
    } else {
      const result = await prompts({
        type: 'multiselect',
        name: 'selected',
        message: 'Wähle Patches für BridgeCore:',
        choices: patches.map(p => ({ title: p, value: p, selected: true }))
      });
      selected = result.selected;
    }
      
    const runtimeOps = getRuntimeOps();
    await runtimeOps.mergePatchesToCore(selected);
    await syncLauncherSettings({ activePatchesCount: selected.length, targetLang: config.TARGET_LANG, nativeMode: config.NATIVE_MODE });
  }

  return { synchronize, managePatches };
}

module.exports = { createSyncController };
