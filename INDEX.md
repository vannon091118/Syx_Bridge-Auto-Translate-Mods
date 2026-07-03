# 📖 INDEX — Master-Index

> **Version:** v0.25.0-alpha | **Stand:** 2026-07-03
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

## Routing-Kurzinfo

- **Pointer:** `AGENTS.md` — Pflichtlese-Reihenfolge
- **Regeln:** `RULES.md` — User-Vorgaben + Globale Regeln
- **Workflows:** `WORKFLOWS.md` — Task-Abarbeitung
- **Architektur:** `ARCHITECTURE.md` — Plugin, GUI, System
- **Canary:** `ROUTING.md` — LLM Routing + Selbst-Bestätigung

---

*📖 Master-INDEX v0.25.0-alpha — 10 Domains, 101+ Dateien (Hauptdomains), 109+ inkl. Sub-Domains.*
*Generiert: 2026-07-03*