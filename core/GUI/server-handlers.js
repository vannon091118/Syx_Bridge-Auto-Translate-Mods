// =============================================================================
// server-handlers.js — Business-logic handlers for the GUI HTTP routes.
// Extracted from server-routes.js to keep routing and business logic separate.
//
// Exports: createHandlers(ctx) → returns handlers object
// Each handler is a named function: handleGetHealth instead of handlers['get-health']
// =============================================================================

const fs = require('fs');
const path = require('path');

function createHandlers(ctx, server) {
  const {
    config, configRuntime, planner,
    dbManager, dbAll, dbRun,
    filterLLMs,
    MAX_PARALLEL_FILES,
    ensureArgos, startOllama, checkOllama, isArgosInstalled, argos,
    createModelRegistry,
    ensureTranslations, synchronize, managePatches, runIntegrityAudit,
    fullReset, stopOllama, cleanupZombies, persistConfig, applyEnvToConfig
  } = ctx;

  const modelRegistry = createModelRegistry({
    ollamaUrl: config.OLLAMA_URL,
    getTargetLang: () => config.TARGET_LANG
  });

  const adminDb = ctx._adminDb || global._adminDb || require('../DB/admin-db').createAdminDb(dbManager);

  // ── Health ──────────────────────────────────────────────────────────

  async function handleGetHealth(callback) {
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
  }

  // ── Backups ─────────────────────────────────────────────────────────

  async function handleGetBackups(callback) {
    try {
      const { scanModsForBackup } = require('./backup-utils');
      const modsList = await scanModsForBackup(config);
      callback(modsList);
    } catch (e) {
      console.error(`[!] Fehler bei get-backups: ${e.message}`);
      callback([]);
    }
  }

  async function handleRestoreBackup(modId, callback) {
    try {
      const { restoreBackupForMod } = require('./backup-utils');
      const result = await restoreBackupForMod(modId, config, dbRun);
      callback(result.success, result.message);
    } catch (e) {
      console.error(`[!] Fehler bei restore-backup: ${e.message}`);
      callback(false, `Fehler beim Wiederherstellen: ${e.message}`);
    }
  }

  async function handleCreateBackup(modId, callback) {
    try {
      const { createBackupForMod } = require('./backup-utils');
      const result = await createBackupForMod(modId, config);
      callback(result.success, result.message || (result.success ? 'Backup erstellt.' : 'Backup fehlgeschlagen.'));
    } catch (e) {
      console.error(`[!] Fehler bei create-backup: ${e.message}`);
      callback(false, `Fehler beim Erstellen: ${e.message}`);
    }
  }

  // ── Provider Status ─────────────────────────────────────────────────

  function handleGetProviderStatus(callback) {
    callback(configRuntime.getProviderStatus());
  }

  // ── Provider Metrics (with Scoring) ────────────────────────────────

  async function handleGetProviderMetrics(callback) {
    try {
      const { getMetricsSnapshot } = require('../DB/run-metrics-db');
      const metricsSnapshot = getMetricsSnapshot();
      const providerStatus = configRuntime.getProviderStatus();
      const router = configRuntime.router;
      
      // Get dynamic scores for all provider+model combinations
      const dynamicScores = {};
      if (router && router._metricsSnapshot) {
        const { getDynamicScore } = require('../Translation/providers/provider-registry');
        const providers = Object.keys(providerStatus);
        for (const provider of providers) {
          const models = Object.keys(metricsSnapshot).filter(k => k.startsWith(provider + ':')).map(k => k.split(':')[1]);
          if (models.length === 0) {
            // Fallback: use configured default model
            const defaultModel = configRuntime.config[`${provider.toUpperCase()}_MODEL`] || 'auto';
            models.push(defaultModel);
          }
          for (const model of models) {
            const key = `${provider}:${model}:translate`;
            const score = getDynamicScore(provider, model, 'translate', router._metricsSnapshot);
            if (!dynamicScores[provider]) dynamicScores[provider] = {};
            dynamicScores[provider][model] = score;
          }
        }
      }

      // Build enriched provider metrics
      const enriched = {};
      for (const [provider, status] of Object.entries(providerStatus)) {
        const metrics = metricsSnapshot[provider] || {};
        const models = Object.keys(metrics).filter(k => k.startsWith(provider + ':')).map(k => k.split(':')[1]);
        
        let bestModel = null, bestScore = -1;
        for (const model of models) {
          const score = dynamicScores[provider]?.[model];
           if (score > bestScore) { bestScore = score; bestModel = model; }
        }

        enriched[provider] = {
          ...status,
          metrics: {
            totalCalls: Object.values(metrics).reduce((sum, m) => sum + (m.total_calls || 0), 0),
            avgQuality: Object.values(metrics).length > 0 
              ? Object.values(metrics).reduce((sum, m) => sum + (m.avg_quality || 0), 0) / Object.values(metrics).length
              : null,
            bestModel: bestModel,
            bestScore: bestScore > 0 ? bestScore : null,
            models: models.map(m => ({
              name: m,
              avgQuality: metrics[`${provider}:${m}:translate`]?.avg_quality || null,
              totalCalls: metrics[`${provider}:${m}:translate`]?.total_calls || 0,
              successRate: metrics[`${provider}:${m}:translate`]?.total_calls > 0
                ? metrics[`${provider}:${m}:translate`].success_count / metrics[`${provider}:${m}:translate`].total_calls
                : null,
              dynamicScore: dynamicScores[provider]?.[m] || null
            }))
          }
        };
      }
      callback(enriched);
    } catch (e) {
      console.error('[Handler] handleGetProviderMetrics error:', e);
      callback({});
    }
  }

  // ── Auto-Update Check (GitHub Releases) ──────────────────────────────

  async function handleCheckUpdate(callback) {
    try {
      const https = require('https');
      const repo = 'vannon091118/Syx_Bridge-Auto-Translate-Mods';
      const url = `https://api.github.com/repos/${repo}/releases/latest`;
      
      https.get(url, { headers: { 'User-Agent': 'SyxBridge-Update-Check' } }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            if (res.statusCode !== 200) {
              return callback({ error: `GitHub API: ${res.statusCode}`, updateAvailable: false });
            }
            const release = JSON.parse(data);
            const latestVersion = release.tag_name.replace(/^v/, '');
            const pkg = require('../package.json');
            const currentVersion = pkg.version || '0.0.0';
            
            // Simple version comparison
            const currentParts = currentVersion.split('.').map(Number);
            const latestParts = latestVersion.split('.').map(Number);
            let isNewer = false;
            for (let i = 0; i < 3; i++) {
              if (latestParts[i] > currentParts[i]) { isNewer = true; break; }
              if (latestParts[i] < currentParts[i]) break;
            }
            
            if (isNewer) {
              callback({
                updateAvailable: true,
                currentVersion: currentVersion,
                latestVersion: latestVersion,
                releaseName: release.name || `v${latestVersion}`,
                releaseNotes: release.body || 'Keine Release-Notizen verfügbar.',
                releaseUrl: release.html_url,
                publishedAt: release.published_at,
                assets: release.assets.map(a => ({ name: a.name, size: a.size, url: a.browser_download_url }))
              });
            } else {
              callback({ updateAvailable: false, currentVersion: currentVersion, latestVersion: latestVersion });
            }
          } catch (e) {
            callback({ error: 'Parse error: ' + e.message, updateAvailable: false });
          }
        });
      }).on('error', (e) => {
        callback({ error: 'Network error: ' + e.message, updateAvailable: false });
      });
    } catch (e) {
      callback({ error: e.message, updateAvailable: false });
    }
  }

  // ── Export Bundle (Highscores + Logs + Metrics as ZIP) ───────────────

  async function handleExportBundle(callback) {
    try {
      const JSZip = require('jszip');
      const zip = new JSZip();
      const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
      
      // 1. Leaderboard entries
      let leaderboardData = '[]';
      try {
        const fs = require('fs');
        const path = require('path');
        const lbPath = path.join(__dirname, '..', 'data', 'leaderboard.json');
        if (fs.existsSync(lbPath)) {
          leaderboardData = fs.readFileSync(lbPath, 'utf-8');
        }
      } catch (e) {}
      zip.file('leaderboard.json', leaderboardData);
      
      // 2. Logs (recent)
      let logsData = '[]';
      try {
        const adminDb = require('../DB/admin-db');
        const logs = await adminDb.getRecentLogs(1000);
        logsData = JSON.stringify(logs, null, 2);
      } catch (e) {}
      zip.file('logs.json', logsData);
      
      // 3. Model task metrics
      let metricsData = '{}';
      try {
        const { getMetricsSnapshot } = require('../DB/run-metrics-db');
        const snapshot = getMetricsSnapshot();
        metricsData = JSON.stringify(snapshot, null, 2);
      } catch (e) {}
      zip.file('model-metrics.json', metricsData);
      
      // 4. Provider status
      let providerData = '{}';
      try {
        const configRuntime = require('../Translation/config/config-runtime');
        const status = configRuntime.getProviderStatus();
        providerData = JSON.stringify(status, null, 2);
      } catch (e) {}
      zip.file('provider-status.json', providerData);
      
      // 5. Run summary (latest run)
      let runSummary = '{}';
      try {
        const runMetricsDb = require('../DB/run-metrics-db');
        const latestRun = runMetricsDb.getLatestRun();
        if (latestRun) {
          runSummary = JSON.stringify(latestRun, null, 2);
        }
      } catch (e) {}
      zip.file('latest-run.json', runSummary);
      
      // 6. Current config (sanitized - no keys)
      let configData = '{}';
      try {
        const configRuntime = require('../Translation/config/config-runtime');
        const cfg = configRuntime.config || {};
        const sanitized = { ...cfg };
        // Remove all keys
        Object.keys(sanitized).forEach(k => {
          if (k.endsWith('_KEY') || k.endsWith('_KEYS') || k.includes('KEY')) {
            sanitized[k] = '[REDACTED]';
          }
        });
        configData = JSON.stringify(sanitized, null, 2);
      } catch (e) {}
      zip.file('config.json', configData);
      
      // Generate ZIP as base64
      const base64 = await zip.generateAsync({ type: 'base64', compression: 'DEFLATE' });
      
      callback({ ok: true, bundleBase64: base64, filename: 'syxbridge-export-' + timestamp + '.zip' });
    } catch (e) {
      console.error('[Handler] handleExportBundle error:', e);
      callback({ ok: false, error: e.message });
    }
  }

  // ── DB Search ───────────────────────────────────────────────────────

  async function handleDbSearch(query, callback) {
    try {
      const results = await adminDb.searchTranslations(query);
      callback(results);
    } catch (e) { callback([]); }
  }

  // ── DB Stats ────────────────────────────────────────────────────────

  async function handleDbStats(mode, callback) {
    try {
      const { getDbStats } = require('../DB/db_stats');
      callback(getDbStats(mode || 'live'));
    } catch (e) { callback({ error: e.message }); }
  }

  // ── Revisions ───────────────────────────────────────────────────────

  async function handleGetRevisions(data, callback) {
    try {
      const { source_text, target_lang } = data || {};
      if (!source_text || !target_lang) return callback([]);
      const current = await adminDb.getTranslationBySourceLang(source_text, target_lang);
      const history = await adminDb.getRevisionsForEntry(source_text, target_lang);
      const revisions = [];
      if (current) {
        revisions.push({
          revision_id: -1, translation: current.translation, provider: current.provider,
          quality_score: current.quality_score, risk_score: current.risk_score || 0,
          source_text, flagged: current.flagged, flag_reason: current.flag_reason,
          is_active: 1, is_reference: 0, created_at: current.updated_at
        });
      }
      revisions.push(...(history || []));
      callback(revisions);
    } catch (e) { callback([]); }
  }

  async function handleRestoreRevision(data, callback) {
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
  }

  // ── DB Update ───────────────────────────────────────────────────────

  async function handleDbUpdate(data, callback) {
    try {
      const { source_text, target_lang, translation } = data;
      await adminDb.updateTranslation(source_text, target_lang, translation);
      callback(true);
    } catch (e) { callback(false); }
  }

  // ── Models ──────────────────────────────────────────────────────────

  async function handleGetModels(provider, callback) {
    try {
      const models = await configRuntime.fetchModelsFor(provider, provider === 'openrouter');
      const filtered = filterLLMs(models, provider === 'openrouter');
      callback(filtered.length > 0 ? filtered : models);
    } catch (e) { callback([]); }
  }

  // ── API Key Check ───────────────────────────────────────────────────

  async function handleCheckApiKey(data, callback) {
    try {
      const { provider, key, index = 0 } = data || {};
      if (!provider || !key) return callback({ ok: false, detail: 'Fehlende Parameter' });
      let result;
      if (provider === 'ollama') {
        result = await configRuntime.checkLocalProvider('ollama');
      } else {
        result = await configRuntime.checkCloudKey(provider, key, index);
      }
      if (result && configRuntime) {
        configRuntime.markKeyStatus(provider, result.ok, index);
      }
      callback(result);
    } catch (e) { callback({ ok: false, detail: e.message }); }
  }

  // ── Model Registry Handlers ─────────────────────────────────────────

  async function handleGetModelsStatus(callback) {
    try {
      const status = await modelRegistry.getModelStatus();
      callback(status);
    } catch (e) { callback({ error: e.message, argos: {}, ollama: {} }); }
  }

  async function handleGetArgosLanguages(callback) {
    try {
      const languages = (argos && argos.isArgosInstalled())
        ? await argos.getAvailableArgosLanguages()
        : [];
      callback(languages);
    } catch (e) { callback([]); }
  }

  async function handleInstallModel(data, callback) {
    try {
      const { type } = data || {};
      if (type === 'argos-language') {
        const result = await modelRegistry.installTargetLanguage();
        callback({ ok: result.ok, message: result.message, type });
      } else {
        callback({ ok: false, message: `Unbekannter Install-Typ: ${type}` });
      }
    } catch (e) { callback({ ok: false, message: e.message, type: data?.type }); }
  }

  async function handlePullOllamaModel(data, callback) {
    try {
      const result = await modelRegistry.startOllamaPull(data?.model);
      callback({ ok: true, ...result });
    } catch (e) { callback({ ok: false, message: e.message }); }
  }

  function handleGetActivePulls(callback) {
    callback(modelRegistry.getActivePulls());
  }

  // ── Guarded Terms ───────────────────────────────────────────────────

  async function handleGetGuardedTerms(callback) {
    try {
      const terms = await adminDb.getGuardedTerms(config.TARGET_LANG);
      callback(terms);
    } catch (e) { callback([]); }
  }

  async function handleGuardTerm(data) {
    try {
      const { source, target, guarded_by = 'user' } = data;
      if (!source || !target) return;
      await adminDb.upsertGuardedTerm(config.TARGET_LANG, source, target, guarded_by);
      console.log(`[GUARD] Begriff geschuetzt: "${source}" -> "${target}"`);
    } catch (e) {
      console.error(`[!] Fehler beim Schuetzen des Begriffs: ${e.message}`);
    }
  }

  // ── Mod Management ──────────────────────────────────────────────────

  async function handleGetMods(callback) {
    try {
      const fsp = fs.promises;
      const { createModTrackerDb } = require('../DB/mod-tracker-db');
      const { createPlugin } = require('../Translation/plugin-registry');
      const modTrackerDb = createModTrackerDb(dbManager);
      const dbMods = await modTrackerDb.getAllMods();

      const activePlugin = createPlugin(config.GAME);
      const metadataFileName = activePlugin.getMetadataFileName();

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
          let metaPath = path.join(modDir, metadataFileName);
          try { await fsp.access(metaPath); } catch (_) {
            metaPath = path.join(modDir, 'About', metadataFileName);
          }
          try {
            const buf = await fsp.readFile(metaPath);
            let content = buf.toString('utf-8');
            if (content.includes('\uFFFD')) content = buf.toString('latin1');
            const meta = activePlugin.parseMetadata(content);
            const name = meta.name || meta.NAME || entry.name;
            const desc = meta.description || meta.DESC || '';
            const author = meta.author || meta.AUTHOR || '';
            workshopMods.push({
              mod_id: meta.packageId || entry.name, name, description: desc,
              author, path: modDir, source: root.source
            });
            seenIds.add(entry.name);
          } catch (_) { /* skip unreadable */ }
        }
      }

      const dbMap = new Map(dbMods.map(m => [m.mod_id, m]));
      const merged = workshopMods.map(wm => {
        const db = dbMap.get(wm.mod_id);
        return { ...wm, enabled: db ? db.enabled : 1, load_order: db ? db.load_order : 0 };
      });

      console.log(`[MODS] Game: ${config.GAME} | Scan roots: ${scanRoots.length} | Mods: ${workshopMods.length} | DB: ${dbMods.length}`);
      callback(merged);
    } catch (e) {
      console.error(`[MODS] Fehler bei get-mods: ${e.message}`);
      callback([]);
    }
  }

  async function handleUpdateModEnabled(data, callback) {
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
  }

  async function handleUpdateModLoadorder(data, callback) {
    try {
      const { modId, loadOrder } = data;
      const parsedLoadOrder = parseInt(loadOrder, 10) || 0;
      const { createModTrackerDb } = require('../DB/mod-tracker-db');
      const modTrackerDb = createModTrackerDb(dbManager);
      await modTrackerDb.updateModLoadOrder(modId, parsedLoadOrder);
      callback({ success: true, loadOrder: parsedLoadOrder });
    } catch (e) {
      console.error(`[MODS] Fehler bei update-mod-loadorder: ${e.message}`);
      callback({ success: false, error: e.message });
    }
  }

  // ── Preflight / DB Repair ───────────────────────────────────────────

  function handleGetPreflightStatus(callback) {
    callback(global._preflightWarning || null);
  }

  async function handleRunDbRepair(callback) {
    try {
      const { createAdminDb } = require('../DB/admin-db');
      const repairDb = createAdminDb(dbManager);
      let totalFixed = 0;
      const r1 = await repairDb.repairNativeStale();
      const r2 = await repairDb.repairUnflaggedStale();
      const r3 = await repairDb.repairShieldLeaks();
      const r4 = await repairDb.repairLowScore();
      const r5 = await repairDb.repairJavaNoise();
      totalFixed = r1 + r2 + r3 + r4 + r5;
      console.log(`[DB-REPAIR] GUI-Repair: ${totalFixed} Eintraege repariert (nativeStale=${r1}, unflaggedStale=${r2}, shieldLeaks=${r3}, lowScore=${r4}, javaNoise=${r5})`);
      global._preflightWarning = null;
      callback({ ok: true, totalFixed, details: { nativeStale: r1, unflaggedStale: r2, shieldLeaks: r3, lowScore: r4, javaNoise: r5 } });
    } catch (e) {
      console.error(`[DB-REPAIR] Fehler: ${e.message}`);
      callback({ ok: false, error: e.message });
    }
  }

  // ── Config Update ───────────────────────────────────────────────────

  async function handleUpdateConfig(newConfig) {
    Object.assign(config, newConfig);
    await persistConfig(config);
    console.log('[GUI] Konfiguration aktualisiert.');
  }

  // ── Action Handler ──────────────────────────────────────────────────

  async function handleAction(type) {
    const options = { batchSize: parseInt(config.BATCH_SIZE) || 20, maxParallelFiles: MAX_PARALLEL_FILES };
    if (type === 'sync') {
      ctx.setIsAborting(false);
      await synchronize(planner, options);
      const stats = planner ? planner.stats : {};
      const totalUnique = stats.stringsExtracted || 0;
      if (totalUnique > 0) {
        const enrichedStats = {
          ...stats, totalUnique,
          nativeReuseCount: Math.max(0, totalUnique - stats.cacheHits - stats.newTranslations),
          verifiedCount: Math.max(0, totalUnique - stats.qaFailures),
        };
        const { computeRunEvaluation } = require('./run-evaluation');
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
      try { exportToWorkshop = require('./workshop_export'); }
      catch (e) {
        console.error('[WORKSHOP] workshop_export.js nicht gefunden');
        return;
      }
      await exportToWorkshop().catch(e => console.error(e.message));
    }
    else if (type === 'install-argos') await ensureArgos();
    else if (type === 'start-ollama') await startOllama();
    else if (type === 'kill-all') {
      console.log('[GUI] Beende ALLE Bridge-Prozesse...');
      ctx.setIsAborting(true);
      await stopOllama();
      if (global.processRegistry && global.processRegistry.size > 0) {
        for (const childProc of global.processRegistry) {
          try {
            if (!childProc.killed && childProc.exitCode === null) {
              if (process.platform === 'win32') {
                require('child_process').execSync(`taskkill /F /T /PID ${childProc.pid}`, { windowsHide: true, creationFlags: 0x08000000, timeout: 3000 });
              } else { childProc.kill('SIGKILL'); }
            }
          } catch (e) {}
        }
        global.processRegistry.clear();
      }
      if (typeof server !== 'undefined' && server) { try { await server.stop(); } catch (e) {} }
      try { cleanupZombies(); } catch (e) {}
      process.exitCode = 0;
      setTimeout(() => process.exit(0), 2000);
    }
    else if (type === 'reload_config') {
      require('dotenv').config({ path: path.join(__dirname, '..', '.env'), override: true });
      applyEnvToConfig();
    }
  }

  // ── Return all handlers as named properties ────────────────────────

  return {
    handleGetHealth,
    handleGetBackups,
    handleRestoreBackup,
    handleCreateBackup,
    handleGetProviderStatus,
    handleGetProviderMetrics,
    handleCheckUpdate,
    handleDbSearch,
    handleDbStats,
    handleGetRevisions,
    handleRestoreRevision,
    handleDbUpdate,
    handleGetModels,
    handleCheckApiKey,
    handleGetModelsStatus,
    handleGetArgosLanguages,
    handleInstallModel,
    handlePullOllamaModel,
    handleGetActivePulls,
    handleGetGuardedTerms,
    handleGuardTerm,
    handleGetMods,
    handleUpdateModEnabled,
    handleUpdateModLoadorder,
    handleGetPreflightStatus,
    handleRunDbRepair,
    handleUpdateConfig,
    handleAction,
    handleExportBundle,
  };
}

module.exports = { createHandlers };
