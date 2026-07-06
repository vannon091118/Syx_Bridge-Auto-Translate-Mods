// =============================================================================
// core/tests/action_routes.test.js
//
// Regression coverage for the /api/action/* 404-Bug (July 2026):
//   - Client (ui-core.js triggerAction) must send POST, otherwise the prefix
//     handler never fires and Main-404 catches the request.
//   - Server (server-routes.js prefix('POST', '/api/action/')) must pass the
//     action through unchanged — no hyphen→underscore rewrite. The previous
//     .replace(/-/g, '_') silently broke 'dry-run', 'manage-patches',
//     'audit-integrity', 'check-db', 'install-argos'.
//
// Strategy: spin up the real registerRoutes() on a random localhost port
// with a minimal mock ctx so the tests do not depend on the real
// Translation pipeline.
// =============================================================================

const http = require('http');

// ── Mock ctx ── minimal surface that createHandlers / handleAction touch
function buildMockCtx() {
  return {
    dbManager: null,
    _adminDb: null,
    setIsAborting: () => {},
    getIsAborting: () => false,
    config: { TARGET_LANG: 'de', MOD_ROOT: '', GAME: 'songs_of_syx' },
    planner: null,
    ensureTranslations: async () => {},
    synchronize: async () => {},
    managePatches: async () => {},
    runIntegrityAudit: async () => {},
    fullReset: async () => {},
    stopOllama: async () => {},
    cleanupZombies: () => {},
    persistConfig: async () => {},
    applyEnvToConfig: () => {},
    ensureArgos: async () => {},
    startOllama: async () => {},
    isArgosInstalled: () => false,
    argos: { isArgosInstalled: () => false, getAvailableArgosLanguages: async () => [] },
    checkOllama: async () => false,
    configRuntime: {
      getProviderStatus: () => ({}),
      checkCloudKey: async () => ({ ok: false }),
      checkLocalProvider: async () => ({ ok: false }),
      markKeyStatus: () => {},
      fetchModelsFor: async () => [],
    },
    dbAll: async () => [],
    dbRun: async () => {},
    filterLLMs: (m) => m,
    MAX_PARALLEL_FILES: 6,
    createModelRegistry: () => ({
      getModelStatus: async () => ({ argos: {}, ollama: {} }),
      installTargetLanguage: async () => ({ ok: false }),
      startOllamaPull: async () => ({}),
      getActivePulls: () => [],
    }),
  };
}

function buildMockServer(port) {
  return {
    port,
    config: { TARGET_LANG: 'de', GAME: 'songs_of_syx' },
    touchSession: () => {},
    closeSession: () => {},
    sessions: new Map(),
    clients: new Set(),
    logFile: '/non-existent-log-file-for-tests-' + Math.random(),
  };
}

// ── Tiny HTTP helper: returns { status, body } ──
function httpRequest({ host, port, method, pathname }) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host, port, method, path: pathname }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf-8');
        try { resolve({ status: res.statusCode, body: JSON.parse(raw) }); }
        catch (_) { resolve({ status: res.statusCode, body: raw }); }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

describe('core/GUI/server-routes.js — /api/action/* regression (v0.26+)', () => {
  let httpServer, port;

  beforeAll((done) => {
    // Port 0 → OS picks an ephemeral free port (bulletproof; no EADDRINUSE risk).
    // Read it back via httpServer.address().port after listen().
    const ctx = buildMockCtx();
    const server = buildMockServer(0);
    const { registerRoutes } = require('../GUI/server-routes');
    const handleRequest = registerRoutes(server, ctx);
    httpServer = http.createServer((req, res) => handleRequest(req, res));
    httpServer.listen(0, '127.0.0.1', () => {
      port = httpServer.address().port;
      server.port = port; // keep the stub in sync for logs/assertions/debug
      done();
    });
  });

  afterAll((done) => {
    if (httpServer) httpServer.close(done);
    else done();
  });

  // ── Bug 1: GET should NOT reach the handler (was the original symptom) ──
  test('GET /api/action/sync returns 404 (the original bug case)', async () => {
    const res = await httpRequest({ host: '127.0.0.1', port, method: 'GET', pathname: '/api/action/sync' });
    expect(res.status).toBe(404);
  });

  test('GET /api/action/dry-run returns 404', async () => {
    const res = await httpRequest({ host: '127.0.0.1', port, method: 'GET', pathname: '/api/action/dry-run' });
    expect(res.status).toBe(404);
  });

  // ── Bug 1 fix: POST now reaches the handler ──
  test('POST /api/action/sync returns 200 with action:"sync"', async () => {
    const res = await httpRequest({ host: '127.0.0.1', port, method: 'POST', pathname: '/api/action/sync' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('ok', true);
    expect(res.body).toHaveProperty('action', 'sync');
  });

  // ── Bug 2 fix: hyphen preserved (was rewritten to 'dry_run' before) ──
  test('POST /api/action/dry-run preserves hyphen (no underscore rewrite)', async () => {
    const res = await httpRequest({ host: '127.0.0.1', port, method: 'POST', pathname: '/api/action/dry-run' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('action', 'dry-run'); // exact hyphen preserved
    expect(res.body.action).not.toBe('dry_run'); // explicit anti-regression
  });

  // ── Multi-hyphen action: should also pass through unchanged ──
  test('POST /api/action/manage-patches preserves all hyphens', async () => {
    const res = await httpRequest({ host: '127.0.0.1', port, method: 'POST', pathname: '/api/action/manage-patches' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('action', 'manage-patches');
  });

  // ── Underscore action: flows through unchanged ──
  test('POST /api/action/full_reset preserves underscore (no rewrite pull)', async () => {
    const res = await httpRequest({ host: '127.0.0.1', port, method: 'POST', pathname: '/api/action/full_reset' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('action', 'full_reset');
  });

  // ── Concurrent cancel path ──
  test('POST /api/action/stop returns 200 (concurrent cancel path)', async () => {
    const res = await httpRequest({ host: '127.0.0.1', port, method: 'POST', pathname: '/api/action/stop' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('action', 'stop');
  });

  // ── Unknown action: handleAction silent no-op → still 200 ──
  test('POST /api/action/<unknown> returns 200 (no thrown error)', async () => {
    const res = await httpRequest({ host: '127.0.0.1', port, method: 'POST', pathname: '/api/action/this-action-does-not-exist' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('action', 'this-action-does-not-exist');
  });
});
