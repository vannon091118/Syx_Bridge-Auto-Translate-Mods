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
const GamePlugin = require('../Translation/plugins/GamePlugin');
const GameAdapter = require('../Translation/adapters/GameAdapter');
const { parse } = require('../Translation/parser');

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

// ═══ RW-17: Plugin-Boundary Smoke — RimWorld-specific callability + return types ═══

describe('RimWorldPlugin — Boundary Smoke (RW-17)', () => {
  const plugin = new RimWorldPlugin();

  // ── Inheritance Chain ──────────────────────────────────────────────
  test('instanceof chain: RimWorldPlugin → GamePlugin → GameAdapter', () => {
    expect(plugin).toBeInstanceOf(RimWorldPlugin);
    expect(plugin).toBeInstanceOf(GamePlugin);
    expect(plugin).toBeInstanceOf(GameAdapter);
  });

  // ── GameAdapter Methods (15) ───────────────────────────────────────
  test('getMetadataFileName() returns About.xml', () => {
    expect(plugin.getMetadataFileName()).toBe('About.xml');
  });

  test('parseMetadata() returns object with name/author/packageId', () => {
    const xml = '<ModMetaData><name>TestMod</name><author>Tester</author><packageId>test.mod</packageId><supportedVersions><li>1.5</li></supportedVersions><description>A test.</description></ModMetaData>';
    const meta = plugin.parseMetadata(xml);
    expect(meta).toBeInstanceOf(Object);
    expect(meta.name).toBe('TestMod');
    expect(meta.author).toBe('Tester');
    expect(meta.packageId).toBe('test.mod');
    expect(meta.supportedVersions).toContain('1.5');
  });

  test('formatMetadata() returns valid XML string', () => {
    const xml = plugin.formatMetadata({ name: 'Test', author: 'A', packageId: 't.a', supportedVersions: ['1.5'], description: 'D' });
    expect(typeof xml).toBe('string');
    expect(xml).toContain('<?xml');
    expect(xml).toContain('<ModMetaData>');
    expect(xml).toContain('Test');
  });

  test('getCoreModFolderName() returns SyxBridgeCore', () => {
    expect(plugin.getCoreModFolderName()).toBe('SyxBridgeCore');
  });

  test('getCoreModMetadata() returns non-empty XML string', () => {
    const md = plugin.getCoreModMetadata('0.26');
    expect(typeof md).toBe('string');
    expect(md.length).toBeGreaterThan(0);
    expect(md).toContain('SyxBridge');
  });

  test('applyPatchModifications() appends language tag to name', () => {
    const info = { name: 'MyMod' };
    const result = plugin.applyPatchModifications(info, 'German');
    expect(result.name).toContain('[GERMAN]');
    expect(result._syxBridgeCredit).toBeDefined();
  });

  test('getBackupDirectoryName() returns _EN_BACKUP suffix', () => {
    expect(plugin.getBackupDirectoryName('TestMod')).toBe('TestMod_EN_BACKUP');
  });

  test('isBackupDirectory() detects _EN_BACKUP suffix', () => {
    expect(plugin.isBackupDirectory('Mod_EN_BACKUP')).toBe(true);
    expect(plugin.isBackupDirectory('Mod_BACKUP')).toBe(false);
    expect(plugin.isBackupDirectory('NormalMod')).toBe(false);
  });

  test('isVersionDirectory() returns false (RimWorld has no V-dirs)', () => {
    expect(plugin.isVersionDirectory('V71')).toBe(false);
    expect(plugin.isVersionDirectory('1.5')).toBe(false);
  });

  test('getOverrideHeader() returns empty string', () => {
    expect(plugin.getOverrideHeader('V71')).toBe('');
  });

  test('formatPatchNotice() returns comment with language', () => {
    const notice = plugin.formatPatchNotice('German');
    expect(typeof notice).toBe('string');
    expect(notice).toContain('German');
    expect(notice).toContain('SyxBridge');
  });

  test('scanMod() returns null for nonexistent path', async () => {
    const result = await plugin.scanMod('C:/nonexistent/path/to/mod');
    expect(result).toBeNull();
  });

  // ── GamePlugin Methods (8+) ────────────────────────────────────────
  test('serializeTranslation() wraps in XML tags with entity escaping', () => {
    const result = plugin.serializeTranslation('Tom & Jerry', { key: 'label' });
    expect(result).toBe('<label>Tom &amp; Jerry</label>');
  });

  test('serializeTranslation() handles null/empty gracefully', () => {
    expect(plugin.serializeTranslation('', { key: 'x' })).toBe('<x></x>');
    expect(plugin.serializeTranslation(null, { key: 'x' })).toBe('<x></x>');
  });

  test('extractTextValue() unescapes XML entities', () => {
    expect(plugin.extractTextValue('Tom &amp; Jerry')).toBe('Tom & Jerry');
    expect(plugin.extractTextValue('&lt;tag&gt;')).toBe('<tag>');
    expect(plugin.extractTextValue('&quot;hello&quot;')).toBe('"hello"');
  });

  test('validateTranslation() detects unbalanced tags', () => {
    const ok = plugin.validateTranslation('<a>hello</a>', '<a>hallo</a>');
    expect(ok.ok).toBe(true);
    const bad = plugin.validateTranslation('<a><b>hello</b></a>', '<a>hallo</a>');
    expect(bad.ok).toBe(false);
  });

  test('getPromptContext() returns RimWorld-specific context', () => {
    const ctx = plugin.getPromptContext();
    expect(ctx.gameName).toBe('RimWorld');
    expect(ctx.styleGuide).toMatch(/survival|clinical/i);
    expect(Array.isArray(ctx.rules)).toBe(true);
    expect(ctx.rules.length).toBeGreaterThanOrEqual(3);
  });

  test('getLoreTerms() returns array with RimWorld terms', () => {
    const terms = plugin.getLoreTerms();
    expect(Array.isArray(terms)).toBe(true);
    expect(terms).toContain('colony');
    expect(terms).toContain('mechanoid');
  });

  test('getGameTerms() returns array with RimWorld terms', () => {
    const terms = plugin.getGameTerms();
    expect(Array.isArray(terms)).toBe(true);
    expect(terms).toContain('colonist');
    expect(terms).toContain('raid');
  });

  test('getPathRules() has Defs/, Languages/, Patches/', () => {
    const rules = plugin.getPathRules();
    expect(rules['Defs/']).toBe('translate');
    expect(rules['Languages/']).toBe('translate');
    expect(rules['Patches/']).toBe('translate');
  });

  test('getFileHeader() returns XML declaration', () => {
    const header = plugin.getFileHeader('Defs/test.xml', '1.5');
    expect(header).toContain('<?xml');
    expect(header).toContain('utf-8');
  });

  // ── File Classification ────────────────────────────────────────────
  test('classifyFile() correctly classifies RimWorld paths', () => {
    expect(plugin.classifyFile('Defs/Items/Weapons.xml')).toBe('XML_FILE');
    expect(plugin.classifyFile('Languages/English/Keyed/Strings.xml')).toBe('XML_FILE');
    expect(plugin.classifyFile('Patches/MyPatch.xml')).toBe('PATCH_FILE');
    expect(plugin.classifyFile('About/About.xml')).toBe('INFO_FILE');
    expect(plugin.classifyFile('Textures/icon.png')).toBe('ASSET');
  });

  test('isTranslatableFile() accepts XML_FILE, rejects ASSET/PATCH_FILE', () => {
    expect(plugin.isTranslatableFile('x.xml', 'XML_FILE')).toBe(true);
    expect(plugin.isTranslatableFile('x.png', 'ASSET')).toBe(false);
    expect(plugin.isTranslatableFile('x.xml', 'PATCH_FILE')).toBe(false);
  });

  test('getParserFormat() returns xml for .xml files', () => {
    expect(plugin.getParserFormat('Defs/test.xml')).toBe('xml');
    expect(plugin.getParserFormat(null)).toBe('raw');
  });

  // ── Launcher Settings ──────────────────────────────────────────────
  test('getLauncherSettingsPath() returns platform-specific path', () => {
    const p = plugin.getLauncherSettingsPath();
    expect(typeof p).toBe('string');
    expect(p.length).toBeGreaterThan(0);
    // On any platform, should contain RimWorld somewhere
    expect(p.toLowerCase()).toContain('rimworld');
  });

  // ── Version Info ───────────────────────────────────────────────────
  test('_getBridgeVersion() returns semver string', () => {
    const v = plugin._getBridgeVersion();
    expect(typeof v).toBe('string');
    expect(v).toMatch(/^\d+\.\d+/);
  });

  // ── Null/Edge Safety ───────────────────────────────────────────────
  test('null inputs do not crash any method', () => {
    expect(() => plugin.serializeTranslation(null, null)).not.toThrow();
    expect(() => plugin.extractTextValue(null)).not.toThrow();
    expect(() => plugin.validateTranslation(null, null)).not.toThrow();
    expect(() => plugin.classifyFile(null)).not.toThrow();
    expect(() => plugin.getParserFormat(null)).not.toThrow();
    expect(() => plugin.parseMetadata(null)).not.toThrow();
    expect(() => plugin.getDefTypeContext(null)).not.toThrow();
    expect(() => plugin.isTranslatableEntry(null)).not.toThrow();
  });
});

// ═══ RW-18: E2E Pipeline — Parse → Translate → Serialize → Validate ═══

describe('RimWorldPlugin — E2E Parser Pipeline (RW-18)', () => {
  const plugin = new RimWorldPlugin();

  const MOD_XML = `<?xml version="1.0" encoding="utf-8"?>
<Defs>
  <ThingDef>
    <defName>Steel</defName>
    <label>Steel</label>
    <description>A strong steel alloy.</description>
    <statBases>
      <MarketValue>15.0</MarketValue>
      <Mass>1.5</Mass>
    </statBases>
  </ThingDef>
  <ThingDef>
    <defName>Plasteel</defName>
    <label>Plasteel</label>
    <description>An advanced composite material.</description>
  </ThingDef>
</Defs>`;

  const BACKSTORY_XML = `<?xml version="1.0" encoding="utf-8"?>
<Defs>
  <BackstoryDef>
    <defName>orphan_childhood</defName>
    <title>Orphan</title>
    <titleShort>Orphan</titleShort>
    <baseDesc>Grew up without parents on the streets.</baseDesc>
  </BackstoryDef>
</Defs>`;

  test('parse filters defName and numeric stats, keeps label/description', () => {
    const entries = parse(MOD_XML, { format: 'xml', adapter: plugin });
    const keys = entries.map(e => e.key);
    // defName should be filtered out (internal ID)
    expect(keys).not.toContain('defName');
    // MarketValue and Mass should be filtered out (numeric stats)
    expect(keys).not.toContain('MarketValue');
    expect(keys).not.toContain('Mass');
    // label and description should survive
    expect(keys).toContain('label');
    expect(keys).toContain('description');
  });

  test('parsed entries carry hierarchical context (parentPath, defType)', () => {
    const entries = parse(MOD_XML, { format: 'xml', adapter: plugin });
    const steelLabel = entries.find(e => e.key === 'label' && e.value === 'Steel');
    expect(steelLabel).toBeDefined();
    expect(steelLabel.defType).toBe('ThingDef');
    expect(steelLabel.parentPath).toContain('ThingDef');
    expect(steelLabel.parentTagChain).toContain('ThingDef');
  });

  test('E2E roundtrip: parse → translate → serialize → validate', () => {
    // Step 1: Parse
    const entries = parse(MOD_XML, { format: 'xml', adapter: plugin });
    expect(entries.length).toBeGreaterThan(0);

    // Step 2: "Translate" (simulate LLM output)
    const translations = {
      'Steel': 'Stahl',
      'A strong steel alloy.': 'Eine starke Stahllegierung.',
      'Plasteel': 'Plaststahl',
      'An advanced composite material.': 'Ein fortschrittliches Verbundmaterial.',
    };

    // Step 3: Serialize each entry
    for (const entry of entries) {
      const translated = translations[entry.value] || entry.value;
      const serialized = plugin.serializeTranslation(translated, entry);
      expect(typeof serialized).toBe('string');
      expect(serialized.length).toBeGreaterThan(0);
      // Serialized must contain the tag wrapper
      expect(serialized).toContain('<' + entry.key + '>');
      expect(serialized).toContain('</' + entry.key + '>');
    }

    // Step 4: Build target XML by replacing original values
    let targetXml = MOD_XML;
    for (const entry of entries) {
      const translated = translations[entry.value] || entry.value;
      const serialized = plugin.serializeTranslation(translated, entry);
      // Replace the original <key>value</key> with the serialized version
      const escapedOriginal = entry.value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&apos;'}[c]));
      const originalTag = '<' + entry.key + '>' + escapedOriginal + '</' + entry.key + '>';
      targetXml = targetXml.replace(originalTag, serialized);
    }

    // Step 5: Validate — structure should be preserved
    const validation = plugin.validateFileSyntax(MOD_XML, targetXml);
    expect(validation.valid).toBe(true);
    expect(validation.issues).toEqual([]);
  });

  test('BackstoryDef entries get narrative DefType context', () => {
    const entries = parse(BACKSTORY_XML, { format: 'xml', adapter: plugin });
    const title = entries.find(e => e.key === 'title');
    expect(title).toBeDefined();
    expect(title.defType).toBe('BackstoryDef');
    // getDefTypeContext should return narrative hint
    const ctx = plugin.getDefTypeContext(title.parentPath);
    expect(ctx).toMatch(/narrative/i);
  });

  test('parser returns empty for XML with only structural nodes', () => {
    const patchXml = `<?xml version="1.0" encoding="utf-8"?>
<Patch>
  <Operation Class="PatchOperationAdd">
    <xpath>Defs/ThingDef[defName="Steel"]/label</xpath>
    <value><li>Stahl</li></value>
  </Operation>
</Patch>`;
    const entries = parse(patchXml, { format: 'xml', adapter: plugin });
    // All entries should be filtered out — Operation, xpath, match are structural
    expect(entries.length).toBe(0);
  });

  test('supportedVersions li tags are filtered out', () => {
    const modInfoXml = `<?xml version="1.0" encoding="utf-8"?>
<ModMetaData>
  <name>TestMod</name>
  <supportedVersions>
    <li>1.4</li>
    <li>1.5</li>
  </supportedVersions>
</ModMetaData>`;
    const entries = parse(modInfoXml, { format: 'xml', adapter: plugin });
    const keys = entries.map(e => e.key);
    expect(keys).toContain('name');
    expect(keys).not.toContain('li'); // version tags are not translatable
  });
});
