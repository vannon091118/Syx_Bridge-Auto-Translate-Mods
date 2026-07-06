// =============================================================================
// server-broadcasts.js — SSE broadcast infrastructure for the GUI server.
// Extracted from server-routes.js to keep routing and infrastructure separate.
//
// Exports: setupBroadcasts(server, ctx, adminDb) → returns broadcast timer
// =============================================================================

const fs = require('fs');
const path = require('path');

// ── Stats Broadcast (CPU, RAM, planner stats every 500ms) ─────────────

function startStatsBroadcast(server, ctx) {
  const os = require('os');
  let lastStats = {};
  let _cpuPrevTotal = null;
  let _cpuPrevIdle = null;
  let lastHeartbeatMs = 0;
  const HEARTBEAT_INTERVAL_MS = 2000;

  const broadcastStats = () => {
    // Guard: planner may be null in test mocks — skip entire broadcast
    if (!ctx.planner || !ctx.planner.stats) return;

    let cpuPct = 0;
    try {
      const cpus = os.cpus() || [];
      const total = cpus.reduce((acc, c) => acc + (c.times?.user || 0) + (c.times?.nice || 0) + (c.times?.sys || 0) + (c.times?.idle || 0), 0);
      const idle = cpus.reduce((acc, c) => acc + (c.times?.idle || 0), 0);
      if (_cpuPrevTotal != null && total > _cpuPrevTotal) {
        const dTotal = total - _cpuPrevTotal;
        const dIdle = idle - _cpuPrevIdle;
        cpuPct = Math.max(0, Math.min(100, Math.round((1 - dIdle / dTotal) * 1000) / 10));
      }
      _cpuPrevTotal = total;
      _cpuPrevIdle = idle;
    } catch (e) { cpuPct = 0; }

    const isCurrentlyRunning = ctx.planner.stats.activePhase !== 'Idle' && !ctx.getIsAborting();
    const now = Date.now();
    const stats = {
      ...ctx.planner.stats,
      activeThreads: ctx.MAX_PARALLEL_FILES,
      isRunning: isCurrentlyRunning,
      sysLoad: { cpu: cpuPct, ram: Math.round((1 - os.freemem() / os.totalmem()) * 100) },
      lastHeartbeat: now
    };

    const changed = JSON.stringify(stats) !== JSON.stringify(lastStats);
    const heartbeatDue = (now - lastHeartbeatMs) >= HEARTBEAT_INTERVAL_MS;

    if (changed || (isCurrentlyRunning && heartbeatDue)) {
      server.updateStatus(stats);
      lastStats = { ...stats };
      if (heartbeatDue) lastHeartbeatMs = now;
    }
  };
  const broadcastTimer = setInterval(broadcastStats, 500);
  if (typeof broadcastTimer.unref === 'function') broadcastTimer.unref();
  return broadcastTimer;
}

// ── SSE Data Broadcasts (replaces frontend polling) ───────────────────

function startSSEBroadcasts(server, ctx, adminDb) {
  const { config, isArgosInstalled, checkOllama } = ctx;

  const sseBroadcastHealth = async () => {
    if (server.clients.size === 0) return;
    try {
      const argosOk = isArgosInstalled();
      const ollama = await checkOllama();
      const dbTotal = await adminDb.getTranslationCount().catch(() => 0);
      server.broadcast({ type: 'health', argos: argosOk, ollama, dbTotal });
    } catch (e) { /* silently skip */ }
  };

  const sseBroadcastDbStats = async () => {
    if (server.clients.size === 0) return;
    try {
      const { getDbStats } = require('../DB/db_stats');
      const stats = getDbStats('live');
      if (stats && !stats.error) server.broadcast({ type: 'db_stats', stats });
    } catch (e) { /* silently skip */ }
  };

  const sseBroadcastPreflight = () => {
    const warning = global._preflightWarning || null;
    server.broadcast({ type: 'preflight', warning });
  };

  const sseBroadcastBackups = async () => {
    if (server.clients.size === 0) return;
    try {
      const { scanModsForBackup } = require('./backup-utils');
      const modsList = await scanModsForBackup(config);
      server.broadcast({ type: 'backups', mods: modsList });
    } catch (e) { /* silently skip */ }
  };

  const sseBroadcastRuntimeScore = () => {
    if (server.clients.size === 0) return;
    try {
      const scorePath = path.join(__dirname, '..', 'data', 'current_score.json');
      if (fs.existsSync(scorePath)) {
        const data = JSON.parse(fs.readFileSync(scorePath, 'utf-8'));
        server.broadcast({ type: 'runtime_score', data });
      }
    } catch (e) { /* silently skip */ }
  };

  const intervals = [
    setInterval(sseBroadcastHealth, 5000),
    setInterval(sseBroadcastDbStats, 5000),
    setInterval(sseBroadcastPreflight, 30000),
    setInterval(sseBroadcastBackups, 15000),
    setInterval(sseBroadcastRuntimeScore, 120000)
  ];

  intervals.forEach(iv => { if (typeof iv.unref === 'function') iv.unref(); });

  // Initial broadcasts on startup
  setTimeout(() => {
    sseBroadcastHealth();
    sseBroadcastDbStats();
    sseBroadcastPreflight();
    sseBroadcastBackups();
    sseBroadcastRuntimeScore();
  }, 2000);
}

// ── Server Idle Handler ───────────────────────────────────────────────

function setupIdleHandler(server, ctx) {
  const { stopOllama, cleanupZombies } = ctx;

  server._onIdle = async () => {
    console.log('[GUI] Alle Sitzungen beendet. Beende Hintergrundprozesse...');
    ctx.setIsAborting(true);
    await stopOllama();

    if (global.processRegistry && global.processRegistry.size > 0) {
      console.log(`[GUI] Kill ${global.processRegistry.size} registrierte Hintergrundprozesse...`);
      for (const childProc of global.processRegistry) {
        try {
          if (!childProc.killed && childProc.exitCode === null) {
            if (process.platform === 'win32') {
              require('child_process').execSync(
                `taskkill /F /T /PID ${childProc.pid}`,
                { windowsHide: true, creationFlags: 0x08000000, timeout: 3000 }
              );
            } else {
              childProc.kill('SIGKILL');
            }
          }
        } catch (e) {}
      }
      global.processRegistry.clear();
    }

    try { cleanupZombies(); } catch (e) {}

    if (server) {
      try { await server.stop(); } catch (e) {}
    }
    console.log('[GUI] Shutdown komplett. Alle Prozesse beendet.');
    process.exitCode = 0;
    setTimeout(() => process.exit(0), 300);
  };
}

// ── Initial DB Statistics ──────────────────────────────────────────────

function setupInitialDBStats(server, adminDb) {
  setTimeout(async () => {
    try {
      const totalTrans = await adminDb.getTranslationCount().catch(() => 0);
      const flagged = await adminDb.getFlaggedCount().catch(() => 0);
      const scanned = await adminDb.getProcessedFilesCount().catch(() => 0);

      if (server && !server.lastStats) {
        server.updateStatus({
          activePhase: 'Idle',
          currentMod: 'Local DB',
          filesScanned: scanned,
          totalFiles: scanned,
          cacheHits: totalTrans,
          newTranslations: totalTrans,
          qaFailures: flagged,
          activeThreads: 0,
          isRunning: false
        });
      }
    } catch (e) { /* DB not ready yet */ }
  }, 1500);
}

// ── Main Setup ─────────────────────────────────────────────────────────

function setupBroadcasts(server, ctx, adminDb) {
  setupIdleHandler(server, ctx);
  const broadcastTimer = startStatsBroadcast(server, ctx);
  startSSEBroadcasts(server, ctx, adminDb);
  setupInitialDBStats(server, adminDb);
  return broadcastTimer;
}

module.exports = { setupBroadcasts, startStatsBroadcast };
