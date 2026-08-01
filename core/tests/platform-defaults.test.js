// =============================================================================
// platform-defaults.test.js — Plattform-Defaults (SteamRoot/AppData/MOD_PATH/OUTPUT_PATH)
//
// Verifiziert die reine Logik in core/utils/platform-defaults.js für alle drei
// Zielplattformen (win32/darwin/linux) mit injizierter platform/env/homedir/fs,
// damit der Test auf jedem Host deterministisch läuft:
//   - win32: ProgramFiles(x86)/Steam + %APPDATA%
//   - darwin: ~/Library/Application Support/Steam
//   - linux: XDG_DATA_HOME → $XDG_DATA_HOME/Steam, sonst ~/.local/share/Steam
//   - Steam-Library-Root-Erkennung via steamapps/libraryfolders.vdf
//   - Workshop-Ordner-Präferenz: erster Root, dessen content/<appId> existiert
// =============================================================================

'use strict';

const path = require('path');
const {
  getSteamRoot,
  getAppDataRoot,
  getSteamLibraryRoots,
  getWorkshopContentPath,
  getGameModRoot,
  getPlatformDefaults,
  GAME_APP_IDS,
} = require('../utils/platform-defaults');

const HOME = '/home/tester';
const homedir = () => HOME;

// ── win32 ─────────────────────────────────────────────────────────────────────
describe('win32 Defaults', () => {
  const opts = { platform: 'win32', homedir, env: { 'ProgramFiles(x86)': 'C:\\Program Files (x86)', APPDATA: 'C:\\Users\\tester\\AppData\\Roaming' } };

  test('getSteamRoot = ProgramFiles(x86)/Steam', () => {
    expect(getSteamRoot(opts)).toBe('C:\\Program Files (x86)\\Steam');
  });

  test('getAppDataRoot = %APPDATA%', () => {
    expect(getAppDataRoot(opts)).toBe('C:\\Users\\tester\\AppData\\Roaming');
  });

  test('MOD_PATH (SoS) = <steamRoot>/steamapps/workshop/content/1162750', () => {
    expect(getWorkshopContentPath('songs_of_syx', opts)).toBe('C:\\Program Files (x86)\\Steam\\steamapps\\workshop\\content\\1162750');
  });

  test('MOD_PATH (RimWorld) = <steamRoot>/steamapps/workshop/content/294100', () => {
    expect(getWorkshopContentPath('rimworld', opts)).toBe('C:\\Program Files (x86)\\Steam\\steamapps\\workshop\\content\\294100');
  });

  test('OUTPUT_PATH (SoS) = <appData>/songsofsyx/mods', () => {
    expect(getGameModRoot('songs_of_syx', opts)).toBe('C:\\Users\\tester\\AppData\\Roaming\\songsofsyx\\mods');
  });

  test('OUTPUT_PATH (RimWorld) = <steamRoot>/steamapps/common/RimWorld/Mods', () => {
    expect(getGameModRoot('rimworld', opts)).toBe('C:\\Program Files (x86)\\Steam\\steamapps\\common\\RimWorld\\Mods');
  });
});

// ── darwin ────────────────────────────────────────────────────────────────────
describe('darwin Defaults', () => {
  const opts = { platform: 'darwin', homedir, env: {} };

  test('getSteamRoot = ~/Library/Application Support/Steam', () => {
    expect(getSteamRoot(opts)).toBe('/home/tester/Library/Application Support/Steam');
  });

  test('getAppDataRoot = ~/Library/Application Support', () => {
    expect(getAppDataRoot(opts)).toBe('/home/tester/Library/Application Support');
  });

  test('MOD_PATH (SoS) enthält 1162750 unter <steamRoot>', () => {
    expect(getWorkshopContentPath('songs_of_syx', opts)).toBe('/home/tester/Library/Application Support/Steam/steamapps/workshop/content/1162750');
  });

  test('OUTPUT_PATH (SoS) = <appData>/songsofsyx/mods', () => {
    expect(getGameModRoot('songs_of_syx', opts)).toBe('/home/tester/Library/Application Support/songsofsyx/mods');
  });
});

// ── linux (Default + XDG_DATA_HOME-Override) ─────────────────────────────────
describe('linux Defaults', () => {
  const opts = { platform: 'linux', homedir, env: {} };

  test('getSteamRoot (default) = ~/.local/share/Steam', () => {
    expect(getSteamRoot(opts)).toBe('/home/tester/.local/share/Steam');
  });

  test('getAppDataRoot (default) = ~/.local/share', () => {
    expect(getAppDataRoot(opts)).toBe('/home/tester/.local/share');
  });

  test('MOD_PATH (SoS) = <steamRoot>/steamapps/workshop/content/1162750', () => {
    expect(getWorkshopContentPath('songs_of_syx', opts)).toBe('/home/tester/.local/share/Steam/steamapps/workshop/content/1162750');
  });

  test('OUTPUT_PATH (SoS) = <appData>/songsofsyx/mods', () => {
    expect(getGameModRoot('songs_of_syx', opts)).toBe('/home/tester/.local/share/songsofsyx/mods');
  });

  test('XDG_DATA_HOME-Override: SteamRoot + AppData unter $XDG_DATA_HOME', () => {
    const xdg = { platform: 'linux', homedir, env: { XDG_DATA_HOME: '/mnt/custom/xdg' } };
    expect(getSteamRoot(xdg)).toBe('/mnt/custom/xdg/Steam');
    expect(getAppDataRoot(xdg)).toBe('/mnt/custom/xdg');
    expect(getWorkshopContentPath('songs_of_syx', xdg)).toBe('/mnt/custom/xdg/Steam/steamapps/workshop/content/1162750');
  });
});

// ── Steam-Library-Root-Erkennung (libraryfolders.vdf) ────────────────────────
describe('Steam-Library-Root-Erkennung (libraryfolders.vdf)', () => {
  const steamRoot = '/home/tester/.local/share/Steam';
  const vdfPath = path.posix.join(steamRoot, 'steamapps', 'libraryfolders.vdf');

  // Fake-fs: existiert nur die angegebenen Pfade
  const fakeFs = (existing) => ({
    existsSync: (p) => existing.includes(p),
    readFileSync: (p) => {
      if (p === vdfPath) return VDF_CONTENT;
      throw new Error(`readFileSync: unexpected path ${p}`);
    },
  });

  // Zwei zusätzliche Libraries: "/mnt/games/SteamLibrary" + Windows-Pfad mit Escapes
  const VDF_CONTENT = [
    '"libraryfolders"',
    '{',
    '\t"0" { "path" "/home/tester/.local/share/Steam" }',
    '\t"1" { "path" "/mnt/games/SteamLibrary" }',
    '\t"2" { "path" "D:\\\\Games\\\\SteamLibrary" }',
    '}',
  ].join('\n');

  test('getSteamLibraryRoots parst zusätzliche Library-Roots (inkl. Windows-Escapes)', () => {
    // platform explizit setzen, damit die VDF-Pfad-Separatoren unabhängig vom
    // Host-OS deterministisch sind (path.posix.join in diesem Test).
    const roots = getSteamLibraryRoots(steamRoot, { platform: 'linux', fs: fakeFs([vdfPath]) });
    expect(roots).toContain(steamRoot);
    expect(roots).toContain('/mnt/games/SteamLibrary');
    expect(roots).toContain('D:\\Games\\SteamLibrary');
  });

  test('getSteamLibraryRoots ohne VDF → nur primärer Root', () => {
    const roots = getSteamLibraryRoots(steamRoot, { platform: 'linux', fs: fakeFs([]) });
    expect(roots).toEqual([steamRoot]);
  });

  test('MOD_PATH bevorzugt den ersten Root mit existierendem Workshop-Ordner', () => {
    const altWorkshop = '/mnt/games/SteamLibrary/steamapps/workshop/content/1162750';
    const fsImpl = fakeFs([vdfPath, altWorkshop]);
    expect(getWorkshopContentPath('songs_of_syx', { platform: 'linux', homedir, env: {}, fs: fsImpl }))
      .toBe(altWorkshop);
  });

  test('Ohne injiziertes fs → deterministisch erster Root (kein existsSync)', () => {
    expect(getWorkshopContentPath('songs_of_syx', { platform: 'linux', homedir, env: {} }))
      .toBe('/home/tester/.local/share/Steam/steamapps/workshop/content/1162750');
  });
});

// ── getPlatformDefaults (Aggregat) ────────────────────────────────────────────
describe('getPlatformDefaults (Aggregat)', () => {
  test('liefert konsistente Felder für linux (XDG-Override)', () => {
    const pd = getPlatformDefaults('songs_of_syx', { platform: 'linux', homedir, env: { XDG_DATA_HOME: '/mnt/custom/xdg' } });
    expect(pd.platform).toBe('linux');
    expect(pd.steamRoot).toBe('/mnt/custom/xdg/Steam');
    expect(pd.appData).toBe('/mnt/custom/xdg');
    expect(pd.modPath).toBe('/mnt/custom/xdg/Steam/steamapps/workshop/content/1162750');
    expect(pd.outputPath).toBe('/mnt/custom/xdg/songsofsyx/mods');
    expect(pd.libraryRoots[0]).toBe('/mnt/custom/xdg/Steam');
  });

  test('GAME_APP_IDS sind die erwarteten Steam-App-IDs', () => {
    expect(GAME_APP_IDS.songs_of_syx).toBe('1162750');
    expect(GAME_APP_IDS.rimworld).toBe('294100');
  });

  test('start.js Fallback nutzt platform-defaults (kein Windows-Hardcode mehr)', () => {
    const startJs = require('fs').readFileSync(path.join(__dirname, '..', '..', 'start.js'), 'utf-8');
    expect(startJs).toContain('require(\'./core/utils/platform-defaults\')');
    expect(startJs).not.toContain('MOD_PATH="C:\\\\Program Files');
  });
});
