const fs = require('fs');
const fsp = require('fs').promises;
const path = require('path');
const axios = require('axios');
const prompts = require('prompts');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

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
const { createPlugin, DEFAULT_GAME } = require('./Translation/plugin-registry');
const { createTranslationRuntime } = require('./Translation/translation-runtime');
const { 
  ConfigRuntime, 
  persistConfigToEnv,
  parseEnvFlag, 
  parseKeys, 
  isUsableTextModel, 
  filterLLMs,
  getDefaultModelForProvider,
  setMetricsCache
} = require('./Translation/config/config-runtime');

const { setupLogging, setDb, logPayload } = require('./Translation/logger');
const { restorePlaceholders, shieldPlaceholders } = require('./Translation/extractor');
const { validateFileSyntax } = require('./Translation/validator');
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
const { registerGuiHandlers } = require('./GUI/gui-handlers');
const { createPreflight } = require('./DB/preflight');

const { isArgosInstalled, ensureArgos } = require('./scripts/check_argos');
const cleanupZombies = require('./scripts/cleanup_zombies');
const { checkOllama, startOllama } = require('./scripts/start_ollama');
const { createModelRegistry } = require('./Translation/model-registry');
const { runStartupWizard } = require('./Translation/startup-wizard');
const { createFileOps } = require('./Translation/file-ops');
const { createResetOps } = require('./Translation/reset-ops');

// Constants & Defaults
const DEFAULT_BATCH_SIZE = 24;
const BATCH_SIZE = Math.max(1, Number(process.env.BATCH_SIZE || DEFAULT_BATCH_SIZE));
const MAX_PARALLEL_FILES = Number(process.env.MAX_PARALLEL_FILES || 8);
const LANG_CODES = { 
  German: 'de', French: 'fr', Spanish: 'es', Polish: 'pl', Russian: 'ru', 
  Italian: 'it', Portuguese: 'pt', Chinese: 'zh-CN', Japanese: 'ja', Korean: 'ko',
  Ukrainian: 'uk', Turkish: 'tr', Dutch: 'nl', Swedish: 'sv'
};

// Global State
let isAborting = false;
// BU-020: AbortController for cancelling in-flight HTTP requests on SIGINT.
// Each axios call in client-factory.js receives this signal. When the user
// presses Ctrl+C, abortController.abort() cancels ALL pending API calls
// immediately, saving API quota that would otherwise be wasted on timeouts.
let abortController = new AbortController();
let hasConfirmedNative = false;
let runtimeOps;
let translationRuntime;
// BU-002: Single game-authority — the plugin IS the adapter. runtime-ops.js,
// planner.js, and parser.js consume this through the GameAdapter interface,
// while buildBatchPrompt / serializer hooks use it through the GamePlugin.
let activePlugin = createPlugin(envFirst('GAME') || DEFAULT_GAME);
let gameAdapter = activePlugin;
// Wire plugin into buildBatchPrompt for game-specific LLM prompts
buildBatchPrompt._plugin = activePlugin;
// R-VAL: Wire plugin into validateFileSyntax for format-specific file validation
validateFileSyntax._plugin = activePlugin;
// R-SHIELD: Wire plugin into shieldPlaceholders for format-specific placeholder regex
shieldPlaceholders._plugin = activePlugin;

function envFirst(...names) {
  for (const name of names) {
    const value = process.env[name];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return '';
}


// Game-specific default: delegated to plugin.getDefaultModRoot()
// (no hardcoded game paths in engine code — P3 Modularisierung)
const DEFAULT_GAME_MOD_ROOT = activePlugin.getDefaultModRoot();

// Configuration
let CONFIG = {
  GAME: envFirst('GAME') || DEFAULT_GAME,    MOD_ROOT: envFirst('MOD_PATH', 'MOD_ROOT') || activePlugin.getWorkshopContentPath(),  // Steam Workshop AppID — platform constant, not game-specific
  GAME_MOD_ROOT: envFirst('OUTPUT_PATH', 'GAME_MOD_ROOT') || DEFAULT_GAME_MOD_ROOT,
  PATCH_ROOT: path.join(__dirname, 'patches'),
  BACKUP_ROOT: path.join(__dirname, 'backups'),
  TARGET_LANG: process.env.TARGET_LANG || 'German',
  NATIVE_MODE: parseEnvFlag(process.env.NATIVE_MODE, true),
  GRAMMAR_CHECK: process.env.GRAMMAR_CHECK !== 'false', // BUG-004: Default true — ensures Polish/Audit runs for all entries
  PATCH_MODE_ENABLED: parseEnvFlag(process.env.PATCH_MODE_ENABLED, false), // P1-1: Patch Mode ist User-Opt-Out — default false weil SoS OVERRIDE-basiertes Mod-Loading verwendet (keine .patch-Dateien). Native Mode ist architektonisch korrekt.
  GRAMMAR_PROMPT_FILE: 'grammar_context.txt',
  LOCAL_MODELS_ENABLED: parseEnvFlag(process.env.LOCAL_MODELS_ENABLED, false),
  // NMT_LOCAL_ENABLED removed (BU-040): was VERWAIST — no provider client, router entry,
  // or dispatcher path existed. warm-model.js retained as Roadmap v0.23.
  PRIMARY_PROVIDER: envFirst('PRIMARY_PROVIDER') || 'openrouter',
  PRIMARY_MODEL: envFirst('PRIMARY_MODEL') || 'auto',
  POLISHER_PROVIDER: envFirst('POLISHER_PROVIDER') || '',  // '' = inherit from PRIMARY_PROVIDER below
  POLISHER_MODEL: envFirst('POLISHER_MODEL') || 'auto',
  REPOLISH_BUDGET: Number(process.env.REPOLISH_BUDGET || 50),
  // P1 Fix: Review-Limit konfigurierbar + Recovery-Mechanismus.
  // MAX_REVIEW_COUNT: Wie viele Revisionen bevor ein Eintrag permanent terminiert wird.
  // REVIEW_RECOVERY_HOURS: Nach wie vielen Stunden terminierte Einträge zurückgesetzt werden.
  MAX_REVIEW_COUNT: Number(process.env.MAX_REVIEW_COUNT || 15),
  REVIEW_RECOVERY_HOURS: Number(process.env.REVIEW_RECOVERY_HOURS || 24),
  AUDITOR_PROVIDER: envFirst('AUDITOR_PROVIDER') || '',    // '' = inherit from PRIMARY_PROVIDER below
  AUDITOR_MODEL: envFirst('AUDITOR_MODEL') || 'auto',
    
  BATCH_SIZE: BATCH_SIZE,

  GEMINI_KEYS: parseKeys(envFirst('GEMINI_KEY', 'GEMINI_KEYS')),
  GROQ_KEYS: parseKeys(envFirst('GROQ_KEY', 'GROQ_KEYS')),
  OPENROUTER_KEYS: parseKeys(envFirst('OPENROUTER_KEY', 'OPENROUTER_KEYS')),
  NVIDIA_KEYS: parseKeys(envFirst('NVIDIA_KEY', 'NVIDIA_KEYS')),
  OLLAMA_KEYS: parseKeys(envFirst('OLLAMA_KEY', 'OLLAMA_KEYS')),
  OPENAI_KEYS: parseKeys(envFirst('OPENAI_KEY', 'OPENAI_KEYS')),
  OPENAI_URL: envFirst('OPENAI_URL') || 'https://api.openai.com/v1',
  CUSTOM_API_KEYS: parseKeys(envFirst('CUSTOM_API_KEY', 'CUSTOM_API_KEYS')),
  CUSTOM_API_URL: envFirst('CUSTOM_API_URL') || 'http://localhost:8080/v1',
  CUSTOM_API_MODEL: envFirst('CUSTOM_API_MODEL') || 'auto',
    
  OLLAMA_URL: process.env.OLLAMA_URL || 'http://localhost:11434',
  OLLAMA_CLOUD_ENABLED: parseEnvFlag(process.env.OLLAMA_CLOUD_ENABLED, false),
  OLLAMA_CLOUD_URL: process.env.OLLAMA_CLOUD_URL || '',
  GOOGLE_FREE_ENABLED: parseEnvFlag(process.env.GOOGLE_FREE_ENABLED, true),

    
  KEY_INDICES: { gemini: 0, groq: 0, openrouter: 0, nvidia: 0, ollama: 0 }
};

// ── Provider Inheritance: Polisher/Auditor inherit PRIMARY_PROVIDER if not set ──
if (!CONFIG.POLISHER_PROVIDER) CONFIG.POLISHER_PROVIDER = CONFIG.PRIMARY_PROVIDER;
if (!CONFIG.AUDITOR_PROVIDER) CONFIG.AUDITOR_PROVIDER = CONFIG.PRIMARY_PROVIDER;

// ── Ollama Cloud Resolution: Effektive URL setzen ─────────────────
// Wenn Cloud-Modus aktiv UND URL gesetzt: OLLAMA_URL auf Cloud-URL umleiten.
// Alle Downstream-Consumer (client-factory, router, model-registry) nutzen
// automatisch die aufgelöste URL via CONFIG.OLLAMA_URL.
// BUGFIX: _OLLAMA_URL_RAW speichert die originale localhost-URL BEVOR die
// Cloud-Auflösung CONFIG.OLLAMA_URL überschreibt. Ohne das würde
// persistConfigToEnv die Cloud-URL als OLLAMA_URL in .env schreiben und
// die localhost-URL unwiderruflich überschreiben.
CONFIG._OLLAMA_URL_RAW = CONFIG.OLLAMA_URL;
if (CONFIG.OLLAMA_CLOUD_ENABLED && CONFIG.OLLAMA_CLOUD_URL) {
  CONFIG.OLLAMA_URL = CONFIG.OLLAMA_CLOUD_URL;
  const _maskedCloudUrl = CONFIG.OLLAMA_CLOUD_URL.length > 16 ? CONFIG.OLLAMA_CLOUD_URL.substring(0, 8) + '...' + CONFIG.OLLAMA_CLOUD_URL.substring(CONFIG.OLLAMA_CLOUD_URL.length - 4) : CONFIG.OLLAMA_CLOUD_URL;
  console.log(`[CLOUD] Ollama Cloud-Modus aktiv: ${_maskedCloudUrl}`);
}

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

// Helpers
function printHeader(text) {
  const line = '='.repeat(50);
  console.log(`\n${line}\n  ${text.toUpperCase()}\n${line}`);
}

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
  if (!CONFIG.GRAMMAR_CHECK) return '';
  const lang = CONFIG.TARGET_LANG;
  const grammarDir = path.join(__dirname, 'Translation', 'grammar-contexts');
  try {
    const specificPath = path.join(grammarDir, `grammar_context_${lang}.txt`);
    if (fs.existsSync(specificPath)) return fs.readFileSync(specificPath, 'utf-8');
    const defaultPath = path.join(grammarDir, CONFIG.GRAMMAR_PROMPT_FILE);
    if (fs.existsSync(defaultPath)) return fs.readFileSync(defaultPath, 'utf-8');
  } catch (e) {
    console.warn(`[WARN] Fehler beim Lesen des Grammatik-Kontexts: ${e.message}`);
  }
  return '';
}

function applyEnvToConfig() {
  CONFIG.MOD_ROOT = envFirst('MOD_PATH', 'MOD_ROOT') || CONFIG.MOD_ROOT;
  CONFIG.GAME_MOD_ROOT = envFirst('OUTPUT_PATH', 'GAME_MOD_ROOT') || CONFIG.GAME_MOD_ROOT;
  CONFIG.TARGET_LANG = envFirst('TARGET_LANG') || CONFIG.TARGET_LANG;
  CONFIG.GAME = envFirst('GAME') || CONFIG.GAME;
  CONFIG.NATIVE_MODE = parseEnvFlag(process.env.NATIVE_MODE, CONFIG.NATIVE_MODE);
  CONFIG.GRAMMAR_CHECK = parseEnvFlag(process.env.GRAMMAR_CHECK, CONFIG.GRAMMAR_CHECK);
  CONFIG.PATCH_MODE_ENABLED = parseEnvFlag(process.env.PATCH_MODE_ENABLED, CONFIG.PATCH_MODE_ENABLED);
  CONFIG.LOCAL_MODELS_ENABLED = parseEnvFlag(process.env.LOCAL_MODELS_ENABLED, CONFIG.LOCAL_MODELS_ENABLED);
  // NMT_LOCAL_ENABLED removed (BU-040): see NMT_LOCAL_ENABLED comment in CONFIG block.
  CONFIG.PRIMARY_PROVIDER = envFirst('PRIMARY_PROVIDER') || CONFIG.PRIMARY_PROVIDER;
  CONFIG.PRIMARY_MODEL = envFirst('PRIMARY_MODEL') || CONFIG.PRIMARY_MODEL;
  CONFIG.POLISHER_PROVIDER = envFirst('POLISHER_PROVIDER') || CONFIG.POLISHER_PROVIDER;
  CONFIG.POLISHER_MODEL = envFirst('POLISHER_MODEL') || CONFIG.POLISHER_MODEL;
  CONFIG.REPOLISH_BUDGET = Number(process.env.REPOLISH_BUDGET || CONFIG.REPOLISH_BUDGET);
  CONFIG.AUDITOR_PROVIDER = envFirst('AUDITOR_PROVIDER') || CONFIG.AUDITOR_PROVIDER;
  CONFIG.AUDITOR_MODEL = envFirst('AUDITOR_MODEL') || CONFIG.AUDITOR_MODEL;
  // Re-inherit: if POLISHER/AUDITOR not explicitly set, fall back to PRIMARY
  if (!envFirst('POLISHER_PROVIDER')) CONFIG.POLISHER_PROVIDER = CONFIG.PRIMARY_PROVIDER;
  if (!envFirst('AUDITOR_PROVIDER')) CONFIG.AUDITOR_PROVIDER = CONFIG.PRIMARY_PROVIDER;
  CONFIG.BATCH_SIZE = Number(process.env.BATCH_SIZE || CONFIG.BATCH_SIZE);
  CONFIG.MAX_REVIEW_COUNT = Number(process.env.MAX_REVIEW_COUNT || CONFIG.MAX_REVIEW_COUNT);
  CONFIG.REVIEW_RECOVERY_HOURS = Number(process.env.REVIEW_RECOVERY_HOURS || CONFIG.REVIEW_RECOVERY_HOURS);
  CONFIG.GEMINI_KEYS = parseKeys(envFirst('GEMINI_KEY', 'GEMINI_KEYS'));
  CONFIG.GROQ_KEYS = parseKeys(envFirst('GROQ_KEY', 'GROQ_KEYS'));
  CONFIG.OPENROUTER_KEYS = parseKeys(envFirst('OPENROUTER_KEY', 'OPENROUTER_KEYS'));
  CONFIG.NVIDIA_KEYS = parseKeys(envFirst('NVIDIA_KEY', 'NVIDIA_KEYS'));
  CONFIG.OLLAMA_KEYS = parseKeys(envFirst('OLLAMA_KEY', 'OLLAMA_KEYS'));
  CONFIG.OPENAI_KEYS = parseKeys(envFirst('OPENAI_KEY', 'OPENAI_KEYS'));
  CONFIG.OPENAI_URL = envFirst('OPENAI_URL') || CONFIG.OPENAI_URL;
  CONFIG.CUSTOM_API_KEYS = parseKeys(envFirst('CUSTOM_API_KEY', 'CUSTOM_API_KEYS'));
  CONFIG.CUSTOM_API_URL = envFirst('CUSTOM_API_URL') || CONFIG.CUSTOM_API_URL;
  CONFIG.CUSTOM_API_MODEL = envFirst('CUSTOM_API_MODEL') || CONFIG.CUSTOM_API_MODEL;
  CONFIG.OLLAMA_CLOUD_ENABLED = parseEnvFlag(process.env.OLLAMA_CLOUD_ENABLED, CONFIG.OLLAMA_CLOUD_ENABLED);
  CONFIG.OLLAMA_CLOUD_URL = envFirst('OLLAMA_CLOUD_URL') || CONFIG.OLLAMA_CLOUD_URL;
  // Re-resolve: _OLLAMA_URL_RAW immer auf die rohe localhost-URL setzen
  CONFIG._OLLAMA_URL_RAW = envFirst('OLLAMA_URL') || CONFIG._OLLAMA_URL_RAW || CONFIG.OLLAMA_URL;
  if (CONFIG.OLLAMA_CLOUD_ENABLED && CONFIG.OLLAMA_CLOUD_URL) {
    CONFIG.OLLAMA_URL = CONFIG.OLLAMA_CLOUD_URL;
  } else {
    CONFIG.OLLAMA_URL = CONFIG._OLLAMA_URL_RAW;
  }
  CONFIG.GOOGLE_FREE_ENABLED = parseEnvFlag(process.env.GOOGLE_FREE_ENABLED, CONFIG.GOOGLE_FREE_ENABLED);
  CONFIG.OPENAI_ENABLED = parseEnvFlag(process.env.OPENAI_ENABLED, CONFIG.OPENAI_ENABLED !== false);
  CONFIG.CUSTOM_API_ENABLED = parseEnvFlag(process.env.CUSTOM_API_ENABLED, CONFIG.CUSTOM_API_ENABLED !== false);

}

async function persistConfig(config) {
  await persistConfigToEnv(config);
}

function getGeminiModelName(name) {
  if (!name) return 'auto';
  if (name.startsWith('models/')) return name.replace('models/', '');
  return name;
}

function getModelForProvider(provider, modelOverride = '') {
  if (modelOverride && isUsableTextModel(modelOverride)) return modelOverride;
  const primModel = CONFIG.EFFECTIVE_PRIMARY_MODEL || CONFIG.PRIMARY_MODEL;
  if (provider === CONFIG.PRIMARY_PROVIDER && isUsableTextModel(primModel)) return primModel;
  return getDefaultModelForProvider(provider);
}

function extractErrorMessage(e) {
  if (e.response && e.response.data && e.response.data.error) {
    return e.response.data.error.message || JSON.stringify(e.response.data.error);
  }
  return e.message || String(e);
}

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const withRetry = (label, fn) => configRuntime.withRetry(label, fn);

// collectTextFiles, readFileJob, mapLimit, shouldSkipFile, markProcessed, writeTranslatedFile
// extracted → Translation/file-ops.js (S-010)

function ensureTranslations(texts, options = {}) {
  return translationRuntime.ensureTranslations(texts, options);
}

const createRuntimePlanner = () => new Planner(CONFIG, { translateMod: async (mod, options = {}) => runtimeOps.translateMod(mod.path, options) }, gameAdapter);

async function synchronize(planner, options = {}) {
  printHeader(options.dryRun ? 'Simulation (Dry Run)' : 'Automatische Synchronisation');

  // ── RECOVERY: Stale processed_files when patches/ is missing ──────
  // Scenario: fullReset() or manual deletion removed patches/
  // but processed_files still has 401+ entries claiming "already written".
  // Fix: auto-detect and clear the table so files are rewritten this sync.
  if (!options.dryRun && !fs.existsSync(CONFIG.PATCH_ROOT)) {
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
  const modsToPatch = activeMods.filter(m => !m.endsWith(`_${CONFIG.TARGET_LANG}`) && m !== 'BridgeCore');
  if (modsToPatch.length === 0) {
    console.log('[INFO] Keine aktiven Mods zum Patchen gefunden.');
    return;
  }
  console.log(`[INFO] Erstelle Patches für ${modsToPatch.length} Mods...`);
  const createdPatches = [];
  const plannerMods = [];
  for (const m of modsToPatch) {
    const workshopDir = path.join(CONFIG.MOD_ROOT, m);
    const localDir = path.join(CONFIG.GAME_MOD_ROOT, m);
    const modDir = fs.existsSync(workshopDir) ? workshopDir : (fs.existsSync(localDir) ? localDir : null);
        
    if (modDir) {
      plannerMods.push({ id: m, path: modDir, source: 'active' });
      const info = await fsp.readFile(path.join(modDir, '_Info.txt'), 'utf-8');
      const nameMatch = info.match(/NAME:\s*"([^"]+)"/);
      createdPatches.push(`${(nameMatch ? nameMatch[1] : m).replace(/[^a-z0-9]/gi, '_')}_${CONFIG.TARGET_LANG}`);
    }
  }
  if (plannerMods.length > 0) await planner.run('sync', plannerMods, options);
    
  if (!options.dryRun) {
    if (CONFIG.NATIVE_MODE) {
      await syncLauncherSettings({ activePatchesCount: 0, targetLang: CONFIG.TARGET_LANG, nativeMode: CONFIG.NATIVE_MODE });
    } else {
      await runtimeOps.mergePatchesToCore(createdPatches);
      await syncLauncherSettings({ activePatchesCount: createdPatches.length, targetLang: CONFIG.TARGET_LANG, nativeMode: CONFIG.NATIVE_MODE });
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

async function managePatches() {
  printHeader('Patch Management');
  const patches = (await fsp.readdir(CONFIG.PATCH_ROOT, { withFileTypes: true }))
    .filter(d => d.isDirectory() && d.name.endsWith(`_${CONFIG.TARGET_LANG}`) && d.name !== 'BridgeCore')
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
    
  await runtimeOps.mergePatchesToCore(selected);
  await syncLauncherSettings({ activePatchesCount: selected.length, targetLang: CONFIG.TARGET_LANG, nativeMode: CONFIG.NATIVE_MODE });
}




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
  const fileOps = createFileOps({ config: CONFIG, dbGet, dbRun, exporter, plugin: activePlugin });
  const resetOps = createResetOps({
    config: CONFIG, dbRun, dbAll, ensureTranslations, syncLauncherSettings,
    parseSoSConfig, stringifySoSConfig, SETTINGS_PATH, translationLooksSafe, UI
  });

  await resetOps.cleanupLegacyFolders();

  // gameAdapter + activePlugin are initialized at module scope (safe — no DB/async deps)

  // readFileJobWithAdapter: wraps readFileJob to inject the adapter
  const readFileJobWithAdapter = (job) => fileOps.readFileJob({ ...job, adapter: gameAdapter });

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
    gameAdapter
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
    isProperNoun: (text) => isProperNoun(text, activePlugin), 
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
    // S-003: Plugin für game-spezifische classifyPath-Rules
    plugin: activePlugin
  });

  const planner = createRuntimePlanner();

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

  // 2. GUI Mode Setup
  let guiIdlePromise = null;
  if (isGui) {
    const result = registerGuiHandlers({
      guiServer: global.guiServer, config: CONFIG, configRuntime, planner,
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
    });
    guiIdlePromise = result.guiIdlePromise;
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

  // P2: Startup-Wizard nur in interaktivem CLI-Mode (nicht GUI, nicht Auto)
  if (!isGui) {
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
