# 📖 INDEX — Master-Index

> **Version:** v0.25.0-alpha | **Stand:** 2026-07-04
> **Zweck:** Schnelle Navigation zu allen Domain-INDEX-Dateien. Jeder Agent findet hier die Referenz für seinen Task.
> **CL-Refs:** Kanonische Quelle ist `CHANGELOG.md` (Root).

---

## Domains

| Domain | Pfad | Dateien | LOC | Beschreibung |
|--------|------|---------|-----|--------------|
| Translation | `core/Translation/` | 37 | ~12.900 | Pipelines, Plugins, Adapter, Provider, Text-Core |
| Translation/Plugins | `core/Translation/plugins/` | 3 | ~911 | GameAdapter, GamePlugin, SongsOfSyx, RimWorld |
| Translation/Adapters | `core/Translation/adapters/` | 1 | 124 | GameAdapter abstract base |
| Translation/Providers | `core/Translation/providers/` | 4 | ~690 | Provider-Client-Factory, Argos, Gemini, Chat-Config |
| GUI | `core/GUI/` | 7 | ~8.200 | HTTP-Server, SSE, REST, Client-Module, i18n |
| Scripts | `core/scripts/` | 16 | ~3.650 | Release, Vendor, Quality, Operations, Dev-Tools |
| Tests | `core/tests/` | 13 | ~3.600 | Static, Unit, Smoke, E2E, Remote (inkl. i18n-unified-smoke 58 Checks) |
| DB | `core/DB/` | 11 | ~3.010 | SQLite Connection, Init, Migration, Stats |
| Commit-Layer | `core/commit-layer/` | 15 | ~1.750 | Narrative Commit System, Author, RNG, Lore |
| Data | `core/data/` | 1 | — | Runtime data, runs.jsonl, scores, debug payloads |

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

*📖 Master-INDEX v0.25.0-alpha — 10 Domains, 101+ Dateien (Hauptdomains), 109+ inkl. Sub-Domains.*
*Generiert: 2026-07-04*