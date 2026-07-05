// =============================================================================
// core/utils/fs-utils.js — Filesystem helper utilities
// Replaces the 100+ `fs.existsSync` + `fs.readFileSync` anti-pattern
// and 104+ empty `catch (e) {}` blocks across the codebase.
//
// Usage:
//   const { readFileIfExists, safeJsonParse, silentClose } = require('../utils/fs-utils');
// =============================================================================

const fs = require('fs');

/**
 * Reads a file if it exists, returns null otherwise.
 * Replaces: if (fs.existsSync(p)) { try { return fs.readFileSync(p, 'utf8'); } catch {} }
 *
 * @param {string} filePath - Path to the file
 * @param {string} [encoding='utf8'] - File encoding
 * @returns {string|null} File content or null if file doesn't exist / read error
 */
function readFileIfExists(filePath, encoding = 'utf8') {
  try {
    return fs.readFileSync(filePath, encoding);
  } catch (_) {
    return null;
  }
}

/**
 * Safely parses JSON, returns fallback on parse error.
 * Replaces: try { return JSON.parse(str); } catch (_) { return fallback; }
 *
 * @param {string} str - JSON string to parse
 * @param {*} [fallback=null] - Value to return on parse error
 * @returns {*} Parsed object or fallback
 */
function safeJsonParse(str, fallback = null) {
  if (!str || typeof str !== 'string') return fallback;
  try {
    return JSON.parse(str);
  } catch (_) {
    return fallback;
  }
}

/**
 * Calls fn() and silently catches any error.
 * Use for cleanup operations where errors don't matter (stream.close, disconnect, etc.)
 * Replaces: try { stream.destroy(); } catch (e) {}
 * Alias: silentClose — same function, legacy-friendly name
 *
 * @param {Function} fn - Function to call (may throw)
 * @param {Function} [onError] - Optional error callback (default: silent)
 */
function safeCall(fn, onError) {
  try {
    fn();
  } catch (e) {
    if (typeof onError === 'function') onError(e);
  }
}

/**
 * Calls an async function and silently catches any error.
 *
 * @param {Function} fn - Async function to call
 * @param {Function} [onError] - Optional error callback
 * @returns {Promise<void>}
 */
async function safeCallAsync(fn, onError) {
  try {
    await fn();
  } catch (e) {
    if (typeof onError === 'function') onError(e);
  }
}

// Legacy aliases for codebase migration
const silentClose = safeCall;
const silentCloseAsync = safeCallAsync;

module.exports = {
  readFileIfExists,
  safeJsonParse,
  silentClose,
  silentCloseAsync,
};
