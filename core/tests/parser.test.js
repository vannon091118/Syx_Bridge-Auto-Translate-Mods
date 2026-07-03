/**
 * parser.test.js — Jest Unit Tests for parser.js
 *
 * CI-2: Migriert von parser_smoke.js (manuelle pass/fail-Zähler).
 * Beschrieben: format detection, SOS/RAW/JSON parser, custom formats,
 * error handling, edge cases.
 */

const { parse, detectFormat, registerFormat, listFormats } = require('../Translation/parser');

describe('parser — Format Detection', () => {
  test('detect .txt → sos', () => {
    expect(detectFormat('f.txt')).toBe('sos');
  });

  test('detect .json → json', () => {
    expect(detectFormat('f.json')).toBe('json');
  });

  test('detect unknown extension → raw', () => {
    expect(detectFormat('f.md')).toBe('raw');
  });

  test('detect null → raw', () => {
    expect(detectFormat(null)).toBe('raw');
  });

  test('detect undefined → raw', () => {
    expect(detectFormat(undefined)).toBe('raw');
  });

  test('detect empty string → raw', () => {
    expect(detectFormat('')).toBe('raw');
  });

  test('detect .xml → xml (rimworld format registered)', () => {
    expect(detectFormat('file.xml')).toBe('xml');
  });

  test('adapter.getParserFormat overrides detection', () => {
    const adapter = { getParserFormat: () => 'custom-game' };
    expect(detectFormat('file.txt', adapter)).toBe('custom-game');
  });
});

describe('parser — Built-in Formats', () => {
  test('sos format is registered', () => {
    expect(listFormats()).toContain('sos');
  });

  test('raw format is registered', () => {
    expect(listFormats()).toContain('raw');
  });

  test('json format is registered', () => {
    expect(listFormats()).toContain('json');
  });
});

describe('parser — SOS Parser', () => {
  const sosContent = [
    'NAME: "The Grand Hall"',
    'DESC: "A majestic hall"',
    'REQUIRED: "true"',
    'INTERNAL: "ABC123"'
  ].join('\n');

  test('returns entries for valid SOS content', () => {
    const entries = parse(sosContent, { format: 'sos' });
    expect(entries.length).toBeGreaterThan(0);
  });

  test('includes NAME key', () => {
    const entries = parse(sosContent, { format: 'sos' });
    expect(entries.some(e => e.key === 'NAME')).toBe(true);
  });

  test('includes DESC key', () => {
    const entries = parse(sosContent, { format: 'sos' });
    expect(entries.some(e => e.key === 'DESC')).toBe(true);
  });

  test('filters INTERNAL by default', () => {
    const entries = parse(sosContent, { format: 'sos' });
    expect(entries.some(e => e.key === 'INTERNAL')).toBe(false);
  });

  test('keepAll includes INTERNAL', () => {
    const entries = parse(sosContent, { format: 'sos', keepAll: true });
    expect(entries.some(e => e.key === 'INTERNAL')).toBe(true);
  });

  test('auto-detect via filePath (.txt → sos)', () => {
    const entries = parse(sosContent, { filePath: 'mod/data.txt' });
    expect(entries.length).toBeGreaterThan(0);
    expect(entries.some(e => e.key === 'NAME')).toBe(true);
  });

  test('filePath populates relativePath', () => {
    const entries = parse(sosContent, { filePath: 'mod/data.txt' });
    expect(entries[0].relativePath).toBe('mod/data.txt');
  });
});

describe('parser — RAW Parser', () => {
  const rawContent = 'Line one\nLine two\n\n# Comment\nLine three';

  test('returns 3 entries (skips empty lines and comments)', () => {
    const entries = parse(rawContent, { format: 'raw' });
    expect(entries.length).toBe(3);
  });

  test('first entry has key L0', () => {
    const entries = parse(rawContent, { format: 'raw' });
    expect(entries[0].key).toBe('L0');
  });

  test('second entry value is "Line two"', () => {
    const entries = parse(rawContent, { format: 'raw' });
    expect(entries[1].value).toBe('Line two');
  });

  test('entries have sequential keys (L0, L1, L2)', () => {
    const entries = parse(rawContent, { format: 'raw' });
    expect(entries[0].key).toBe('L0');
    expect(entries[1].key).toBe('L1');
    expect(entries[2].key).toBe('L2');
  });
});

describe('parser — JSON Parser', () => {
  const jsonContent = JSON.stringify({ title: 'Hello', subtitle: 'Goodbye', count: '5' });

  test('returns 3 entries', () => {
    const entries = parse(jsonContent, { format: 'json' });
    expect(entries.length).toBe(3);
  });

  test('has title with value Hello', () => {
    const entries = parse(jsonContent, { format: 'json' });
    expect(entries.some(e => e.key === 'title' && e.value === 'Hello')).toBe(true);
  });

  test('has subtitle', () => {
    const entries = parse(jsonContent, { format: 'json' });
    expect(entries.some(e => e.key === 'subtitle')).toBe(true);
  });

  test('JSON with nested objects only extracts flat string values', () => {
    const nested = JSON.stringify({ name: 'Alice', nested: { deep: 'value' } });
    const entries = parse(nested, { format: 'json' });
    // Only flat "key": "value" pairs are extracted
    expect(entries.some(e => e.key === 'name' && e.value === 'Alice')).toBe(true);
    expect(entries.every(e => e.key !== 'nested')).toBe(true);
  });

  test('JSON with escaped quotes in values', () => {
    const escaped = '{"msg": "He said \\"hello\\""}';
    const entries = parse(escaped, { format: 'json' });
    expect(entries.length).toBe(1);
    expect(entries[0].value).toBe('He said "hello"');
  });
});

describe('parser — Custom Format', () => {
  test('registerFormat + parse custom format', () => {
    registerFormat('testfmt', function (content) {
      return content.split(',').filter(Boolean).map(function (v, i) {
        return { key: 'T' + i, raw: v.trim(), value: v.trim(), type: 'GENERIC_STRING', relativePath: '' };
      });
    });

    const entries = parse('a,b,c', { format: 'testfmt' });
    expect(entries.length).toBe(3);
    expect(entries[1].key).toBe('T1');
    expect(entries[1].value).toBe('b');
    expect(listFormats()).toContain('testfmt');
  });
});

describe('parser — Error Handling', () => {
  test('unknown format throws', () => {
    expect(() => parse('x', { format: 'nope' })).toThrow();
  });

  test('non-string content throws', () => {
    expect(() => parse(123, { format: 'raw' })).toThrow();
  });

  test('null content throws', () => {
    expect(() => parse(null, { format: 'raw' })).toThrow();
  });

  test('registerFormat with no name throws', () => {
    expect(() => registerFormat('', () => {})).toThrow();
  });

  test('registerFormat with non-function throws', () => {
    expect(() => registerFormat('bad', 'not-a-function')).toThrow();
  });
});

describe('parser — Edge Cases', () => {
  test('empty string → empty array for all formats', () => {
    expect(parse('', { format: 'sos' })).toEqual([]);
    expect(parse('', { format: 'raw' })).toEqual([]);
    expect(parse('', { format: 'json' })).toEqual([]);
  });

  test('SOS with only INTERNAL entries returns empty (filtered)', () => {
    const content = 'INTERNAL: "XYZ"';
    const entries = parse(content, { format: 'sos' });
    expect(entries.length).toBe(0);
  });

  test('RAW with only comments returns empty', () => {
    const content = '# comment1\n# comment2\n\n';
    const entries = parse(content, { format: 'raw' });
    expect(entries.length).toBe(0);
  });

  test('JSON with no string values returns empty', () => {
    const content = '{"count": 42, "flag": true}';
    const entries = parse(content, { format: 'json' });
    expect(entries.length).toBe(0);
  });

  test('RAW with \\r\\n line endings', () => {
    const content = 'Line one\r\nLine two\r\n';
    const entries = parse(content, { format: 'raw' });
    expect(entries.length).toBe(2);
    expect(entries[0].value).toBe('Line one');
    expect(entries[1].value).toBe('Line two');
  });

  test('SOS with single simple entry', () => {
    const content = 'NAME: "Simple"';
    const entries = parse(content, { format: 'sos' });
    expect(entries.length).toBe(1);
    expect(entries[0].key).toBe('NAME');
    expect(entries[0].raw).toBe('Simple');
  });

  test('very long string does not crash', () => {
    const longLine = 'A'.repeat(100000);
    const entries = parse(longLine, { format: 'raw' });
    expect(entries.length).toBe(1);
    expect(entries[0].value.length).toBe(100000);
  });

  test('unicode content preserved', () => {
    const content = 'GREETING: "こんにちは"';
    const entries = parse(content, { format: 'sos' });
    expect(entries.length).toBe(1);
  });

  test('special characters in JSON values', () => {
    const content = '{"key": "Ünïcödé & <special> chars"}';
    const entries = parse(content, { format: 'json' });
    expect(entries.length).toBe(1);
    expect(entries[0].value).toContain('Ünïcödé');
  });
});
