const { execSync } = require('child_process');

// Windows: suppress terminal popups
const WIN_HIDE = process.platform === 'win32' ? { windowsHide: true, creationFlags: 0x08000000 } : {};

function cleanup() {
  console.log('[CLEANUP] Suche nach hängenden Syx-Bridge Instanzen...');
  const isWin = process.platform === 'win32';

  // ── Kill global process registry (Argos Python worker, Ollama, etc.) ──
  if (global.processRegistry && global.processRegistry.size > 0) {
    console.log(`[CLEANUP] Kill ${global.processRegistry.size} registrierte(r) Hintergrundprozess(se)...`);
    for (const childProc of global.processRegistry) {
      try {
        if (!childProc.killed && childProc.exitCode === null) {
          childProc.kill('SIGKILL');
          console.log(`[CLEANUP]   PID ${childProc.pid} gekillt.`);
        }
      } catch (e) {}
    }
    global.processRegistry.clear();
  }

  // ── Kill by PID file (most reliable — catches port-changed instances) ──
  const pidFile = require('path').join(__dirname, '..', '..', 'core', '.syxbridge.pid');
  try {
    if (require('fs').existsSync(pidFile)) {
      const oldPid = parseInt(require('fs').readFileSync(pidFile, 'utf-8').trim(), 10);
      if (oldPid && !isNaN(oldPid) && oldPid !== process.pid) {
        try {
          process.kill(oldPid, 0); // existence check
          if (isWin) {
            execSync(`taskkill /F /T /PID ${oldPid}`, WIN_HIDE);
          } else {
            process.kill(oldPid, 'SIGTERM');
          }
          console.log(`[OK] Alte Instanz via PID-Datei beendet (PID: ${oldPid}).`);
        } catch {}
      }
      try { require('fs').unlinkSync(pidFile); } catch {}
    }
  } catch {}

  try {
    if (isWin) {
      // Use PowerShell as it's more modern than wmic
      const psCmd = 'powershell "Get-CimInstance Win32_Process -Filter \\"name=\'node.exe\'\\" | Select-Object CommandLine, ProcessId | ConvertTo-Json"';
      const output = execSync(psCmd, WIN_HIDE).toString();
      if (!output || output.trim() === '') {
        console.log('[INFO] Keine alten Instanzen gefunden.');
        return;
      }

      const processes = JSON.parse(output);
      const procList = Array.isArray(processes) ? processes : [processes];
      let killed = 0;
      
      procList.forEach(p => {
        const cmdLine = p.CommandLine || '';
        const pid = p.ProcessId;
        // Broader matching: core/index.js, index.js --gui, or any SyxBridge backend
        const isSyxBridge = (
          cmdLine.includes('core/index.js') ||
          cmdLine.includes('core\\index.js') ||
          (cmdLine.includes('index.js') && cmdLine.includes('--gui'))
        );
        if (isSyxBridge && pid !== process.pid) {
          try {
            execSync(`taskkill /F /T /PID ${pid}`, WIN_HIDE);
            killed++;
          } catch (e) {}
        }
      });
      if (killed > 0) console.log(`[OK] ${killed} alte Instanz(en) beendet.`);
      else console.log('[INFO] Keine relevanten Instanzen gefunden.');
    } else {
      // Linux/SteamDeck cleanup — also kill orphaned python (Argos) workers
      try {
        execSync('pkill -f "core/index.js"');
      } catch (e) {}
      try {
        execSync('pkill -f "argostranslate"');
        console.log('[OK] Alte Instanzen beendet.');
      } catch (e) {}
    }
  } catch (e) {
    // If JSON.parse fails, it's likely no processes found or malformed output
    if (e.message.includes('Unexpected token')) {
      console.log('[INFO] Keine alten Instanzen gefunden.');
    } else {
      console.error('[ERROR] Cleanup fehlgeschlagen:', e.message);
    }
  }
}

if (require.main === module) {
  cleanup();
}

module.exports = cleanup;
