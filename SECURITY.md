# 🔒 Security Policy

> **SyxBridge** — Multi-Game Translation Framework
> **Version:** v0.25.0-alpha

---

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| v0.25.x | ✅ Active support  |
| < 0.25  | ❌ No longer supported |

---

## Reporting a Vulnerability

**Please DO NOT open a public GitHub issue for security vulnerabilities.**

Instead, report security issues privately:

1. **Email:** [project maintainer — configure before publishing]
2. **Subject:** `[SyxBridge Security] <brief description>`
3. **Include:**
   - Description of the vulnerability
   - Steps to reproduce
   - Potential impact assessment
   - Suggested fix (if available)

### Response Timeline

| Phase | Timeline |
|-------|----------|
| Acknowledgment | Within 48 hours |
| Initial assessment | Within 5 business days |
| Fix or mitigation | Within 14 days (critical), 30 days (non-critical) |
| Public disclosure | After fix is released |

---

## Security Measures

### Database (SQLite)

- **SQL Injection:** All queries use parameterized statements (`?` placeholders) via `better-sqlite3`. No string concatenation in SQL.
- **File Access:** `processed_files.source_path` validated against `MOD_ROOT` boundary. No symlink following.
- **WAL Mode:** Journal mode WAL with `PRAGMA foreign_keys = ON` for referential integrity.

### GUI Server (HTTP)

- **Path Traversal:** Static file serving validates `path.relative()` stays within `public/` root. Directory traversal attempts return 403.
- **Cache Control:** HTML responses use `no-cache, no-store, must-revalidate`. Assets use `max-age=30`.
- **Session Management:** Sessions tracked via `server.touchSession()`. No persistent auth tokens.
- **Input Sanitization:** JSON body parsing with `parseJsonBody()` — rejects malformed JSON gracefully.

### Translation Pipeline

- **API Key Protection:** Keys stored in `.env` (gitignored). Never logged. `maskKey()` utility for safe display.
- **Placeholder Shield:** `[[0]]` tokens protected via `protectPlaceholders()` / `restorePlaceholders()`. Shield boundary validated at DB write.
- **Watermark Stripping:** ZWSP/ZWNJ characters stripped at DB boundary via `stripWatermarks()`.

### File Operations

- **Backup Integrity:** SHA256 checksums for vendor-sync drift detection.
- **Mod Scanning:** `scanMod()` validates directory structure before processing. No recursive symlink following.

---

## Known Limitations

- **No Authentication:** GUI server runs on `localhost` only. No auth token or password protection. Do NOT expose to public network.
- **No HTTPS:** GUI server uses plain HTTP. Suitable for localhost only.
- **API Keys in Memory:** Provider API keys held in runtime `ConfigRuntime` object. Process memory accessible to local attackers.
- **SQLite File Access:** `translations.db` is world-readable if file permissions not restricted. Restrict to owner-only (e.g., `chmod 600` on Linux/macOS, NTFS ACLs on Windows).

---

## Dependencies

Security-relevant dependencies audited via `npm audit`:

| Package | Purpose | Audit Status |
|---------|---------|--------------|
| better-sqlite3 | Database | ✅ 0 vulnerabilities |
| axios | HTTP client | ✅ 0 vulnerabilities |
| dotenv | Env loading | ✅ 0 vulnerabilities |

Run `npm audit` in `core/` directory to check current status.

---

## Best Practices for Contributors

1. **Never commit API keys** — use `.env` file (gitignored)
2. **Parameterized SQL only** — no string concatenation in queries
3. **Validate file paths** — check against allowed roots before `fs` operations
4. **Strip user input** — sanitize before DB write or HTML display
5. **Log safely** — use `maskKey()` for API keys, never log full tokens

---

*Last updated: 2026-07-03*
