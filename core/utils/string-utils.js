// =============================================================================
// core/utils/string-utils.js — String helper utilities (UNIVERSAL EXPORT)
// Replaces the 4× duplicated HTML-escaping across ui-sse, ui-data, RimWorldPlugin
// and the 10+ `path.relative().replace(/\\/g, '/')` pattern. As of v0.26.0 it is
// the SINGLE SOURCE OF TRUTH for escHtml — both the Node consumers (via
// require()) and the browser consumers (via window.escHtml after <script>
// load) resolve to the same function body.
//
// Usage (Node):   const { escHtml } = require('../utils/string-utils');
// Usage (Browser):<script src="/utils/string-utils.js" defer></script>
//                 window.escHtml(value)          // same function
// =============================================================================

/* global window */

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

// =============================================================================
// UNIVERSAL EXPORT — single source of truth for BOTH Node (CommonJS) and
// browser (<script>) environments. Eliminates the previous SSOT duplication
// (one escHtml in string-utils.js + a near-identical copy in ui-sse.js).
//
// Node-Consumer (e.g. Translation/plugins/RimWorldPlugin.js):
//   const { escHtml, escXml, normalizePath } = require('../utils/string-utils');
//
// Browser-Consumer (e.g. GUI/public/modules/ui-sse.js, ui-data.js):
//   <script src="/utils/string-utils.js" defer></script>          ← MUST load first
//   <script src="/public/modules/ui-sse.js" defer></script>       ← uses window.escHtml
//   window.escHtml(value)                                         ← same function, identical output
//
// Frontend-window assignments keep the legacy `window.escHtml`/`window.escXml`
// contract alive so existing call-sites (ui-sse.js internal `var safe = escHtml(text)`
// inside syxhl() and _renderJsonTree()'s `function esc(s) { return escHtml(s, true); }`,
// plus ui-data.js's `escapeHtmlAttr(value) = escHtml(value).replace(...).replace(...)`)
// resolve to the canonical implementation via the global scope chain. No
// consumer code needs to change.
// =============================================================================

const SYX_STRING_UTILS_API = {
  escHtml,
  /** Convenience alias: escHtml(str, true) for XML contexts where quotes must be escaped */
  escXml: (str) => escHtml(str, true),
  normalizePath,
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SYX_STRING_UTILS_API;
}

if (typeof window !== 'undefined') {
  window.SYX_STRING_UTILS = SYX_STRING_UTILS_API;
  // Legacy contract — DOM idiom: explicit globals because browser modules do not
  // have a require() system and several existing call-sites resolve `escHtml` /
  // `escXml` through the global scope chain (var declarations on Window).
  window.escHtml = escHtml;
  window.escXml = (str) => escHtml(str, true);
}
