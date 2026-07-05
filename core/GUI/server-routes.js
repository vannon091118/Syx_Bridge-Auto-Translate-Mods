// =============================================================================
// server-routes.js — HTTP route definitions for the GUI server.
// Business logic → server-handlers.js | Broadcasts → server-broadcasts.js
//
// Exports: registerRoutes(server, ctx) → returns handleRequest(req, res)
// =============================================================================

const fs = require('fs');
const path = require('path');
const { createHandlers } = require('./server-handlers');
const { setupBroadcasts } = require('./server-broadcasts');

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    let done = false;
    const timer = setTimeout(() => {
      if (!done) { done = true; reject(new Error('Timeout')); }
    }, 30000);

    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { resolve(JSON.parse(body || '{}')); }
      catch (e) { console.warn('[GUI] JSON parse error:', e.message); resolve({}); }
    });
    req.on('error', err => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      reject(err);
    });
    req.on('close', () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      reject(new Error('Request closed'));
    });
  });
}

/**
 * Registers all route handlers + infrastructure on the GuiServer instance.
 *
 * @param {import('./server')} server - GuiServer instance
 * @param {object} ctx - Dependency injection context
 * @returns {function} handleRequest(req, res) — the HTTP request handler
 */
function registerRoutes(server, ctx) {
  // ── Admin DB ─────────────────────────────────────────────────────────
  const adminDb = global._adminDb || require('../DB/admin-db').createAdminDb(ctx.dbManager);
  ctx._adminDb = adminDb; // share with createHandlers to avoid double creation

  // ── Infrastructure: idle handler, stats broadcast, SSE data push ────
  setupBroadcasts(server, ctx, adminDb);

  // ── Business-logic handlers ──────────────────────────────────────────
  const handlers = createHandlers(ctx, server);

  // ═══════════════════════════════════════════════════════════════════
  // ROUTE HANDLER
  // ═══════════════════════════════════════════════════════════════════

  return function handleRequest(req, res) {
    try {
      const url = new URL(req.url, `http://localhost:${server.port}`);

      // ── 0. Init Status ────────────────────────────────────────────────
      if (url.pathname === '/api/init-status' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ complete: !!global.isInitComplete }));
        return;
      }

      // ── 1. Static Files ──────────────────────────────────────────────
      if (req.method === 'GET' && (url.pathname === '/' || url.pathname.startsWith('/public/') || url.pathname.startsWith('/GAME/'))) {
        let filePath;
        if (url.pathname === '/') {
          filePath = 'index.html';
        } else if (url.pathname.startsWith('/GAME/')) {
          filePath = url.pathname;
        } else {
          filePath = url.pathname.replace('/public/', '');
        }
        const baseDir = url.pathname.startsWith('/GAME/') ? __dirname : path.join(__dirname, 'public');
        const fullPath = url.pathname.startsWith('/GAME/') ? path.join(__dirname, filePath) : path.join(baseDir, filePath);
        const publicRoot = path.join(__dirname, 'public');
        const securityRoot = url.pathname.startsWith('/GAME/') ? __dirname : publicRoot;
        const relative = path.relative(securityRoot, fullPath);
        if (relative.startsWith('..') || path.isAbsolute(relative)) {
          res.writeHead(403, { 'Content-Type': 'text/plain' });
          res.end('Forbidden');
          return;
        }
        if (fs.existsSync(fullPath)) {
          const ext = path.extname(fullPath);
          const contentType = {
            '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
            '.json': 'application/json', '.png': 'image/png'
          }[ext] || 'text/plain';
          const headers = { 'Content-Type': contentType };
          if (ext === '.html') {
            headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
          } else {
            headers['Cache-Control'] = 'public, max-age=30';
          }
          res.writeHead(200, headers);
          const stream = fs.createReadStream(fullPath);
          stream.pipe(res);
          req.on('close', () => { try { stream.destroy(); } catch (e) {} });
          stream.on('error', (err) => { try { res.destroy(err); } catch (e) {} });
          return;
        }
      }

      // ── 2. Sessions ──────────────────────────────────────────────────
      if (url.pathname === '/api/session' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          if (data.sessionId) server.touchSession(data.sessionId);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, sessions: server.sessions.size }));
        });
        return;
      }
      if (url.pathname === '/api/session/close' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          if (data.sessionId) server.closeSession(data.sessionId);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
        });
        return;
      }

      // ── 3. Config ────────────────────────────────────────────────────
      if (url.pathname === '/api/config') {
        if (req.method === 'GET') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(server.config));
          return;
        }
        if (req.method === 'POST') {
          parseJsonBody(req).then(async (newConfig) => {
            try {
              Object.assign(server.config, newConfig);
              const { persistConfigToEnv } = require('../Translation/config/config-runtime');
              await persistConfigToEnv(server.config);
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ ok: true }));
            } catch (e) {
              console.error('[GUI] Config persist error:', e.message);
              res.writeHead(500, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ ok: false, error: e.message }));
            }
          }).catch(() => { res.writeHead(400); res.end('Bad request'); });
          return;
        }
      }

      // ── 4. System Health ─────────────────────────────────────────────
      if (url.pathname === '/api/system-health' && req.method === 'GET') {
        let handled = false;
        const timeout = setTimeout(() => {
          if (!handled) { handled = true; res.writeHead(504); res.end(JSON.stringify({ error: 'Health check timeout' })); }
        }, 10000);
        handlers.handleGetHealth((health) => {
          if (handled) return;
          handled = true; clearTimeout(timeout);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(health));
        });
        return;
      }

      // ── 5. Models ────────────────────────────────────────────────────
      if (url.pathname === '/api/models/status' && req.method === 'GET') {
        let handled = false;
        const timeout = setTimeout(() => {
          if (handled) return;
          handled = true; res.writeHead(504); res.end(JSON.stringify({ error: 'Status timeout' }));
        }, 15000);
        handlers.handleGetModelsStatus((status) => {
          if (handled) return;
          handled = true; clearTimeout(timeout);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(status));
        });
        return;
      }
      if (url.pathname === '/api/models/argos/languages' && req.method === 'GET') {
        let handled = false;
        handlers.handleGetArgosLanguages((languages) => {
          if (handled) return;
          handled = true;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(languages));
        });
        return;
      }
      if (url.pathname === '/api/models/install' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          handlers.handleInstallModel(data, (result) => {
            res.writeHead(result.ok ? 200 : 500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result));
          });
        });
        return;
      }
      if (url.pathname === '/api/models/ollama/pull' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          handlers.handlePullOllamaModel(data, (result) => {
            res.writeHead(result.ok ? 200 : 500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result));
          });
        });
        return;
      }
      if (url.pathname === '/api/models/ollama/pulls' && req.method === 'GET') {
        handlers.handleGetActivePulls((pulls) => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(pulls));
        });
        return;
      }
      if (url.pathname.startsWith('/api/models/')) {
        const provider = url.pathname.split('/').pop();
        let handled = false;
        handlers.handleGetModels(provider, (models) => {
          if (handled) return;
          handled = true;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(models));
        });
        return;
      }

      // ── 6. Provider Status ───────────────────────────────────────────
      if (url.pathname === '/api/provider-status' && req.method === 'GET') {
        let handled = false;
        handlers.handleGetProviderStatus((status) => {
          if (handled) return;
          handled = true;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(status));
        });
        return;
      }

      // ── 7. Backups ───────────────────────────────────────────────────
      if (url.pathname === '/api/backups' && req.method === 'GET') {
        let handled = false;
        handlers.handleGetBackups((backups) => {
          if (handled) return;
          handled = true;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(backups));
        });
        return;
      }
      if (url.pathname === '/api/backups/restore' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
          try {
            const data = JSON.parse(body);
            handlers.handleRestoreBackup(data.modId, (success, message) => {
              res.writeHead(success ? 200 : 500, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ success, message }));
            });
          } catch (e) { res.writeHead(400); res.end('Invalid JSON'); }
        });
        return;
      }
      if (url.pathname === '/api/backups/create' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
          try {
            const data = JSON.parse(body);
            handlers.handleCreateBackup(data.modId, (success, message) => {
              res.writeHead(success ? 200 : 500, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ success, message }));
            });
          } catch (e) { res.writeHead(400); res.end('Invalid JSON'); }
        });
        return;
      }

      // ── 8. DB Endpoints ──────────────────────────────────────────────
      if (url.pathname === '/api/db/search' && req.method === 'GET') {
        const query = url.searchParams.get('q') || '';
        const limit = Math.min(parseInt(url.searchParams.get('limit') || '50', 10) || 50, 500);
        let handled = false;
        handlers.handleDbSearch(query, (results) => {
          if (Array.isArray(results) && results.length > limit) results.length = limit;
          if (handled) return;
          handled = true;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(results));
        });
        return;
      }
      if (url.pathname === '/api/db/update' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
          try {
            handlers.handleDbUpdate(JSON.parse(body), (success) => {
              res.writeHead(success ? 200 : 500);
              res.end(JSON.stringify({ success }));
            });
          } catch (e) { res.writeHead(400); res.end(); }
        });
        return;
      }
      if (url.pathname === '/api/db/stats' && req.method === 'GET') {
        const mode = url.searchParams.get('mode') || 'live';
        let handled = false;
        handlers.handleDbStats(mode, (stats) => {
          if (handled) return;
          handled = true;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(stats));
        });
        return;
      }

      // ── 9. Glossary ──────────────────────────────────────────────────
      if (url.pathname === '/api/glossary/guarded' && req.method === 'GET') {
        handlers.handleGetGuardedTerms((terms) => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(terms));
        });
        return;
      }
      if (url.pathname === '/api/glossary/guard' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
          try {
            handlers.handleGuardTerm(JSON.parse(body));
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
          } catch (e) { res.writeHead(400); res.end('Invalid JSON'); }
        });
        return;
      }

      // ── 10. Actions ──────────────────────────────────────────────────
      if (url.pathname.startsWith('/api/action/')) {
        const action = url.pathname.split('/').pop().replace(/-/g, '_');
        handlers.handleAction(action);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, action }));
        return;
      }

      // ── 11. Preflight / DB Repair ────────────────────────────────────
      if (url.pathname === '/api/preflight-status' && req.method === 'GET') {
        let handled = false;
        handlers.handleGetPreflightStatus((status) => {
          if (handled) return;
          handled = true;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(status));
        });
        return;
      }
      if (url.pathname === '/api/db-repair' && req.method === 'POST') {
        let handled = false;
        handlers.handleRunDbRepair((result) => {
          if (handled) return;
          handled = true;
          res.writeHead(result.ok ? 200 : 500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(result));
        });
        return;
      }

      // ── 12. Leaderboard ──────────────────────────────────────────────
      const leaderboardPath = path.join(__dirname, '..', 'data', 'leaderboard.json');
      if (url.pathname === '/api/leaderboard' && req.method === 'GET') {
        try {
          if (fs.existsSync(leaderboardPath)) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(fs.readFileSync(leaderboardPath, 'utf-8'));
          } else {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ entries: [] }));
          }
        } catch (e) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: e.message }));
        }
        return;
      }
      if (url.pathname === '/api/leaderboard' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          try {
            let entries = [];
            if (fs.existsSync(leaderboardPath)) {
              entries = JSON.parse(fs.readFileSync(leaderboardPath, 'utf-8')).entries || [];
            }
            const safeEntry = {
              score: Math.max(0, Math.min(999999, data.score || 0)),
              hits: data.hits || 0, misses: data.misses || 0,
              maxCombo: data.maxCombo || 0, totalNotes: data.totalNotes || 0,
              accuracy: data.accuracy || 0, durationMs: data.durationMs || 0,
              timestamp: data.timestamp || new Date().toISOString(),
              providerMix: data.providerMix || {}, version: data.version || ''
            };
            entries.push(safeEntry);
            entries.sort((a, b) => (b.score || 0) - (a.score || 0));
            entries = entries.slice(0, 50);
            const lbDir = path.dirname(leaderboardPath);
            if (!fs.existsSync(lbDir)) fs.mkdirSync(lbDir, { recursive: true });
            fs.writeFileSync(leaderboardPath, JSON.stringify({ entries }, null, 2), 'utf-8');
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true, entries: entries.slice(0, 10) }));
          } catch (e) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: e.message }));
          }
        });
        return;
      }

      // ── 13. Runtime Score ────────────────────────────────────────────
      if (url.pathname === '/api/runtime-score' && req.method === 'GET') {
        const scorePath = path.join(__dirname, '..', 'data', 'current_score.json');
        try {
          if (fs.existsSync(scorePath)) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(fs.readFileSync(scorePath, 'utf-8'));
          } else {
            res.writeHead(404, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'No runtime score data yet.' }));
          }
        } catch (e) {
          res.writeHead(500);
          res.end(JSON.stringify({ error: e.message }));
        }
        return;
      }

      // ── 14. Run Evaluation ───────────────────────────────────────────
      if (url.pathname === '/api/run-evaluation' && req.method === 'GET') {
        const evaluation = global._lastRunEvaluation;
        if (evaluation) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(evaluation));
        } else {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'No run data yet. Start a sync first.', empty: true }));
        }
        return;
      }

      // ── 15. Key Check ────────────────────────────────────────────────
      if (url.pathname === '/api/key-check' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          handlers.handleCheckApiKey(data, (result) => {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result));
          });
        });
        return;
      }

      // ── 16. Revisions ────────────────────────────────────────────────
      if (url.pathname === '/api/revisions' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          handlers.handleGetRevisions(data, (results) => {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(results));
          });
        });
        return;
      }
      if (url.pathname === '/api/revisions/restore' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          handlers.handleRestoreRevision(data, (result) => {
            res.writeHead(result.success ? 200 : 500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result));
          });
        });
        return;
      }

      // ── 17. SSE: Logs ────────────────────────────────────────────────
      if (url.pathname === '/api/logs') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
          'X-Accel-Buffering': 'no'
        });
        const sseSessionId = url.searchParams.get('session') || '';
        const client = { res, sessionId: sseSessionId };
        server.clients.add(client);

        try {
          if (server.lastStats) {
            res.write(`data: ${JSON.stringify({ type: 'status', stats: server.lastStats })}\n\n`);
          }
          if (fs.existsSync(server.logFile)) {
            const content = fs.readFileSync(server.logFile, 'utf-8');
            const lines = content.split('\n').slice(-50);
            for (const line of lines) {
              if (line.trim()) res.write(`data: ${JSON.stringify({ type: 'log', text: line })}\n\n`);
            }
          }
        } catch (e) {}

        const keepAlive = setInterval(() => {
          try { res.write(': keep-alive\n\n'); } catch (e) {}
          if (sseSessionId) server.touchSession(sseSessionId);
        }, 25000);
        if (typeof keepAlive.unref === 'function') keepAlive.unref();

        req.on('close', () => {
          clearInterval(keepAlive);
          server.clients.delete(client);
        });
        return;
      }

      // ── 18. Mod Manager ──────────────────────────────────────────────
      if (url.pathname === '/api/mods' && req.method === 'GET') {
        let handled = false;
        handlers.handleGetMods((mods) => {
          if (handled) return;
          handled = true;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(mods || []));
        });
        setTimeout(() => {
          if (!handled) { handled = true; res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('[]'); }
        }, 5000);
        return;
      }
      if (url.pathname === '/api/mods/enable' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          handlers.handleUpdateModEnabled(data, (result) => {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result || { success: false }));
          });
        });
        return;
      }
      if (url.pathname === '/api/mods/loadorder' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          handlers.handleUpdateModLoadorder(data, (result) => {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result || { success: false }));
          });
        });
        return;
      }

      // ── 19. Game Selector ────────────────────────────────────────────
      if (url.pathname === '/api/game' && req.method === 'GET') {
        const { PLUGIN_REGISTRY, DEFAULT_GAME } = require('../Translation/plugin-registry');
        const currentGame = server.config.GAME || DEFAULT_GAME;
        const availableGames = Object.keys(PLUGIN_REGISTRY).map(k => ({
          id: k, label: k === 'songs_of_syx' ? 'Songs of Syx' : k === 'rimworld' ? 'RimWorld' : k
        }));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ game: currentGame, available: availableGames, restartRequired: false }));
        return;
      }
      if (url.pathname === '/api/game' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          const newGame = data.game || '';
          if (!newGame || !require('../Translation/plugin-registry').PLUGIN_REGISTRY[newGame]) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Unknown game: ' + newGame }));
            return;
          }
          server.config.GAME = newGame;
          try {
            const { createPlugin } = require('../Translation/plugin-registry');
            server.config.MOD_ROOT = createPlugin(newGame).getWorkshopContentPath();
          } catch (_) {}
          handlers.handleUpdateConfig({ GAME: newGame, MOD_ROOT: server.config.MOD_ROOT });
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, game: newGame, restartRequired: false }));
        });
        return;
      }

      // ── 20. Game Strings (Minigame) ──────────────────────────────────
      if (url.pathname === '/api/game/strings' && req.method === 'GET') {
        const limit = Math.min(parseInt(url.searchParams.get('limit') || '200', 10) || 200, 500);
        let handled = false;
        handlers.handleDbSearch('', (results) => {
          if (handled) return;
          handled = true;
          const pool = (Array.isArray(results) ? results : [])
            .filter(r => r.source_text && r.translation)
            .sort(() => Math.random() - 0.5)
            .slice(0, limit)
            .map(r => ({ source: r.source_text || '', target: r.translation || '', provider: r.provider || '' }));
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ strings: pool }));
        });
        setTimeout(() => {
          if (!handled) { handled = true; res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ strings: [] })); }
        }, 3000);
        return;
      }

      // ── 21. Static Audio ─────────────────────────────────────────────
      if (req.method === 'GET' && url.pathname.startsWith('/audio/')) {
        const rawName = url.pathname.slice('/audio/'.length);
        let filename;
        try { filename = decodeURIComponent(rawName); }
        catch (e) { res.writeHead(400); res.end('Malformed audio path'); return; }
        if (!filename || filename.indexOf('..') !== -1 || filename.indexOf('/') !== -1 || filename.indexOf('\\') !== -1 || filename.endsWith('/')) {
          res.writeHead(400); res.end('Bad audio path'); return;
        }
        const audioRoots = [path.join(__dirname, '..', '..', 'Audio'), path.join(__dirname, '..', 'Audio')];
        let fullPath = null;
        for (const candidate of audioRoots) {
          const tryPath = path.join(candidate, filename);
          if (!path.relative(candidate, tryPath).startsWith('..') && fs.existsSync(tryPath)) { fullPath = tryPath; break; }
        }
        if (!fullPath || !fs.existsSync(fullPath)) { res.writeHead(404); res.end('Audio not found'); return; }
        const ext = path.extname(fullPath).toLowerCase();
        const contentType = { '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4' }[ext] || 'application/octet-stream';
        res.writeHead(200, {
          'Content-Type': contentType, 'Content-Length': fs.statSync(fullPath).size,
          'Cache-Control': 'public, max-age=3600', 'Accept-Ranges': 'bytes'
        });
        const stream = fs.createReadStream(fullPath);
        stream.pipe(res);
        req.on('close', () => { try { stream.destroy(); } catch (e) {} });
        stream.on('error', () => { try { res.destroy(); } catch (e) {} });
        return;
      }

      // ── 404 ──────────────────────────────────────────────────────────
      res.writeHead(404);
      res.end('Not Found');
    } catch (err) {
      console.error('[ROUTE ERROR]', req.url, err);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Internal server error' }));
      }
    }
  };
}

module.exports = { registerRoutes };
