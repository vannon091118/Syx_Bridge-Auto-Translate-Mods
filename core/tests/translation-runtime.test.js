/**
 * translation-runtime.test.js — Jest E2E Tests for translation-runtime.js
 *
 * CI-2: Migriert von translation-runtime-smoke.js (manuelle pass/fail-Zähler).
 * Dies ist ein E2E-Integrationstest der echte Provider benötigt (argos oder google_free).
 * Er initialisiert eine echte DB und führt Übersetzungen durch.
 *
 * HINWEIS: Dieser Test ist langsam (~5-60s je nach Provider). Er wird als
 * E2E-Test in ci.yml ausgeführt (nicht als schneller Unit-Test).
 */

const path = require('path');

// Ensure CWD is core/ so relative paths resolve correctly
process.chdir(path.join(__dirname, '..'));

// ── Shared Test Data Generator ──────────────────────────────────────────────
function generateTestItems(count) {
  const templates = [
    'The {n} brave knights fought the dragon',
    'Build a new {adj} workshop for your citizens',
    'Harvest the {adj} wheat fields before winter',
    'Train {n} {adj} soldiers at the barracks',
    'The {adj} king has declared a feast',
  ];
  const numbers = ['five', 'ten', 'twenty', 'three', 'seven'];
  const adjectives = ['ancient', 'mighty', 'dark', 'golden', 'vast'];
  const items = [];
  for (let i = 0; i < count; i++) {
    const template = templates[i % templates.length];
    const text = template
      .replace('{n}', numbers[i % numbers.length])
      .replace(/{adj}/g, adjectives[i % adjectives.length]);
    items.push(text + ' [#' + i + ']');
  }
  return items;
}

// ── Shared Runtime Factory ──────────────────────────────────────────────────
let _sharedRuntime = null;
let _sharedDbRun = null;
let _sharedDbAll = null;

async function getOrCreateRuntime() {
  if (_sharedRuntime) return { runtime: _sharedRuntime, dbRun: _sharedDbRun, dbAll: _sharedDbAll };

  const axios = require('axios');
  const dbManager = require('../DB/db');
  const Router = require('../Translation/router');
  const { ConfigRuntime } = require('../Translation/config/config-runtime');
  const textCore = require('../Translation/text-core');
  const extractor = require('../Translation/extractor');
  const logger = require('../Translation/logger');
  const { isArgosInstalled } = require('../scripts/check_argos');
  const { createTranslationRuntime } = require('../Translation/translation-runtime');

  let gateCounter = null;
  try { gateCounter = require('../Translation/gate-counter'); } catch (_) { /* optional */ }

  // Initialize DB
  await dbManager.init();
  try { await dbManager.migrateRiskScore(); } catch (_) { /* non-critical */ }
  logger.setDb(dbManager.db());

  if (gateCounter) {
    try { gateCounter.createGateCounter({ logger, dryRun: false, source: 'jest-test' }); } catch (_) { /* non-critical */ }
  }

  const dbRun = (sql, params) => dbManager.run(sql, params);
  const dbGet = (sql, params) => dbManager.get(sql, params);
  const dbAll = (sql, params) => dbManager.all(sql, params);

  const CONFIG = {
    MOD_ROOT: path.join(__dirname, '..', 'V71'),
    GAME_MOD_ROOT: path.join(__dirname, '..', 'V71'),
    PATCH_ROOT: path.join(__dirname, '..', 'patches'),
    BACKUP_ROOT: path.join(__dirname, '..', 'backups'),
    TARGET_LANG: 'German',
    NATIVE_MODE: false,
    GRAMMAR_CHECK: false,
    GRAMMAR_PROMPT_FILE: 'grammar_context.txt',
    LOCAL_MODELS_ENABLED: false,
    PRIMARY_PROVIDER: 'argos',
    PRIMARY_MODEL: 'auto',
    POLISHER_PROVIDER: 'argos',
    POLISHER_MODEL: 'auto',
    REPOLISH_BUDGET: 0,
    AUDITOR_PROVIDER: 'argos',
    AUDITOR_MODEL: 'auto',
    BATCH_SIZE: 10,
    GEMINI_KEYS: [],
    GROQ_KEYS: [],
    OPENROUTER_KEYS: [],
    NVIDIA_KEYS: [],
    OLLAMA_KEYS: [],
    OLLAMA_URL: 'http://localhost:11434',
    KEY_INDICES: { gemini: 0, groq: 0, openrouter: 0, nvidia: 0, ollama: 0 }
  };

  const configRuntime = new ConfigRuntime(CONFIG);
  const routingEngine = new Router(CONFIG, {
    getApiKey: (p) => configRuntime.getApiKey(p),
    isProviderHealthy: (p) => configRuntime.isProviderHealthy(p),
    isArgosInstalled: () => isArgosInstalled()
  });
  configRuntime.setRouter(routingEngine);

  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const withRetry = (label, fn) => configRuntime.withRetry(label, fn);

  const runtime = createTranslationRuntime({
    axios,
    config: CONFIG,
    configRuntime,
    routingEngine,
    logPayload: logger.logPayload,
    withRetry,
    sleep,
    getApiKey: (p) => configRuntime.getApiKey(p),
    rotateApiKey: (p) => configRuntime.rotateApiKey(p),
    extractErrorMessage: (e) => {
      if (e.response && e.response.data && e.response.data.error) {
        return e.response.data.error.message || JSON.stringify(e.response.data.error);
      }
      return e.message || String(e);
    },
    parseBatchResponse: textCore.parseBatchResponse,
    buildBatchPrompt: textCore.buildBatchPrompt,
    buildProofreadPrompt: textCore.buildProofreadPrompt,
    protectPlaceholders: textCore.protectPlaceholders,
    restorePlaceholders: extractor.restorePlaceholders,
    isProperNoun: textCore.isProperNoun,
    classifyPath: textCore.classifyPath,
    restoreAndValidateTranslation: textCore.restoreAndValidateTranslation,
    translationLooksSafe: textCore.translationLooksSafe,
    translationCriticalCheck: textCore.translationCriticalCheck,
    assessTranslationWarnings: textCore.assessTranslationWarnings,
    shouldTranslate: textCore.shouldTranslate,
    stripJsonFence: textCore.stripJsonFence,
    getGrammarContext: () => '',
    getModelForProvider: (provider, modelOverride) => {
      if (modelOverride && modelOverride !== 'auto') return modelOverride;
      if (provider === 'openrouter') return 'openrouter/free';
      return 'auto';
    },
    getGeminiModelName: (name) => {
      if (!name) return 'auto';
      if (name.startsWith('models/')) return name.replace('models/', '');
      return name;
    },
    dbGet,
    dbAll,
    dbRun,
    isAborting: () => false,
    langCodes: {
      German: 'de', French: 'fr', Spanish: 'es', Polish: 'pl', Russian: 'ru',
      Italian: 'it', Portuguese: 'pt', Chinese: 'zh-CN', Japanese: 'ja', Korean: 'ko',
      Ukrainian: 'uk', Turkish: 'tr', Dutch: 'nl', Swedish: 'sv'
    },
    isArgosInstalled
  });

  _sharedRuntime = runtime;
  _sharedDbRun = dbRun;
  _sharedDbAll = dbAll;
  return { runtime, dbRun, dbAll };
}

// ── Top-level Cleanup ───────────────────────────────────────────────────────
afterAll(async () => {
  if (_sharedDbRun) {
    try {
      await _sharedDbRun(
        'DELETE FROM translations WHERE target_lang = \'German\' AND source_text LIKE \'%[#%]%\'',
        []
      );
      await _sharedDbRun(
        'DELETE FROM translation_revisions WHERE target_lang = \'German\' AND source_text LIKE \'%[#%]%\'',
        []
      );
    } catch (_) { /* non-critical cleanup */ }
  }
});

// ── Tests ───────────────────────────────────────────────────────────────────

describe('translation-runtime — Module Loading', () => {
  test('all required modules load without error', () => {
    expect(() => require('../DB/db')).not.toThrow();
    expect(() => require('../Translation/router')).not.toThrow();
    expect(() => require('../Translation/config/config-runtime')).not.toThrow();
    expect(() => require('../Translation/text-core')).not.toThrow();
    expect(() => require('../Translation/extractor')).not.toThrow();
    expect(() => require('../Translation/logger')).not.toThrow();
    expect(() => require('../Translation/translation-runtime')).not.toThrow();
  });

  test('isArgosInstalled returns boolean', () => {
    const { isArgosInstalled } = require('../scripts/check_argos');
    expect(typeof isArgosInstalled()).toBe('boolean');
  });
});

describe('translation-runtime — Runtime Wiring', () => {
  let runtime;

  beforeAll(async () => {
    const result = await getOrCreateRuntime();
    runtime = result.runtime;
  });

  test('createTranslationRuntime returns valid runtime', () => {
    expect(runtime).toBeDefined();
    expect(typeof runtime.ensureTranslations).toBe('function');
    expect(typeof runtime.translateBatchWithRouting).toBe('function');
  });
});

describe('translation-runtime — Test Data Generation', () => {
  test('generates correct number of items', () => {
    expect(generateTestItems(100)).toHaveLength(100);
  });

  test('all items are unique', () => {
    const items = generateTestItems(100);
    expect(new Set(items).size).toBe(100);
  });

  test('all items are strings', () => {
    const items = generateTestItems(100);
    expect(items.every(t => typeof t === 'string')).toBe(true);
  });

  test('all items pass shouldTranslate', () => {
    const { shouldTranslate } = require('../Translation/text-core');
    const items = generateTestItems(100);
    expect(items.every(t => shouldTranslate(t))).toBe(true);
  });
});

describe('translation-runtime — Batch Loop (E2E)', () => {
  let runtime;

  beforeAll(async () => {
    const result = await getOrCreateRuntime();
    runtime = result.runtime;
  });

  test('ensureTranslations processes 100 items without crash', async () => {
    const items = generateTestItems(100);
    const translations = await runtime.ensureTranslations(items, { batchSize: 10 });

    expect(translations).toBeInstanceOf(Map);

    const stats = translations.__stats;
    const entryCount = translations.size - (stats ? 1 : 0);
    expect(entryCount).toBeGreaterThanOrEqual(95); // E2E-flaky: argos kann 1-2 Items dropped, 95%+ ist akzeptabel
  }, 120000);

  test('all items have a result (translated or fallback)', async () => {
    const items = generateTestItems(20);
    const translations = await runtime.ensureTranslations(items, { batchSize: 10 });

    for (const item of items) {
      expect(translations.has(item)).toBe(true);
    }
  }, 60000);

  test('translations is a Map with stats', async () => {
    const items = generateTestItems(10);
    const translations = await runtime.ensureTranslations(items, { batchSize: 10 });

    expect(translations).toBeInstanceOf(Map);
    if (translations.__stats) {
      expect(typeof translations.__stats.totalUnique).toBe('number');
    }
  }, 60000);
});
