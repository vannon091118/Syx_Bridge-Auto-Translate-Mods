// =============================================================================
// string_utils_ssot.test.js — SSOT-Tripwire Tests
// Guards the escHtml/escXml Single-Source-of-Truth contract:
//   - canonical implementation lives ONLY in core/utils/string-utils.js
//   - the browser side consumes it via the universal UMD export (window.escHtml)
//   - no downstream module re-defines escHtml in its own scope
//   - the browser script-tag order loads string-utils BEFORE its consumers
//
// Background: This test exists because prior to v0.26.0 there were two
// escHtml definitions (one in core/utils/string-utils.js for Node code like
// RimWorldPlugin.js, one in core/GUI/public/modules/ui-sse.js for the
// browser-side syxhl()/_renderJsonTree() — a textbook SSOT violation).
// See AGENTS.md "Keine halben Sachen" + RULES.md U-6 ("Deduplizierung namentlich").
// =============================================================================

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const STRING_UTILS_PATH = path.join(ROOT, 'core', 'utils', 'string-utils.js');
const UI_SSE_PATH = path.join(ROOT, 'core', 'GUI', 'public', 'modules', 'ui-sse.js');
const UI_DATA_PATH = path.join(ROOT, 'core', 'GUI', 'public', 'modules', 'ui-data.js');
const INDEX_HTML_PATH = path.join(ROOT, 'core', 'GUI', 'public', 'index.html');

describe('SSOT — string-utils.js (Node + Browser Universal Export)', () => {

  // ──────────────────────────────────────────────────────────────────
  // Group A: Node-Consumer pathway (CommonJS require)
  // ──────────────────────────────────────────────────────────────────
  describe('Node require() — module.exports shape', () => {
    test('exports escHtml, escXml, normalizePath', () => {
      const su = require(path.join(ROOT, 'core', 'utils', 'string-utils'));
      expect(typeof su.escHtml).toBe('function');
      expect(typeof su.escXml).toBe('function');
      expect(typeof su.normalizePath).toBe('function');
    });

    test('escXml is the (str, true) alias of escHtml (XML contract)', () => {
      const { escHtml, escXml } = require(path.join(ROOT, 'core', 'utils', 'string-utils'));
      expect(escXml('hello "world" \'!\'')).toBe(escHtml('hello "world" \'!\'', true));
    });
  });

  // ──────────────────────────────────────────────────────────────────
  // Group B: Identity — given input matches expected escape output
  // ──────────────────────────────────────────────────────────────────
  describe('Escape identity — Node path', () => {
    const { escHtml, escXml } = require(path.join(ROOT, 'core', 'utils', 'string-utils'));

    test('plain string round-trips unchanged', () => {
      expect(escHtml('hello world')).toBe('hello world');
    });

    test('escapes & < >', () => {
      expect(escHtml('a & b < c > d')).toBe('a &amp; b &lt; c &gt; d');
    });

    test('without quotes flag leaves " and \' alone', () => {
      expect(escHtml('a "b" \'c\'')).toBe('a "b" \'c\'');
    });

    test('with quotes flag escapes " and \' as entities', () => {
      expect(escHtml('a "b" \'c\'', true)).toBe('a &quot;b&quot; &apos;c&apos;');
    });

    test('returns empty string for non-string inputs (fail-closed XSS-safe)', () => {
      // The canonical impl is fail-closed: any non-string input — number,
      // object, null, undefined — returns ''. This is the XSS-safe default;
      // explicit string coercion is the caller's responsibility (matches
      // Node pre-fix behaviour, replaces a near-identical browser-side copy
      // that previously coerced via String()). The Tripwire test below pins
      // this contract so future changes cannot silently regress to the
      // unsafe behaviour.
      expect(escHtml(42)).toBe('');
      expect(escHtml({})).toBe('');
      expect(escHtml([])).toBe('');
      expect(escHtml(true)).toBe('');
      expect(escHtml(null)).toBe('');
      expect(escHtml(undefined)).toBe('');
    });

    test('XSS attempt — standard mode escapes only < > & (tags inert, quotes raw by design)', () => {
      // escHtml(s, false) — the default — escapes ONLY < > &. This matches
      // the canonical pre-fix Node behaviour that also powers the XML-utility
      // (where XML/attribute escaping is opt-in via the quotes=true flag, or
      // its alias escXml). Quotes inside an inert body context cannot break
      // out of HTML-tag boundaries, so leaving them raw is safe; for attr-
      // value contexts callers must pass quotes=true (see next test).
      const xss = '<script>alert("xss")</script>';
      expect(escHtml(xss)).toBe('&lt;script&gt;alert("xss")&lt;/script&gt;');
    });

    test('XSS attempt — quotes=true fully neutralises attribute context', () => {
      // Same payload, this time with the quotes flag on — " and ' become
      // &quot; / &apos; which closes the XSS hole even for use inside
      // single/double-quoted attribute values (ui-data.js's escapeHtmlAttr
      // builds on this flag).
      const xss = '<script>alert("xss")</script>';
      expect(escHtml(xss, true)).toBe('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
    });

    test('normalizePath replaces backslashes with forward slashes', () => {
      expect(require(path.join(ROOT, 'core', 'utils', 'string-utils')).normalizePath('a\\b\\c\\file.txt'))
        .toBe('a/b/c/file.txt');
    });
  });

  // ──────────────────────────────────────────────────────────────────
  // Group C: SSOT at the source level — only ONE function escHtml exists
  // ──────────────────────────────────────────────────────────────────
  describe('SSOT at source level — tripwire guards', () => {
    let stringUtilsSrc;
    let uiSseSrc;

    beforeAll(() => {
      stringUtilsSrc = fs.readFileSync(STRING_UTILS_PATH, 'utf-8');
      uiSseSrc = fs.readFileSync(UI_SSE_PATH, 'utf-8');
    });

    test('string-utils.js defines exactly ONE escHtml (canonical)', () => {
      const matches = stringUtilsSrc.match(/function\s+escHtml\s*\(/g) || [];
      expect(matches).toHaveLength(1);
    });

    test('string-utils.js defines exactly ONE normalizePath', () => {
      const matches = stringUtilsSrc.match(/function\s+normalizePath\s*\(/g) || [];
      expect(matches).toHaveLength(1);
    });

    test('string-utils.js contains the universal-export wrapper (Node + window)', () => {
      // Must export via module.exports for Node consumers (RimWorldPlugin)
      expect(stringUtilsSrc).toMatch(/module\.exports\s*=/);
      // Must attach to window for browser consumers (ui-sse, ui-data)
      expect(stringUtilsSrc).toMatch(/window\.escHtml\s*=\s*escHtml/);
      expect(stringUtilsSrc).toMatch(/typeof\s+window\s*!==\s*['"]undefined['"]/);
      expect(stringUtilsSrc).toMatch(/typeof\s+module\s*!==\s*['"]undefined['"]/);
    });

    test('ui-sse.js no longer declares an inline escHtml — split eliminated', () => {
      expect(uiSseSrc).not.toMatch(/function\s+escHtml\s*\(/);
      expect(uiSseSrc).not.toMatch(/window\.escHtml\s*=\s*escHtml/);
    });

    test('ui-sse.js still uses escHtml through the global scope (no callsite churn)', () => {
      // The references inside syxhl() and _renderJsonTree() resolve through the
      // global scope chain (window.escHtml set by string-utils.js, loaded before).
      // We only assert NO new local override.
      expect(uiSseSrc).toMatch(/\bescHtml\s*\(/); // still calls it
      expect(uiSseSrc).not.toMatch(/var\s+escHtml\s*=/); // no shadow
    });

    test('ui-data.js still consumes window.escHtml (consumer path unchanged)', () => {
      const uiDataSrc = fs.readFileSync(UI_DATA_PATH, 'utf-8');
      // escapeHtmlAttr continues to call escHtml — chain still works.
      expect(uiDataSrc).toMatch(/function\s+escapeHtmlAttr\s*\(/);
      expect(uiDataSrc).toMatch(/return\s+escHtml\s*\([^)]*\)/);
    });
  });

  // ──────────────────────────────────────────────────────────────────
  // Group D: Browser script-load order — string-utils must precede consumers
  // ──────────────────────────────────────────────────────────────────
  describe('index.html — script-tag ordering', () => {
    let html;

    beforeAll(() => { html = fs.readFileSync(INDEX_HTML_PATH, 'utf-8'); });

    test('loads /utils/string-utils.js via <script defer>', () => {
      expect(html).toMatch(/<script\s+src=["']\/utils\/string-utils\.js["'][^>]*defer[^>]*><\/script>/);
    });

    test('loads string-utils.js BEFORE ui-sse.js (window.escHtml must be ready before syxhl() runs)', () => {
      const utilsIdx = html.search(/src=["']\/utils\/string-utils\.js["']/);
      const sseIdx = html.search(/src=["']\/public\/modules\/ui-sse\.js["']/);
      const dataIdx = html.search(/src=["']\/public\/modules\/ui-data\.js["']/);
      expect(utilsIdx).toBeGreaterThan(0);
      expect(sseIdx).toBeGreaterThan(utilsIdx);
      expect(dataIdx).toBeGreaterThan(utilsIdx);
    });

    test('all script tags that mount modules still use defer (preserve existing order contract)', () => {
      const scriptTagPattern = /<script\s+src=["'][^"']+["']\s*[^>]*>/g;
      const allTags = html.match(scriptTagPattern) || [];
      const externalTags = allTags.filter(t => !t.startsWith('<script src="https://')); // exclude font preconnects
      externalTags.forEach(tag => {
        expect(tag).toMatch(/\bdefer\b/);
      });
    });
  });
});
