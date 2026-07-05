// =============================================================================
// server-routes.js — All HTTP route handlers for the GUI server.
// Extracted from server.js to keep the GuiServer class focused on infrastructure.
//
// Exports: registerRoutes(server) — registers all route handlers on the server.
// The server instance (GuiServer) is an EventEmitter; route handlers emit events
// that gui-handlers.js listens to.
// =============================================================================

const fs = require('fs');
const path = require('path');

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
 * Registers all route handlers on the given GuiServer instance.
 * @param {import('./server')} server - GuiServer instance
 */
function registerRoutes(server) {
  // Called from server.start() — wraps http.createServer callback.
  // Returns a request handler function (req, res) => void.
  return function handleRequest(req, res) {
    try {
      const url = new URL(req.url, `http://localhost:${server.port}`);

      // ── 0. Init Status (Progressive Loading) ────────────────────────
      if (url.pathname === '/api/init-status' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ complete: !!global.isInitComplete }));
        return;
      }

      // ── 1. Static Files ────────────────────────────────────────────────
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
          // Cache-busting for HTML (always fresh), short cache for assets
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

      // ── 2. Session Endpoints ──────────────────────────────────────────
      if (url.pathname === '/api/session' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          const sessionId = data.sessionId || '';
          if (sessionId) server.touchSession(sessionId);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, sessions: server.sessions.size }));
        });
        return;
      }
      if (url.pathname === '/api/session/close' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          const sessionId = data.sessionId || '';
          if (sessionId) server.closeSession(sessionId);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
        });
        return;
      }

      // ── 3. Config ─────────────────────────────────────────────────────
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
              console.log('[GUI] Konfiguration aktualisiert.');
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ ok: true }));
            } catch (e) {
              console.error('[GUI] Config persist error:', e.message);
              res.writeHead(500, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ ok: false, error: e.message }));
            }
          }).catch(() => {
            res.writeHead(400);
            res.end('Bad request');
          });
          return;
        }
      }

      // ── 4. System Health ──────────────────────────────────────────────
      if (url.pathname === '/api/system-health' && req.method === 'GET') {
        let handled = false;
        const timeout = setTimeout(() => {
          if (!handled) { handled = true; res.writeHead(504); res.end(JSON.stringify({ error: 'Health check timeout' })); }
        }, 10000);
        server.emit('get-health', (health) => {
          if (handled) return;
          handled = true; clearTimeout(timeout);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(health));
        });
        return;
      }

      // ── 5. Model Endpoints ─────────────────────────────────────────────
      if (url.pathname === '/api/models/status' && req.method === 'GET') {
        let handled = false;
        const timeout = setTimeout(() => {
          if (handled) return;
          handled = true; res.writeHead(504); res.end(JSON.stringify({ error: 'Status timeout' }));
        }, 15000);
        server.emit('get-models-status', (status) => {
          if (handled) return;
          handled = true; clearTimeout(timeout);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(status));
        });
        return;
      }
      if (url.pathname === '/api/models/argos/languages' && req.method === 'GET') {
        let handled = false;
        server.emit('get-argos-languages', (languages) => {
          if (handled) return;
          handled = true;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(languages));
        });
        return;
      }
      if (url.pathname === '/api/models/install' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          server.emit('install-model', data, (result) => {
            res.writeHead(result.ok ? 200 : 500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result));
          });
        });
        return;
      }
      if (url.pathname === '/api/models/ollama/pull' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          server.emit('pull-ollama-model', data, (result) => {
            res.writeHead(result.ok ? 200 : 500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result));
          });
        });
        return;
      }
      if (url.pathname === '/api/models/ollama/pulls' && req.method === 'GET') {
        server.emit('get-active-pulls', (pulls) => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(pulls));
        });
        return;
      }
      // Generic model lookup (MUST be after specific routes)
      if (url.pathname.startsWith('/api/models/')) {
        const provider = url.pathname.split('/').pop();
        let handled = false;
        server.emit('get-models', provider, (models) => {
          if (handled) return;
          handled = true;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(models));
        });
        return;
      }

      // ── 6. Provider Status ────────────────────────────────────────────
      if (url.pathname === '/api/provider-status' && req.method === 'GET') {
        let handled = false;
        server.emit('get-provider-status', (status) => {
          if (handled) return;
          handled = true;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(status));
        });
        return;
      }

      // ── 7. Backups ────────────────────────────────────────────────────
      if (url.pathname === '/api/backups' && req.method === 'GET') {
        let handled = false;
        server.emit('get-backups', (backups) => {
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
            server.emit('restore-backup', data.modId, (success, message) => {
              res.writeHead(success ? 200 : 500, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ success, message }));
            });
          } catch (e) { res.writeHead(400); res.end('Invalid JSON'); }
        });
        return;
      }
      // Manually create a backup for a given mod-id on demand.
      if (url.pathname === '/api/backups/create' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
          try {
            const data = JSON.parse(body);
            server.emit('create-backup', data.modId, (success, message) => {
              res.writeHead(success ? 200 : 500, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ success, message }));
            });
          } catch (e) { res.writeHead(400); res.end('Invalid JSON'); }
        });
        return;
      }

      // ── 8. DB Endpoints ───────────────────────────────────────────────
      if (url.pathname === '/api/db/search' && req.method === 'GET') {
        const query = url.searchParams.get('q') || '';
        const limit = Math.min(parseInt(url.searchParams.get('limit') || '50', 10) || 50, 500);
        let handled = false;
        server.emit('db-search', query, (results) => {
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
            const data = JSON.parse(body);
            server.emit('db-update', data, (success) => {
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
        server.emit('db-stats', mode, (stats) => {
          if (handled) return;
          handled = true;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(stats));
        });
        return;
      }

      // ── 9. Glossary ───────────────────────────────────────────────────
      if (url.pathname === '/api/glossary/guarded' && req.method === 'GET') {
        server.emit('get-guarded-terms', (terms) => {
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
            const data = JSON.parse(body);
            server.emit('guard-term', data);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
          } catch (e) { res.writeHead(400); res.end('Invalid JSON'); }
        });
        return;
      }

      // ── 10. Actions ───────────────────────────────────────────────────
      if (url.pathname.startsWith('/api/action/')) {
        const action = url.pathname.split('/').pop().replace(/-/g, '_');
        server.emit('action', action);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, action }));
        return;
      }

      // ── 11. Preflight / DB Repair ─────────────────────────────────────
      if (url.pathname === '/api/preflight-status' && req.method === 'GET') {
        let handled = false;
        server.emit('get-preflight-status', (status) => {
          if (handled) return;
          handled = true;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(status));
        });
        return;
      }
      if (url.pathname === '/api/db-repair' && req.method === 'POST') {
        let handled = false;
        server.emit('run-db-repair', (result) => {
          if (handled) return;
          handled = true;
          res.writeHead(result.ok ? 200 : 500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(result));
        });
        return;
      }

      // ── 13. Leaderboard ───────────────────────────────────────────────
      const leaderboardPath = path.join(__dirname, '..', 'data', 'leaderboard.json');

      if (url.pathname === '/api/leaderboard' && req.method === 'GET') {
        try {
          if (fs.existsSync(leaderboardPath)) {
            const data = JSON.parse(fs.readFileSync(leaderboardPath, 'utf-8'));
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(data));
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
            // Sanitize: no source/target strings, no file paths
            // Score bounds validation
            const safeEntry = {
              score: Math.max(0, Math.min(999999, data.score || 0)),
              hits: data.hits || 0,
              misses: data.misses || 0,
              maxCombo: data.maxCombo || 0,
              totalNotes: data.totalNotes || 0,
              accuracy: data.accuracy || 0,
              durationMs: data.durationMs || 0,
              timestamp: data.timestamp || new Date().toISOString(),
              providerMix: data.providerMix || {},
              version: data.version || ''
            };
            entries.push(safeEntry);
            entries.sort(function(a, b) { return (b.score || 0) - (a.score || 0); });
            entries = entries.slice(0, 50); // keep top 50
            const lbDir = path.dirname(leaderboardPath);
            if (!fs.existsSync(lbDir)) fs.mkdirSync(lbDir, { recursive: true });
            fs.writeFileSync(leaderboardPath, JSON.stringify({ entries: entries }, null, 2), 'utf-8');
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true, entries: entries.slice(0, 10) }));
          } catch (e) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: e.message }));
          }
        });
        return;
      }

      // ── 15. Runtime Score ─────────────────────────────────────────────
      if (url.pathname === '/api/runtime-score' && req.method === 'GET') {
        const scorePath = path.join(__dirname, '..', 'data', 'current_score.json');
        try {
          if (fs.existsSync(scorePath)) {
            const data = JSON.parse(fs.readFileSync(scorePath, 'utf-8'));
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(data));
          } else {
            res.writeHead(404, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'No runtime score data yet.' }));
          }
        } catch (e) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: e.message }));
        }
        return;
      }

      // ── 14. Run Evaluation ────────────────────────────────────────────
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

      // ── 15. Key Check ─────────────────────────────────────────────────
      if (url.pathname === '/api/key-check' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          server.emit('check-api-key', data, (result) => {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result));
          });
        });
        return;
      }

      // ── 16. Revisions ─────────────────────────────────────────────────
      if (url.pathname === '/api/revisions' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          server.emit('get-revisions', data, (results) => {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(results));
          });
        });
        return;
      }
      if (url.pathname === '/api/revisions/restore' && req.method === 'POST') {
        parseJsonBody(req).then(data => {
          server.emit('restore-revision', data, (result) => {
            res.writeHead(result.success ? 200 : 500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result));
          });
        });
        return;
      }

      // ── 17. SSE: Logs ─────────────────────────────────────────────────
      if (url.pathname === '/api/logs') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
          'X-Accel-Buffering': 'no'
        });
        const client = { res };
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
        }, 25000);
        if (typeof keepAlive.unref === 'function') keepAlive.unref();

        req.on('close', () => {
          clearInterval(keepAlive);
          server.clients.delete(client);
        });
        return;
      }

      // ── 17a. Mod Manager ──────────────────────────────────────────────────
      if (url.pathname === '/api/mods' && req.method === 'GET') {
        let handled = false;
        server.emit('get-mods', (mods) => {
          if (handled) return;
          handled = true;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(mods || []));
        });
        setTimeout(() => {
          if (!handled) {
            handled = true;
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify([]));
          }
        }, 5000);
        return;
      }
      if (url.pathname === '/api/mods/enable' && req.method === 'POST') {
        parseJsonBody(req).then(function(data) {
          server.emit('update-mod-enabled', data, (result) => {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result || { success: false }));
          });
        });
        return;
      }
      if (url.pathname === '/api/mods/loadorder' && req.method === 'POST') {
        parseJsonBody(req).then(function(data) {
          server.emit('update-mod-loadorder', data, (result) => {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result || { success: false }));
          });
        });
        return;
      }

      // ── 17b. Game Selector ────────────────────────────────────────────────
      if (url.pathname === '/api/game' && req.method === 'GET') {
        const { PLUGIN_REGISTRY, DEFAULT_GAME } = require('../Translation/plugin-registry');
        const currentGame = server.config.GAME || DEFAULT_GAME;
        const availableGames = Object.keys(PLUGIN_REGISTRY).map(function(k) {
          return { id: k, label: k === 'songs_of_syx' ? 'Songs of Syx' : k === 'rimworld' ? 'RimWorld' : k };
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ game: currentGame, available: availableGames, restartRequired: false }));
        return;
      }
      if (url.pathname === '/api/game' && req.method === 'POST') {
        parseJsonBody(req).then(function(data) {
          var newGame = data.game || '';
          if (!newGame || !require('../Translation/plugin-registry').PLUGIN_REGISTRY[newGame]) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Unknown game: ' + newGame }));
            return;
          }
          server.config.GAME = newGame;
          // Update MOD_ROOT to the new game's workshop path (no restart needed)
          try {
            const { createPlugin } = require('../Translation/plugin-registry');
            const newPlugin = createPlugin(newGame);
            server.config.MOD_ROOT = newPlugin.getWorkshopContentPath();
          } catch (_) { /* keep existing MOD_ROOT if plugin resolution fails */ }
          server.emit('update-config', { GAME: newGame, MOD_ROOT: server.config.MOD_ROOT });
          console.log('[GUI] Game geaendert auf: ' + newGame);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, game: newGame, restartRequired: false }));
        });
        return;
      }

      // ── 18. Game Strings (Minigame DB Pool) ──────────────────────
      // Returns random translated strings from the local DB for the typing minigame.
      // No provider/API dependency — reads only what's already cached in the DB.
      if (url.pathname === '/api/game/strings' && req.method === 'GET') {
        const limit = Math.min(parseInt(url.searchParams.get('limit') || '200', 10) || 200, 500);
        let handled = false;
        server.emit('db-search', '', (results) => {
          if (handled) return;
          handled = true;
          const pool = (Array.isArray(results) ? results : [])
            .filter(r => r.source_text && r.translation)
            .sort(() => Math.random() - 0.5)
            .slice(0, limit)
            .map(r => ({
              source: r.source_text || '',
              target: r.translation || '',
              provider: r.provider || ''
            }));
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ strings: pool }));
        });
        // Fallback if no DB handler responds within 3s
        setTimeout(() => {
          if (!handled) {
            handled = true;
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ strings: [] }));
          }
        }, 3000);
        return;
      }

      // ── 404 ───────────────────────────────────────────────────────────
      // ── 17c. Static Audio (Achievement / Run-Event MP3s) ──────
      // Serves Audio/<File>.mp3 at /audio/<File>.mp3.
      // Two physical roots supported for backward-compatibility:
      //   1) core/GUI/Audio/   (legacy layout, referenced by inventory)
      //   2) core/Audio/       (where the inventory script + INDEX.md live)
      // Falls back to a 200/empty response only AFTER both candidates are tried.
      if (req.method === 'GET' && url.pathname.startsWith('/audio/')) {
        const rawName = url.pathname.slice('/audio/'.length);
        // Node URL keeps %C3%BC (umlaut) and %20 (space) encoded in pathname — decode before file lookup.
        let filename;
        try { filename = decodeURIComponent(rawName); }
        catch (e) {
          res.writeHead(400, { 'Content-Type': 'text/plain' });
          res.end('Malformed audio path');
          return;
        }
        if (!filename || filename.indexOf('..') !== -1 || filename.indexOf('/') !== -1 || filename.indexOf('\\') !== -1 || filename.endsWith('/')) {
          res.writeHead(400, { 'Content-Type': 'text/plain' });
          res.end('Bad audio path');
          return;
        }
        // Try layout 1 first (core/GUI/Audio), then layout 2 (core/Audio).
        const audioRoots = [
          path.join(__dirname, '..', '..', 'Audio'),  // core/GUI/Audio
          path.join(__dirname, '..', 'Audio')        // core/Audio
        ];
        let fullPath = null;
        for (const candidate of audioRoots) {
          const tryPath = path.join(candidate, filename);
          const rel = path.relative(candidate, tryPath);
          if (!rel.startsWith('..') && !path.isAbsolute(rel) && fs.existsSync(tryPath)) {
            fullPath = tryPath;
            break;
          }
        }
        if (!fullPath) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('Audio not found: ' + filename);
          return;
        }
        if (!fs.existsSync(fullPath)) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('Audio not found: ' + filename);
          return;
        }
        const ext = path.extname(fullPath).toLowerCase();
        const contentType = ext === '.mp3' ? 'audio/mpeg' : (ext === '.ogg' ? 'audio/ogg' : (ext === '.m4a' ? 'audio/mp4' : 'application/octet-stream'));
        const stat = fs.statSync(fullPath);
        res.writeHead(200, {
          'Content-Type': contentType,
          'Content-Length': stat.size,
          'Cache-Control': 'public, max-age=3600',
          'Accept-Ranges': 'bytes'
        });
        const stream = fs.createReadStream(fullPath);
        stream.pipe(res);
        req.on('close', () => { try { stream.destroy(); } catch (e) {} });
        stream.on('error', () => { try { res.destroy(); } catch (e) {} });
        return;
      }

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
