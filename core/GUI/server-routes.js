// =============================================================================
// server-routes.js — Map-basiertes HTTP-Routing (exact-match Map + prefix array)
// Business logic → server-handlers.js | Broadcasts → server-broadcasts.js
//
// Exports: registerRoutes(server, ctx) → returns handleRequest(req, res)
// =============================================================================

const fs = require('fs');
const path = require('path');
const { createHandlers } = require('./server-handlers');
const { setupBroadcasts } = require('./server-broadcasts');

// ── JSON Body Parser (Bugfix: reject bei Parse-Fehlern statt resolve({})) ──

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
      catch (e) { reject(e); }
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

// ── Response Helpers ────────────────────────────────────────────────────────

const json200 = (res, data) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
};

const json400 = (res, msg = 'Bad request') => {
  res.writeHead(400); res.end(msg);
};

const json500 = (res, error) => {
  res.writeHead(500, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(error));
};

// ── Route Factory Helpers ───────────────────────────────────────────────────

/** GET route with handled-guard + optional timeout (ms). Prevents double callback. */
function getRoute(handlerFn, timeoutMs = 0) {
  return (req, res) => {
    let handled = false;
    let timer;
    if (timeoutMs) {
      timer = setTimeout(() => {
        if (!handled) { handled = true; res.writeHead(504); res.end(JSON.stringify({ error: 'Timeout' })); }
      }, timeoutMs);
    }
    handlerFn((result) => {
      if (handled) return;
      handled = true;
      if (timer) clearTimeout(timer);
      json200(res, result);
    });
  };
}

/** GET route without handled guard — fires callback + responds immediately. */
function getRouteSimple(handlerFn) {
  return (req, res) => {
    handlerFn((result) => { json200(res, result); });
  };
}

/** POST route: parseJsonBody → handler(data, res). Catches parse errors → 400. */
function postRoute(handlerFn) {
  return (req, res) => {
    parseJsonBody(req).then(data => handlerFn(data, res)).catch(() => json400(res, 'Invalid JSON'));
  };
}

/** POST route with pre-validation. Validator receives parsed data, returns falsy to reject. */
function postRouteValidated(handlerFn, validate, errMsg = 'Invalid request') {
  return (req, res) => {
    parseJsonBody(req).then(data => {
      if (validate && !validate(data)) { json400(res, errMsg); return; }
      handlerFn(data, res);
    }).catch(() => json400(res, 'Invalid JSON'));
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// REGISTER ROUTES
// ═══════════════════════════════════════════════════════════════════════════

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
  ctx._adminDb = adminDb;

  // ── Infrastructure: idle handler, stats broadcast, SSE data push ────
  setupBroadcasts(server, ctx, adminDb);

  // ── Business-logic handlers ──────────────────────────────────────────
  const handlers = createHandlers(ctx, server);

  // ═══════════════════════════════════════════════════════════════════
  // ROUTE DEFINITIONS — EXACT (Map) + PREFIX (Array)
  // ═══════════════════════════════════════════════════════════════════

  const EXACT = new Map();
  const PREFIX = [];

  const get  = (p, h) => EXACT.set(`GET ${p}`, h);
  const post = (p, h) => EXACT.set(`POST ${p}`, h);
  const prefix = (method, p, h) => PREFIX.push({ method, prefix: p, handler: h });

  // ── 0. Init Status ──────────────────────────────────────────────────
  get('/api/init-status', (req, res) => {
    json200(res, { complete: !!global.isInitComplete });
  });

  // ── 2. Sessions ─────────────────────────────────────────────────────
  post('/api/session', postRoute((data, res) => {
    if (data.sessionId) server.touchSession(data.sessionId);
    json200(res, { ok: true, sessions: server.sessions.size });
  }));

  post('/api/session/close', postRoute((data, res) => {
    if (data.sessionId) server.closeSession(data.sessionId);
    json200(res, { ok: true });
  }));

  // ── 3. Config (GET + POST) ──────────────────────────────────────────
  get('/api/config', (req, res) => {
    json200(res, server.config);
  });

  post('/api/config', postRoute(async (data, res) => {
    try {
      Object.assign(server.config, data);
      const { persistConfigToEnv } = require('../Translation/config/config-runtime');
      await persistConfigToEnv(server.config);
      json200(res, { ok: true });
    } catch (e) {
      console.error('[GUI] Config persist error:', e.message);
      json500(res, { ok: false, error: e.message });
    }
  }));

  // ── 4. System Health ────────────────────────────────────────────────
  get('/api/system-health', getRoute(handlers.handleGetHealth, 10000));

  // ── 5. Models ───────────────────────────────────────────────────────
  get('/api/models/status',           getRoute(handlers.handleGetModelsStatus, 15000));
  get('/api/models/argos/languages',  getRoute(handlers.handleGetArgosLanguages));
  get('/api/models/ollama/pulls',     getRouteSimple(handlers.handleGetActivePulls));

  post('/api/models/install', postRoute((data, res) => {
    handlers.handleInstallModel(data, (result) => {
      res.writeHead(result.ok ? 200 : 500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
    });
  }));

  post('/api/models/ollama/pull', postRoute((data, res) => {
    handlers.handlePullOllamaModel(data, (result) => {
      res.writeHead(result.ok ? 200 : 500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
    });
  }));

  // ── 6. Provider Status ──────────────────────────────────────────────
  get('/api/provider-status', getRoute(handlers.handleGetProviderStatus));
  get('/api/provider-metrics', getRoute(handlers.handleGetProviderMetrics));
  get('/api/check-update', getRoute(handlers.handleCheckUpdate));
  get('/api/export-bundle', getRoute(handlers.handleExportBundle));

  // ── 7. Backups ──────────────────────────────────────────────────────
  get('/api/backups', getRoute(handlers.handleGetBackups));

  post('/api/backups/restore', postRouteValidated(
    (data, res) => {
      handlers.handleRestoreBackup(data.modId, (success, message) => {
        res.writeHead(success ? 200 : 500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success, message }));
      });
    },
    data => data && data.modId, 'Invalid request: modId required'
  ));

  post('/api/backups/create', postRouteValidated(
    (data, res) => {
      handlers.handleCreateBackup(data.modId, (success, message) => {
        res.writeHead(success ? 200 : 500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success, message }));
      });
    },
    data => data && data.modId, 'Invalid request: modId required'
  ));

  // ── 8. DB Endpoints ─────────────────────────────────────────────────
  get('/api/db/search', (req, res, url) => {
    const query = url.searchParams.get('q') || '';
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '50', 10) || 50, 500);
    let handled = false;
    handlers.handleDbSearch(query, (results) => {
      if (Array.isArray(results) && results.length > limit) results.length = limit;
      if (handled) return;
      handled = true;
      json200(res, results);
    });
  });

  post('/api/db/update', postRouteValidated(
    (data, res) => {
      handlers.handleDbUpdate(data, (success) => {
        res.writeHead(success ? 200 : 500);
        res.end(JSON.stringify({ success }));
      });
    },
    data => data && data.source_text && data.target_lang,
    'Invalid request: source_text and target_lang required'
  ));

  get('/api/db/stats', (req, res, url) => {
    const mode = url.searchParams.get('mode') || 'live';
    let handled = false;
    handlers.handleDbStats(mode, (stats) => {
      if (handled) return;
      handled = true;
      json200(res, stats);
    });
  });

  // ── 9. Glossary ─────────────────────────────────────────────────────
  get('/api/glossary/guarded', getRouteSimple(handlers.handleGetGuardedTerms));

  post('/api/glossary/guard', postRouteValidated(
    (data, res) => {
      handlers.handleGuardTerm(data);
      json200(res, { ok: true });
    },
    data => data && data.source && data.target,
    'Invalid request: source and target required'
  ));

  // ── 11. Preflight / DB Repair ───────────────────────────────────────
  get('/api/preflight-status', getRoute(handlers.handleGetPreflightStatus));

  post('/api/db-repair', (req, res) => {
    let handled = false;
    handlers.handleRunDbRepair((result) => {
      if (handled) return;
      handled = true;
      res.writeHead(result.ok ? 200 : 500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
    });
  });

  // ── 12. Leaderboard (GET + POST) ────────────────────────────────────
  const leaderboardPath = path.join(__dirname, '..', 'data', 'leaderboard.json');

  get('/api/leaderboard', (req, res) => {
    try {
      if (fs.existsSync(leaderboardPath)) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(fs.readFileSync(leaderboardPath, 'utf-8'));
      } else {
        json200(res, { entries: [] });
      }
    } catch (e) {
      json500(res, { error: e.message });
    }
  });

  post('/api/leaderboard', postRoute((data, res) => {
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
      json200(res, { ok: true, entries: entries.slice(0, 10) });
    } catch (e) {
      json500(res, { ok: false, error: e.message });
    }
  }));

  // ── 13. Runtime Score ───────────────────────────────────────────────
  get('/api/runtime-score', (req, res) => {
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
  });

  // ── 14. Run Evaluation ──────────────────────────────────────────────
  get('/api/run-evaluation', (req, res) => {
    const evaluation = global._lastRunEvaluation;
    if (evaluation) {
      json200(res, evaluation);
    } else {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'No run data yet. Start a sync first.', empty: true }));
    }
  });

  // ── 15. Key Check ───────────────────────────────────────────────────
  post('/api/key-check', postRoute((data, res) => {
    handlers.handleCheckApiKey(data, (result) => { json200(res, result); });
  }));

  // ── 16. Revisions ───────────────────────────────────────────────────
  post('/api/revisions', postRoute((data, res) => {
    handlers.handleGetRevisions(data, (results) => { json200(res, results); });
  }));

  post('/api/revisions/restore', postRoute((data, res) => {
    handlers.handleRestoreRevision(data, (result) => {
      res.writeHead(result.success ? 200 : 500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
    });
  }));

  // ── 18. Mod Manager ─────────────────────────────────────────────────
  get('/api/mods', (req, res) => {
    let handled = false;
    handlers.handleGetMods((mods) => {
      if (handled) return;
      handled = true;
      json200(res, mods || []);
    });
    setTimeout(() => {
      if (!handled) { handled = true; json200(res, []); }
    }, 5000);
  });

  post('/api/mods/enable', postRoute((data, res) => {
    handlers.handleUpdateModEnabled(data, (result) => {
      json200(res, result || { success: false });
    });
  }));

  post('/api/mods/loadorder', postRoute((data, res) => {
    handlers.handleUpdateModLoadorder(data, (result) => {
      json200(res, result || { success: false });
    });
  }));

  // ── 19. Game Selector (GET + POST) ──────────────────────────────────
  get('/api/game', (req, res) => {
    const { DEFAULT_GAME, getAvailableGames } = require('../Translation/plugin-registry');
    json200(res, {
      game: server.config.GAME || DEFAULT_GAME,
      available: getAvailableGames(),
      // GET = current state, no pending switch → no restart needed
      restartRequired: false
    });
  });

  post('/api/game', postRoute((data, res) => {
    const registry = require('../Translation/plugin-registry');
    const newGame = data.game || '';
    if (!newGame || !registry.PLUGIN_REGISTRY[newGame]) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Unknown game: ' + newGame }));
      return;
    }
    server.config.GAME = newGame;
    try {
      server.config.MOD_ROOT = registry.createPlugin(newGame).getWorkshopContentPath();
    } catch (_) { /* ignore */ }

    // SOFT hot-swap of the legacy module-load cache via plugin-registry
    // (sos-runtime.js delegates read from this). This fixes the synchronizer
    // chain (getActiveMods + syncLauncherSettings + mergePatchesToCore)
    // immediately on the next sync — without requiring a server restart.
    //
    // KNOWN LIMITATION: core/index.js:53-63 still binds activePlugin,
    // gameAdapter, buildBatchPrompt._plugin, buildContextPacket._plugin,
    // validateFileSyntax._plugin, shieldPlaceholders._plugin at module
    // load, and the Planner/RuntimeOps/TranslationRuntime instances are
    // frozen to the boot-time game. These need a server restart for the
    // LLM prompts / parser / file-ops to flip. restartRequired: true below
    // is the HONEST signal to the frontend.
    try {
      registry.setActiveGame(newGame);
    } catch (e) {
      console.warn('[GUI] setActiveGame failed (continuing with hot-boot path):', e.message);
    }

    handlers.handleUpdateConfig({ GAME: newGame, MOD_ROOT: server.config.MOD_ROOT });
    json200(res, {
      ok: true,
      game: newGame,
      // v0.26: HONEST — partial hot-swap, full engine needs a restart.
      restartRequired: true,
      restartHint: 'POST /api/action/kill-all (frontend should auto-trigger a clean restart cycle)'
    });
  }));

  // ── 20. Game Strings (Minigame) ─────────────────────────────────────
  get('/api/game/strings', (req, res, url) => {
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
      json200(res, { strings: pool });
    });
    setTimeout(() => {
      if (!handled) { handled = true; json200(res, { strings: [] }); }
    }, 3000);
  });

  // ── PREFIX: Models by provider ──────────────────────────────────────
  prefix('GET', '/api/models/', (req, res, url) => {
    const provider = url.pathname.split('/').pop();
    let handled = false;
    handlers.handleGetModels(provider, (models) => {
      if (handled) return;
      handled = true;
      json200(res, models);
    });
  });

  // ── PREFIX: Actions ─────────────────────────────────────────────────
  // Action names are passed through unchanged (no hyphen→underscore rewrite).
  // The handleAction() cases use hyphens (e.g. 'dry-run', 'manage-patches',
  // 'audit-integrity', 'check-db', 'install-argos'); the old .replace(/-/g, '_')
  // silently broke every hyphenated action by turning 'dry-run' into 'dry_run'
  // which fell through every switch-case. Keep the action string exactly as
  // it appears in the URL — see core/tests/action_routes.test.js for the
  // regression coverage that pins both shapes.
  prefix('POST', '/api/action/', (req, res, url) => {
    const action = url.pathname.split('/').pop();
    handlers.handleAction(action);
    json200(res, { ok: true, action });
  });

  // ── PREFIX: Static Audio ────────────────────────────────────────────
  prefix('GET', '/audio/', (req, res, url) => {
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
  });

  // ═══════════════════════════════════════════════════════════════════
  // MAIN DISPATCH: Map → Prefix → Static → SSE → 404
  // ═══════════════════════════════════════════════════════════════════

  return function handleRequest(req, res) {
    try {
      const url = new URL(req.url, `http://localhost:${server.port}`);

      // ── 1. Static Files (/, /public/*, /GAME/*) ──────────────────────
      if (req.method === 'GET' && (url.pathname === '/' || url.pathname.startsWith('/public/') || url.pathname.startsWith('/GAME/') || url.pathname.startsWith('/utils/'))) {
        let filePath;
        if (url.pathname === '/') {
          filePath = 'index.html';
        } else if (url.pathname.startsWith('/GAME/')) {
          filePath = url.pathname;
        } else if (url.pathname.startsWith('/utils/')) {
          // Serve core/utils/* so the universal-export string-utils.js is
          // loadable as a <script> in browser (sets window.escHtml + window.escXml
          // + window.SYX_STRING_UTILS before downstream modules run).
          filePath = url.pathname.replace('/utils/', '');
        } else {
          filePath = url.pathname.replace('/public/', '');
        }
        const isGame = url.pathname.startsWith('/GAME/');
        const isUtils = url.pathname.startsWith('/utils/');
        const baseDir = isGame ? __dirname
          : isUtils ? path.join(__dirname, '..', 'utils')
          : path.join(__dirname, 'public');
        const fullPath = path.join(baseDir, filePath);
        const securityRoot = baseDir;
        // Defensive: reject any '..' segment in the requested path BEFORE
        // the path.join normalisation happens. Without this guard, an attacker
        // could request /utils/string-utils.js/../DB/admin-db.js and the
        // relative check below would silently resolve a sibling file because
        // path.join treats '..' as a parent-directory directive. The check
        // also covers percent-encoded variants (%2e%2e) via decodeURIComponent.
        let decodedSegments;
        try { decodedSegments = decodeURIComponent(filePath).split(/[\\/]/); }
        catch (e) {
          res.writeHead(400, { 'Content-Type': 'text/plain' });
          res.end('Malformed path');
          return;
        }
        if (decodedSegments.includes('..')) {
          res.writeHead(400, { 'Content-Type': 'text/plain' });
          res.end('Bad path');
          return;
        }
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

      // ── 2. Exact Match (Map O(1)) ───────────────────────────────────
      const key = `${req.method} ${url.pathname}`;
      const exactHandler = EXACT.get(key);
      if (exactHandler) { exactHandler(req, res, url); return; }

      // ── 3. Prefix Match (Array O(3)) ────────────────────────────────
      for (const p of PREFIX) {
        if (req.method === p.method && url.pathname.startsWith(p.prefix)) {
          p.handler(req, res, url); return;
        }
      }

      // ── 4. SSE: Logs ────────────────────────────────────────────────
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

      // ── 404 ─────────────────────────────────────────────────────────
      res.writeHead(404);
      res.end('Not Found');
    } catch (err) {
      console.error('[ROUTE ERROR]', req.url, err);
      if (!res.headersSent) {
        json500(res, { error: 'Internal server error' });
      }
    }
  };
}

module.exports = { registerRoutes };
