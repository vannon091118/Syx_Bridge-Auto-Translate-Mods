'use strict';

const path = require('path');

// ── Extrahiert nach backup-utils.js (v0.23.0 Modularisierung) ─────
const { scanModsForBackup, restoreBackupForMod, createBackupForMod } = require('./backup-utils');

// ── Extrahiert nach run-evaluation.js (v0.23.0 Modularisierung) ───
const computeRunEvaluation = require('./run-evaluation').computeRunEvaluation;

/**
 * Starts the broadcast interval for GUI stats (CPU, RAM, planner stats).
 * Returns the interval timer (unref'd so it doesn't keep the process alive).
 */
function startStatsBroadcast(ctx) {
  const os = require('os');
  let lastStats = {};
  let _cpuPrevTotal = null;
  let _cpuPrevIdle = null;

  let lastHeartbeatMs = 0;
  const HEARTBEAT_INTERVAL_MS = 2000;

  const broadcastStats = () => {
    let cpuPct = 0;
    try {
      const cpus = os.cpus() || [];
      const total = cpus.reduce((acc, c) => acc + (c.times?.user || 0) + (c.times?.nice || 0) + (c.times?.sys || 0) + (c.times?.idle || 0), 0);
      const idle = cpus.reduce((acc, c) => acc + (c.times?.idle || 0), 0);
      if (_cpuPrevTotal != null && total > _cpuPrevTotal) {
        const dTotal = total - _cpuPrevTotal;
        const dIdle = idle - _cpuPrevIdle;
        cpuPct = Math.max(0, Math.min(100, Math.round((1 - dIdle / dTotal) * 1000) / 10));
      }
      _cpuPrevTotal = total;
      _cpuPrevIdle = idle;
    } catch (e) { cpuPct = 0; }
      
    const isCurrentlyRunning = ctx.planner.stats.activePhase !== 'Idle' && !ctx.getIsAborting();
    const now = Date.now();
    const stats = { 
      ...ctx.planner.stats, 
      activeThreads: ctx.MAX_PARALLEL_FILES, 
      isRunning: isCurrentlyRunning,
      sysLoad: { cpu: cpuPct, ram: Math.round((1 - os.freemem() / os.totalmem()) * 100) },
      lastHeartbeat: now
    };
        
    const changed = JSON.stringify(stats) !== JSON.stringify(lastStats);
    const heartbeatDue = (now - lastHeartbeatMs) >= HEARTBEAT_INTERVAL_MS;

    if (changed || (isCurrentlyRunning && heartbeatDue)) {
      if (global.guiServer) global.guiServer.updateStatus(stats);
      lastStats = { ...stats };
      if (heartbeatDue) lastHeartbeatMs = now;
    }
  };
  const broadcastTimer = setInterval(broadcastStats, 500);
  if (typeof broadcastTimer.unref === 'function') broadcastTimer.unref();
  return broadcastTimer;
}

/**
 * Registers all GUI event handlers on ctx.guiServer and starts the dashboard.
 *
 * @param {object} ctx - Dependency injection context:
 *   - GuiServer         {class}     - GUI server constructor
 *   - config            {object}    - CONFIG object (shared reference)
 *   - configRuntime     {object}    - ConfigRuntime instance
 *   - planner           {object}    - Planner instance
 *   - getIsAborting     {function}  - Returns current isAborting value
 *   - setIsAborting     {function}  - Sets isAborting value
 *   - dbManager        {object}    - DB manager instance (for adminDb creation)
 *   - dbGet, dbAll, dbAllReadOnly, dbRun {function} - DB wrappers
 *   - filterLLMs        {function}  - LLM filter
 *   - parseSoSConfig, stringifySoSConfig {function} - SoS config helpers
 *   - SETTINGS_PATH     {string}    - Path to SoS settings file
 *   - MAX_PARALLEL_FILES {number}   - Max parallel file count
 *   - ensureArgos       {function}  - Argos installer
 *   - startOllama       {function}  - Ollama starter
 *   - checkOllama       {function}  - Ollama health check
 *   - isArgosInstalled  {function}  - Argos presence check
 *   - argos             {object}    - Argos module (for getAvailableArgosLanguages)
 *   - createModelRegistry {function} - Model registry factory
 *   - ensureTranslations {function} - Translation runner
 *   - synchronize       {function}  - Sync orchestrator
 *   - managePatches     {function}  - Patch management
 *   - runIntegrityAudit {function}  - Integrity audit runner
 *   - fullReset         {function}  - Full reset runner
 *   - stopOllama        {function}  - Ollama stopper
 *   - cleanupZombies    {function}  - Zombie process cleanup
 *   - persistConfig     {function}  - Config persistence
 *   - applyEnvToConfig  {function}  - Env-to-config sync
 *   - initDb            {function}  - DB re-initialization
 *
 * @returns {{ guiIdlePromise: Promise|null, broadcastTimer: ReturnType<typeof setInterval> }}
 */
function registerGuiHandlers(ctx) {
  const {
    config, configRuntime, planner,
    dbManager, _dbGet, dbAll, _dbAllReadOnly, dbRun,
    filterLLMs,
    _parseSoSConfig, _stringifySoSConfig, _SETTINGS_PATH,
    MAX_PARALLEL_FILES,
    ensureArgos, startOllama, checkOllama, isArgosInstalled, argos,
    createModelRegistry,
    ensureTranslations, synchronize, managePatches, runIntegrityAudit,
    fullReset, stopOllama, cleanupZombies, persistConfig, applyEnvToConfig
  } = ctx;

  // ── Idle promise setup ──
  // _guiIdleResolver exposed via closure for future external shutdown trigger
  // (e.g. main process SIGTERM). Currently unused within this module but kept
  // for the progressive GUI shutdown handshake.
  let _guiIdleResolver = null;
  const guiIdlePromise = new Promise((resolve) => {
    _guiIdleResolver = async () => {
      try { if (global.guiServer) await global.guiServer.stop(); } finally { resolve(); }
    };
  });

  // ── GUI server is already started by index.js (Progressive Loading) ──
  console.log('[INIT] Dashboard-Handler werden registriert...');
  // guiServer passed via ctx — already running since index.js started it early

  // ── Initial DB statistics (via adminDb DAO — no raw SQL in GUI layer) ──
  const adminDb = global._adminDb || require('../DB/admin-db').createAdminDb(dbManager);
  setTimeout(async () => {
    try {
      const totalTrans = await adminDb.getTranslationCount().catch(() => 0);
      const flagged = await adminDb.getFlaggedCount().catch(() => 0);
      const scanned = await adminDb.getProcessedFilesCount().catch(() => 0);
      
      if (global.guiServer && !global.guiServer.lastStats) {
        global.guiServer.updateStatus({
          activePhase: 'Idle',
          currentMod: 'Local DB',
          filesScanned: scanned,
          totalFiles: scanned,
          cacheHits: totalTrans,
          newTranslations: totalTrans,
          qaFailures: flagged,
          activeThreads: 0,
          isRunning: false
        });
      }
    } catch (e) {
      // Ignorieren falls DB noch nicht bereit
    }
  }, 1500);

  // ── Event Handlers ──

  global.guiServer.on('get-health', async (callback) => {
    try {
      const argosOk = isArgosInstalled();
      const ollama = await checkOllama();
      const dbTotal = await adminDb.getTranslationCount();
      
      if (!argosOk && !ctx.getIsAborting()) {
        console.log('[HINWEIS] Argos Translate nicht gefunden. Lokale Uebersetzung deaktiviert.');
      }

      callback({ argos: argosOk, ollama, dbTotal });
    } catch (e) {
      callback({ argos: false, ollama: false, dbTotal: 0 });
    }
  });

  global.guiServer.on('get-backups', async (callback) => {
    try {
      const modsList = await scanModsForBackup(config);
      callback(modsList);
    } catch (e) {
      console.error(`[!] Fehler bei get-backups: ${e.message}`);
      callback([]);
    }
  });

  global.guiServer.on('restore-backup', async (modId, callback) => {
    try {
      const result = await restoreBackupForMod(modId, config, dbRun);
      callback(result.success, result.message);
    } catch (e) {
      console.error(`[!] Fehler bei restore-backup: ${e.message}`);
      callback(false, `Fehler beim Wiederherstellen: ${e.message}`);
    }
  });

  // On-demand backup creation — triggered by user clicking 'Backup erstellen' in the Insight Panel.
  // Creates .backup_<safeId>_ORIGINAL/ under BACKUP_ROOT and writes a .backup_info.json for restore.
  global.guiServer.on('create-backup', async (modId, callback) => {
    try {
      const result = await createBackupForMod(modId, config);
      callback(result.success, result.message || (result.success ? 'Backup erstellt.' : 'Backup fehlgeschlagen.'));
    } catch (e) {
      console.error(`[!] Fehler bei create-backup: ${e.message}`);
      callback(false, `Fehler beim Erstellen: ${e.message}`);
    }
  });

  global.guiServer.on('get-provider-status', (callback) => {
    callback(configRuntime.getProviderStatus());
  });

  global.guiServer.on('db-search', async (query, callback) => {
    try {
      const results = await adminDb.searchTranslations(query);
      callback(results);
    } catch (e) {
      callback([]);
    }
  });

  global.guiServer.on('db-stats', async (mode, callback) => {
    try {
      const { getDbStats } = require('../DB/db_stats');
      callback(getDbStats(mode || 'live'));
    } catch (e) {
      callback({ error: e.message });
    }
  });

  global.guiServer.on('get-revisions', async (data, callback) => {
    try {
      const { source_text, target_lang } = data || {};
      if (!source_text || !target_lang) return callback([]);
      const current = await adminDb.getTranslationBySourceLang(source_text, target_lang);
      const history = await adminDb.getRevisionsForEntry(source_text, target_lang);
      const revisions = [];
      if (current) {
        revisions.push({
          revision_id: -1,
          translation: current.translation,
          provider: current.provider,
          quality_score: current.quality_score,
          risk_score: current.risk_score || 0,
          source_text,
          flagged: current.flagged,
          flag_reason: current.flag_reason,
          is_active: 1,
          is_reference: 0,
          created_at: current.updated_at
        });
      }
      revisions.push(...(history || []));
      callback(revisions);
    } catch (e) {
      callback([]);
    }
  });

  global.guiServer.on('restore-revision', async (data, callback) => {
    try {
      const { revision_id, source_text, target_lang } = data || {};
      if (!source_text || !target_lang || revision_id === undefined) {
        return callback({ success: false, message: 'Fehlende Parameter.' });
      }
      if (revision_id === -1) {
        return callback({ success: true, message: 'Bereits die aktuelle Version.' });
      }
      const revision = await adminDb.getRevisionById(revision_id, source_text, target_lang);
      if (!revision) {
        return callback({ success: false, message: 'Revision nicht gefunden.' });
      }
      const current = await adminDb.getTranslationBySourceLang(source_text, target_lang);
      if (current && current.translation) {
        await adminDb.archiveCurrentTranslation(
          source_text, target_lang, current.translation,
          current.provider, current.quality_score, current.risk_score,
          current.flagged, current.flag_reason
        );
      }
      await adminDb.restoreRevision(revision_id, source_text, target_lang, revision.translation);
      callback({ success: true, message: 'Revision wiederhergestellt.' });
    } catch (e) {
      callback({ success: false, message: e.message });
    }
  });

  global.guiServer.on('db-update', async (data, callback) => {
    try {
      const { source_text, target_lang, translation } = data;
      await adminDb.updateTranslation(source_text, target_lang, translation);
      callback(true);
    } catch (e) {
      callback(false);
    }
  });
      
  global.guiServer.on('get-models', async (provider, callback) => {
    try {
      const models = await configRuntime.fetchModelsFor(provider, provider === 'openrouter');
      const filtered = filterLLMs(models, provider === 'openrouter');
      callback(filtered.length > 0 ? filtered : models);
    } catch (e) { callback([]); }
  });

  global.guiServer.on('check-api-key', async (data, callback) => {
    try {
      const { provider, key, index = 0 } = data || {};
      if (!provider || !key) return callback({ ok: false, detail: 'Fehlende Parameter' });
      let result;
      // BUGFIX: Ollama ist ein lokaler Provider — checkLocalProvider statt checkCloudKey
      if (provider === 'ollama') {
        result = await configRuntime.checkLocalProvider('ollama');
      } else {
        result = await configRuntime.checkCloudKey(provider, key, index);
      }
      // Write key-test result into providerStats so GUI shows correct valid/invalid counts
      if (result && configRuntime) {
        configRuntime.markKeyStatus(provider, result.ok, index);
      }
      callback(result);
    } catch (e) {
      callback({ ok: false, detail: e.message });
    }
  });

  // ── P4: Multi-language model registry handlers ──
  const modelRegistry = createModelRegistry({
    ollamaUrl: config.OLLAMA_URL,
    getTargetLang: () => config.TARGET_LANG
  });

  global.guiServer.on('get-models-status', async (callback) => {
    try {
      const status = await modelRegistry.getModelStatus();
      callback(status);
    } catch (e) {
      callback({ error: e.message, argos: {}, ollama: {} });
    }
  });

  global.guiServer.on('get-argos-languages', async (callback) => {
    try {
      const languages = (argos && argos.isArgosInstalled())
        ? await argos.getAvailableArgosLanguages()
        : [];
      callback(languages);
    } catch (e) {
      callback([]);
    }
  });

  global.guiServer.on('install-model', async (data, callback) => {
    try {
      const { type } = data || {};
      if (type === 'argos-language') {
        const result = await modelRegistry.installTargetLanguage();
        callback({ ok: result.ok, message: result.message, type });
      } else {
        callback({ ok: false, message: `Unbekannter Install-Typ: ${type}` });
      }
    } catch (e) {
      callback({ ok: false, message: e.message, type: data?.type });
    }
  });

  global.guiServer.on('pull-ollama-model', async (data, callback) => {
    try {
      const result = await modelRegistry.startOllamaPull(data?.model);
      callback({ ok: true, ...result });
    } catch (e) {
      callback({ ok: false, message: e.message });
    }
  });

  global.guiServer.on('get-active-pulls', (callback) => {
    callback(modelRegistry.getActivePulls());
  });
      
  global.guiServer.on('get-guarded-terms', async (callback) => {
    try {
      const terms = await adminDb.getGuardedTerms(config.TARGET_LANG);
      callback(terms);
    } catch (e) { callback([]); }
  });

  global.guiServer.on('guard-term', async (data) => {
    try {
      const { source, target, guarded_by = 'user' } = data;
      if (!source || !target) return;
      await adminDb.upsertGuardedTerm(config.TARGET_LANG, source, target, guarded_by);
      console.log(`[GUARD] Begriff geschuetzt: "${source}" -> "${target}"`);
    } catch (e) {
      console.error(`[!] Fehler beim Schuetzen des Begriffs: ${e.message}`);
    }
  });

  // ── Mod Management ─────────────────────────────────────────────
  global.guiServer.on('get-mods', async (callback) => {
    try {
      const fs = require('fs');
      const fsp = require('fs').promises;
      const { createModTrackerDb } = require('../DB/mod-tracker-db');
      const { createPlugin } = require('../Translation/plugin-registry');
      const modTrackerDb = createModTrackerDb(dbManager);
      const dbMods = await modTrackerDb.getAllMods();

      // Resolve active plugin for current game (respects runtime game switch)
      const activePlugin = createPlugin(config.GAME);
      const metadataFileName = activePlugin.getMetadataFileName(); // '_Info.txt' for SoS, 'About.xml' for RimWorld

      // Scan BOTH workshop + local mod folders for the active game
      const scanRoots = [];
      const workshopRoot = activePlugin.getWorkshopContentPath();
      const localRoot = activePlugin.getDefaultModRoot();
      if (workshopRoot && fs.existsSync(workshopRoot)) scanRoots.push({ path: workshopRoot, source: 'workshop' });
      if (localRoot && localRoot !== workshopRoot && fs.existsSync(localRoot)) scanRoots.push({ path: localRoot, source: 'local' });

      const workshopMods = [];
      const seenIds = new Set();

      for (const root of scanRoots) {
        const entries = await fsp.readdir(root.path, { withFileTypes: true });
        for (const entry of entries) {
          if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
          if (seenIds.has(entry.name)) continue;
          const modDir = path.join(root.path, entry.name);
          // Try flat path first (SoS: <modDir>/_Info.txt), then subdirectory (RimWorld: <modDir>/About/About.xml)
          let metaPath = path.join(modDir, metadataFileName);
          try { await fsp.access(metaPath); } catch (_) {
            metaPath = path.join(modDir, 'About', metadataFileName);
          }
          try {
            const buf = await fsp.readFile(metaPath);
            let content = buf.toString('utf-8');
            if (content.includes('\uFFFD')) content = buf.toString('latin1');
            // Try plugin's parseMetadata first (handles game-specific formats)
            const meta = activePlugin.parseMetadata(content);
            const name = meta.name || meta.NAME || entry.name;
            const desc = meta.description || meta.DESC || '';
            const author = meta.author || meta.AUTHOR || '';
            workshopMods.push({
              mod_id: meta.packageId || entry.name,
              name: name,
              description: desc,
              author: author,
              path: modDir,
              source: root.source
            });
            seenIds.add(entry.name);
          } catch (_) { /* no metadata file or unreadable — skip */ }
        }
      }

      // Merge: Workshop mods as base, overlay DB data (enabled, load_order)
      const dbMap = new Map(dbMods.map(m => [m.mod_id, m]));
      const merged = workshopMods.map(wm => {
        const db = dbMap.get(wm.mod_id);
        return {
          ...wm,
          enabled: db ? db.enabled : 1,
          load_order: db ? db.load_order : 0
        };
      });

      console.log(`[MODS] Game: ${config.GAME} | Scan roots: ${scanRoots.length} | Mods: ${workshopMods.length} | DB: ${dbMods.length}`);
      callback(merged);
    } catch (e) {
      console.error(`[MODS] Fehler bei get-mods: ${e.message}`);
      callback([]);
    }
  });

  global.guiServer.on('update-mod-enabled', async (data, callback) => {
    try {
      const { modId, enabled } = data;
      const { createModTrackerDb } = require('../DB/mod-tracker-db');
      const modTrackerDb = createModTrackerDb(dbManager);
      await modTrackerDb.updateModEnabled(modId, enabled);
      callback({ success: true });
    } catch (e) {
      console.error(`[MODS] Fehler bei update-mod-enabled: ${e.message}`);
      callback({ success: false, error: e.message });
    }
  });

  global.guiServer.on('update-mod-loadorder', async (data, callback) => {
    try {
      const { modId, loadOrder } = data;
      const { createModTrackerDb } = require('../DB/mod-tracker-db');
      const modTrackerDb = createModTrackerDb(dbManager);
      await modTrackerDb.updateModLoadOrder(modId, loadOrder);
      callback({ success: true });
    } catch (e) {
      console.error(`[MODS] Fehler bei update-mod-loadorder: ${e.message}`);
      callback({ success: false, error: e.message });
    }
  });

  // ── PREFLIGHT DB Warning & Repair (GUI blinking button) ──────────
  global.guiServer.on('get-preflight-status', (callback) => {
    // Returns the cached preflight warning from the last sync run.
    // null = no issues, or object with { criticalPct, criticalIssues, ... }
    callback(global._preflightWarning || null);
  });

  global.guiServer.on('run-db-repair', async (callback) => {
    try {
      const { createAdminDb } = require('../DB/admin-db');
      const adminDb = createAdminDb(dbManager);

      let totalFixed = 0;
      const r1 = await adminDb.repairNativeStale();
      const r2 = await adminDb.repairUnflaggedStale();
      const r3 = await adminDb.repairShieldLeaks();
      const r4 = await adminDb.repairLowScore();
      const r5 = await adminDb.repairJavaNoise();
      totalFixed = r1 + r2 + r3 + r4 + r5;

      console.log(`[DB-REPAIR] GUI-Repair: ${totalFixed} Eintraege repariert (nativeStale=${r1}, unflaggedStale=${r2}, shieldLeaks=${r3}, lowScore=${r4}, javaNoise=${r5})`);

      // Clear the warning so the button disappears until next sync
      global._preflightWarning = null;

      callback({ ok: true, totalFixed, details: { nativeStale: r1, unflaggedStale: r2, shieldLeaks: r3, lowScore: r4, javaNoise: r5 } });
    } catch (e) {
      console.error(`[DB-REPAIR] Fehler: ${e.message}`);
      callback({ ok: false, error: e.message });
    }
  });

  global.guiServer.on('action', async (type) => {
    const options = { batchSize: parseInt(config.BATCH_SIZE) || 20, maxParallelFiles: MAX_PARALLEL_FILES };
    if (type === 'sync') {
      ctx.setIsAborting(false);
      await synchronize(planner, options);
      // After sync completes, compute run self-evaluation
      const stats = planner ? planner.stats : {};
      const totalUnique = stats.stringsExtracted || 0;
      if (totalUnique > 0) {
        const enrichedStats = {
          ...stats,
          totalUnique,
          // BUGFIX: filesScanned (Dateien) und cacheHits/newTranslations (Strings)
          // sind verschiedene Einheiten. nativeReuseCount = Strings die weder
          // aus dem Cache kamen noch neu übersetzt wurden (Proper Nouns, Struktur).
          nativeReuseCount: Math.max(0, totalUnique - stats.cacheHits - stats.newTranslations),
          // BUGFIX: Cache-Hits waren bereits in früheren Läufen verifiziert.
          // Native-Reuse (Proper Nouns) durchlaufen die Pipeline-Filter → 0% Halluzinations-Risiko.
          verifiedCount: Math.max(0, totalUnique - stats.qaFailures),
        };
        global._lastRunEvaluation = computeRunEvaluation(enrichedStats);
        console.log(`[EVALUATION] Run Self-Evaluation: ${global._lastRunEvaluation.globalScore.toFixed(1)}%`);
      }
    }
    else if (type === 'stop') {
      console.log('[GUI] Stoppe laufende Aufgaben...');
      ctx.setIsAborting(true);
    }
    else if (type === 'dry-run') await synchronize(planner, { ...options, dryRun: true });
    else if (type === 'manage-patches') await managePatches();
    else if (type === 'audit-integrity') await runIntegrityAudit();
    else if (type === 'check-db') {
      const { runDiagnostics } = require('../Translation/diagnostics');
      await runDiagnostics({ runMetricsDb: global._runMetricsDb, adminDb: global._adminDb });
      const lowQuality = await dbAll('SELECT source_text as source FROM translations WHERE target_lang = ? AND audit_stage < 2 LIMIT 100', [config.TARGET_LANG]);
      if (lowQuality.length > 0) await ensureTranslations(lowQuality, { ...options, forcePolish: true });
    }
    else if (type === 'full_reset') await fullReset();
    else if (type === 'workshop') {
      console.log('[GUI] Starte Steam Workshop Export...');
      let exportToWorkshop;
      try {
        exportToWorkshop = require('./workshop_export');
      } catch (e) {
        console.error('[WORKSHOP] workshop_export.js nicht gefunden — Bitte core/scripts/ aus Git-Historie restaurieren.');
        return;
      }
      await exportToWorkshop().catch(e => console.error(e.message));
    }
    else if (type === 'install-argos') await ensureArgos();
    else if (type === 'start-ollama') await startOllama();
    else if (type === 'kill-all') {
      console.log('[GUI] Beende ALLE Bridge-Prozesse (auch alte Instanzen)...');
      ctx.setIsAborting(true);
      await stopOllama();

      // Force kill all registered background processes (Argos Python worker, Ollama, etc.)
      if (global.processRegistry && global.processRegistry.size > 0) {
        console.log(`[GUI] Kill ${global.processRegistry.size} registrierte Hintergrundprozesse...`);
        for (const childProc of global.processRegistry) {
          try {
            if (!childProc.killed && childProc.exitCode === null) {
              if (process.platform === 'win32') {
                require('child_process').execSync(
                  `taskkill /F /T /PID ${childProc.pid}`,
                  { windowsHide: true, creationFlags: 0x08000000, timeout: 3000 }
                );
              } else {
                childProc.kill('SIGKILL');
              }
            }
          } catch (e) {}
        }
        global.processRegistry.clear();
      }

      if (global.guiServer) {
        try { await global.guiServer.stop(); } catch (e) {}
      }
      try { cleanupZombies(); } catch (e) {
        console.error(`[!] Cleanup-Fehler: ${e.message}`);
      }
      console.log('[GUI] Bridge-Prozesse beendet. Server wird geschlossen...');
      if (global.guiServer) {
        global.guiServer.stop().catch(() => {});
      }
      process.exitCode = 0;
      setTimeout(() => process.exit(0), 2000);
    }
    else if (type === 'reload_config') {
      require('dotenv').config({ path: path.join(__dirname, '..', '.env'), override: true });
      applyEnvToConfig();
    }
  });

  global.guiServer.on('update-config', async (newConfig) => {
    Object.assign(config, newConfig);
    await persistConfig(config);
    console.log('[GUI] Konfiguration aktualisiert.');
  });

  global.guiServer.on('idle', async () => {
    console.log('[GUI] Alle Sitzungen beendet. Beende Hintergrundprozesse...');
    ctx.setIsAborting(true);
    await stopOllama();

    // Kill ALL registered background processes (same as kill-all action)
    if (global.processRegistry && global.processRegistry.size > 0) {
      console.log(`[GUI] Kill ${global.processRegistry.size} registrierte Hintergrundprozesse...`);
      for (const childProc of global.processRegistry) {
        try {
          if (!childProc.killed && childProc.exitCode === null) {
            if (process.platform === 'win32') {
              require('child_process').execSync(
                `taskkill /F /T /PID ${childProc.pid}`,
                { windowsHide: true, creationFlags: 0x08000000, timeout: 3000 }
              );
            } else {
              childProc.kill('SIGKILL');
            }
          }
        } catch (e) {}
      }
      global.processRegistry.clear();
    }

    try { cleanupZombies(); } catch (e) {}

    if (global.guiServer) {
      try { await global.guiServer.stop(); } catch (e) {}
    }
    console.log('[GUI] Shutdown komplett. Alle Prozesse beendet.');
    process.exitCode = 0;
    setTimeout(() => process.exit(0), 300);
  });

  // ── Server already started by index.js (Progressive Loading) ──
  console.log('[GUI] Dashboard-Handler registriert.');

  // ── Stats broadcast ──
  const broadcastTimer = startStatsBroadcast(ctx);

  return { guiIdlePromise, broadcastTimer };
}

module.exports = { registerGuiHandlers };
// readDisplayName, restoreBackup → core/GUI/backup-utils.js
// computeRunEvaluation → core/GUI/run-evaluation.js
