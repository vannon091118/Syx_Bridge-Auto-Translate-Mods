/**
 * parser.js – Format-independent text extraction layer.
 *
 * Part of the v0.20 Parser Phase. Provides a unified interface for parsing
 * game/mod file formats and extracting translatable strings.
 *
 * Default formats:
 *   - "sos"  : Songs of Syx .txt KEY: "value" format (delegates to extractor.js)
 *   - "raw"  : Plain text, one entry per line
 *   - "json" : JSON flat key-value objects
 *
 * Extensible via registerFormat() for future games (Rimworld XML, etc.).
 */

const { extractStrings, classifyString, getHash, unescapeTextValue, stripWatermarks } = require('./extractor');

// ── Format Registry ────────────────────────────────────────────────────────

const parsers = Object.create(null);

/**
 * Register a custom format parser.
 * @param {string} name Unique format identifier
 * @param {function(string, object):Array} fn Parser function receiving
 *   (content, options) and returning an array of extracted entries.
 */
function registerFormat(name, fn) {
  if (typeof name !== 'string' || !name) throw new Error('parser: format name required');
  if (typeof fn !== 'function') throw new Error('parser: parser function required');
  parsers[name] = fn;
}

// ── Built-in Parsers ───────────────────────────────────────────────────────

/**
 * Songs of Syx parser: KEY: "value" format with escaped quotes.
 * Delegates to extractor.js for full extraction logic.
 */
registerFormat('sos', function parseSos(content, options) {
  const keepAll = !!(options && options.keepAll);
  const entries = extractStrings(content);
  // extractStrings now includes full, index, key — all needed for
  // both translation extraction and positional write-back.
  if (keepAll) return entries;
  // Filter out non-translatable entries (INTERNAL_ID, URLs, etc.)
  return entries.filter(e =>
    e.type !== 'INTERNAL_ID' && e.type !== 'URL'
  );
});

/**
 * Raw parser: one entry per line. Empty lines and lines starting with #
 * are treated as comments/skipped.
 */
registerFormat('raw', function parseRaw(content, options) {
  const lines = content.split(/\r?\n/);
  const entries = [];
  let idx = 0;
  let searchFrom = 0;
  for (const line of lines) {
    const trimmed = line.trim();
    // Find actual position in original content (handles both \n and \r\n)
    const lineStart = content.indexOf(line, searchFrom);
    const afterLine = lineStart >= 0 ? lineStart + line.length : searchFrom + line.length;
    // Skip past newline characters (\r\n or \n)
    let nextSearch = afterLine;
    while (nextSearch < content.length && (content[nextSearch] === '\r' || content[nextSearch] === '\n')) nextSearch++;

    if (!trimmed || trimmed.startsWith('#')) {
      searchFrom = nextSearch;
      continue;
    }
    entries.push({
      key: `L${idx}`,
      raw: trimmed,
      value: trimmed,
      source: trimmed,
      hash: getHash(trimmed),
      type: classifyString('L' + idx, trimmed) || 'GENERIC_STRING',
      relativePath: (options && options.filePath) || '',
      // Positional fields for write-back compatibility
      full: line,
      index: lineStart >= 0 ? lineStart : searchFrom
    });
    searchFrom = nextSearch;
    idx++;
  }
  return entries;
});

/**
 * JSON parser: flat {"key": "value"} objects.
 */
registerFormat('json', function parseJson(content, options) {
  // Use regex to find "key": "value" positions for positional write-back.
  // JSON.parse alone doesn't give us character offsets.
  const regex = /"([^"]+)"\s*:\s*"((?:\\.|[^"\\])*)"/g;
  const entries = [];
  let match;
  while ((match = regex.exec(content)) !== null) {
    const key = match[1];
    const rawValue = match[2];
    const unescapedValue = unescapeTextValue(rawValue);
    // Derive value position from match structure (robust, no content scan)
    const matchStr = match[0];
    const colonOffset = matchStr.indexOf(':', key.length + 2);
    const afterColon = matchStr.slice(colonOffset);
    const quoteOffset = afterColon.indexOf('"');
    const valueStart = match.index + colonOffset + quoteOffset;
    const quotedValue = content.slice(valueStart, match.index + match[0].length);
    entries.push({
      key,
      raw: rawValue,
      value: unescapedValue,
      source: unescapedValue,
      hash: getHash(unescapedValue),
      type: classifyString(key, unescapedValue) || 'GENERIC_STRING',
      relativePath: (options && options.filePath) || '',
      // Positional fields for write-back compatibility
      full: quotedValue,
      index: valueStart
    });
  }
  return entries;
});

/**
 * XML parser: Hierarchical XML walker for RimWorld Defs/Languages files.
 *
 * v0.26 Phase 4 (RimWorld depth): replaces the v0.25 flat-regex parser with
 * a stack-based tokenizer that emits leaf entries carrying parent context:
 *   - key:           leaf tag name (e.g. "label")
 *   - parentPath:    dot-joined ancestor tag chain (e.g. "Defs.ThingDef")
 *   - parentTagChain:array of ancestor tag names (without the leaf itself)
 *   - defType:       nearest *Def ancestor (ThingDef / PawnKindDef / ...),
 *                    null when no Def container is in scope.
 *
 * Positional `full` (open-tag + text + close-tag slice) and `index` are
 * preserved unchanged so the existing applyTranslation pipeline can still
 * do positional write-back. CDATA wrappers and HTML-style comments are
 * stripped from text segments. Self-closing tags are skipped (no emission).
 *
 * If `options.adapter` exposes `isTranslatableEntry(entry)`, each emitted
 * entry is filtered through it — the plugin ("RimWorldPlugin.js") can mask
 * structural nodes like <defName>, <MarketValue>, <li> inside
 * <supportedVersions>, and <Operation> inside Patches/.
 */
registerFormat('xml', function parseXml(content, options) {
  const adapter = options && options.adapter;
  const pluginFilter = adapter && typeof adapter.isTranslatableEntry === 'function'
    ? adapter.isTranslatableEntry.bind(adapter)
    : null;

  const inferDefType = (chain) => {
    for (let i = 0; i < chain.length; i++) {
      if (/\w+Def$/.test(chain[i])) return chain[i];
    }
    return null;
  };

  // ── Pre-pass: CDATA + HTML-comment skip regions ────────────────────
  // CDATA can contain text that LOOKS like a real tag (e.g. `<text>` inside
  // `<![CDATA[opaque <text>]]>`). Without this skip, the tokenizer would
  // match the inner `<text>` as a real open-tag, push it onto the stack, and
  // emit the leaf value truncated at that inner opener. v0.26 Phase 4 fix:
  // collect skip regions up-front, skip any token whose position falls
  // inside one of them.
  const skipRegions = [];
  const cdataRe = /<!\[CDATA\[[\s\S]*?\]\]>/g;
  let cdr;
  while ((cdr = cdataRe.exec(content)) !== null) {
    skipRegions.push([cdr.index, cdr.index + cdr[0].length]);
  }
  const commentRe = /<!--[\s\S]*?-->/g;
  let cmr;
  while ((cmr = commentRe.exec(content)) !== null) {
    skipRegions.push([cmr.index, cmr.index + cmr[0].length]);
  }
  skipRegions.sort((a, b) => a[0] - b[0]);
  const isSkipRegion = (pos) => {
    for (const [s, e] of skipRegions) {
      if (pos >= s && pos < e) return true;
      if (s > pos) break;
    }
    return false;
  };

  const tokenRegex = /<(\/?)([A-Za-z0-9_.-]+)(?:\s[^>]*?)?(\/?)>/g;
  const entries = [];
  const tagStack = [];
  let pendingLeaf = null;
  let match;

  while ((match = tokenRegex.exec(content)) !== null) {
    // Skip tokens whose position falls inside a CDATA or comment span —
    // they are text content, not real markup. Critical for CDATA including
    // `<text>` which would otherwise be mis-tokenized as an open-tag.
    if (isSkipRegion(match.index)) continue;

    const tokenStart = match.index;
    const isClose = match[1] === '/';
    const tagName = match[2];
    const isSelfClose = match[3] === '/';

    // (1) Drain any accumulated text for a previously-opened leaf tag.
    if (pendingLeaf) {
      const text = content.slice(pendingLeaf.contentStart, tokenStart);
      const cleaned = text
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
      const trimmed = cleaned.trim();
      if (trimmed.length > 0) {
        const unescaped = (typeof stripWatermarks === 'function' ? stripWatermarks(trimmed) : trimmed)
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&apos;/g, '\'');
        const value = unescaped.trim();
        if (value) {
          const parentTagChain = tagStack.slice(0, -1); // exclude current leaf
          const leafEntry = {
            key: pendingLeaf.openTagName,
            raw: value,
            value,
            source: value,
            hash: getHash(value),
            type: classifyString(pendingLeaf.openTagName, value) || 'GENERIC_STRING',
            relativePath: (options && options.filePath) || '',
            // Positional write-back fields (unchanged from v0.25 flat parser)
            full: content.slice(pendingLeaf.openTagStart, tokenStart),
            index: pendingLeaf.openTagStart,
            // Hierarchical context (v0.26 phase 4 — RimWorld depth)
            parentPath: parentTagChain.join('.') || '(root)',
            parentTagChain,
            defType: inferDefType(parentTagChain)
          };
          if (!pluginFilter || pluginFilter(leafEntry)) {
            entries.push(leafEntry);
          }
        }
      }
      pendingLeaf = null;
    }

    // (2) Process the current token.
    if (isSelfClose) {
      // No state change, no emission.
    } else if (isClose) {
      if (tagStack.length > 0 && tagStack[tagStack.length - 1] === tagName) {
        tagStack.pop();
      }
    } else {
      // Open — push and mark pending leaf for content extraction on next token.
      tagStack.push(tagName);
      pendingLeaf = {
        openTagName: tagName,
        openTagStart: tokenStart,
        contentStart: tokenStart + match[0].length
      };
    }
  }
  return entries;
});

// ── Format Detection ───────────────────────────────────────────────────────

const EXTENSION_MAP = {
  '.txt': 'sos',
  '.text': 'raw',
  '.json': 'json',
  '.xml': 'xml'
};

/**
 * Auto-detect format from file path.
 * If an adapter is provided via options.adapter, delegates to
 * adapter.getParserFormat() — the adapter is the authority on format.
 * @param {string} filePath
 * @param {object} [adapter]  Optional GameAdapter instance
 * @returns {string} Format identifier
 */
function detectFormat(filePath, adapter) {
  if (adapter && typeof adapter.getParserFormat === 'function') {
    return adapter.getParserFormat(filePath);
  }
  if (!filePath) return 'raw';
  const ext = String(filePath).split('.').pop().toLowerCase();
  return EXTENSION_MAP['.' + ext] || 'raw';
}

// ── Public API ─────────────────────────────────────────────────────────────

/**
 * Parse file content and extract translatable entries.
 *
 * @param {string} content   Raw file content
 * @param {object} [options] Options object:
 *   - {string}  format    Force a specific format (skips auto-detect)
 *   - {string}  filePath  File path for format detection & entry metadata
 *   - {boolean} keepAll   If true, include non-translatable entries too
 * @returns {Array<{key: string, raw: string, value: string, type: string}>}
 */
function parse(content, options) {
  if (typeof content !== 'string') throw new Error('parser: content must be a string');
  const opts = options || {};
  const format = opts.format || detectFormat(opts.filePath, opts.adapter);
  const parserFn = parsers[format];
  if (!parserFn) throw new Error('parser: unknown format "' + format + '"');
  const entries = parserFn(content, opts);
  if (opts.filePath) {
    for (const e of entries) {
      if (!e.relativePath) e.relativePath = opts.filePath;
    }
  }
  return entries;
}

/**
 * List all registered format names.
 * @returns {string[]}
 */
function listFormats() {
  return Object.keys(parsers);
}

module.exports = {
  parse,
  detectFormat,
  registerFormat,
  listFormats
};
