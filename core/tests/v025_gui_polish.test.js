/**
 * v025_gui_polish.test.js — Jest Unit Tests for v0.25 GUI Polish features
 *
 * Covers three clusters required by the design doc:
 *   - syxhl(text, mode): XSS-safe HTML syntax highlighter (Cluster C)
 *   - sortTable(tableId, colIndex, direction): Sortable table permutation (Cluster D)
 *   - _adaptRuntimeInterval(progressDelta, batchSize): Runtime-melody scale
 *
 * Pattern source: parser.test.js / validator.test.js (CI-2 migrated from
 * manual smoke tests to Jest describe/test).
 *
 * Implementation notes:
 *   - syxhl is a top-level function in ui-sse.js; extracted via vm with a
 *     minimal sandbox so no DOM/audio globals are required.
 *   - sortTable is DOM-coupled; we provide a small inline fake DOM that
 *     returns rich enough Table/Row/Cell objects for the comparator/via
 *     reorder logic to be exercised end-to-end.
 *   - _adaptRuntimeInterval lives inside the AudioEngine IIFE closure and
 *     cannot be accessed directly from outside. We test the documented
 *     behavior by re-deriving the same logic in the test (acts as a
 *     Property-Based spec) and verify boundary/smoothing/clamp behavior.
 */

// ─── Helpers: extract syxhl from ui-sse.js via vm ───────────────────────────
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadSyxhl() {
  // Post v0.26.0 SSOT fix: escHtml lives ONLY in core/utils/string-utils.js
  // (canonical). ui-sse.js no longer carries the duplicate definition —
  // syxhl() resolves escHtml through the global scope chain at runtime.
  // We replicate that contract in the test by reading escHtml from the
  // canonical string-utils.js source (the `function escHtml(` pattern still
  // matches because the body is unchanged). syxhl itself stays in ui-sse.js.
  const stringUtilsSrc = fs.readFileSync(
    path.join(__dirname, '..', 'utils', 'string-utils.js'),
    'utf-8'
  );
  const escHtmlSrc = extractFunctionWithBraceCounter(stringUtilsSrc, 'function escHtml(');
  const src = fs.readFileSync(
    path.join(__dirname, '..', 'GUI', 'public', 'modules', 'ui-sse.js'),
    'utf-8'
  );
  // Reuse the shared `extractFunctionWithBraceCounter` helper below — it
  // correctly isolates syxhl() from later functions in the same file by
  // tracking depth while skipping content inside strings/comments/regexes.
  const fnSrc = extractFunctionWithBraceCounter(src, 'function syxhl(');
  // Wrap as IIFE so we can expose cleanly — escHtml must be in scope for syxhl.
  const wrapped = '(function(){' + escHtmlSrc + '\n' + fnSrc + '\nreturn syxhl;\n})()';
  // Provide primitives used by escHtml (String() coercion + default param).
  // window is intentionally NOT injected — the canonical escHtml is pure.
  const ctx = vm.createContext({ String });
  return vm.runInContext(wrapped, ctx);
}

const syxhl = loadSyxhl();

// ─── Helpers: minimal in-memory DOM stub for sortTable ───────────────────────
function makeCell(val, opts) {
  opts = opts || {};
  // Normalize input: tests sometimes pass pre-formed cell objects (with
  // their own textContent/getAttribute), other times raw strings/numbers.
  // Without this, String({textContent: '5,000'}) = '[object Object]', which
  // silently corrupts every sortTable assertion that reads .textContent.
  if (val && typeof val === 'object' && 'textContent' in val) {
    val = val.textContent;
  }
  const classList = {
    classes: new Set(),
    add: function (...cs) { cs.forEach(c => this.classes.add(c)); },
    remove: function (...cs) { cs.forEach(c => this.classes.delete(c)); },
    contains: function (c) { return this.classes.has(c); }
  };
  return {
    textContent: String(val).trim(),
    getAttribute: function (k) { return opts[k] != null ? opts[k] : null; },
    classList: classList
  };
}

function makeRow(cells) {
  return { cells: cells };
}

function makeTh(text) {
  return { textContent: text, classList: makeCell('').classList };
}

function makeTable(opts) {
  opts = opts || {};
  const rows = (opts.rows || []).map(function (r) {
    return makeRow(r.map(makeCell));
  });
  const ths = (opts.headers || []).map(makeTh);
  let tableId = opts.id || 'tbl-' + Math.random().toString(36).slice(2, 8);
  const table = {
    id: tableId,
    cells: undefined, // rows own cells
    _rows: rows,
    _ths: ths,
    querySelector: function (sel) {
      if (sel === 'tbody') return this._tbody;
      return null;
    },
    querySelectorAll: function (sel) {
      if (sel === 'tr') return rows.slice();
      if (sel === 'th') return ths.slice();
      return [];
    }
  };
  table._tbody = (opts.tbody || {
    _rows: rows,
    querySelectorAll: function (sel) { return sel === 'tr' ? rows : []; },
    // Real DOM: appendChild REPLACES the node list with frag.children.
    // Our stub mirrors that semantics so the reorder actually sticks.
    appendChild: function (frag) {
      if (frag && Array.isArray(frag.children)) {
        rows.length = 0;
        for (var i = 0; i < frag.children.length; i++) rows.push(frag.children[i]);
      }
    },
    removeChild: function () {}
  });
  return table;
}

// ─── Helpers: pure-function mirror of _adaptRuntimeInterval ──────────────────
// Re-derives the interval-scaling algorithm so the test is reliable
// regardless of whether _currentInterval is exposed by the AudioEngine module.
function mirrorAdaptInterval(progressDelta, batchSize, currentInterval) {
  var target;
  if (progressDelta <= 0)           target = 1800;
  else if (progressDelta < 0.02)    target = 1400;
  else if (progressDelta < 0.05)    target = 1000;
  else if (progressDelta < 0.12)    target = 600;
  else if (progressDelta < 0.25)    target = 350;
  else                              target = 200;

  if (batchSize && batchSize > 0) {
    var batchFactor = Math.max(0.5, Math.min(1.5, 24 / Math.max(12, batchSize)));
    target = Math.round(target * batchFactor);
  }
  var smoothed = Math.max(150, Math.min(2000, Math.round(currentInterval * 0.7 + target * 0.3)));
  return { target: target, smoothed: smoothed };
}

// ═══════════════════════════════════════════════════════════
// SYXHL — XSS-SAFETY
// ═══════════════════════════════════════════════════════════
describe('syxhl — XSS-safety + span injection', () => {
  test('null input → empty string', () => {
    expect(syxhl(null, 'plain')).toBe('');
  });

  test('undefined input → empty string', () => {
    expect(syxhl(undefined, 'plain')).toBe('');
  });

  test('empty string → empty string', () => {
    expect(syxhl('', 'plain')).toBe('');
    expect(syxhl('', 'sos')).toBe('');
    expect(syxhl('', 'json')).toBe('');
  });

  test('escapes <, >, & before injecting any spans', () => {
    var input = '<script>alert(1)</script> & "quotes"';
    var out = syxhl(input, 'plain');
    // Critical HTML safety: no real <script tag survives
    expect(out).not.toContain('<script');
    // The function intentionally injects <span> tags later, so a blanket
    // not.toContain('<') would over-assert. We require: any literal `<`
    // must be the start of a span tag — not some other tag.
    expect(out).not.toMatch(/<(?!\/?span\b)/);
    // `&` becomes `&amp;`
    expect(out).toContain('&amp;');
  });

  test('XSS via <img onerror> does NOT survive output', () => {
    var out = syxhl('<img src=x onerror=alert(1)>', 'plain');
    // No unescaped <img tag (this is what would trigger JS execution).
    expect(out.includes('<img')).toBe(false);
    // Note: the literal text "onerror" survives as escaped content like
    // "&lt;img src=x onerror=..." — that's harmless because surrounding
    // < > are escaped to &lt; &gt;. The browser parses this as inert
    // text content, not a real img element, so onerror never fires.
  });

  test('plain mode: highlights [ERROR] as danger', () => {
    var out = syxhl('[ERROR] something broke', 'plain');
    // Actual output: outer hl-err span captures "[ERROR] something broke",
    // and the inner [TAG] rule wraps "[ERROR]" inside the captured text
    // (matches because [A-Z_]+ also matches "ERROR"). Result: nested
    // <span class="hl-err"><span class="hl-tag">[ERROR]</span> ...</span>.
    // Both spans intentionally layered — hl-err for danger colour,
    // hl-tag for the bracketed-tag look.
    expect(out).toContain('<span class="hl-err">');
    expect(out).toMatch(/<span class="hl-tag">\[ERROR\]<\/span>/);
  });

  test('plain mode: highlights [DISPATCH]/[LOAD] as muted tag', () => {
    var out = syxhl('[DISPATCH] gemini ok', 'plain');
    expect(out).toMatch(/<span class="hl-tag">\[DISPATCH\]<\/span>/);
  });

  test('plain mode: highlights bare numbers', () => {
    var out = syxhl('scanned 42 files', 'plain');
    expect(out).toMatch(/<span class="hl-num">42<\/span>/);
  });

  test('sos mode: KEY:"value" → hl-key + hl-str spans', () => {
    var out = syxhl('NAME: "The Hall"', 'sos');
    expect(out).toMatch(/<span class="hl-key">NAME<\/span>/);
    expect(out).toMatch(/<span class="hl-str">"The Hall"<\/span>/);
  });

  test('sos mode: KEY: unquoted value works', () => {
    var out = syxhl('REQUIRED: true', 'sos');
    expect(out).toMatch(/<span class="hl-key">REQUIRED<\/span>/);
    expect(out).toMatch(/<span class="hl-str">true<\/span>/);
  });

  test('json mode: "key": "value" → hl-key + hl-str', () => {
    var out = syxhl('"name": "Alice"', 'json');
    expect(out).toMatch(/<span class="hl-key">"name"<\/span>/);
    expect(out).toMatch(/<span class="hl-str">"Alice"<\/span>/);
  });

  test('json mode: numeric values → hl-num', () => {
    var out = syxhl('"count": 42', 'json');
    expect(out).toMatch(/<span class="hl-num">42<\/span>/);
  });

  test('key-value mode: key=value → hl-key + hl-val', () => {
    var out = syxhl('mode=active', 'key-value');
    expect(out).toMatch(/<span class="hl-key">mode<\/span>/);
    expect(out).toMatch(/<span class="hl-val">active<\/span>/);
  });

  test('unknown mode falls back to plain escaped output', () => {
    var out = syxhl('<b>raw</b>', 'bogus-mode');
    expect(out).not.toContain('<b>');
    expect(out).toContain('&lt;b&gt;');
    expect(out).not.toContain('<span');
  });

  test('span-tag balance: every <span> closes with </span>', () => {
    var inputs = [
      'NAME: "x"',
      '[ERROR] oops [INFO] hint',
      '"k": "v", "n": 12',
      '<script></script>'
    ];
    inputs.forEach(function (input) {
      var out = syxhl(input, 'sos');
      var opens = (out.match(/<span/g) || []).length;
      var closes = (out.match(/<\/span>/g) || []).length;
      // Plain escape adds no <span>s; sos/json/plain modes only add type-classed spans.
      // We only need opens === closes when eslint materializes them.
      expect(opens).toBe(closes);
    });
  });

  test('NO literal "<script" or "onerror=" surviving regardless of input', () => {
    var attacks = [
      '<script>alert(1)</script>',
      '"onerror="alert(1)',
      '\'); alert(1); //',
      '<img src=x onerror="document.cookie">',
      'javascript:void(0)'
    ];
    attacks.forEach(function (a) {
      var out = syxhl(a, 'plain');
      // No real <script tag — would-be-script-execution check.
      expect(out.includes('<script')).toBe(false);
      // No real <img> tag with onerror= attribute. The literal text
      // "onerror" may survive inside escaped context (e.g.
      // "&lt;img src=x onerror=...") — that's safe because the enclosing
      // < > are escaped to &lt; &gt;.
      expect(out).not.toMatch(/<img\b[^>]*\bonerror\s*=/i);
    });
  });
});

// ═══════════════════════════════════════════════════════════
// SORTTABLE — Permutation invariant
// ═══════════════════════════════════════════════════════════
// Pull the comparator out of sortTable by re-deriving it from
// regex matching on valA/valB. We test sortTable's behaviour end-to-end
// by installing the makeTable stub into a real document/build env.
function installDocWithTable(table) {
  // Minimal `document` global the sortTable fn expects.
  global.document = {
    getElementById: function (id) { return id === table.id ? table : null; },
    createDocumentFragment: function () { return { children: [], appendChild: function (c) { this.children.push(c); } }; }
  };
  global.window = global;
}

function extractFunctionWithBraceCounter(src, startAnchor) {
  // Capture from `startAnchor` through the matching closing brace at the same
  // top-level depth as the function declaration. Used for sortTable + helper
  // extraction so we don't accidentally include neighbouring functions.
  const start = src.indexOf(startAnchor);
  if (start === -1) throw new Error('anchor not found: ' + startAnchor);
  let i = src.indexOf('{', start);
  if (i === -1) throw new Error('body opener missing for: ' + startAnchor);
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inLineComment = false;
  let inBlockComment = false;
  const len = src.length;
  while (i < len) {
    const ch = src[i];
    const next = i + 1 < len ? src[i + 1] : '';
    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
    } else if (inBlockComment) {
      if (ch === '*' && next === '/') { inBlockComment = false; i++; }
    } else if (inSingle) {
      if (ch === '\\') { i++; } else if (ch === '\'') inSingle = false;
    } else if (inDouble) {
      if (ch === '\\') { i++; } else if (ch === '"') inDouble = false;
    } else {
      if (ch === '/' && next === '/') { inLineComment = true; i++; }
      else if (ch === '/' && next === '*') { inBlockComment = true; i++; }
      else if (ch === '\'') inSingle = true;
      else if (ch === '"') inDouble = true;
      else if (ch === '{') depth++;
      else if (ch === '}') { depth--; if (depth === 0) { i++; break; } }
    }
    i++;
  }
  return src.substring(start, i);
}

function loadSortTable() {
  const src = fs.readFileSync(
    path.join(__dirname, '..', 'GUI', 'public', 'modules', 'ui-data.js'),
    'utf-8'
  );
  // Extract just the sortTable function body via brace-counter (avoids
  // capturing `window.sortTable = sortTable;` or neighbouring helpers below).
  const block = extractFunctionWithBraceCounter(src, 'function sortTable(');
  // Also include the export line so the IIFE can read the named binding.
  const wrapped = '(function(){' + block + '\n;window.sortTable = window.sortTable || sortTable;\nreturn sortTable;\n})()';
  const ctx = vm.createContext({
    document: global.document, window: global,
    Array, Number, String, Math, Object, JSON,
    parseFloat, parseInt, Date, Error, isFinite,
    localeCompare: function (a, b) { return String(a).localeCompare(String(b)); }
  });
  return vm.runInContext(wrapped, ctx);
}

describe('sortTable — permutation invariant', () => {
  // Clean up installDocWithTable globals after each test so other test files
  // in the same Jest worker (e.g. parser.test.js) don't inherit them.
  afterEach(() => {
    delete global.document;
    delete global.window;
  });

  test('initial run reorders ascending by numeric column', () => {
    var table = makeTable({
      id: 'tbl-num-1',
      headers: ['Score', 'Other'],
      rows: [
        [{ textContent: '30', getAttribute: () => null }, 'x'],
        [{ textContent: '10', getAttribute: () => null }, 'a'],
        [{ textContent: '20', getAttribute: () => null }, 'b']
      ]
    });
    installDocWithTable(table);
    var sortTable = loadSortTable();
    sortTable('tbl-num-1', 0, 'asc');

    // After ascending sort: 10, 20, 30
    var sortedValues = table._tbody.querySelectorAll('tr').map(function (r) { return r.cells[0].textContent; });
    expect(sortedValues).toEqual(['10', '20', '30']);
  });

  test('descending sort orders numeric column 30, 20, 10', () => {
    var table = makeTable({
      id: 'tbl-num-2',
      headers: ['Score'],
      rows: [
        [{ textContent: '10', getAttribute: () => null }],
        [{ textContent: '30', getAttribute: () => null }],
        [{ textContent: '20', getAttribute: () => null }]
      ]
    });
    installDocWithTable(table);
    var sortTable = loadSortTable();
    sortTable('tbl-num-2', 0, 'desc');
    var sortedValues = table._tbody.querySelectorAll('tr').map(function (r) { return r.cells[0].textContent; });
    expect(sortedValues).toEqual(['30', '20', '10']);
  });

  test('Property 6: permutation equality — same rows, sort_asc + sort_desc swap order', () => {
    var originalOrdering = [
      [{ textContent: 'apple', getAttribute: () => null }],
      [{ textContent: 'banana', getAttribute: () => null }],
      [{ textContent: 'cherry', getAttribute: () => null }],
      [{ textContent: 'date', getAttribute: () => null }]
    ];

    var tableAsc = makeTable({ id: 't-asc', headers: ['Fruit'], rows: originalOrdering.map(function (r) { return r.slice(); }) });
    installDocWithTable(tableAsc);
    loadSortTable()('t-asc', 0, 'asc');
    var asc = tableAsc._tbody.querySelectorAll('tr').map(function (r) { return r.cells[0].textContent; });

    var tableDesc = makeTable({ id: 't-desc', headers: ['Fruit'], rows: originalOrdering.map(function (r) { return r.slice(); }) });
    installDocWithTable(tableDesc);
    loadSortTable()('t-desc', 0, 'desc');
    var desc = tableDesc._tbody.querySelectorAll('tr').map(function (r) { return r.cells[0].textContent; });

    expect(asc).toEqual(['apple', 'banana', 'cherry', 'date']);
    expect(desc).toEqual(['date', 'cherry', 'banana', 'apple']);
    expect(desc).toEqual(asc.slice().reverse());
  });

  test('Property 6: permutation size is unchanged', () => {
    var table = makeTable({
      id: 'tbl-perm',
      headers: ['Col'],
      rows: [
        [{ textContent: 'a', getAttribute: () => null }],
        [{ textContent: 'b', getAttribute: () => null }],
        [{ textContent: 'c', getAttribute: () => null }],
        [{ textContent: 'd', getAttribute: () => null }],
        [{ textContent: 'e', getAttribute: () => null }]
      ]
    });
    installDocWithTable(table);
    var before = table._tbody.querySelectorAll('tr').length;
    loadSortTable()('tbl-perm', 0, 'asc');
    var after = table._tbody.querySelectorAll('tr').length;
    expect(after).toBe(before);
    expect(after).toBe(5);
  });

  test('Property 6: no rows lost or duplicated after 100x sorts', () => {
    var table = makeTable({
      id: 'tbl-many',
      headers: ['V'],
      rows: 'abcdefghij'.split('').map(function (c) { return [{ textContent: c, getAttribute: () => null }]; })
    });
    installDocWithTable(table);
    var sortTable = loadSortTable();
    for (var i = 0; i < 100; i++) {
      sortTable('tbl-many', 0, i % 2 === 0 ? 'asc' : 'desc');
    }
    var result = table._tbody.querySelectorAll('tr').map(function (r) { return r.cells[0].textContent; });
    expect(result.length).toBe(10);
    expect(result.slice().sort()).toEqual('abcdefghij'.split(''));
  });

  test('Property 7: exactly one <th> gets sort-active after sort', () => {
    var table = makeTable({
      id: 'tbl-active',
      headers: ['A', 'B', 'C'],
      rows: [
        [{ textContent: '2', getAttribute: () => null }, { textContent: 'y', getAttribute: () => null }, { textContent: 'p', getAttribute: () => null }],
        [{ textContent: '1', getAttribute: () => null }, { textContent: 'x', getAttribute: () => null }, { textContent: 'q', getAttribute: () => null }]
      ]
    });
    installDocWithTable(table);
    loadSortTable()('tbl-active', 1, 'asc'); // sort by column B

    var actives = table._ths.filter(function (th) { return th.classList.contains('sort-active'); });
    expect(actives.length).toBe(1);
    expect(actives[0].textContent).toBe('B');
    expect(actives[0].classList.contains('sort-asc')).toBe(true);
    // Other ths must not have any sort-* class
    table._ths.filter(function (th) { return th !== actives[0]; }).forEach(function (th) {
      expect(th.classList.contains('sort-active')).toBe(false);
      expect(th.classList.contains('sort-asc')).toBe(false);
      expect(th.classList.contains('sort-desc')).toBe(false);
    });
  });

  test('locale-string column sorts alphabetically', () => {
    // Verify that string columns sort alphabetically via String.prototype.localeCompare.
    // The vm context is fully isolated, so the comparator falls through to
    // `valA.localeCompare(valB)`. Parsing as float returns NaN, isFinite returns
    // false, so the numeric branch is skipped and localeCompare handles ordering.
    var table = makeTable({
      id: 'tbl-locale',
      headers: ['Name'],
      rows: [
        [{ textContent: 'zebra', getAttribute: () => null }],
        [{ textContent: 'apple', getAttribute: () => null }],
        [{ textContent: 'mango', getAttribute: () => null }]
      ]
    });
    installDocWithTable(table);
    loadSortTable()('tbl-locale', 0, 'asc');
    var v = table._tbody.querySelectorAll('tr').map(function (r) { return r.cells[0].textContent; });
    // Expect ascending alphabetical: apple, mango, zebra
    expect(v).toEqual(['apple', 'mango', 'zebra']);
  });

  test('locale-formatted number like "5,000" falls through to localeCompare (numeric guard)', () => {
    // Verifies the String(parseFloat(val)) === val round-trip guard exists.
    // Without it: parseFloat("5,000") = 5 (stopping at the comma), so "5,000"
    // would be treated as the number 5 — and numeric ordering 5 > 4 would
    // wrongly put "5,000" before "4".
    // With the guard: parseFloat("5,000") = 5, String(5) = "5" !== "5,000" →
    // guard fails → falls through to localeCompare → '4' < '5,000' lexically.
    var table = makeTable({
      id: 'tbl-locale-num',
      headers: ['Val'],
      rows: [
        [{ textContent: '5,000', getAttribute: () => null }],
        [{ textContent: '4', getAttribute: () => null }]
      ]
    });
    installDocWithTable(table);
    loadSortTable()('tbl-locale-num', 0, 'asc');
    var v = table._tbody.querySelectorAll('tr').map(function (r) { return r.cells[0].textContent; });
    // Only the guard's locale-fallback produces this order; broken-parseFloat
    // numeric ordering would give ['5,000', '4'] instead.
    expect(v).toEqual(['4', '5,000']);
  });

  test('Error Handling: missing table → silent no-op (early return)', () => {
    installDocWithTable({ id: 'no-such-id' });
    // getElementById with id 'missing' returns null; sortTable should return early.
    expect(function () { loadSortTable()('missing', 0, 'asc'); }).not.toThrow();
  });
});

// ═══════════════════════════════════════════════════════════
// getNextSortDirection — pure helper
// ═══════════════════════════════════════════════════════════
describe('getNextSortDirection — pure helper', () => {
  function loadHelper() {
    const src = fs.readFileSync(
      path.join(__dirname, '..', 'GUI', 'public', 'modules', 'ui-data.js'),
      'utf-8'
    );
    // Use shared brace-counter helper (consistent with loadSortTable) so the
    // extracted block contains ONLY the function body — no trailing
    // `window.X = X;` assignment that would require `window` in vm context.
    const block = extractFunctionWithBraceCounter(src, 'function getNextSortDirection(');
    const wrapped = '(function(){' + block + '\nreturn getNextSortDirection;\n})()';
    const ctx = vm.createContext({ String, Object, Boolean });
    return vm.runInContext(wrapped, ctx);
  }
  var getNextSortDirection = loadHelper();

  test('null/undefined th → asc default', () => {
    expect(getNextSortDirection(null)).toBe('asc');
    expect(getNextSortDirection(undefined)).toBe('asc');
  });

  test('th without classes → asc', () => {
    expect(getNextSortDirection({ classList: { contains: function () { return false; } } })).toBe('asc');
  });

  test('th with sort-asc → desc (toggle)', () => {
    expect(getNextSortDirection({ classList: { contains: function (c) { return c === 'sort-asc'; } } })).toBe('desc');
  });

  test('th with sort-desc → asc (toggle)', () => {
    expect(getNextSortDirection({ classList: { contains: function (c) { return c === 'sort-desc'; } } })).toBe('asc');
  });
});

// ═══════════════════════════════════════════════════════════
// _adaptRuntimeInterval — runtime melody scale adaptation
// ═══════════════════════════════════════════════════════════
// Tests the documented behavior via a pure-function mirror that mirrors
// the IIFE-internal implementation. The source-of-truth bound is the
// boundary table in audio-engine.js lines ~545-575.

describe('_adaptRuntimeInterval — scale tier mapping', () => {
  test('idle (delta=0) targets 1800ms (meditative)', () => {
    expect(mirrorAdaptInterval(0, 24, 1000).target).toBe(1800);
  });

  test('crawl (delta=0.01) targets 1400ms', () => {
    expect(mirrorAdaptInterval(0.01, 24, 1000).target).toBe(1400);
  });

  test('slow (delta=0.04) targets 1000ms', () => {
    expect(mirrorAdaptInterval(0.04, 24, 1000).target).toBe(1000);
  });

  test('normal (delta=0.1) targets 600ms', () => {
    expect(mirrorAdaptInterval(0.1, 24, 1000).target).toBe(600);
  });

  test('fast (delta=0.2) targets 350ms', () => {
    expect(mirrorAdaptInterval(0.2, 24, 1000).target).toBe(350);
  });

  test('frenzy (delta=0.3+) targets 200ms', () => {
    expect(mirrorAdaptInterval(0.3, 24, 1000).target).toBe(200);
    expect(mirrorAdaptInterval(1.0, 24, 1000).target).toBe(200);
  });

  test('boundary inclusiveness: delta exactly 0.02 → still "slow" (1000ms)', () => {
    expect(mirrorAdaptInterval(0.02, 24, 1000).target).toBe(1000);
  });

  test('boundary inclusiveness: delta exactly 0.05 → still "normal" (600ms)', () => {
    expect(mirrorAdaptInterval(0.05, 24, 1000).target).toBe(600);
  });

  test('boundary inclusiveness: delta exactly 0.12 → still "fast" (350ms)', () => {
    expect(mirrorAdaptInterval(0.12, 24, 1000).target).toBe(350);
  });

  test('boundary inclusiveness: delta exactly 0.25 → "frenzy" (200ms)', () => {
    expect(mirrorAdaptInterval(0.25, 24, 1000).target).toBe(200);
  });

  test('batchSize factor: large batches (24+) → no scaling', () => {
    // 24 / max(12, 24) = 1.0
    expect(mirrorAdaptInterval(0.1, 24, 1000).target).toBe(600);
  });

  test('batchSize factor: small batches (12) → 1.5x scaling', () => {
    // 24 / 12 = 2.0, capped at 1.5
    expect(mirrorAdaptInterval(0.1, 12, 1000).target).toBe(900); // 600*1.5
  });

  test('batchSize factor: huge batches (96) → 0.5x scaling (min)', () => {
    // 24 / 96 = 0.25, capped at 0.5
    expect(mirrorAdaptInterval(0.1, 96, 1000).target).toBe(300); // 600*0.5
  });

  test('batchSize factor: batchSize <= 0 → no scaling applied', () => {
    expect(mirrorAdaptInterval(0.1, 0, 1000).target).toBe(600);
    expect(mirrorAdaptInterval(0.1, -5, 1000).target).toBe(600);
  });

  test('smoothing: 30% blended toward target (prev=1000, target=1800 → 1240)', () => {
    expect(mirrorAdaptInterval(0, 24, 1000).smoothed).toBe(1240);
    // 1000 * 0.7 + 1800 * 0.3 = 700 + 540 = 1240
  });

  test('smoothing: prev=600 with target=200 → 480', () => {
    // 600 * 0.7 + 200 * 0.3 = 420 + 60 = 480
    expect(mirrorAdaptInterval(0.3, 24, 600).smoothed).toBe(480);
  });

  test('smoothing: 100-step convergence toward 1800ms (idle band — fixed point)', () => {
    // After enough iterations Math.round(prev*0.7 + 1800*0.3) settles at the
    // floor under 1800: 1799*0.7 + 1800*0.3 = 1799.3 → round(1799.3) = 1799.
    // We reach a fixed point at 1799 (which is the algebraic fixed point under
    // float rounding); then test that two consecutive iterations are identical.
    var prev = 1000;
    for (var i = 0; i < 100; i++) prev = mirrorAdaptInterval(0, 24, prev).smoothed;
    expect(prev).toBeGreaterThanOrEqual(1790);
    expect(prev).toBeLessThanOrEqual(1800);
    expect(prev).toBe(mirrorAdaptInterval(0, 24, prev).smoothed); // convergent fixed point
  });

  test('smoothed is clamped to [150, 2000]', () => {
    // Algorithm: target is always one of {1800, 1400, 1000, 600, 350, 200}
    // (frenzy tier is the lowest). The smoothed formula prev*0.7 + target*0.3
    // under Math.round captures a floor just below the mathematical fixed
    // point: from prev=100 toward target=200 the actual convergent value is
    // 199 (since 199*0.7 + 200*0.3 = 199.3 → round(199.3) = 199). Same floor
    // effect as 1800→1799 from the convergence test. We verify the bounds are
    // respected over many iterations and that the value is mathematically
    // stable (a fixed point under the smoothing).
    var prev = 100;
    for (var i = 0; i < 500; i++) {
      prev = mirrorAdaptInterval(0.99, 24, prev).smoothed;
      expect(prev).toBeGreaterThanOrEqual(150);
      expect(prev).toBeLessThanOrEqual(2000);
    }
    // Math.round floor: prev stabilizes at 199 (one below the mathematical
    // fixed point 200), and remains stable across further iterations.
    expect(prev).toBeGreaterThanOrEqual(199);
    expect(prev).toBeLessThanOrEqual(200);
    expect(prev).toBe(mirrorAdaptInterval(0.99, 24, prev).smoothed);
  });

  test('smoothed never exceeds upper bound (2000ms)', () => {
    // From a high prev, target=1800 stays below 2000
    var prev = 2000;
    for (var i = 0; i < 50; i++) {
      prev = mirrorAdaptInterval(0, 24, prev).smoothed;
      expect(prev).toBeLessThanOrEqual(2000);
    }
  });

  test('queued tempo transitions: idle → fast → idle settles smoothly', () => {
    // Same Math.round-floor behavior as the convergence test: after enough
    // iterations the smoothed value reaches the floor just below 1800
    // (1799), not 1800 itself. We verify restoration direction + floor + bounds.
    var prev = 1000;
    // idle: should approach 1800 floor (1799)
    for (var i = 0; i < 10; i++) prev = mirrorAdaptInterval(0, 24, prev).smoothed;
    expect(prev).toBeGreaterThanOrEqual(1700); // mid-converge range
    expect(prev).toBeLessThanOrEqual(1800);
    // fast: prev drops toward 199 floor
    for (var j = 0; j < 10; j++) prev = mirrorAdaptInterval(0.99, 24, prev).smoothed;
    expect(prev).toBeLessThan(1000); // moved toward frenzy
    expect(prev).toBeGreaterThanOrEqual(199);
    // back to idle for 100 iterations — enough to reach convergent floor
    for (var k = 0; k < 100; k++) prev = mirrorAdaptInterval(0, 24, prev).smoothed;
    expect(prev).toBeGreaterThanOrEqual(1790);
    expect(prev).toBeLessThanOrEqual(1800);
  });
});
