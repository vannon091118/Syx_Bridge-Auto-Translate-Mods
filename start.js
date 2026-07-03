#!/usr/bin/env node
/**
 * SyxBridge Launcher — Cross-platform Node.js entry point.
 * Replaces fragile start.bat logic (no try/catch, Windows-only port-kill,
 * CLI-args space breakage) with a robust, maintainable launcher.
 *
 * Usage:
 *   node start.js              → GUI mode (starts backend + opens browser)
 *   node start.js --cli ...    → CLI mode (passes args to core/index.js)
 *   node start.js --kill       → Kill old backend process before starting
 *   start.bat                  → Thin wrapper that just calls this file
 */

const { spawn, execSync, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

// Windows: suppress terminal popups for all child processes
const WIN_HIDE = os.platform() === 'win32' ? { windowsHide: true, creationFlags: 0x08000000 } : {};

// ─── Constants ────────────────────────────────────────────────────────────────
const ROOT = __dirname;
const CORE = path.join(ROOT, 'core');
const GUI_PORT = 3000;
const BROWSER_WAIT_MS = 500; // GUI server starts instantly — no need to wait for full init
const PID_FILE = path.join(CORE, '.syxbridge.pid');

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Log with timestamp and tag. */
function log(tag, msg) { console.log(`[${tag}] ${msg}`); }
function warn(tag, msg) { console.warn(`[${tag}] ${msg}`); }
function fail(tag, msg) { console.error(`[${tag}] ${msg}`); }

/**
 * Kill old backend process using the PID file written by a previous launch.
 * This catches instances that moved to a different port (e.g. 3001) and
 * would be invisible to killPortProcess().
 */
function killOldByPidFile() {
  try {
    if (!fs.existsSync(PID_FILE)) return;
    const oldPid = parseInt(fs.readFileSync(PID_FILE, 'utf-8').trim(), 10);
    if (!oldPid || isNaN(oldPid)) { fs.unlinkSync(PID_FILE); return; }
    // Check if process is still alive
    try {
      process.kill(oldPid, 0); // signal 0 = existence check
    } catch {
      // Process is dead — clean up stale PID file
      try { fs.unlinkSync(PID_FILE); } catch {}
      return;
    }
    log('INFO', `Alte Instanz via PID-Datei gefunden (PID: ${oldPid}). Beende...`);
    const platform = os.platform();
    if (platform === 'win32') {
      try { execSync(`taskkill /F /T /PID ${oldPid}`, { timeout: 5000, ...WIN_HIDE }); } catch {}
    } else {
      try { process.kill(oldPid, 'SIGTERM'); } catch {}
    }
    try { fs.unlinkSync(PID_FILE); } catch {}
  } catch (e) {
    warn('WARN', `PID-Cleanup fehlgeschlagen: ${e.message}`);
  }
}

/**
 * Kill any process listening on GUI_PORT.
 * Cross-platform: uses netstat on Windows, lsof/fuser on Unix.
 */
async function killPortProcess() {
  const platform = os.platform();
  let pids = [];

  try {
    if (platform === 'win32') {
      // netstat -ano | findstr ":3000" | findstr "LISTENING"
      const out = execSync('netstat -ano', { encoding: 'utf-8', timeout: 5000, ...WIN_HIDE });
      const lines = out.split(/\r?\n/);
      for (const line of lines) {
        if (line.includes(`:${GUI_PORT}`) && line.includes('LISTENING')) {
          const parts = line.trim().split(/\s+/);
          const pid = parts[parts.length - 1];
          if (/^\d+$/.test(pid)) pids.push(pid);
        }
      }
    } else {
      // Unix: lsof -ti :PORT or fuser PORT/tcp
      try {
        const out = execSync(`lsof -ti :${GUI_PORT}`, { encoding: 'utf-8', timeout: 5000 });
        pids = out.trim().split(/\n/).filter(Boolean);
      } catch {
        try {
          const out = execSync(`fuser ${GUI_PORT}/tcp 2>/dev/null`, { encoding: 'utf-8', timeout: 5000 });
          pids = out.trim().split(/\s+/).filter(Boolean);
        } catch { /* no listeners */ }
      }
    }

    if (pids.length > 0) {
      log('INFO', `Alte Instanz auf Port ${GUI_PORT} gefunden (PID: ${pids.join(', ')}). Beende...`);
      for (const pid of pids) {
        try {
          process.kill(Number(pid), 'SIGTERM');
        } catch {
          // On Windows, use taskkill for forceful termination
          if (platform === 'win32') {
            try { execSync(`taskkill /F /T /PID ${pid}`, { timeout: 3000, ...WIN_HIDE }); } catch { /* already dead */ }
          } else {
            try { process.kill(Number(pid), 'SIGKILL'); } catch { /* already dead */ }
          }
        }
      }
      // Wait for sockets to release
      await new Promise(r => setTimeout(r, 1500));
    }
  } catch (e) {
    // Non-fatal — proceed even if cleanup fails
    warn('WARN', `Port-Cleanup fehlgeschlagen: ${e.message}`);
  }
}

/**
 * Parse command-line flags from process.argv.
 * Returns { killOld, isGui, passthroughArgs }
 */
function parseArgs() {
  const args = process.argv.slice(2);
  let killOld = false;
  let isGui = true; // default = GUI mode
  const passthroughArgs = [];

  for (const arg of args) {
    if (arg === '--kill') {
      killOld = true;
    } else if (arg === '--cli') {
      isGui = false;
    } else {
      passthroughArgs.push(arg);
    }
  }

  // --cli overrides --gui (last one wins for explicit modes)
  if (args.includes('--gui')) isGui = true;
  if (args.includes('--cli')) isGui = false;

  return { killOld, isGui, passthroughArgs };
}

/**
 * Ensure core/node_modules exists. Run npm install if not.
 */
async function ensureDependencies() {
  const nodeModules = path.join(CORE, 'node_modules');
  if (!fs.existsSync(nodeModules)) {
    log('INFO', 'Erstmalige Einrichtung: Installiere Abhängigkeiten...');
    log('INFO', '  Dies kann beim ersten Mal 1–2 Minuten dauern.');
    try {
      execSync('npm install --no-audit --no-fund --loglevel error', {
        cwd: CORE,
        stdio: 'inherit',
        timeout: 120000,
        ...WIN_HIDE,
      });
      log('OK', 'Einrichtung abgeschlossen.');
    } catch (e) {
      fail('FEHLER', 'Installation der Abhängigkeiten fehlgeschlagen.');
      fail('FEHLER', 'Bitte stelle sicher, dass eine Internetverbindung besteht.');
      process.exit(1);
    }
  }
}

/**
 * Create core/.env from .env.example or sensible defaults if missing.
 */
function ensureEnvFile() {
  const envPath = path.join(CORE, '.env');
  if (fs.existsSync(envPath)) return;

  const examplePath = path.join(CORE, '.env.example');
  if (fs.existsSync(examplePath)) {
    log('WARN', 'Keine .env Datei gefunden. Erstelle aus .env.example...');
    fs.copyFileSync(examplePath, envPath);
  } else {
    log('WARN', 'Keine .env Datei gefunden. Erstelle Standard-Konfiguration...');
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    const defaultEnv = [
      'PRIMARY_PROVIDER="openrouter"',
      'PRIMARY_MODEL="openrouter/free"',
      'OPENROUTER_KEY=""',
      'GROQ_KEY=""',
      'GEMINI_KEY=""',
      'AUDITOR_PROVIDER="openrouter"',
      'POLISHER_PROVIDER="openrouter"',
      'POLISHER_MODEL="openrouter/free"',
      'TARGET_LANG="German"',
      'NATIVE_MODE="true"',
      'GRAMMAR_CHECK="true"',
      `MOD_PATH="C:\\Program Files (x86)\\Steam\\steamapps\\workshop\\content\\1162750"`,
      `OUTPUT_PATH="${path.join(appData, 'songsofsyx', 'mods')}"`,
      '',
    ].join('\n');
    fs.writeFileSync(envPath, defaultEnv, 'utf-8');
  }
  log('INFO', 'Bitte trage deine Konfiguration in core\\.env ein.');
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('========================================');
  console.log('  Songs of Syx - AI Translation Bridge');
  console.log('========================================\n');

  const { killOld, isGui, passthroughArgs } = parseArgs();

  // 1. Kill old process if requested (default: always clean up in GUI mode)
  if (killOld || isGui) {
    killOldByPidFile();   // Kill by PID file first (catches port-changed instances)
    await new Promise(r => setTimeout(r, 1000)); // Wait for socket release after taskkill
    await killPortProcess(); // Then kill by port (catches orphans without PID file)
  }

  // 2. Ensure dependencies
  await ensureDependencies();

  // 3. Ensure .env
  ensureEnvFile();

  // 3b. Backup config guard — warn if BACKUP_ROOT overlaps GAME_MOD_ROOT
  try {
    const guardResult = spawnSync('node', [path.join(ROOT, 'scripts', 'check-backup-config.js')], {
      cwd: ROOT,
      encoding: 'utf-8',
      timeout: 5000,
      ...WIN_HIDE,
    });
    if (guardResult.status !== 0 && guardResult.stdout) {
      console.log('');
      warn('KONFIG', 'BACKUP_ROOT / GAME_MOD_ROOT Überlappung erkannt!');
      warn('KONFIG', guardResult.stdout.trim().replace(/\n/g, '\n[KONFIG] '));
      console.log('');
    }
  } catch (e) {
    // Non-fatal — proceed even if the guard script fails
  }

  // 4. Launch application
  if (isGui) {
    log('INFO', 'Starte Backend...');

    // detached: true + stdio: 'ignore' — the backend runs completely independently.
    // This prevents Windows from sending CTRL_CLOSE_EVENT to the backend when
    // the launcher's console window closes. Equivalent to `start "" node ...`.
    const child = spawn('node', ['index.js', '--gui', ...passthroughArgs], {
      cwd: CORE,
      stdio: 'ignore',
      detached: true,
      ...WIN_HIDE,
    });

    // Write PID file so future starts can find and kill this instance
    try {
      fs.writeFileSync(PID_FILE, String(child.pid), 'utf-8');
    } catch {}

    child.unref();

    // Wait for backend to initialize, then open browser
    await new Promise(r => setTimeout(r, BROWSER_WAIT_MS));

    log('INFO', `Dashboard wird geöffnet: http://localhost:${GUI_PORT}`);
    const platform = os.platform();
    const url = `http://localhost:${GUI_PORT}`;
    try {
      if (platform === 'win32') {
        execSync(`start "" "${url}"`, { timeout: 3000, ...WIN_HIDE });
      } else if (platform === 'darwin') {
        execSync(`open "${url}"`, { timeout: 3000 });
      } else {
        execSync(`xdg-open "${url}"`, { timeout: 3000 });
      }
    } catch {
      // Browser open is best-effort
    }

    log('INFO', 'Backend läuft im Hintergrund. Schließe das Browserfenster oder');
    log('INFO', 'drücke Strg+C im Terminal zum Beenden.');
    log('INFO', '');
    log('INFO', 'Diese Konsole kann jetzt geschlossen werden —');
    log('INFO', 'das Backend läuft unabhängig weiter.');

    // Keep this process alive briefly so the user sees the message,
    // then exit (child is detached via unref + detached:true)
    await new Promise(r => setTimeout(r, 1000));
    process.exit(0);
  }

  // CLI mode: run synchronously and forward exit code
  log('INFO', 'Starte Übersetzung (CLI-Modus)...');

  try {
    const result = spawnSync('node', ['index.js', ...passthroughArgs], {
      cwd: CORE,
      stdio: 'inherit',
      shell: true,
      ...WIN_HIDE,
    });

    if (result.error) {
      fail('FEHLER', `Prozess konnte nicht gestartet werden: ${result.error.message}`);
      process.exit(1);
    }

    if (result.status !== 0) {
      console.log('');
      fail('FEHLER', `Das Programm wurde mit Code ${result.status} beendet.`);
      process.exit(result.status);
    }

    console.log('');
    log('ERFOLG', 'Vorgang abgeschlossen!');
    process.exit(0);
  } catch (e) {
    fail('FEHLER', `Unerwarteter Fehler: ${e.message}`);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(`[FATAL] ${e.message}`);
  process.exit(1);
});
