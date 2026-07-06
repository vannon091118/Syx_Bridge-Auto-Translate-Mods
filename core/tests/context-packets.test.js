/**
 * context-packets.test.js — Jest Tests for buildContextPacket defType splice (v0.26 Phase 4).
 *
 * Validates that the per-entry DefType hint (`defType=...`) is correctly added
 * to context packets when the active plugin exposes getDefTypeContext and the
 * entry has a parentPath (e.g. from RimWorld XML walker). Covers:
 *   - Plugin unset → no defType part (graceful degradation, e.g. early tests)
 *   - Plugin set + parentPath missing → no defType part (e.g. SoS entries)
 *   - Plugin set + parentPath 'Defs.ThingDef' → defType hint present
 *   - Plugin set + parentPath unrecognized → no defType part (null return)
 *   - existing parts (risk/role/field/path/mod/glossary) still emit unchanged
 */

const { buildContextPacket } = require('../Translation/context-packets');
const RimWorldPlugin = require('../Translation/plugins/RimWorldPlugin');

describe('context-packets — DefType splice (v0.26 Phase 4)', () => {
  // Snapshot/restore _plugin to avoid side-effects between tests.
  const originalPlugin = buildContextPacket._plugin;

  afterEach(() => {
    buildContextPacket._plugin = originalPlugin;
  });

  test('no defType part when plugin is unset (graceful degradation)', () => {
    buildContextPacket._plugin = undefined;
    const packet = buildContextPacket({
      source: 'Apple',
      parentPath: 'Defs.ThingDef',
      key: 'label',
      relativePath: 'Defs/ThingDef_Fruit.xml',
      type: 'GENERIC_STRING'
    });
    expect(packet).not.toContain('defType=');
    // Existing parts still present
    expect(packet).toContain('field=label');
    expect(packet).toContain('path=Defs/ThingDef_Fruit.xml');
  });

  test('no defType part when parentPath is missing (e.g. SoS / JSON entries)', () => {
    buildContextPacket._plugin = new RimWorldPlugin();
    const packet = buildContextPacket({
      source: 'Iron Ingot',
      key: 'name',
      type: 'NAME_STRING'
    });
    expect(packet).not.toContain('defType=');
    expect(packet).toContain('role=NAME_STRING');
  });

  test('plugin with getDefTypeContext override adds defType hint for ThingDef', () => {
    buildContextPacket._plugin = new RimWorldPlugin();
    const packet = buildContextPacket({
      source: 'Steel',
      key: 'label',
      type: 'NAME_STRING',
      parentPath: 'Defs.ThingDef'
    });
    expect(packet).toContain('defType=');
    expect(packet).toMatch(/defType=ThingDef[^|]*/);
  });

  test('BackstoryDef maps to narrative hint (recognises by parentPath)', () => {
    buildContextPacket._plugin = new RimWorldPlugin();
    const packet = buildContextPacket({
      source: 'Orphan',
      key: 'title',
      parentPath: 'Defs.BackstoryDef'
    });
    expect(packet).toMatch(/defType=BackstoryDef[^|]*/);
  });

  test('unrecognized parentPath yields null hint → no defType part', () => {
    buildContextPacket._plugin = new RimWorldPlugin();
    const packet = buildContextPacket({
      source: 'Whatever',
      key: 'label',
      parentPath: 'Defs.SomeUnknownRandomDef'
    });
    expect(packet).not.toContain('defType=');
  });

  test('custom plugin mock can inject a custom defType hint', () => {
    buildContextPacket._plugin = {
      getDefTypeContext: (parentPath) => parentPath === 'Custom.Widget' ? 'Custom widget hint' : null
    };
    const packet = buildContextPacket({
      source: 'Btn',
      key: 'label',
      parentPath: 'Custom.Widget'
    });
    expect(packet).toContain('defType=Custom widget hint');
  });

  test('DefType hint appears after mod= and before glossary= in packet order', () => {
    buildContextPacket._plugin = {
      getDefTypeContext: () => 'X hint'
    };
    const packet = buildContextPacket({
      source: 'Test',
      key: 'k',
      modName: 'MyMod',
      parentPath: 'X.Y'
    }, [
      { source_term: 'apple', target_term: 'Apfel' }
    ]);
    const modIdx = packet.indexOf('mod=');
    const defIdx = packet.indexOf('defType=');
    const glossIdx = packet.indexOf('glossary=');
    expect(modIdx).toBeGreaterThan(-1);
    expect(defIdx).toBeGreaterThan(modIdx);
    expect(glossIdx).toBeGreaterThan(defIdx);
  });

  test('regression: existing fields (risk/role/field/path/mod) still emit correctly', () => {
    buildContextPacket._plugin = new RimWorldPlugin();
    const packet = buildContextPacket({
      source: 'Apple',
      key: 'label',
      type: 'DESC_STRING',
      relativePath: 'Defs/ThingDef_Apple.xml',
      modName: 'ApplesMod',
      parentPath: 'Defs.ThingDef'
    });
    expect(packet).toMatch(/risk=\d+/);
    expect(packet).toContain('role=DESC_STRING');
    expect(packet).toContain('field=label');
    expect(packet).toContain('path=Defs/ThingDef_Apple.xml');
    expect(packet).toContain('mod=ApplesMod');
    expect(packet).toContain('defType=ThingDef');
  });
});
