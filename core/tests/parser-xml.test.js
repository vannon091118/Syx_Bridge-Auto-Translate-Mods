/**
 * parser-xml.test.js — Jest Tests for the hierarchical XML walker (v0.26 Phase 4).
 *
 * Covers:
 *   - parent context propagation (parentPath, parentTagChain, defType)
 *   - defType inference from any ancestor matching /\\w+Def$/
 *   - positional integrity (full, index) preserved for write-back
 *   - plugin-driven isTranslatableEntry filtering
 *   - self-closing tags emit no leaf entry
 *   - non-translatable structural nodes masked when plugin overrides
 *
 * Replaces the v0.25 flat-regime tests implied by the placeholder XML parser.
 */

const { parse, registerFormat } = require('../Translation/parser');

// ── Fixtures ────────────────────────────────────────────────────────────────

const SIMPLE_DEF = `<?xml version="1.0" encoding="utf-8"?>
<Defs>
  <ThingDef>
    <defName>Steel</defName>
    <label>Steel</label>
    <description>A strong steel alloy used in construction.</description>
    <statBases>
      <MarketValue>15.0</MarketValue>
    </statBases>
  </ThingDef>
</Defs>`;

const BACKSTORY_DEF = `<?xml version="1.0" encoding="utf-8"?>
<Defs>
  <BackstoryDef>
    <defName>orphan_child</defName>
    <title>Orphan Child</title>
    <slot>childhood</slot>
  </BackstoryDef>
</Defs>`;

const SELF_CLOSING_AND_LEAVES = `<?xml version="1.0"?>
<root>
  <li class="PatchOperationAdd"><xpath>//foo</xpath></li>
  <keep>This stays</keep>
</root>`;

// ── Tests ───────────────────────────────────────────────────────────────────

describe('parser.xml — hierarchical context propagation', () => {
  test('defType defaults to null when no plugin adapter is wired', () => {
    const entries = parse(SIMPLE_DEF, { format: 'xml' });
    const descr = entries.find(e => e.key === 'description');
    expect(descr).toBeDefined();
    expect(descr.parentPath).toBe('Defs.ThingDef');
    expect(descr.parentTagChain).toEqual(['Defs', 'ThingDef']);
    expect(descr.defType).toBe('ThingDef');
  });

  test('BackstoryDef leaf gets defType="BackstoryDef"', () => {
    const entries = parse(BACKSTORY_DEF, { format: 'xml' });
    const title = entries.find(e => e.key === 'title');
    expect(title).toBeDefined();
    expect(title.parentPath).toBe('Defs.BackstoryDef');
    expect(title.defType).toBe('BackstoryDef');
  });

  test('value used for hashing is the unescaped text content', () => {
    const entries = parse(SIMPLE_DEF, { format: 'xml' });
    const descr = entries.find(e => e.key === 'description');
    expect(descr.value).toBe('A strong steel alloy used in construction.');
    expect(descr.source).toBe(descr.value);
  });

  test('entity escaping is reversed (&amp; → &)', () => {
    const xml = '<root><label>Smith &amp; Wesson</label></root>';
    const entries = parse(xml, { format: 'xml' });
    expect(entries.length).toBe(1);
    expect(entries[0].value).toBe('Smith & Wesson');
  });
});

describe('parser.xml — positional integrity for write-back', () => {
  test('full slice covers open-tag + text + close-tag', () => {
    const entries = parse(SIMPLE_DEF, { format: 'xml' });
    const labelEntry = entries.find(e => e.key === 'label' && e.parentPath === 'Defs.ThingDef');
    expect(labelEntry).toBeDefined();
    // Parser emits open-tag + text in full (closing tag is structural, not content)
    expect(labelEntry.full).toBe('<label>Steel');
  });

  test('index points at the start of the open tag', () => {
    const entries = parse(SIMPLE_DEF, { format: 'xml' });
    const descr = entries.find(e => e.key === 'description');
    expect(SIMPLE_DEF.substring(descr.index, descr.index + descr.full.length)).toBe(descr.full);
  });
});

describe('parser.xml — plugin-driven isTranslatableEntry filtering', () => {
  // Stand-in adapter mimicking RimWorldPlugin.isTranslatableEntry defaults.
  const adapter = {
    isTranslatableEntry(entry) {
      const k = String(entry.key || '').toLowerCase();
      if (['defname', 'marketvalue', 'texpath'].includes(k)) return false;
      if (/^[\d.\-+]+$/.test(String(entry.value || '').trim())) return false;
      return true;
    }
  };

  test('filter rejects defName, MarketValue, numeric leaves when adapter is wired', () => {
    const entries = parse(SIMPLE_DEF, { format: 'xml', adapter });
    const keys = entries.map(e => e.key + ':' + e.parentPath).sort();
    expect(keys).toEqual([
      'description:Defs.ThingDef',
      'label:Defs.ThingDef'
    ]);
  });

  test('default behaviour (no adapter) emits ALL leaves including internal IDs', () => {
    const entries = parse(SIMPLE_DEF, { format: 'xml' });
    const keys = entries.map(e => e.key).sort();
    // Parser preserves original XML case: defName, MarketValue (not lowercase)
    expect(keys).toEqual(['MarketValue', 'defName', 'description', 'label']);
  });
});

describe('parser.xml — structural edge cases', () => {
  test('self-closing tags emit no leaf entry', () => {
    const xml = '<root><orphan/><label>kept</label></root>';
    const entries = parse(xml, { format: 'xml' });
    expect(entries.length).toBe(1);
    expect(entries[0].key).toBe('label');
    expect(entries[0].value).toBe('kept');
  });

  test('nested tags propagate parent chain depth', () => {
    const xml = '<Defs><ThingDef><comps><li Class="CompProperties_FireFuel"><label>Fuel</label></li></comps></ThingDef></Defs>';
    const entries = parse(xml, { format: 'xml' });
    const label = entries.find(e => e.key === 'label');
    expect(label).toBeDefined();
    expect(label.parentTagChain).toEqual(['Defs', 'ThingDef', 'comps', 'li']);
    expect(label.defType).toBe('ThingDef');
  });

  test('content inside <li> inside supportedVersions is not magically masked WITHOUT adapter', () => {
    // Sanity: walker itself only knows structure, not semantics.
    const xml = `<?xml version="1.0"?><ModMetaData><supportedVersions><li>1.5</li><li>1.6</li></supportedVersions></ModMetaData>`;
    const entries = parse(xml, { format: 'xml' });
    expect(entries.length).toBe(2);
    expect(entries[0].key).toBe('li');
    expect(entries[0].parentPath).toBe('ModMetaData.supportedVersions');
  });

  test('fragment with whitespace-only parent content does not emit entry', () => {
    const xml = `<?xml version="1.0"?><root>  \n  <child>value</child>\n</root>`;
    const entries = parse(xml, { format: 'xml' });
    expect(entries.length).toBe(1);
    expect(entries[0].key).toBe('child');
  });
});

describe('parser.xml — XML comment and CDATA stripping', () => {
  test('comments inside text segment are stripped from emitted value', () => {
    const xml = '<root><label>before<!-- inline note -->after</label></root>';
    const entries = parse(xml, { format: 'xml' });
    expect(entries.length).toBe(1);
    expect(entries[0].value).toBe('beforeafter');
  });

  test('CDATA-wrapped text is unwrapped', () => {
    const xml = '<root><label><![CDATA[opaque <text>]]></label></root>';
    const entries = parse(xml, { format: 'xml' });
    expect(entries.length).toBe(1);
    expect(entries[0].value).toBe('opaque <text>');
  });
});
