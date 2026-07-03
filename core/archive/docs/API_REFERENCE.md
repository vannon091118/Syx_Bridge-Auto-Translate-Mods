# 📡 SyxBridge — API Reference

> **Version:** v0.25.0-alpha | **Stand:** 2026-07-03
> **Source:** `core/GUI/server-routes.js`
> **Base URL:** `http://localhost:3000` (default, configurable via `GUI_PORT`)

---

## Overview

SyxBridge GUI Server exposes a REST API for the web dashboard. All endpoints return JSON unless noted. The server runs on localhost only — no authentication required.

| Category | Endpoints | Methods |
|----------|-----------|---------|
| System | 4 | GET, POST |
| Config | 1 | GET, POST |
| Models & Providers | 6 | GET, POST |
| Database | 5 | GET, POST |
| Glossary | 2 | GET, POST |
| Backups | 2 | GET, POST |
| Leaderboard | 2 | GET, POST |
| Revisions | 2 | POST |
| Runtime | 2 | GET |
| Actions | 1 | POST |
| SSE (Logs) | 1 | GET |
| Game (Minigame) | 1 | GET |
| **TOTAL** | **30** | |

---

## 1. System Endpoints

### `GET /api/init-status`

Check if application initialization is complete.

**Response:**
```json
{ "complete": true }
```

---

### `GET /api/system-health`

System health check. Returns provider availability, DB status, and disk info.

**Response:**
```json
{
  "db": true,
  "argos": true,
  "ollama": false,
  "disk": { "free": "12.5 GB", "total": "50 GB" },
  "uptime": 3600
}
```

**Timeout:** 10 seconds (returns 504 on timeout).

---

### `GET /api/preflight-status`

Pre-flight check results (DB integrity, critical issues count).

**Response:**
```json
{
  "ok": true,
  "criticalCount": 0,
  "warningCount": 3,
  "issues": []
}
```

---

### `POST /api/db-repair`

Run database repair operations.

**Response:**
```json
{ "ok": true, "repaired": 5 }
```

---

## 2. Session Endpoints

### `POST /api/session`

Create or refresh a session.

**Request Body:**
```json
{ "sessionId": "abc123" }
```

**Response:**
```json
{ "ok": true, "sessions": 1 }
```

---

### `POST /api/session/close`

Close a session.

**Request Body:**
```json
{ "sessionId": "abc123" }
```

**Response:**
```json
{ "ok": true }
```

---

## 3. Config Endpoints

### `GET /api/config`

Get current configuration.

**Response:** Full config object (providers, keys masked, batch settings, etc.)

---

### `POST /api/config`

Update configuration.

**Request Body:** Partial config object to merge.

**Response:**
```json
{ "ok": true }
```

---

## 4. Model & Provider Endpoints

### `GET /api/models/status`

Get status of all model providers (installed, available, downloading).

**Response:**
```json
{
  "argos": { "installed": true, "targetLangInstalled": true },
  "ollama": { "installed": false, "models": [] },
  "gemini": { "keyCount": 2, "valid": true }
}
```

**Timeout:** 15 seconds.

---

### `GET /api/models/argos/languages`

Get available Argos translation language pairs.

**Response:**
```json
[
  { "code": "de", "name": "German" },
  { "code": "fr", "name": "French" }
]
```

---

### `POST /api/models/install`

Install a model (e.g., Argos language pack).

**Request Body:**
```json
{ "provider": "argos", "lang": "de" }
```

**Response:**
```json
{ "ok": true }
```

---

### `POST /api/models/ollama/pull`

Pull an Ollama model.

**Request Body:**
```json
{ "model": "llama3:8b" }
```

**Response:**
```json
{ "ok": true }
```

---

### `GET /api/models/ollama/pulls`

Get active Ollama model pulls.

**Response:**
```json
{ "pulls": [{ "model": "llama3:8b", "progress": 45 }] }
```

---

### `GET /api/models/{provider}`

Get available models for a specific provider.

**Parameters:** `provider` — Provider name (gemini, groq, openrouter, etc.)

**Response:**
```json
["gemini-1.5-flash", "gemini-1.5-pro"]
```

---

### `GET /api/provider-status`

Get detailed provider status with availability percentages.

**Response:**
```json
{
  "groq": { "keyCount": 2, "healthy": true, "availability": 95.5 },
  "gemini": { "keyCount": 1, "healthy": true, "availability": 100 }
}
```

---

## 5. Database Endpoints

### `GET /api/db/search?q={query}&limit={limit}`

Search translations in the database.

**Query Parameters:**
- `q` — Search query (matches source_text, translation)
- `limit` — Max results (default: 50, max: 500)

**Response:**
```json
[
  {
    "source_text": "Hello World",
    "translation": "Hallo Welt",
    "target_lang": "German",
    "provider": "groq",
    "quality_score": 85
  }
]
```

---

### `POST /api/db/update`

Update a translation entry.

**Request Body:**
```json
{
  "source_text": "Hello",
  "target_lang": "German",
  "translation": "Hallo"
}
```

**Response:**
```json
{ "success": true }
```

---

### `GET /api/db/stats?mode={mode}`

Get database statistics.

**Query Parameters:**
- `mode` — `live` (default), `full`, or `providers`

**Response (live):**
```json
{
  "meta": { "total": 1500, "stale": 200, "flagged": 15, "avg_score": 78.5 },
  "providers": [{ "provider": "groq", "cnt": 800, "pct": 53.3 }],
  "stages": [{ "audit_stage": 0, "cnt": 1000 }, { "audit_stage": 2, "cnt": 500 }],
  "processed_files": 45,
  "wal_bytes": 1048576
}
```

---

### `GET /api/glossary/guarded`

Get guarded glossary terms (protected from overwrites).

**Response:**
```json
[
  { "source_term": "Songs of Syx", "target_term": "Songs of Syx", "confidence": 5 }
]
```

---

### `POST /api/glossary/guard`

Guard a glossary term (prevent overwrites).

**Request Body:**
```json
{ "source_term": "Vannon", "target_lang": "German" }
```

**Response:**
```json
{ "ok": true }
```

---

## 6. Backup Endpoints

### `GET /api/backups`

List available mod backups.

**Response:**
```json
[
  { "modId": "my_mod", "backups": ["backup_2026-07-01.zip", "backup_2026-06-30.zip"] }
]
```

---

### `POST /api/backups/restore`

Restore a mod backup.

**Request Body:**
```json
{ "modId": "my_mod" }
```

**Response:**
```json
{ "success": true, "message": "Restored from backup_2026-07-01.zip" }
```

---

## 7. Leaderboard Endpoints

### `GET /api/leaderboard`

Get minigame leaderboard entries.

**Response:**
```json
{
  "entries": [
    { "score": 1500, "hits": 45, "misses": 5, "accuracy": 90, "timestamp": "2026-07-03T12:00:00Z" }
  ]
}
```

---

### `POST /api/leaderboard`

Submit a minigame score.

**Request Body:**
```json
{
  "score": 1500,
  "hits": 45,
  "misses": 5,
  "maxCombo": 12,
  "totalNotes": 50,
  "accuracy": 90,
  "durationMs": 30000
}
```

**Response:**
```json
{ "ok": true, "entries": [/* top 10 */] }
```

**Validation:** Score clamped to 0–999999. Top 50 entries kept.

---

## 8. Revision Endpoints

### `POST /api/revisions`

Get translation revision history.

**Request Body:**
```json
{ "source_text": "Hello", "target_lang": "German" }
```

**Response:**
```json
[
  { "revision_id": 1, "translation": "Hallo", "provider": "groq", "quality_score": 85, "is_active": true }
]
```

---

### `POST /api/revisions/restore`

Restore a previous revision as active.

**Request Body:**
```json
{ "revision_id": 1 }
```

**Response:**
```json
{ "success": true }
```

---

## 9. Runtime Endpoints

### `GET /api/runtime-score`

Get current runtime score data.

**Response:**
```json
{
  "globalScore": 85.3,
  "coverage": 8,
  "formula": "weighted",
  "perCategory": [
    { "id": "cache-efficiency", "p": 92.5, "w": 0.15 }
  ],
  "computedAt": "2026-07-03T12:00:00Z"
}
```

**Status:** 404 if no score data yet.

---

### `GET /api/run-evaluation`

Get last run evaluation results.

**Response:**
```json
{
  "globalScore": 78.5,
  "perCategory": [{ "id": "translation-success", "p": 85.0 }],
  "rawMetrics": { "totalUnique": 500, "cacheHits": 200 }
}
```

**Status:** 404 if no run data yet.

---

## 10. Action Endpoints

### `POST /api/action/{action}`

Trigger a system action.

**Available Actions:**
- `install-argos` — Install Argos Translate
- `install-argos-language` — Install Argos language pack
- `start-sync` — Start translation sync
- `stop-sync` — Stop running sync
- `run-preflight` — Run preflight checks
- `repair-db` — Run DB repair

**Response:**
```json
{ "ok": true, "action": "install_argos" }
```

---

## 11. Key Check Endpoints

### `POST /api/key-check`

Validate an API key for a provider.

**Request Body:**
```json
{ "provider": "groq", "key": "gsk_..." }
```

**Response:**
```json
{ "valid": true, "provider": "groq" }
```

---

## 12. SSE: Server-Sent Events

### `GET /api/logs`

Stream real-time logs via Server-Sent Events.

**Content-Type:** `text/event-stream`

**Event Types:**
- `status` — Current pipeline stats
- `log` — Log line from translation runtime
- Keep-alive comment every 25 seconds

**Client Usage (JavaScript):**
```javascript
const evtSource = new EventSource('/api/logs');
evtSource.onmessage = (e) => {
  const data = JSON.parse(e.data);
  if (data.type === 'log') console.log(data.text);
};
```

---

## 13. Game Endpoints (Minigame)

### `GET /api/game/strings?limit={limit}`

Get random translated strings for the typing minigame.

**Query Parameters:**
- `limit` — Max strings (default: 200, max: 500)

**Response:**
```json
{
  "strings": [
    { "source": "Build a workshop", "target": "Baue eine Werkstatt", "provider": "groq" }
  ]
}
```

**Fallback:** Returns empty array if no DB response within 3 seconds.

---

## Static File Serving

| Path | Serves |
|------|--------|
| `GET /` | `index.html` |
| `GET /public/*` | Static assets from `GUI/public/` |
| `GET /GAME/*` | Minigame assets from `GUI/GAME/` |

**Security:** Path traversal blocked via `path.relative()` validation. Returns 403 for `..` paths.

---

## Error Responses

All endpoints return standard HTTP status codes:

| Code | Meaning |
|------|---------|
| 200 | Success |
| 400 | Invalid JSON or bad request |
| 403 | Path traversal blocked |
| 404 | Resource not found |
| 500 | Internal server error |
| 504 | Timeout (health/status checks) |

---

## Rate Limiting

No rate limiting implemented. GUI server runs on localhost only.

---

## CORS

No CORS headers. Same-origin policy applies (localhost).

---

*Generated from `core/GUI/server-routes.js` — 30 endpoints documented.*
*Last updated: 2026-07-03*
