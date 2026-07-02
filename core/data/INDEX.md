# 📖 INDEX — core/data/ (4 Dateien)

> **Version:** v0.25.0-alpha | **Stand:** 2026-07-02
> **Zweck:** Referenzbuch für Runtime-Daten
> **CL-Refs:** Kanonische Quelle ist `../../CHANGELOG.md`.

---

## Dateien

| Datei | LOC | Beschreibung |
|-------|-----|--------------|
| .native_confirmed | — | Flag-Datei: Native Mode bestätigt |
| current_score.json | — | Aktueller Runtime-Score (JSON) |
| debug_payloads.txt | — | Debug-Payloads (LLM Request/Response) |
| runs.jsonl | — | Lauf-Historie (JSONL, append-only) |

---

## Verwendung

- `runs.jsonl`: Wird von `translation-runtime.js` + `logger.js` geschrieben.
- `current_score.json`: Wird von `runtime_score.js` aktualisiert.
- `debug_payloads.txt`: Wird von `gui-handlers.js` + SSE geschrieben.
- `.native_confirmed`: Wird von `runtime-ops.js` gesetzt.

*📖 Data-INDEX v0.25.0-alpha — 4 Dateien, Runtime-Daten.*
