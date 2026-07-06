# 📖 INDEX — Master-Index

> **Version:** v0.26.0 | **Stand:** 2026-07-06
> **Zweck:** Schnelle Navigation zu allen Domain-INDEX-Dateien. Jeder Agent findet hier die Referenz für seinen Task.
> **CL-Refs:** Kanonische Quelle ist `CHANGELOG.md` (Root).
> **Syntax:** 137/137 Dateien projektweit ✅ (inkl. core/utils/)

---

## Domains

| Domain | Pfad | Dateien | LOC | Beschreibung |
|--------|------|---------|-----|--------------|
| Translation | `core/Translation/` | 56 | ~14.500 | Pipelines, Plugins, Adapter, Provider, Text-Core |
| Translation/Plugins | `core/Translation/plugins/` | 3 | ~1.100 | GamePlugin, SongsOfSyx, RimWorld |
| Translation/Adapters | `core/Translation/adapters/` | 1 | 124 | GameAdapter abstract base |
| Translation/Providers | `core/Translation/providers/` | 5 | ~870 | Client-Factory, Argos, Gemini, Chat-Config, Provider-Registry |
| GUI | `core/GUI/` | 38 | ~13.500 | HTTP-Server (Routes/Handlers/Broadcasts), SSE, REST, Client-Module, i18n, Minigame |
| GUI/Server | `core/GUI/` (Top-Level) | 3 | ~720 | `server-routes.js` (Routing), `server-handlers.js` (Handler), `server-broadcasts.js` (SSE) |
| GUI/Frontend | `core/GUI/public/modules/` | 11 | ~4.800 | ui-core, ui-data, ui-sse, ui-settings, ui-pages, pipeline, leaderboard, audio-engine, i18n, state, bootscreen |
| GUI/i18n | `core/GUI/public/modules/lang/` | 15 | ~3.500 | de, en, es, fr, it, ja, ko, nl, pl, pt, ru, sv, tr, uk, zh |
| Scripts | `core/scripts/` | 20 | ~5.500 | Release, Vendor, Quality, Operations, Dev-Tools *(gitignored mit Ausnahmen für check_syntax.js, check_ssot_consistency.js, check_argos.js, start_ollama.js, cleanup_zombies.js, check_domain_isolation.js, runtime_score.test.js, string_utils_ssot.test.js, action_routes.test.js, domain_isolation.test.js)* |
| DB | `core/DB/` | 10 | ~3.060 | SQLite Connection, Init, Migration, Stats, Admin, Repair |
| Commit-Layer | `core/commit-layer/` | 11 | ~2.880 | Narrative Commit System, Author, RNG, Verify, Lore |
| Utils *(cross-cutting)* | `core/utils/` | 3 | ~150 | `fs-utils.js` (readFileIfExists, safeJsonParse, safeCall), `string-utils.js` (escHtml/escXml, normalizePath), `uid.js` (deterministic id) — *Importe sind bereits in den LOC-Summen der konsumierenden Domains (Translation/GUI/Commit-Layer) mit-gezaehlt*, hier separat fuer SSOT-Vollstaendigkeit gelistet. |
| Root | `.` (Top-Level) | 2 | ~350 | start.js, start.bat |
| Audit-Reports | `core/archive/docs/` | 4 | ~500 | CODEBASE_AUDIT, MEMORY_DUMP, MODULARISIERUNGSPLAN, VERDICHTET |
| Data | `core/data/` | 5 | — | Runtime data, runs.jsonl, scores, debug payloads, INDEX.md |

---

## Root-Level Dokument-Verantwortlichkeiten

| Datei | Verantwortung | Wenn zu lesen? |
|:---|:---|:---|
| **AGENTS.md** | Pflichtlese-Reihenfolge, Commit-Layer | **Immer zuerst** |
| **ROUTING.md** | LLM Routing, Canary-Selbst-Bestätigung | Bei Task-Start |
| **RULES.md** | User-Vorgaben (U-1–U-6) + Globale Regeln (1–13) | Bei jeder Entscheidung |
| **INDEX.md** ⬅️ | Domain-Navigation, diese Datei | Wenn Code-Domain unklar |
| **WORKFLOWS.md** | Task-Abarbeitung (CODE-FIX, SYSTEM-BUILD, …) | Vor jeder Aufgabe |
| **ARCHITECTURE.md** | Plugin/GUI/DB-Architektur | Bei Code-Design |
| **PLAN.md** | Aktive Phasen-Tasks, ROI, Aufwand | Wann arbeite ich? |
| **ROADMAP.md** | Versionen, Checkpoints, Timeline | Wo stehen wir? |
| **VISION.md** | Langzeit-Open-Items, Tool→Platform | Wohin entwickeln wir? |
| **SECURITY.md** | Vulnerability-Reporting-Policy | Bei Security-Fragen |
| **CHANGELOG.md** | Commit-Historie (auto-managed) | Was ist passiert? |

---

*📖 Master-INDEX v0.26.0 — 12 Domains, 137+ Dateien (Hauptdomains), 170+ inkl. Sub-Domains & Audit-Reports.*
*Syntax: 137/137 ✅ | Letzte SSOT-Sync: 2026-07-06*
