/**
 * sos-runtime.js — Thin delegation layer for game-specific launcher config.
 *
 * v0.26 GAME-SWITCH HOT-FIX (commit-cache-invalidierung — applied iteratively):
 *   Round-1: Replaced module-scope `_activePlugin` (cached at boot via
 *            process.env.GAME || DEFAULT_GAME) with delegation to
 *            plugin-registry.getActivePlugin(). The chain is now controlled
 *            by setActiveGame(newGame) so the GUI's POST /api/game actually
 *            takes effect.
 *   Round-3: Replaced broken _safe() helper with inline guards. The previous
 *            _safe invocation `result(content)` threw TypeError when method
 *            was missing (the fallback returned a value, which was then
 *            mistakenly called as a function). Inline guards keep type-safe
 *            defaulting per-method without helper-side abstraction.
 *
 * Architecture (final):
 *   - On every call, fetch active plugin via plugin-registry.getActivePlugin()
 *     (cache-by-key, no churn).
 *   - If the active plugin implements the method: delegate.
 *   - If the active plugin does NOT implement the method: return a sensible
 *     non-SoS default so the synchronizer does NOT crash under RimWorld.
 *   - Songs of Syx legacy semantics preserved for the SoS case.
 *
 * KNOWN LIMITATIONS (out of v0.26 hot-fix scope, tracked as follow-ups):
 *   - core/index.js (line 53-63): activePlugin/gameAdapter/_plugin
 *     attachments bootstrapped to the boot-time game. A server restart
 *     (POST /api/action/kill-all + relaunch) is still required for the
 *     LLM prompt builder, parser, validator, and file-ops to flip to the
 *     new game. POST /api/game now returns restartRequired: true
 *     (honest signal).
 *   - reset_now.js / reset-ops.js consume SETTINGS_PATH. Under RimWorld
 *     SETTINGS_PATH is null → fs.writeFile crashes. Consumers should
 *     guard with `if (!SETTINGS_PATH) return;` (RED #1 follow-up).
 */

const { getActivePlugin } = require('./plugin-registry');

function parseSoSConfig(content) {
  const plugin = getActivePlugin();
  if (plugin && typeof plugin.parseSoSConfig === 'function') {
    return plugin.parseSoSConfig(content);
  }
  // RimWorld (and future plugins): no SoS-style launcher config → empty mods.
  return { mods: [] };
}

function stringifySoSConfig(originalContent, mods) {
  const plugin = getActivePlugin();
  if (plugin && typeof plugin.stringifySoSConfig === 'function') {
    return plugin.stringifySoSConfig(originalContent, mods);
  }
  // No-op round-trip for non-SoS games.
  return originalContent;
}

async function getActiveMods(settingsPath = null) {
  const plugin = getActivePlugin();
  if (plugin && typeof plugin.getActiveMods === 'function') {
    return plugin.getActiveMods(settingsPath);
  }
  return [];
}

async function syncLauncherSettings(options) {
  const plugin = getActivePlugin();
  if (plugin && typeof plugin.syncLauncherSettings === 'function') {
    return plugin.syncLauncherSettings(options);
  }
  return { ok: false, skipped: true, reason: 'Plugin does not implement syncLauncherSettings (non-SoS launcher config)' };
}

module.exports = {
  getActiveMods,
  syncLauncherSettings,
  parseSoSConfig,
  stringifySoSConfig,
  get SETTINGS_PATH() {
    const plugin = getActivePlugin();
    if (plugin && typeof plugin.getLauncherSettingsPath === 'function') {
      return plugin.getLauncherSettingsPath();
    }
    // null means: "this game does not use SoS-style launcher settings".
    // Consumers (reset_now.js, reset-ops.js) MUST handle null safely.
    return null;
  }
};
