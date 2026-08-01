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
const readline = require('readline');

// Windows: suppress terminal popups for all child processes
const WIN_HIDE = os.platform() === 'win32' ? { windowsHide: true, creationFlags: 0x08000000 } : {};

// ─── Constants ────────────────────────────────────────────────────────────────
const ROOT = __dirname;
const CORE = path.join(ROOT, 'core');
const GUI_PORT = 3000;
const GUI_PORT_MAX = 3015; // Scan range for orphaned SyxBridge instances
const BROWSER_WAIT_MS = 500; // GUI server starts instantly — no need to wait for full init
const PID_FILE = path.join(CORE, '.syxbridge.pid');
const LOCK_FILE = path.join(CORE, '.syxbridge.lock');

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
 * Kill any process listening on GUI_PORT through GUI_PORT_MAX.
 * Cross-platform: scans all ports in the SyxBridge range and kills EVERY
 * orphaned listener. This prevents the "stacked background tasks" bug.
 */
async function killPortProcess() {
  const platform = os.platform();
  const allPids = new Set();

  try {
    if (platform === 'win32') {
      const out = execSync('netstat -ano', { encoding: 'utf-8', timeout: 5000, ...WIN_HIDE });
      const lines = out.split(/\r?\n/);
      for (const line of lines) {
        if (!line.includes('LISTENING')) continue;
        // Match any port in range 3000-3015
        const m = line.match(/:(300\d|301[0-5])\b/);
        if (m) {
          const parts = line.trim().split(/\s+/);
          const pid = parts[parts.length - 1];
          if (/^\d+$/.test(pid)) allPids.add(pid);
        }
      }
    } else {
      for (let p = GUI_PORT; p <= GUI_PORT_MAX; p++) {
        try {
          const out = execSync(`lsof -ti :${p}`, { encoding: 'utf-8', timeout: 2000 });
          out.trim().split(/\n/).filter(Boolean).forEach(pid => allPids.add(pid));
        } catch { /* no listener on this port */ }
      }
    }

    if (allPids.size > 0) {
      log('INFO', `${allPids.size} alte SyxBridge-Instanz(en) gefunden (PID: ${Array.from(allPids).join(', ')}). Beende...`);
      for (const pid of allPids) {
        try {
          process.kill(Number(pid), 'SIGTERM');
        } catch {
          if (platform === 'win32') {
            try { execSync(`taskkill /F /T /PID ${pid}`, { timeout: 3000, ...WIN_HIDE }); } catch { /* already dead */ }
          } else {
            try { process.kill(Number(pid), 'SIGKILL'); } catch { /* already dead */ }
          }
        }
      }
      await new Promise(r => setTimeout(r, 2000)); // Wait for socket release
    }
  } catch (e) {
    warn('WARN', `Port-Cleanup fehlgeschlagen: ${e.message}`);
  }
}

/**
 * Parse command-line flags from process.argv.
 * Returns { killOld, isGui, passthroughArgs, game }
 */
function parseArgs() {
  const args = process.argv.slice(2);
  let killOld = false;
  let isGui = true; // default = GUI mode
  let game = '';    // '' = not set → prompt interactively
  const passthroughArgs = [];

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--kill') {
      killOld = true;
    } else if (arg === '--cli') {
      isGui = false;
    } else if (arg === '--game' && i + 1 < args.length) {
      game = args[++i];
    } else {
      passthroughArgs.push(arg);
    }
  }

  // --cli overrides --gui (last one wins for explicit modes)
  if (args.includes('--gui')) isGui = true;
  if (args.includes('--cli')) isGui = false;

  return { killOld, isGui, passthroughArgs, game };
}

/**
 * Interactive game selection prompt (via readline).
 * Called when no --game flag is provided. Blocks until user selects.
 * @returns {Promise<string>} 'songs_of_syx' or 'rimworld'
 */
function promptGameSelection() {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    console.log('');
    console.log('  Welches Spiel möchtest du verwenden?');
    console.log('  [1] Songs of Syx');
    console.log('  [2] RimWorld');
    console.log('');
    rl.question('  Auswahl (1/2, Enter = Songs of Syx): ', (answer) => {
      rl.close();
      const choice = (answer || '').trim();
      if (choice === '2' || choice.toLowerCase() === 'rimworld') {
        console.log('  ✅ RimWorld ausgewählt.\n');
        resolve('rimworld');
      } else {
        console.log('  ✅ Songs of Syx ausgewählt.\n');
        resolve('songs_of_syx');
      }
    });
  });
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
 * Ensure core/.env exists. On first run (no .env) run the interactive
 * cross-platform first-run wizard (config-wizard + startup-wizard chained)
 * so Windows and Linux users get an identical onboarding flow.
 * Falls back to .env.example / defaults if the wizard is skipped or fails.
 * @returns {boolean} true if the first-run wizard completed and wrote .env
 */
function ensureEnvFile() {
  const envPath = path.join(CORE, '.env');
  if (fs.existsSync(envPath)) return false;

  // First run → interactive onboarding wizard (config + startup chain)
  const firstRunScript = path.join(CORE, 'scripts', 'first-run.js');
  if (fs.existsSync(firstRunScript)) {
    log('INFO', 'Erststart erkannt — starte Einrichtungs-Assistenten...');
    try {
      const result = spawnSync('node', [firstRunScript], {
        cwd: CORE,
        stdio: 'inherit',
        // Kein Timeout: wie der CLI-Spawn unten kann die Interaktion (z.B. Argos pip install) lange dauern.
        ...WIN_HIDE,
      });
      if (result.status === 0 && fs.existsSync(envPath)) {
        log('OK', 'Einrichtung abgeschlossen.');
        return true;
      }
      log('WARN', 'Assistent wurde abgebrochen — verwende Fallback-Konfiguration.');
    } catch (e) {
      warn('WARN', `First-Run-Assistent fehlgeschlagen: ${e.message}`);
    }
  }

  const examplePath = path.join(CORE, '.env.example');
  if (fs.existsSync(examplePath)) {
    log('WARN', 'Keine .env Datei gefunden. Erstelle aus .env.example...');
    fs.copyFileSync(examplePath, envPath);
  } else {
    log('WARN', 'Keine .env Datei gefunden. Erstelle Standard-Konfiguration...');
    // Plattform-bewusste Defaults (SteamRoot/AppData per OS, XDG-konform auf Linux)
    const { getPlatformDefaults } = require('./core/utils/platform-defaults');
    const pd = getPlatformDefaults(process.env.GAME || 'songs_of_syx');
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
      `MOD_PATH="${pd.modPath}"`,
      `OUTPUT_PATH="${pd.outputPath}"`,
      '',
    ].join('\n');
    fs.writeFileSync(envPath, defaultEnv, 'utf-8');
  }
  log('INFO', 'Bitte trage deine Konfiguration in core\\.env ein.');
  return false;
}

/**
 * Verify the Node.js version (v18+). Cross-platform: the wrappers (start.bat /
 * start.sh) only check that node EXISTS — this version gate lives here so the
 * exact same message appears on Windows, Linux and macOS.
 */
function checkNodeVersion() {
  const major = parseInt(process.versions.node.split('.')[0], 10);
  if (Number.isNaN(major) || major < 18) {
    fail('FEHLER', `Node.js v18+ wird benötigt — gefunden: ${process.versions.node}`);
    fail('FEHLER', 'Bitte aktualisiere Node.js von https://nodejs.org/');
    process.exit(1);
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('========================================');
  console.log('  SyxBridge — AI Translation');
  console.log('========================================\n');

  checkNodeVersion();

  const { killOld, isGui, passthroughArgs, game: cliGame } = parseArgs();

  // 0. Game selection — at the very beginning, before any backend modules load.
  //    --game flag > GAME env var > interactive prompt (TTY only) > default (songs_of_syx).
  let selectedGame = cliGame || process.env.GAME || '';
  if (!selectedGame && process.stdin.isTTY) {
    selectedGame = await promptGameSelection();
  }
  // Normalize: friendly names → internal IDs
  const GAME_MAP = { songs_of_syx: 'songs_of_syx', sos: 'songs_of_syx', rimworld: 'rimworld', rw: 'rimworld' };
  const gameId = GAME_MAP[selectedGame.toLowerCase()] || 'songs_of_syx';
  process.env.GAME = gameId;
  log('INFO', `Spiel: ${gameId === 'rimworld' ? 'RimWorld' : 'Songs of Syx'}`);

  // 0b. Lock file — prevent concurrent launcher runs
  try {
    if (fs.existsSync(LOCK_FILE)) {
      const lockPid = parseInt(fs.readFileSync(LOCK_FILE, 'utf-8').trim(), 10);
      if (lockPid && !isNaN(lockPid)) {
        try {
          process.kill(lockPid, 0);
          fail('FEHLER', `SyxBridge läuft bereits (PID ${lockPid}).`);
          fail('FEHLER', 'Beende die alte Instanz vor dem Neustart.');
          process.exit(1);
        } catch {
          // Stale lock file — process is dead
          fs.unlinkSync(LOCK_FILE);
        }
      } else {
        fs.unlinkSync(LOCK_FILE);
      }
    }
    fs.writeFileSync(LOCK_FILE, String(process.pid), 'utf-8');
  } catch (e) {
    warn('WARN', `Lock-File konnte nicht erstellt werden: ${e.message}`);
  }

  // 1. Kill old process if requested (default: always clean up in GUI mode)
  if (killOld || isGui) {
    killOldByPidFile();   // Kill by PID file first (catches port-changed instances)
    await new Promise(r => setTimeout(r, 1000)); // Wait for socket release after taskkill
    await killPortProcess(); // Then kill ALL ports in range (catches orphans without PID file)
  }

  // 2. Ensure dependencies
  await ensureDependencies();

  // 3. Ensure .env (first run runs the interactive onboarding wizard)
  //    Signal the spawned backend that onboarding already completed so the
  //    CLI startup-wizard does not prompt twice on the very first launch.
  if (ensureEnvFile()) process.env.SYXBRIDGE_ONBOARDED = '1';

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

    // Cleanup lock file after child starts (launcher exits soon)
    try { fs.unlinkSync(LOCK_FILE); } catch {}

    // Wait for backend to initialize, then read actual port from file
    await new Promise(r => setTimeout(r, BROWSER_WAIT_MS));
    let actualPort = GUI_PORT;
    const portFile = path.join(CORE, '.gui_port');
    for (let i = 0; i < 20; i++) {
      try {
        if (fs.existsSync(portFile)) {
          actualPort = parseInt(fs.readFileSync(portFile, 'utf-8').trim(), 10) || GUI_PORT;
          break;
        }
      } catch (e) {}
      await new Promise(r => setTimeout(r, 250));
    }

    log('INFO', `Dashboard wird geöffnet: http://localhost:${actualPort}`);
    const platform = os.platform();
    const url = `http://localhost:${actualPort}`;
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
