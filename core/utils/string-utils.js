// =============================================================================
// core/utils/string-utils.js — String helper utilities
// Replaces the 4× duplicated HTML-escaping across ui-sse, ui-data, RimWorldPlugin
// and the 10+ `path.relative().replace(/\\/g, '/')` pattern.
//
// Usage:
//   const { escHtml, normalizePath } = require('../utils/string-utils');
// =============================================================================

/**
 * Escapes HTML special characters to prevent XSS / display issues.
 * Replaces: .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
 *
 * @param {string} str - Input string
 * @param {boolean} [quotes=false] - Also escape double and single quotes
 * @returns {string} HTML-escaped string
 */
function escHtml(str, quotes = false) {
  if (typeof str !== 'string') return '';
  let result = str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  if (quotes) {
    result = result
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
  return result;
}

/**
 * Normalizes a file path to use forward slashes.
 * Replaces: path.relative(a, b).replace(/\\/g, '/')
 *
 * @param {string} filePath - File path (can contain backslashes)
 * @returns {string} Normalized path with forward slashes
 */
function normalizePath(filePath) {
  if (typeof filePath !== 'string') return '';
  return filePath.replace(/\\/g, '/');
}

module.exports = {
  escHtml,
  /** Convenience alias: escHtml(str, true) for XML contexts where quotes must be escaped */
  escXml: (str) => escHtml(str, true),
  normalizePath,
};
