'use strict';

/**
 * platform-defaults.js — Plattformabhängige Standard-Pfade für das Onboarding.
 *
 * Berechnet Steam-Workshop-Root (MOD_PATH) und Spiel-Mod-Root (OUTPUT_PATH)
 * aus SteamRoot + AppData, plattform-spezifisch für win32/darwin/linux.
 *
 * Pur + injizierbar: platform, env, homedir und fs werden als Optionen
 * übergeben (Default = echte Umgebung), damit die Logik auf jedem Host
 * für alle Plattformen deterministisch testbar ist (core/tests/…).
 *
 * Abweichung von den Plugins (bewusst):
 *   - Linux nutzt XDG_DATA_HOME statt hartkodiert ~/.local/share
 *   - Steam-Library-Erkennung via steamapps/libraryfolders.vdf
 *     (zusätzliche Library-Roots; bestehende Workshop-Ordner gewinnen)
 */

const os = require('os');
const fs = require('fs');

// ── Game → Steam-AppID (Workshop-Content-Verzeichnis) ────────────────
const GAME_APP_IDS = {
  songs_of_syx: '1162750',
  rimworld: '294100',
};

/** Pfad-Teile mit plattform-typischem Separator verbinden (deterministisch). */
function join(platform, ...parts) {
  return parts.join(platform === 'win32' ? '\\' : '/');
}

/**
 * Steam-Root pro Plattform.
 * @returns {string} z.B. "C:\Program Files (x86)\Steam" / "~/Library/Application Support/Steam" / "$XDG_DATA_HOME/Steam"
 */
function getSteamRoot({ platform = process.platform, env = process.env, homedir = os.homedir } = {}) {
  const home = homedir();
  if (platform === 'win32') {
    return join(platform, env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Steam');
  }
  if (platform === 'darwin') {
    return join(platform, home, 'Library', 'Application Support', 'Steam');
  }
  // linux (auch Fallback für unbekannte Plattformen)
  return join(platform, env.XDG_DATA_HOME || join(platform, home, '.local', 'share'), 'Steam');
}

/**
 * AppData-Root pro Plattform.
 * @returns {string} z.B. "%APPDATA%" / "~/Library/Application Support" / "$XDG_DATA_HOME"
 */
function getAppDataRoot({ platform = process.platform, env = process.env, homedir = os.homedir } = {}) {
  const home = homedir();
  if (platform === 'win32') {
    return env.APPDATA || join(platform, home, 'AppData', 'Roaming');
  }
  if (platform === 'darwin') {
    return join(platform, home, 'Library', 'Application Support');
  }
  return env.XDG_DATA_HOME || join(platform, home, '.local', 'share');
}

/**
 * Steam-Library-Roots inkl. zusätzlicher Libraries aus
 * <steamRoot>/steamapps/libraryfolders.vdf. Primärer Root kommt zuerst.
 * @param {string} steamRoot
 * @param {{fs?: object}} [opts] — injizierbares fs (default: echtes fs)
 * @returns {string[]}
 */
function getSteamLibraryRoots(steamRoot, { platform = process.platform, fs: fsImpl = fs } = {}) {
  const roots = [steamRoot];
  // WICHTIG: injizierte Plattform nutzen (nicht process.platform), damit die
  // VDF-Pfad-Separatoren zur simulierten Plattform passen (kein Misch-Mix).
  const vdfPath = join(platform, steamRoot, 'steamapps', 'libraryfolders.vdf');
  let content = null;
  try {
    if (fsImpl.existsSync(vdfPath)) content = fsImpl.readFileSync(vdfPath, 'utf-8');
  } catch (_) { /* VDF optional */ }
  if (!content) return roots;

  // Steam VDF: "path" "C:\\SteamLibrary" (Windows escaped) oder "/mnt/games"
  const re = /"path"\s+"([^"]+)"/g;
  let m;
  while ((m = re.exec(content)) !== null) {
    const lib = m[1].replace(/\\\\/g, '\\');
    if (lib && !roots.includes(lib)) roots.push(lib);
  }
  return roots;
}

/**
 * Workshop-Content-Pfad (MOD_PATH) für ein Spiel.
 * Prüft Library-Roots (VDF-Erkennung) und bevorzugt den ersten Root, dessen
 * Workshop-Content-Ordner existiert. Ohne injiziertes fs → deterministisch
 * erster Root (kein existsSync).
 * @param {string} [gameId='songs_of_syx']
 * @param {object} [opts]
 * @returns {string} z.B. "<steamRoot>/steamapps/workshop/content/<appId>"
 */
function getWorkshopContentPath(gameId = 'songs_of_syx', opts = {}) {
  const appId = GAME_APP_IDS[gameId] || GAME_APP_IDS.songs_of_syx;
  const steamRoot = getSteamRoot(opts);
  const roots = getSteamLibraryRoots(steamRoot, opts);
  for (const root of roots) {
    const candidate = join(opts.platform || process.platform, root, 'steamapps', 'workshop', 'content', appId);
    if (opts.fs && opts.fs.existsSync) {
      if (opts.fs.existsSync(candidate)) return candidate;
    } else {
      return candidate; // ohne fs: erster Root, deterministisch
    }
  }
  return join(opts.platform || process.platform, roots[0], 'steamapps', 'workshop', 'content', appId);
}

/**
 * Spiel-Mod-Root (OUTPUT_PATH).
 * SoS: <appData>/songsofsyx/mods · RimWorld: <steamRoot>/steamapps/common/RimWorld/Mods
 * @param {string} [gameId='songs_of_syx']
 * @param {object} [opts]
 * @returns {string}
 */
function getGameModRoot(gameId = 'songs_of_syx', opts = {}) {
  const platform = opts.platform || process.platform;
  if (gameId === 'rimworld') {
    const steamRoot = getSteamRoot(opts);
    return join(platform, steamRoot, 'steamapps', 'common', 'RimWorld', 'Mods');
  }
  return join(platform, getAppDataRoot(opts), 'songsofsyx', 'mods');
}

/**
 * Kompletter Plattform-Default-Block für .env-Defaults (start.js).
 * @param {string} [gameId='songs_of_syx']
 * @param {object} [opts]
 * @returns {{platform, steamRoot, appData, libraryRoots, modPath, outputPath}}
 */
function getPlatformDefaults(gameId = 'songs_of_syx', opts = {}) {
  const platform = opts.platform || process.platform;
  const steamRoot = getSteamRoot(opts);
  return {
    platform,
    steamRoot,
    appData: getAppDataRoot(opts),
    libraryRoots: getSteamLibraryRoots(steamRoot, opts),
    modPath: getWorkshopContentPath(gameId, opts),
    outputPath: getGameModRoot(gameId, opts),
  };
}

module.exports = {
  GAME_APP_IDS,
  join,
  getSteamRoot,
  getAppDataRoot,
  getSteamLibraryRoots,
  getWorkshopContentPath,
  getGameModRoot,
  getPlatformDefaults,
};
