/**
 * plugin-registry.js — Game plugin registry and factory.
 *
 * Maps game identifiers to plugin classes so index.js and export_stage2.js
 * can instantiate the correct plugin based on CONFIG.GAME or the GAME env var.
 *
 * To add a new game: register its plugin class here, then set GAME=your_game.
 */

const SongsOfSyxPlugin = require('./plugins/SongsOfSyxPlugin');
const RimWorldPlugin = require('./plugins/RimWorldPlugin');

const DEFAULT_GAME = 'songs_of_syx';

const PLUGIN_REGISTRY = {
  'songs_of_syx': SongsOfSyxPlugin,
  'rimworld': RimWorldPlugin
};

/**
 * Creates a plugin instance for the given game.
 * Falls back to SongsOfSyxPlugin if the game is unknown or not specified.
 * @param {string} gameName  Game identifier (e.g. 'songs_of_syx')
 * @returns {GamePlugin}  Instantiated plugin
 */
function createPlugin(gameName) {
  const PluginClass = PLUGIN_REGISTRY[gameName] || PLUGIN_REGISTRY[DEFAULT_GAME];
  return new PluginClass();
}

// ─── Active Plugin Cache (Lazy Lookup) ─────────────────────────────────
// Hot-swap-capable pointer to the currently selected game plugin.
//
// Purpose: When the user switches games in the GUI, the legacy module-load
// caches (sos-runtime.js etc.) used to stay stuck at the boot-time game.
// Now ALL legacy cache sites go through one shared lookup here:
//
//   setActiveGame(gameId)  ← called by GUI POST /api/game when user picks a game
//   getActivePlugin()      ← every sync-time caller reads from here
//   createPlugin(gameName) ← still works as a one-shot factory for paths
//
// Architecture (v0.26):
//   - _activeGameId defaults to process.env.GAME || DEFAULT_GAME.
//   - setActiveGame() updates the pointer + pre-populates cache so the next
//     getActivePlugin() returns the new game without re-creation churn.
//   - getActivePlugin() is cache-by-key: same game-id returns same instance.
//
// KNOWN LIMITATION: core/index.js:53-63 has module-scope caches
// (activePlugin, gameAdapter, _plugin attachments on buildBatchPrompt/
// buildContextPacket/validateFileSyntax/shieldPlaceholders + Planner/
// RuntimeOps/TranslationRuntime instances bound at boot). Those do NOT
// hot-swap on setActiveGame(). A server restart (POST /api/action/kill-all
// + relaunch) is still required for the full engine (LLM prompts, parser,
// validator, file-ops) to flip to the new game. The cache-by-key here
// already fixes the most user-visible bug (synchronizer). The
// core/index.js hot-swap is tracked as a v0.27 refactor.
let _activeGameId = process.env.GAME || DEFAULT_GAME;
const _pluginCache = new Map();

function getActivePlugin() {
  if (!_pluginCache.has(_activeGameId)) {
    const instance = createPlugin(_activeGameId);
    _pluginCache.set(_activeGameId, instance);
    return instance;
  }
  return _pluginCache.get(_activeGameId);
}

function setActiveGame(gameId) {
  if (!gameId || !PLUGIN_REGISTRY[gameId]) {
    throw new Error(`setActiveGame: unknown game '${gameId}' (valid: ${Object.keys(PLUGIN_REGISTRY).join(', ')})`);
  }
  _activeGameId = gameId;
  // Idempotent: reuse existing cache entry if present. Multiple calls to
  // setActiveGame('rimworld') MUST return the same instance — otherwise
  // future per-plugin state (sessionCaches, accumulators, etc.) would be
  // silently dropped on every hover/re-click. SSoT for active game.
  if (!_pluginCache.has(gameId)) {
    _pluginCache.set(gameId, createPlugin(gameId));
  }
}

/**
 * Get the list of available games for the GUI dropdown.
 * Returns shape: [{ id, label }]
 */
function getAvailableGames() {
  return Object.keys(PLUGIN_REGISTRY).map(id => ({
    id,
    label: id === 'songs_of_syx' ? 'Songs of Syx' : id === 'rimworld' ? 'RimWorld' : id
  }));
}

module.exports = { PLUGIN_REGISTRY, createPlugin, DEFAULT_GAME, getActivePlugin, setActiveGame, getAvailableGames };
