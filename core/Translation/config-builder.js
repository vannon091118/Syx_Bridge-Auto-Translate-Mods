'use strict';

/**
 * config-builder.js — Extracted from index.js (S-010 / CI-3).
 *
 * Builds the CONFIG object, resolves Ollama Cloud, and provides
 * env-to-config sync + persistence helpers.
 *
 * No async deps — pure construction + read-only env access.
 */

const fs = require('fs');
const path = require('path');
const { parseEnvFlag, parseKeys } = require('./config/config-keys');
const { DEFAULT_GAME } = require('./plugin-registry');

const ROOT = path.join(__dirname, '..');
const DEFAULT_BATCH_SIZE = 24;
const BATCH_SIZE = Math.max(1, Number(process.env.BATCH_SIZE || DEFAULT_BATCH_SIZE));
const MAX_PARALLEL_FILES = Number(process.env.MAX_PARALLEL_FILES || 8);

const LANG_CODES = {
  German: 'de', French: 'fr', Spanish: 'es', Polish: 'pl', Russian: 'ru',
  Italian: 'it', Portuguese: 'pt', Chinese: 'zh-CN', Japanese: 'ja', Korean: 'ko',
  Ukrainian: 'uk', Turkish: 'tr', Dutch: 'nl', Swedish: 'sv'
};

/**
 * Read the first non-empty env value from a list of names.
 */
function envFirst(...names) {
  for (const name of names) {
    const value = process.env[name];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return '';
}

/**
 * Build the initial CONFIG object from environment variables + defaults.
 * @param {object} activePlugin - The game plugin instance
 * @returns {object} CONFIG
 */
function buildConfig(activePlugin) {
  const DEFAULT_GAME_MOD_ROOT = activePlugin.getDefaultModRoot();

  const config = {
    GAME: envFirst('GAME') || DEFAULT_GAME,
    MOD_ROOT: envFirst('MOD_PATH', 'MOD_ROOT') || activePlugin.getWorkshopContentPath(),
    GAME_MOD_ROOT: envFirst('OUTPUT_PATH', 'GAME_MOD_ROOT') || DEFAULT_GAME_MOD_ROOT,
    PATCH_ROOT: path.join(ROOT, 'patches'),
    BACKUP_ROOT: path.join(ROOT, 'backups'),
    TARGET_LANG: process.env.TARGET_LANG || 'German',
    NATIVE_MODE: parseEnvFlag(process.env.NATIVE_MODE, true),
    GRAMMAR_CHECK: process.env.GRAMMAR_CHECK !== 'false',
    PATCH_MODE_ENABLED: parseEnvFlag(process.env.PATCH_MODE_ENABLED, false),
    GRAMMAR_PROMPT_FILE: 'grammar_context.txt',
    LOCAL_MODELS_ENABLED: parseEnvFlag(process.env.LOCAL_MODELS_ENABLED, false),
    PRIMARY_PROVIDER: envFirst('PRIMARY_PROVIDER') || 'openrouter',
    PRIMARY_MODEL: envFirst('PRIMARY_MODEL') || 'auto',
    POLISHER_PROVIDER: envFirst('POLISHER_PROVIDER') || '',
    POLISHER_MODEL: envFirst('POLISHER_MODEL') || 'auto',
    REPOLISH_BUDGET: Number(process.env.REPOLISH_BUDGET || 50),
    MAX_REVIEW_COUNT: Number(process.env.MAX_REVIEW_COUNT || 15),
    REVIEW_RECOVERY_HOURS: Number(process.env.REVIEW_RECOVERY_HOURS || 24),
    AUDITOR_PROVIDER: envFirst('AUDITOR_PROVIDER') || '',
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

  // Provider Inheritance: Polisher/Auditor inherit PRIMARY_PROVIDER if not set
  if (!config.POLISHER_PROVIDER) config.POLISHER_PROVIDER = config.PRIMARY_PROVIDER;
  if (!config.AUDITOR_PROVIDER) config.AUDITOR_PROVIDER = config.PRIMARY_PROVIDER;

  // Ollama Cloud Resolution
  resolveOllamaCloud(config);

  return config;
}

/**
 * Resolve Ollama Cloud URL: if cloud mode is active AND URL is set,
 * redirect OLLAMA_URL to the cloud URL.
 */
function resolveOllamaCloud(config) {
  config._OLLAMA_URL_RAW = config.OLLAMA_URL;
  if (config.OLLAMA_CLOUD_ENABLED && config.OLLAMA_CLOUD_URL) {
    config.OLLAMA_URL = config.OLLAMA_CLOUD_URL;
    const masked = config.OLLAMA_CLOUD_URL.length > 16
      ? config.OLLAMA_CLOUD_URL.substring(0, 8) + '...' + config.OLLAMA_CLOUD_URL.substring(config.OLLAMA_CLOUD_URL.length - 4)
      : config.OLLAMA_CLOUD_URL;
    console.log(`[CLOUD] Ollama Cloud-Modus aktiv: ${masked}`);
  }
}

/**
 * Sync .env values into the CONFIG object (called after config wizard or GUI changes).
 */
function applyEnvToConfig(config) {
  config.MOD_ROOT = envFirst('MOD_PATH', 'MOD_ROOT') || config.MOD_ROOT;
  config.GAME_MOD_ROOT = envFirst('OUTPUT_PATH', 'GAME_MOD_ROOT') || config.GAME_MOD_ROOT;
  config.TARGET_LANG = envFirst('TARGET_LANG') || config.TARGET_LANG;
  config.GAME = envFirst('GAME') || config.GAME;
  config.NATIVE_MODE = parseEnvFlag(process.env.NATIVE_MODE, config.NATIVE_MODE);
  config.GRAMMAR_CHECK = parseEnvFlag(process.env.GRAMMAR_CHECK, config.GRAMMAR_CHECK);
  config.PATCH_MODE_ENABLED = parseEnvFlag(process.env.PATCH_MODE_ENABLED, config.PATCH_MODE_ENABLED);
  config.LOCAL_MODELS_ENABLED = parseEnvFlag(process.env.LOCAL_MODELS_ENABLED, config.LOCAL_MODELS_ENABLED);
  config.PRIMARY_PROVIDER = envFirst('PRIMARY_PROVIDER') || config.PRIMARY_PROVIDER;
  config.PRIMARY_MODEL = envFirst('PRIMARY_MODEL') || config.PRIMARY_MODEL;
  config.POLISHER_PROVIDER = envFirst('POLISHER_PROVIDER') || config.POLISHER_PROVIDER;
  config.POLISHER_MODEL = envFirst('POLISHER_MODEL') || config.POLISHER_MODEL;
  config.REPOLISH_BUDGET = Number(process.env.REPOLISH_BUDGET || config.REPOLISH_BUDGET);
  config.AUDITOR_PROVIDER = envFirst('AUDITOR_PROVIDER') || config.AUDITOR_PROVIDER;
  config.AUDITOR_MODEL = envFirst('AUDITOR_MODEL') || config.AUDITOR_MODEL;
  // Re-inherit: if POLISHER/AUDITOR not explicitly set, fall back to PRIMARY
  if (!envFirst('POLISHER_PROVIDER')) config.POLISHER_PROVIDER = config.PRIMARY_PROVIDER;
  if (!envFirst('AUDITOR_PROVIDER')) config.AUDITOR_PROVIDER = config.PRIMARY_PROVIDER;
  config.BATCH_SIZE = Number(process.env.BATCH_SIZE || config.BATCH_SIZE);
  config.MAX_REVIEW_COUNT = Number(process.env.MAX_REVIEW_COUNT || config.MAX_REVIEW_COUNT);
  config.REVIEW_RECOVERY_HOURS = Number(process.env.REVIEW_RECOVERY_HOURS || config.REVIEW_RECOVERY_HOURS);
  config.GEMINI_KEYS = parseKeys(envFirst('GEMINI_KEY', 'GEMINI_KEYS'));
  config.GROQ_KEYS = parseKeys(envFirst('GROQ_KEY', 'GROQ_KEYS'));
  config.OPENROUTER_KEYS = parseKeys(envFirst('OPENROUTER_KEY', 'OPENROUTER_KEYS'));
  config.NVIDIA_KEYS = parseKeys(envFirst('NVIDIA_KEY', 'NVIDIA_KEYS'));
  config.OLLAMA_KEYS = parseKeys(envFirst('OLLAMA_KEY', 'OLLAMA_KEYS'));
  config.OPENAI_KEYS = parseKeys(envFirst('OPENAI_KEY', 'OPENAI_KEYS'));
  config.OPENAI_URL = envFirst('OPENAI_URL') || config.OPENAI_URL;
  config.CUSTOM_API_KEYS = parseKeys(envFirst('CUSTOM_API_KEY', 'CUSTOM_API_KEYS'));
  config.CUSTOM_API_URL = envFirst('CUSTOM_API_URL') || config.CUSTOM_API_URL;
  config.CUSTOM_API_MODEL = envFirst('CUSTOM_API_MODEL') || config.CUSTOM_API_MODEL;
  config.OLLAMA_CLOUD_ENABLED = parseEnvFlag(process.env.OLLAMA_CLOUD_ENABLED, config.OLLAMA_CLOUD_ENABLED);
  config.OLLAMA_CLOUD_URL = envFirst('OLLAMA_CLOUD_URL') || config.OLLAMA_CLOUD_URL;
  config._OLLAMA_URL_RAW = envFirst('OLLAMA_URL') || config._OLLAMA_URL_RAW || config.OLLAMA_URL;
  if (config.OLLAMA_CLOUD_ENABLED && config.OLLAMA_CLOUD_URL) {
    config.OLLAMA_URL = config.OLLAMA_CLOUD_URL;
  } else {
    config.OLLAMA_URL = config._OLLAMA_URL_RAW;
  }
  config.GOOGLE_FREE_ENABLED = parseEnvFlag(process.env.GOOGLE_FREE_ENABLED, config.GOOGLE_FREE_ENABLED);
  config.OPENAI_ENABLED = parseEnvFlag(process.env.OPENAI_ENABLED, config.OPENAI_ENABLED !== false);
  config.CUSTOM_API_ENABLED = parseEnvFlag(process.env.CUSTOM_API_ENABLED, config.CUSTOM_API_ENABLED !== false);
}

/**
 * Read a grammar context file for the target language.
 */
function getGrammarContext(config) {
  if (!config.GRAMMAR_CHECK) return '';
  const lang = config.TARGET_LANG;
  const grammarDir = path.join(__dirname, 'grammar-contexts');
  try {
    const specificPath = path.join(grammarDir, `grammar_context_${lang}.txt`);
    if (fs.existsSync(specificPath)) return fs.readFileSync(specificPath, 'utf-8');
    const defaultPath = path.join(grammarDir, config.GRAMMAR_PROMPT_FILE);
    if (fs.existsSync(defaultPath)) return fs.readFileSync(defaultPath, 'utf-8');
  } catch (e) {
    console.warn(`[WARN] Fehler beim Lesen des Grammatik-Kontexts: ${e.message}`);
  }
  return '';
}

/**
 * Get the Gemini model name, stripping the 'models/' prefix if present.
 */
function getGeminiModelName(name) {
  if (!name) return 'auto';
  if (name.startsWith('models/')) return name.replace('models/', '');
  return name;
}

/**
 * Extract a human-readable error message from an axios error.
 */
function extractErrorMessage(e) {
  if (e.response && e.response.data && e.response.data.error) {
    return e.response.data.error.message || JSON.stringify(e.response.data.error);
  }
  return e.message || String(e);
}

module.exports = {
  LANG_CODES,
  BATCH_SIZE,
  MAX_PARALLEL_FILES,
  envFirst,
  buildConfig,
  resolveOllamaCloud,
  applyEnvToConfig,
  getGrammarContext,
  getGeminiModelName,
  extractErrorMessage,
};
