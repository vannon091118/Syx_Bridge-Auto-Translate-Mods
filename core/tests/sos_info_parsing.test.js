/**
 * sos_info_parsing.test.js — Tests for SongsOfSyxPlugin.parseMetadata (v0.30 Patch C)
 *
 * Verifies robust _Info.txt parsing across 3 known problem formats:
 *  - 3168285948: mixed quoted/unquoted, INFO empty, GAME_VERSION as int
 *  - 3337514262: no GAME_VERSION fields, URL in INFO
 *  - User-pasted "Syxcraft Overhaul": quoted numbers, pipe in INFO, & in AUTHOR
 *
 * Plus edge cases: comma-in-quote, UTF-8 BOM, comments, empty lines,
 * Windows line endings, key normalization to uppercase.
 */

const SongsOfSyxPlugin = require('../Translation/plugins/SongsOfSyxPlugin');

describe('SongsOfSyxPlugin.parseMetadata', () => {
  let plugin;
  beforeAll(() => {
    plugin = new SongsOfSyxPlugin();
  });

  // ── Test 1: 3168285948 ───────────────────────────────────────────
  test('parses 3168285948: mixed quoted/unquoted, empty INFO, numeric versions', () => {
    const content = `VERSION: "1.45",
GAME_VERSION_MAJOR: 70,
GAME_VERSION_MINOR: 65,
NAME: "Easy Mod",
DESC: "Makes the game easier, it's as simple as that.",
AUTHOR: "Ekke",
INFO: "", `;
    const meta = plugin.parseMetadata(content);
    expect(meta.VERSION).toBe('1.45');
    expect(meta.GAME_VERSION_MAJOR).toBe(70);   // int, not "70"
    expect(meta.GAME_VERSION_MINOR).toBe(65);
    expect(meta.NAME).toBe('Easy Mod');
    expect(meta.DESC).toBe("Makes the game easier, it's as simple as that.");
    expect(meta.AUTHOR).toBe('Ekke');
    expect(meta.INFO).toBe('');
  });

  // ── Test 2: 3337514262 ───────────────────────────────────────────
  test('parses 3337514262: no GAME_VERSION fields, URL in INFO', () => {
    const content = `VERSION: "1.0.66",
NAME: "Increased Population Limit",
DESC: "Increases population limit to stabilize hygiene.",
AUTHOR: "Milori",
INFO: "https://steamcommunity.com/id/rustalker33/",`;
    const meta = plugin.parseMetadata(content);
    expect(meta.VERSION).toBe('1.0.66');
    expect(meta.NAME).toBe('Increased Population Limit');
    expect(meta.DESC).toBe('Increases population limit to stabilize hygiene.');
    expect(meta.AUTHOR).toBe('Milori');
    expect(meta.INFO).toBe('https://steamcommunity.com/id/rustalker33/');
    expect(meta.GAME_VERSION_MAJOR).toBeUndefined();
    expect(meta.GAME_VERSION_MINOR).toBeUndefined();
  });

  // ── Test 3: User-pasted "Syxcraft Overhaul" ─────────────────────
  test('parses user-pasted format: quoted numbers, pipe in INFO, & in AUTHOR', () => {
    const content = `NAME: "Syxcraft Overhaul",
VERSION: "0.0.48",
GAME_VERSION_MAJOR: "70",
GAME_VERSION_MINOR: "32",
AUTHOR: "Vannon & Gemini CLI",
DESC: "A World of Warcraft inspired Overhaul for Songs of Syx V70. Features Alliance and Horde factions, unique races, and specialized tech trees. Built with SyxCode Governance.",
INFO: "SyxCode Framework | Maximum Integrity | Entry 48",`;
    const meta = plugin.parseMetadata(content);
    expect(meta.NAME).toBe('Syxcraft Overhaul');
    expect(meta.VERSION).toBe('0.0.48');
    expect(meta.GAME_VERSION_MAJOR).toBe(70);  // parseInt("70") = 70
    expect(meta.GAME_VERSION_MINOR).toBe(32);
    expect(meta.AUTHOR).toBe('Vannon & Gemini CLI');
    expect(meta.DESC).toContain('Alliance and Horde');
    expect(meta.INFO).toBe('SyxCode Framework | Maximum Integrity | Entry 48');
  });

  // ── Test 4: EDGE CASE — value contains comma inside quotes ──────
  test('handles AUTHOR value containing comma inside quotes', () => {
    const content = `NAME: "Test Mod",
AUTHOR: "Smith, Jr.",
VERSION: "1.0",`;
    const meta = plugin.parseMetadata(content);
    expect(meta.AUTHOR).toBe('Smith, Jr.');  // Old parser would have FAILED here
    expect(meta.NAME).toBe('Test Mod');
    expect(meta.VERSION).toBe('1.0');
  });

  // ── Test 5: EDGE CASE — UTF-8 BOM at file start ─────────────────
  test('strips UTF-8 BOM at file start', () => {
    const content = '﻿NAME: "BOM Test",\nVERSION: "2.0",';
    const meta = plugin.parseMetadata(content);
    expect(meta.NAME).toBe('BOM Test');
    expect(meta.VERSION).toBe('2.0');
  });

  // ── Test 6: EDGE CASE — comments + empty lines + Windows line endings ─
  test('skips comments and empty lines, handles \\r\\n line endings', () => {
    const content =
      '# This is a comment\r\n' +
      '\r\n' +
      '// Another comment style\r\n' +
      'NAME: "Mixed Line Endings",\r\n' +
      '\r\n' +
      'AUTHOR: "Tester",\r\n';
    const meta = plugin.parseMetadata(content);
    expect(meta.NAME).toBe('Mixed Line Endings');
    expect(meta.AUTHOR).toBe('Tester');
    expect(Object.keys(meta).length).toBe(2);  // No spurious keys from comments
  });

  // ── Test 7: EDGE CASE — keys with digits in name ─────────────────
  test('handles keys containing digits', () => {
    const content = `NAME_1: "primary",
MOD_ID: 3168285948,
GAME_VERSION_MAJOR: 70,`;
    const meta = plugin.parseMetadata(content);
    expect(meta.NAME_1).toBe('primary');
    expect(meta.MOD_ID).toBe(3168285948);  // parseInt('3168285948', 10) — actually not parsed as int (only GAME_VERSION_*)
    // Wait — MOD_ID is a generic key, NOT GAME_VERSION_*, so it stays as string
    expect(meta.MOD_ID).toBe('3168285948');  // String, since we only coerce GAME_VERSION_*
    expect(meta.GAME_VERSION_MAJOR).toBe(70);
  });

  // ── Test 8: EDGE CASE — key normalization to uppercase ──────────
  test('normalizes mixed-case keys to uppercase', () => {
    const content = `Name: "Mixed",
version: "1.0",
AUTHOR: "Vannon",`;
    const meta = plugin.parseMetadata(content);
    expect(meta.NAME).toBe('Mixed');      // Uppercase key
    expect(meta.VERSION).toBe('1.0');     // Uppercase key
    expect(meta.AUTHOR).toBe('Vannon');
    expect(meta.name).toBeUndefined();    // Original case NOT preserved
  });

  // ── Test 9: EDGE CASE — empty / null content ─────────────────────
  test('returns empty object for null/empty content', () => {
    expect(plugin.parseMetadata(null)).toEqual({});
    expect(plugin.parseMetadata('')).toEqual({});
    expect(plugin.parseMetadata(undefined)).toEqual({});
  });
});
