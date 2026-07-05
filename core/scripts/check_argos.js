const { execSync, spawnSync } = require('child_process');
const prompts = require('prompts');

// Cache to prevent infinite loops during a session
let argosInstalledCache = null;
// Cache the detected Python interpreter — the detection probe is expensive (spawnSync)
let _pythonCache = null;
// Failure cooldown with exponential backoff: after ETIMEDOUT, retry interval
// doubles (60s→120s→240s, cap 5min) to prevent 23× GUI-poll-spam.
let _lastArgosFailureTime = 0;
let _argosCooldownMs = 30000; // Start: 30s
const ARGOS_COOLDOWN_CAP_MS = 300000; // Cap: 5min
// Result cache for checkArgosLanguages — prevents spawning Python on every GUI poll.
// Languages don't change between polls, so cache for 60s (matching GUI poll intervals).
let _langCheckCache = {};        // { [targetLangs_key]: { result, timestamp } }
const LANG_CHECK_CACHE_TTL_MS = 60000; // 60s
// Result cache for getAvailableArgosLanguages — same rationale.
let _availableLangsCache = null; // { result, timestamp }
const AVAILABLE_LANGS_CACHE_TTL_MS = 60000; // 60s

/**
 * Checks if Argos is in failure cooldown. If cooldown has expired,
 * resets the state so the next call can try again.
 * @returns {boolean}
 */
function isArgosOnCooldown() {
  if (_lastArgosFailureTime === 0) return false;
  const elapsed = Date.now() - _lastArgosFailureTime;
  if (elapsed < _argosCooldownMs) {
    return true;
  }
  // Cooldown expired — reset and try again
  _lastArgosFailureTime = 0;
  _argosCooldownMs = 30000; // Reset to base on success
  return false;
}

/**
 * Marks an Argos failure and starts/extends cooldown.
 * Also invalidates the installed cache so callers don't keep trying.
 * Cooldown doubles each failure: 30s → 60s → 120s → 240s → 300s (cap).
 */
function markArgosFailure() {
  _lastArgosFailureTime = Date.now();
  _argosCooldownMs = Math.min(_argosCooldownMs * 2, ARGOS_COOLDOWN_CAP_MS);
  argosInstalledCache = null;
  _pythonCache = null;
  _langCheckCache = {};
  _availableLangsCache = null;
  console.warn(`[ARGOS] In cooldown für ${Math.round(_argosCooldownMs / 1000)}s — nächster Versuch in ${Math.round(_argosCooldownMs / 1000)}s`);
}

/**
 * Detects the available Python interpreter with a robust fallback chain.
 * Verifies that the interpreter can actually RUN code (not just --version),
 * which filters out the Windows Store stub that hangs on stdin piping.
 * Result is cached for the session — call clearPythonCache() to reset.
 * @returns {string} The first working command, or 'python' as last resort
 */
function getPython() {
  if (_pythonCache !== null) return _pythonCache;
  const commands = ['python', 'python3', 'py'];
  for (const cmd of commands) {
    try {
      // Step 1: Quick version check (filters out non-existent commands)
      execSync(`${cmd} --version`, { stdio: 'ignore', timeout: 3000, ...(process.platform === 'win32' ? { windowsHide: true, creationFlags: 0x08000000 } : {}) });
      // Step 2: REAL code execution check (filters out Windows Store stub)
      // The Store stub passes --version but hangs on spawnSync with stdin
      const probe = spawnSync(cmd, ['-c', 'print("ok")'], { encoding: 'utf-8', timeout: 3000, ...(process.platform === 'win32' ? { windowsHide: true, creationFlags: 0x08000000 } : {}) });
      if (probe.status === 0 && probe.stdout && probe.stdout.includes('ok')) {
        _pythonCache = cmd;
        console.log(`[PYTHON] Detected: ${cmd}`);
        return cmd;
      }
      console.warn(`[PYTHON] "${cmd}" passed --version but fails code execution (likely Store stub) — skipping`);
    } catch (e) {}
  }
  _pythonCache = 'python'; // Fallback
  return _pythonCache;
}

function _clearPythonCache() { _pythonCache = null; }

// Alias for compatibility with the Multi-Language Model Plan (P1a).
const detectPython = getPython;

function isArgosInstalled() {
  if (argosInstalledCache !== null) return argosInstalledCache;
  const python = getPython();
  try {
    execSync(`${python} -c "import argostranslate"`, { stdio: 'ignore', ...(process.platform === 'win32' ? { windowsHide: true, creationFlags: 0x08000000 } : {}) });
    argosInstalledCache = true;
    return true;
  } catch (e) {
    argosInstalledCache = false;
    return false;
  }
}

/**
 * Invalidates the cached install state. Useful after `ensureArgos()` or
 * `installArgosLanguage()` to force the next `isArgosInstalled()` call
 * to re-evaluate (e.g. when chaining wizard steps).
 */
function clearArgosCache() {
  argosInstalledCache = null;
  _langCheckCache = {};
  _availableLangsCache = null;
}

async function ensureArgos() {
  if (isArgosInstalled()) return true;

  console.log('[!] Argos Translate (lokale KI) wurde nicht gefunden.');

  if (process.env.GUI_HEALTH_CHECK === 'true') {
    return false;
  }

  if (argosInstalledCache === false && process.env.ARGOS_INSTALL_ATTEMPTED) {
    return false;
  }

  const { install } = await prompts({
    type: 'confirm',
    name: 'install',
    message: 'Moechtest du Argos Translate (kostenlose lokale Uebersetzung) jetzt installieren?',
    initial: true
  });

  if (install) {
    process.env.ARGOS_INSTALL_ATTEMPTED = 'true';
    const python = getPython();
    try {
      console.log(`[INFO] Installiere Argos Translate via ${python} -m pip...`);
      execSync(`${python} -m pip install --upgrade pip`, { stdio: 'ignore', ...(process.platform === 'win32' ? { windowsHide: true, creationFlags: 0x08000000 } : {}) });
      execSync(`${python} -m pip install argostranslate`, { stdio: 'inherit', ...(process.platform === 'win32' ? { windowsHide: true, creationFlags: 0x08000000 } : {}) });
      argosInstalledCache = true;
      console.log('[OK] Argos Translate erfolgreich installiert.');
      return true;
    } catch (e) {
      console.error('[ERROR] Installation fehlgeschlagen. Bitte installiere Python manuell und stelle sicher, dass pip verfuegbar ist.');
      console.error(`Technischer Fehler: ${e.message}`);
      return false;
    }
  }
  return false;
}

/**
 * Lists all Argos language packages that are currently installed locally.
 * Uses Python because the model manifest lives in the argostranslate package.
 * @returns {Promise<Array<{code: string, name: string}>>} Installed languages, empty on error
 */
async function getAvailableArgosLanguages() {
  // Result cache: installed languages don't change between GUI polls.
  // Cache for 60s to prevent spawning Python on every settings/status panel poll.
  if (_availableLangsCache && (Date.now() - _availableLangsCache.timestamp) < AVAILABLE_LANGS_CACHE_TTL_MS) {
    return _availableLangsCache.result;
  }
  // Skip if in failure cooldown (prevents 23× ETIMEDOUT from GUI polling)
  if (isArgosOnCooldown()) {
    return [];
  }
  const python = getPython();
  if (!isArgosInstalled()) return [];
  const script = [
    'import json',
    'try:',
    '  from argostranslate import translate',
    '  languages = translate.get_installed_languages()',
    '  result = [{"code": lang.code, "name": lang.name} for lang in languages]',
    '  print(json.dumps(result))',
    'except Exception as e:',
    '  print(json.dumps({"error": str(e)}))'
  ].join('\n');
  try {
    const result = spawnSync(python, ['-'], { input: script, encoding: 'utf-8', timeout: 5000, ...(process.platform === 'win32' ? { windowsHide: true, creationFlags: 0x08000000 } : {}) });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(result.stderr || `Python exited with code ${result.status}`);
    const out = result.stdout;
    const parsed = JSON.parse(out.trim());
    if (parsed && parsed.error) {
      console.warn(`[WARN] getAvailableArgosLanguages: ${parsed.error}`);
      return [];
    }
    const langList = Array.isArray(parsed) ? parsed : [];
    _availableLangsCache = { result: langList, timestamp: Date.now() };
    return langList;
  } catch (e) {
    console.warn(`[WARN] getAvailableArgosLanguages fehlgeschlagen: ${e.message}`);
    // ETIMEDOUT → cooldown einleiten (verhindert 23× Wiederholungen)
    markArgosFailure();
    return [];
  }
}

/**
 * Checks which of the given target languages have ANY installed translation model.
 * NOT limited to EN→XX — checks all installed pairs (DE→FR, FR→ES, etc.).
 * A language is considered 'installed' if it appears as source OR target in any
 * installed Argos translation pair.
 * @param {string[]} targetLangs - ISO 639-1 codes (e.g. ['de', 'fr', 'pl'])
 * @returns {Promise<{[code: string]: boolean}>} Map of code -> installed (false on error for all)
 */
async function checkArgosLanguages(targetLangs) {
  if (!Array.isArray(targetLangs) || targetLangs.length === 0) return {};
  if (!isArgosInstalled()) {
    return Object.fromEntries(targetLangs.map(code => [code, false]));
  }
  // Result cache: languages don't change between GUI polls. Cache for 60s
  // to prevent spawning a Python process on every settings/status panel click.
  const cacheKey = targetLangs.slice().sort().join(',');
  const cached = _langCheckCache[cacheKey];
  if (cached && (Date.now() - cached.timestamp) < LANG_CHECK_CACHE_TTL_MS) {
    return cached.result;
  }
  // Also skip if Argos is in failure cooldown (same as getAvailableArgosLanguages)
  if (isArgosOnCooldown()) {
    return Object.fromEntries(targetLangs.map(code => [code, false]));
  }
  const python = getPython();
  const codesJson = JSON.stringify(targetLangs);
  // BUGFIX: Check ALL installed translation pairs, not just EN→XX.
  // Argos supports DE→FR, FR→ES, etc. A language is 'installed' if it appears
  // as source OR target in any installed pair. This matches getAvailableArgosLanguages()
  // behavior and the GUI's language status display.
  const script = [
    'import json, sys',
    'try:',
    '  target_codes = set(json.loads(sys.argv[1]))',
    '  from argostranslate import translate',
    '  installed = translate.get_installed_languages()',
    '  # Collect all codes that appear in any installed translation pair',
    '  reachable = set()',
    '  for lang in installed:',
    '    for t in lang.translations_from:',
    '      reachable.add(lang.code)',
    '      reachable.add(t.to_lang.code)',
    '    for t in lang.translations_to:',
    '      reachable.add(lang.code)',
    '      reachable.add(t.from_lang.code)',
    '  available = {code: code in reachable for code in target_codes}',
    '  print(json.dumps(available))',
    'except Exception as e:',
    '  # Fallback: check EN→XX only (original behavior)',
    '  try:',
    '    target_codes = set(json.loads(sys.argv[1]))',
    '    from argostranslate import translate',
    '    available = {}',
    '    for code in target_codes:',
    '      available[code] = translate.get_translation_from_codes("en", code) is not None',
    '    print(json.dumps(available))',
    '  except Exception as e2:',
    '    print(json.dumps({"error": str(e2)}))'
  ].join('\n');
  try {
    // Inline codesJson directly into the script to avoid sys.argv + shell escaping issues on Windows.
    // codesJson is already a valid Python literal (e.g. ["de"]). Replace BOTH sys.argv[1] references.
    const fullScript = script.replace(/json\.loads\(sys\.argv\[1\]\)/g, codesJson);
    const result = spawnSync(python, ['-'], { input: fullScript, encoding: 'utf-8', timeout: 20000, ...(process.platform === 'win32' ? { windowsHide: true, creationFlags: 0x08000000 } : {}) });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(result.stderr || `Python exited with code ${result.status}`);
    const out = result.stdout;
    const parsed = JSON.parse(out.trim());
    if (parsed && parsed.error) {
      console.warn(`[WARN] checkArgosLanguages: ${parsed.error}`);
      return Object.fromEntries(targetLangs.map(code => [code, false]));
    }
    const langResult = parsed || {};
    _langCheckCache[cacheKey] = { result: langResult, timestamp: Date.now() };
    return langResult;
  } catch (e) {
    console.warn(`[WARN] checkArgosLanguages fehlgeschlagen: ${e.message}`);
    // ETIMEDOUT → cooldown einleiten
    markArgosFailure();
    return Object.fromEntries(targetLangs.map(code => [code, false]));
  }
}

/**
 * Installs the Argos language model for EN→{langCode}.
 * Prefers the modern CLI: `python -m argostranslate.cli download en {code}`.
 * Falls back to the Python API on failure.
 * @param {string} langCode - Target language code (e.g. 'de', 'fr')
 * @returns {Promise<boolean>} true on success
 */
async function installArgosLanguage(langCode) {
  if (!langCode || typeof langCode !== 'string' || !/^[a-z]{2}(-[A-Z]{2})?$/.test(langCode)) {
    console.warn(`[WARN] installArgosLanguage: ungueltiger Sprachcode "${langCode}"`);
    return false;
  }
  if (!isArgosInstalled()) {
    console.warn('[WARN] installArgosLanguage: argostranslate nicht installiert. Bitte zuerst ensureArgos() aufrufen.');
    return false;
  }
  // Invalidate language caches so next GUI poll sees the newly installed language
  _langCheckCache = {};
  _availableLangsCache = null;
  const python = getPython();
  console.log(`[INFO] Installiere Argos-Sprachmodell: en -> ${langCode}...`);

  // Primary: Modern CLI
  try {
    execSync(`${python} -m argostranslate.cli download en ${langCode}`, { stdio: 'inherit', timeout: 180000, ...(process.platform === 'win32' ? { windowsHide: true, creationFlags: 0x08000000 } : {}) });
    console.log(`[OK] Argos-Sprachmodell en -> ${langCode} installiert.`);
    return true;
  } catch (e) {
    console.warn(`[WARN] CLI-Download fehlgeschlagen (${e.message}). Versuche Fallback...`);
  }

  // Fallback: Python API
  const script = [
    'from argostranslate import package',
    'package.update_package_index()',
    'for pkg in package.get_available_packages():',
    `    if pkg.from_code == 'en' and pkg.to_code == '${langCode}':`,
    '        path = pkg.download()',
    '        package.install_from_path(path)',
    '        break',
    'else:',
    `    raise SystemExit('Kein Paket fuer en -> ${langCode} verfuegbar.')`,
    'print("OK")'
  ].join('\n');
  try {
    const result = spawnSync(python, ['-'], { input: script, stdio: 'inherit', timeout: 180000, ...(process.platform === 'win32' ? { windowsHide: true, creationFlags: 0x08000000 } : {}) });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`Python exited with code ${result.status}`);
    console.log(`[OK] Argos-Sprachmodell en -> ${langCode} installiert (Fallback-Methode).`);
    return true;
  } catch (e) {
    console.error(`[ERROR] Argos-Installation fuer ${langCode} fehlgeschlagen: ${e.message}`);
    return false;
  }
}

if (require.main === module) {
  ensureArgos().then(ok => process.exit(ok ? 0 : 1));
}

module.exports = {
  ensureArgos,
  isArgosInstalled,
  clearArgosCache,
  getPython,
  detectPython,
  getAvailableArgosLanguages,
  checkArgosLanguages,
  installArgosLanguage
};
