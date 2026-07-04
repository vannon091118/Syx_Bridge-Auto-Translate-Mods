/**
 * rimworld-plugin.test.js — Jest Tests for RimWorldPlugin (v0.26 Phase 4).
 *
 * Covers:
 *   - getDefTypeContext maps parentPath to per-DefType hint strings
 *   - isTranslatableEntry masks internal IDs, numeric stat fields,
 *     <li> inside <supportedVersions>, and PatchOperation* nodes in Patches/
 *   - validateFileSyntax detects per-tag imbalance (catches structural
 *     breaks the global tag-count check could miss)
 *   - getProperNounDenylist covers at minimum the equipment/material tokens
 *     needed to recognise RimWorld UI labels as common nouns
 */

const RimWorldPlugin = require('../Translation/plugins/RimWorldPlugin');

// ── Fixtures ────────────────────────────────────────────────────────────────

const BALANCED_XML = `<?xml version="1.0" encoding="utf-8"?>
<Defs>
  <ThingDef>
    <defName>Steel</defName>
    <label>Steel</label>
    <description>A strong steel alloy.</description>
  </ThingDef>
  <BackstoryDef>
    <defName>orphan</defName>
    <title>Orphan</title>
  </BackstoryDef>
</Defs>`;

const IMBALANCED_XML = `<?xml version="1.0" encoding="utf-8"?>
<Defs>
  <ThingDef>
    <label>Steel</label>
  <!-- </ThingDef> missing -->
</Defs>`;

const NUMERIC_STAT = `<?xml version="1.0" encoding="utf-8"?>
<Defs>
  <ThingDef>
    <statBases>
      <MarketValue>15.0</MarketValue>
      <Mass>1.5</Mass>
    </statBases>
    <label>Steel</label>
  </ThingDef>
</Defs>`;

// ── Tests ───────────────────────────────────────────────────────────────────

describe('RimWorldPlugin — getDefTypeContext', () => {
  const plugin = new RimWorldPlugin();
  test('ThingDef maps to item-object hint', () => {
    expect(plugin.getDefTypeContext('Defs.ThingDef')).toMatch(/ThingDef/i);
  });
  test('BackstoryDef maps to narrative hint', () => {
    const ctx = plugin.getDefTypeContext('Defs.BackstoryDef');
    expect(ctx).toMatch(/BackstoryDef/);
    expect(ctx).toMatch(/narrative|gritty|past-tense/i);
  });
  test('null input returns null', () => {
    expect(plugin.getDefTypeContext(null)).toBeNull();
  });
  test('unknown parent chain returns null (graceful fallback)', () => {
    expect(plugin.getDefTypeContext('Defs.SomeOtherRandomDef')).toBeNull();
  });
  test('matches by inclusion, not exact equality', () => {
    expect(plugin.getDefTypeContext('Defs.HediffDef')).toMatch(/HediffDef/);
    expect(plugin.getDefTypeContext('Defs.TraitDef')).toMatch(/TraitDef/);
  });
});

describe('RimWorldPlugin — isTranslatableEntry', () => {
  const plugin = new RimWorldPlugin();
  const base = { defType: 'ThingDef', parentPath: 'Defs.ThingDef', parentTagChain: ['Defs', 'ThingDef'] };

  test('defName is NOT translatable (internal ID)', () => {
    expect(plugin.isTranslatableEntry({ ...base, key: 'defName', value: 'Steel' })).toBe(false);
  });
  test('MarketValue is NOT translatable (numeric stat)', () => {
    expect(plugin.isTranslatableEntry({ ...base, key: 'MarketValue', value: '15.0' })).toBe(false);
  });
  test('Mass is NOT translatable (numeric stat)', () => {
    expect(plugin.isTranslatableEntry({ ...base, key: 'Mass', value: '1.5' })).toBe(false);
  });
  test('label IS translatable (user-facing semantics)', () => {
    expect(plugin.isTranslatableEntry({ ...base, key: 'label', value: 'Steel' })).toBe(true);
  });
  test('description IS translatable', () => {
    expect(plugin.isTranslatableEntry({ ...base, key: 'description', value: 'An alloy.' })).toBe(true);
  });

  test('<li> inside <supportedVersions> is NOT translatable', () => {
    const entry = {
      key: 'li',
      value: '1.5',
      parentTagChain: ['ModMetaData', 'supportedVersions'],
      parentPath: 'ModMetaData.supportedVersions',
      defType: null
    };
    expect(plugin.isTranslatableEntry(entry)).toBe(false);
  });

  test('<Operation> inside Patches is NOT translatable (structural XML)', () => {
    const entry = {
      key: 'Operation',
      value: 'PatchOperationAdd',
      parentTagChain: ['Patch', 'Operation'],
      parentPath: 'Patch.Operation',
      defType: null
    };
    expect(plugin.isTranslatableEntry(entry)).toBe(false);
  });

  test('pure-numeric value is NOT translatable (safety net)', () => {
    expect(plugin.isTranslatableEntry({ ...base, key: 'PlainNumeric', value: '42' })).toBe(false);
    expect(plugin.isTranslatableEntry({ ...base, key: 'FloatNumeric', value: '3.1415' })).toBe(false);
  });

  test('null/undefined entry falls through safe (returns true)', () => {
    expect(plugin.isTranslatableEntry(null)).toBe(true);
    expect(plugin.isTranslatableEntry(undefined)).toBe(true);
  });
});

describe('RimWorldPlugin — validateFileSyntax (v0.26 per-tag balance)', () => {
  const plugin = new RimWorldPlugin();

  test('balanced XML passes validation', () => {
    const r = plugin.validateFileSyntax(BALANCED_XML, BALANCED_XML);
    expect(r.valid).toBe(true);
    expect(r.issues).toEqual([]);
  });

  test('imbalanced XML (missing </ThingDef>) is detected', () => {
    const r = plugin.validateFileSyntax(IMBALANCED_XML, IMBALANCED_XML);
    expect(r.valid).toBe(false);
    const offenders = r.issues.filter(i => i.includes('TAG_BALANCE_MISMATCH') || i.includes('CLOSING_TAG_MISMATCH'));
    expect(offenders.length).toBeGreaterThan(0);
  });

  test('source-pass / target-fail asymmetry is detected', () => {
    const r = plugin.validateFileSyntax(BALANCED_XML, IMBALANCED_XML);
    expect(r.valid).toBe(false);
  });

  test('token-format (NUMERIC_STAT fixture, balanced structure) passes validation', () => {
    const r = plugin.validateFileSyntax(NUMERIC_STAT, NUMERIC_STAT);
    expect(r.valid).toBe(true);
  });
});

describe('RimWorldPlugin — getProperNounDenylist coverage', () => {
  test('includes equipment + material terms that appear capitalized in UI', () => {
    const set = new RimWorldPlugin().getProperNounDenylist();
    const required = ['colonist', 'colonists', 'mechanoid', 'mechanoids',
      'steel', 'plasteel', 'wood', 'gold', 'uranium',
      'armor', 'armour', 'weapon', 'weapons'];
    for (const w of required) expect(set.has(w)).toBe(true);
  });

  test('denylist is non-empty (covers Tier-1 proper-noun override cases)', () => {
    expect(new RimWorldPlugin().getProperNounDenylist().size).toBeGreaterThan(50);
  });
});
