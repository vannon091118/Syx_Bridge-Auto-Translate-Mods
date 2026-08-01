const fs = require('fs');
const fsp = require('fs').promises;
const path = require('path');
const axios = require('axios');
const prompts = require('prompts');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

// ── config-builder: CONFIG construction + env helpers (extracted CI-3) ───
const {
  LANG_CODES, BATCH_SIZE, MAX_PARALLEL_FILES,
  buildConfig,
  applyEnvToConfig: _applyEnvToConfig,
  getGrammarContext: _getGrammarContext,
  getGeminiModelName, extractErrorMessage,
} = require('./Translation/config-builder');

const Router = require('./Translation/router');
const Planner = require('./Translation/planner');
const exporter = require('./Translation/exporter');
const UI = require('./Translation/ui');
const dbManager = require('./DB/db');
// DB-Persistenz-Verteilung (v0.24): Domain-DAOs statt direktem db.js-Import
const { createModTrackerDb } = require('./DB/mod-tracker-db');
const { createRunMetricsDb } = require('./DB/run-metrics-db');
const { createAdminDb } = require('./DB/admin-db');
const { createRuntimeOps } = require('./Translation/runtime-ops');
// BU-002: SongsOfSyxPlugin extends GameAdapter and exposes the full
// Songs-of-Syx surface (metadata, version dirs, classifyFile, formatMetadata, ...).
// The legacy SongsOfSyxAdapter class has been removed — engine code consumes
// the plugin through the GameAdapter interface.
// plugin-registry: Dynamic plugin loading via GAME config flag.
// Replaces hardcoded `new SongsOfSyxPlugin()` with `createPlugin(CONFIG.GAME)`.
// Default is 'songs_of_syx' — backward compatible. New games register in plugin-registry.js.
// v0.27: only getActivePlugin is needed now (no boot-time snapshot createPlugin/default).
const { getActivePlugin } = require('./Translation/plugin-registry');
const { createTranslationRuntime } = require('./Translation/translation-runtime');
const {
  ConfigRuntime,
  persistConfigToEnv,
  isUsableTextModel,
  filterLLMs,
  getDefaultModelForProvider,
  setMetricsCache
} = require('./Translation/config/config-runtime');

const { setupLogging, setDb, logPayload } = require('./Translation/logger');
const { restorePlaceholders, shieldPlaceholders } = require('./Translation/extractor');
const { validateFileSyntax } = require('./Translation/validator');
const { buildContextPacket } = require('./Translation/context-packets');
const {
  protectPlaceholders,
  isProperNoun,
  classifyPath,
  shouldTranslate,
  stripJsonFence,
  parseBatchResponse,
  buildBatchPrompt,
  buildProofreadPrompt,
  restoreAndValidateTranslation,
  translationLooksSafe,
  translationCriticalCheck,
  assessTranslationWarnings,
} = require('./Translation/text-core');

const { 
  getActiveMods, 
  syncLauncherSettings,
  parseSoSConfig,
  stringifySoSConfig,
  SETTINGS_PATH 
} = require('./Translation/sos-runtime');

const GuiServer = require('./GUI/server');
const { registerRoutes } = require('./GUI/server-routes');
// createPreflight usage moved → Translation/sync-controller.js (CI-3)

const { isArgosInstalled, ensureArgos } = require('./scripts/check_argos');
const cleanupZombies = require('./scripts/cleanup_zombies');
const { checkOllama, startOllama } = require('./scripts/start_ollama');
const { createModelRegistry } = require('./Translation/model-registry');
const { runStartupWizard } = require('./Translation/startup-wizard');
const { createFileOps } = require('./Translation/file-ops');
const { createResetOps } = require('./Translation/reset-ops');
const { createSyncController } = require('./Translation/sync-controller');

// Global State
let isAborting = false;
let abortController = new AbortController();
let hasConfirmedNative = false;
let runtimeOps;
let translationRuntime;

// ─── v0.27 Hot-Swap: Live plugin getter ─────────────────────────────────
// Engine reads plugin per-call via _livePlugin(), so setActiveGame('rimworld')
// takes effect WITHOUT a server restart. The getter is a function reference
// captured at module-load; calling it delegates to plugin-registry's cache,
// so the resolved plugin instance tracks _activeGameId live.
//
// Backward compat: consumer `_plugin` slots now accept either an instance
// OR a (() => instance) function — handled via `typeof === 'function' ? call() : value`
// at the consumer sites (extractor.js, validator.js, context-packets.js,
// text-prompts.js). Sub-module factories (file-ops.js, runtime-ops.js,
// translation-runtime.js) also normalize at top so legacy boot-time-snapshot
// callers keep working.
const _livePlugin = getActivePlugin;
// Boot-time instance only needed for initial CONFIG construction.
const _bootPlugin = _livePlugin();
buildBatchPrompt._plugin = _livePlugin;
buildContextPacket._plugin = _livePlugin;
validateFileSyntax._plugin = _livePlugin;
shieldPlaceholders._plugin = _livePlugin;

// Configuration (built by config-builder.js)
let CONFIG = buildConfig(_bootPlugin);

const configRuntime = new ConfigRuntime(CONFIG);
const routingEngine = new Router(CONFIG, {
  getApiKey: (p) => configRuntime.getApiKey(p),
  isProviderHealthy: (p) => configRuntime.isProviderHealthy(p),
  isArgosInstalled: () => isArgosInstalled()
});
configRuntime.setRouter(routingEngine);
configRuntime.setMetricsSnapshotProvider(() => dbManager.getMetricsSnapshot());

// Initialization
setupLogging();

// runStartupWizard extracted → Translation/startup-wizard.js (S-010)

async function stopOllama() {
  if (CONFIG.PRIMARY_PROVIDER === 'ollama') {
    try {
      await axios.post(`${CONFIG.OLLAMA_URL}/api/generate`, { 
        model: CONFIG.PRIMARY_MODEL, 
        prompt: '', 
        keep_alive: 0 
      }, { timeout: 1000 }).catch(() => {});
    } catch (e) {
      console.warn(`[WARN] Ollama konnte nicht sauber beendet werden: ${e.message}`);
    }
  }
}

process.on('SIGINT', async () => {
  if (isAborting) {
    console.log('\n[!] Sofortiges Beenden erzwungen.');
    process.exit(1);
  }
  console.log('\n[!] Abbruch angefordert. Beende laufende Aufgaben sauber...');
  isAborting = true;
  // BU-020: Cancel all in-flight HTTP requests immediately via AbortController.
  // This saves API quota that would otherwise be consumed by 60-90s timeouts.
  abortController.abort();
  // Create a fresh AbortController for any cleanup operations (stopOllama, etc.)
  abortController = new AbortController();
  await stopOllama();
});

async function initDb() {
  await dbManager.init();
  await dbManager.migrateRiskScore();
  setDb(dbManager.db());
}

const dbRun = (sql, params = []) => dbManager.run(sql, params);
const dbGet = (sql, params = []) => dbManager.get(sql, params);
const dbAll = (sql, params = []) => dbManager.all(sql, params);
const dbAllReadOnly = (sql, params = []) => dbManager.allReadOnly(sql, params);
// Transaction Batching (HDD-Optimierung): Alle saveTranslation-Aufrufe
// innerhalb eines BEGIN...COMMIT-Blocks werden in EINER Transaktion ausgeführt.
const beginTransaction = () => dbManager.beginTransaction();
const commitTransaction = () => dbManager.commitTransaction();
const rollbackTransaction = () => dbManager.rollbackTransaction();

async function initDbRo() {
  try {
    await dbManager.connectReadOnly();
    console.log('[DB] Read-Only Connection geoeffnet.');
  } catch (e) {
    console.warn(`[DB] Read-Only Connection fehlgeschlagen: ${e.message}`);
  }
}

function getGrammarContext() {
  return _getGrammarContext(CONFIG);
}

function applyEnvToConfig() {
  _applyEnvToConfig(CONFIG);
}

async function persistConfig(config) {
  await persistConfigToEnv(config);
}

function getModelForProvider(provider, modelOverride = '') {
  if (modelOverride && isUsableTextModel(modelOverride)) return modelOverride;
  const primModel = CONFIG.EFFECTIVE_PRIMARY_MODEL || CONFIG.PRIMARY_MODEL;
  if (provider === CONFIG.PRIMARY_PROVIDER && isUsableTextModel(primModel)) return primModel;
  return getDefaultModelForProvider(provider);
}

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const withRetry = (label, fn) => configRuntime.withRetry(label, fn);

// collectTextFiles, readFileJob, mapLimit, shouldSkipFile, markProcessed, writeTranslatedFile
// extracted → Translation/file-ops.js (S-010)

function ensureTranslations(texts, options = {}) {
  return translationRuntime.ensureTranslations(texts, options);
}

const createRuntimePlanner = () => new Planner(CONFIG, { translateMod: async (mod, options = {}) => runtimeOps.translateMod(mod.path, options) }, _livePlugin());

// synchronize + managePatches extracted → Translation/sync-controller.js (CI-3)




// restoreAllBackups, fullReset, cleanupLegacyFolders, runIntegrityAudit, runPolishOnly
// extracted → Translation/reset-ops.js (S-010)

async function main() {
  const isAuto = process.argv.includes('--auto');
  const isGui = process.argv.includes('--gui');

  // ── Progressive Loading: Start GUI server immediately ──────────────
  if (isGui) {
    global.guiServer = new GuiServer({ port: 3000, config: CONFIG });
    global.guiServer.start();
    global.isInitComplete = false;
    global.guiServer.broadcast({ type: 'init_progress', message: 'Server gestartet…', phase: 'server', percent: 5 });
  }

  const _broadcastInit = (msg, phase, pct) => {
    if (global.guiServer) global.guiServer.broadcast({ type: 'init_progress', message: msg, phase, percent: pct });
    console.log(`[INIT] ${msg}`);
  };

  // 1. Database & Logic Init
  _broadcastInit('Datenbank wird initialisiert…', 'db', 10);
  await initDb();
  await initDbRo();
  _broadcastInit('Datenbank bereit.', 'db', 30);

  // Item 3/9: DB-gestütztes Model-Ranking — Metrik-Cache nach DB-Init befüllen
  setMetricsCache(dbManager.getMetricsSnapshot());

  _broadcastInit('Module werden geladen…', 'modules', 40);

  // S-010: Create extracted module instances
  // v0.27: Pass plugin GETTER (not snapshot) so fileOps.writeTranslatedFile
  // uses the live plugin at write time. file-ops.js normalizes via
  // `typeof === 'function' ? call() : value`.
  const fileOps = createFileOps({ config: CONFIG, dbGet, dbRun, exporter, plugin: _livePlugin });
  const resetOps = createResetOps({
    config: CONFIG, dbRun, dbAll, ensureTranslations, syncLauncherSettings,
    parseSoSConfig, stringifySoSConfig, SETTINGS_PATH, translationLooksSafe, UI
  });

  await resetOps.cleanupLegacyFolders();

  // gameAdapter + activePlugin are initialized at module scope (safe — no DB/async deps)

  // readFileJobWithAdapter: wraps readFileJob to inject the adapter.
  // v0.27: Resolve adapter from live plugin per call (not boot-time snapshot).
  const readFileJobWithAdapter = (job) => fileOps.readFileJob({ ...job, adapter: _livePlugin() });

  runtimeOps = createRuntimeOps({
    config: CONFIG, fs, fsp, path, prompts, exporter, ensureTranslations, mapLimit: fileOps.mapLimit, readFileJob: readFileJobWithAdapter, collectTextFiles: fileOps.collectTextFiles, writeTranslatedFile: fileOps.writeTranslatedFile,
    getMajorVersion: async (dir) => {
      try {
        const entries = await fsp.readdir(dir);
        const versions = entries.filter(e => /^V\d+$/i.test(e)).map(e => parseInt(e.substring(1), 10)).sort((a, b) => b - a);
        return versions.length > 0 ? versions[0] : 71;
      } catch (e) { return 71; }
    },
    maxParallelFiles: MAX_PARALLEL_FILES,
    getHasConfirmedNative: () => hasConfirmedNative || isGui,
    setHasConfirmedNative: (v) => { hasConfirmedNative = !!v; }
    ,
    // v0.27: Pass plugin GETTER (not snapshot) so runtime-ops.translateMod
    // uses the live plugin at translate time. runtime-ops.js normalizes at top.
    gameAdapter: _livePlugin
  });

  // P4 MODULARISIERUNG (v0.24): isProperNoun wird mit Plugin gebunden,
  // damit die Denylist aus dem Plugin kommt (nicht mehr aus text-core.js).
  translationRuntime = createTranslationRuntime({
    axios, config: CONFIG, configRuntime, routingEngine, logPayload, withRetry, sleep,
    getApiKey: (p) => configRuntime.getApiKey(p),
    rotateApiKey: (p) => configRuntime.rotateApiKey(p),
    extractErrorMessage, 
    parseBatchResponse, 
    buildBatchPrompt, 
    buildProofreadPrompt, 
    protectPlaceholders, 
    restorePlaceholders, 
    // v0.27 Hot-Swap: isProperNoun closure resolves plugin live per call.
    isProperNoun: (text) => isProperNoun(text, _livePlugin()), 
    classifyPath, 
    restoreAndValidateTranslation, 
    translationLooksSafe,
    translationCriticalCheck,
    assessTranslationWarnings,
    shouldTranslate, 
    stripJsonFence, 
    getGrammarContext, 
    getModelForProvider, 
    getGeminiModelName, 
    dbGet,
    dbAll, 
    dbRun,
    beginTransaction,
    commitTransaction,
    rollbackTransaction,
    isAborting: () => isAborting,
    // BU-020: Pass AbortController signal so provider clients can cancel
    // in-flight HTTP requests when the user presses Ctrl+C.
    getAbortSignal: () => abortController.signal,
    langCodes: LANG_CODES, defaults: {}, batchSize: BATCH_SIZE,
    isArgosInstalled: () => isArgosInstalled(),
    // Item 0d: DB-Metriken für dynamisches Modell-Routing
    getMetricsSnapshot: () => dbManager.getMetricsSnapshot(),
    // S-003 + v0.27: Plugin GETTER — live lookup per call.
    plugin: _livePlugin
  });

  const planner = createRuntimePlanner();

  // CI-3: Create sync controller (synchronize + managePatches extracted from index.js)
  const { synchronize, managePatches } = createSyncController({
    config: CONFIG, dbGet, dbRun, dbManager,
    getActiveMods, syncLauncherSettings,
    getRuntimeOps: () => runtimeOps
  });

  // ── DB-Persistenz-Verteilung (v0.24): Domain-DAOs instanziieren ─────
  const modTrackerDb = createModTrackerDb(dbManager);
  const runMetricsDb = createRunMetricsDb(dbManager);
  const adminDb = createAdminDb(dbManager);

  // Inject DAOs into planner (replaces direct db.js dependency)
  planner.modTrackerDb = modTrackerDb;
  planner.runMetricsDb = runMetricsDb;

  // Expose DAOs globally for GUI / diagnostics / repair access
  global._modTrackerDb = modTrackerDb;
  global._runMetricsDb = runMetricsDb;
  global._adminDb = adminDb;

  _broadcastInit('Übersetzungs-Engine bereit. Dashboard wird konfiguriert…', 'gui', 85);

  // 2. GUI Mode Setup — register routes with full handler context (no gui-handlers.js indirection)
  let guiIdlePromise = null;
  if (isGui) {
    const ctx = {
      config: CONFIG, configRuntime, planner,
      dbManager, dbGet, dbAll, dbAllReadOnly, dbRun,
      filterLLMs,
      parseSoSConfig, stringifySoSConfig, SETTINGS_PATH,
      MAX_PARALLEL_FILES,
      ensureArgos, startOllama, checkOllama, isArgosInstalled,
      argos: require('./scripts/check_argos'),
      createModelRegistry,
      ensureTranslations, synchronize, managePatches, runIntegrityAudit: resetOps.runIntegrityAudit,
      fullReset: resetOps.fullReset, stopOllama, cleanupZombies, persistConfig, applyEnvToConfig,
      getIsAborting: () => isAborting,
      setIsAborting: (v) => { isAborting = v; }
    };
    const handleRequest = registerRoutes(global.guiServer, ctx);
    global.guiServer.setRequestHandler(handleRequest);

    // guiIdlePromise keeps the process alive until idle shutdown
    guiIdlePromise = new Promise((resolve) => {
      const originalOnIdle = global.guiServer._onIdle;
      global.guiServer._onIdle = async () => {
        if (originalOnIdle) await originalOnIdle();
        resolve();
      };
    });
  }

  // Progressive Loading: Signal completion
  if (isGui) {
    global.isInitComplete = true;
    global.guiServer.broadcast({ type: 'init_complete' });
  }

  // 4. Mode Logic
  if (isGui) return guiIdlePromise;

  if (isAuto) { await synchronize(planner); process.exit(0); }

  if (process.argv.includes('--polish')) {
    // Separater Polish-Lauf: NUR QA + Deep Polish für bereits übersetzte Texte
    await resetOps.runPolishOnly();
    process.exit(0);
  }

  // P2: Startup-Wizard nur in interaktivem CLI-Mode (nicht GUI, nicht Auto).
  // First-Run: Bei fehlender .env läuft zuerst der Config-Wizard, dann der
  // Startup-Wizard — identischer Flow wie start.js → core/scripts/first-run.js.
  // Wird SyxBridge über den Launcher gestartet, setzt dieser SYXBRIDGE_ONBOARDED=1
  // und beide Wizards liefen bereits im Launcher-Kontext (kein Doppel-Prompt).
  if (!isGui && process.env.SYXBRIDGE_ONBOARDED !== '1') {
    if (!fs.existsSync(path.join(__dirname, '.env'))) {
      console.log('\n[FIRST-RUN] Keine .env gefunden — starte Konfigurations-Assistenten...');
      await configRuntime.configure();
    }
    await runStartupWizard({ CONFIG, LANG_CODES, ensureArgos, startOllama });
  }


  const activeMods = await getActiveMods();
  if (activeMods.length > 0 && activeMods[activeMods.length - 1] === 'BridgeCore') await synchronize(planner);

  while (true) {
    const menu = await UI.mainMenu({ activePatches: activeMods.length, dbSize: '2.6 MB' });
    const options = { batchSize: parseInt(CONFIG.BATCH_SIZE) || 20, maxParallelFiles: MAX_PARALLEL_FILES };
    if (menu.action === 'sync') await synchronize(planner, options);
    else if (menu.action === 'manage') await managePatches();
    else if (menu.action === 'audit-integrity') await resetOps.runIntegrityAudit();
    else if (menu.action === 'full_reset') await resetOps.fullReset();
    else if (menu.action === 'config') await configRuntime.configure();
    else if (menu.action === 'qa') {
      const { runDiagnostics } = require('./Translation/diagnostics');
      await runDiagnostics({ runMetricsDb, adminDb });
    } else process.exit(0);
  }
}

if (require.main === module) main().catch(console.error);

module.exports = { shouldTranslate, protectPlaceholders, restorePlaceholders, parseBatchResponse: (text, count) => parseBatchResponse(text, { expectedCount: count }), initDb };
