# 🗺 SyxBridge — Roadmap

> **Stand:** 2026-07-05 | **Aktuelle Version:** v0.26.0 🟢 **RELEASED**
> **Nächster Release:** v0.27 (Minigame v2, MP3-Sync) → v0.28 (Audio-Paket) → v0.29 (Doku-Sync) → v0.30 (Polish-Pass, alles fertig)
> **Scope-Regel:** Kein neues Spiel (Kenshi, SDV) vor v0.30 DONE. Alles was existiert muss fertig, poliert, erweiterbar sein.
> **SSOT:** Diese Datei ist die Single Source of Truth für die Projekt-Roadmap.
> README.md, PLAN.md, AGENTS.md referenzieren diese Datei.

---

## 📊 Mermaid Timeline — Komplette Projekt-Historie

```mermaid
timeline
    title SyxBridge — Entwicklungsgeschichte (v0.10 → v1.0)
    section 🧪 Origins (pre-CHANGELOG)
        v0.10 : Proof of Concept
              : Erster funktionierender Übersetzungslauf
        v0.15 : Erster Release
              : start.bat, .env-System, Groq+Gemini+OpenRouter
    section 🏗️ Foundation · Songs of Syx Core
        v0.19 : Plugin-Architektur (3 Ebenen)
              : SQLite-Cache + Revisionshistorie
              : Erster vollständiger Mod-Sync
              : 7 Provider integriert
        v0.20 : Commit-Layer RNG (deterministisch)
              : 9 Provider · Composite-Hash-System
              : Web-Dashboard MVP
              : Plugin-Boundary-Contract (84 Checks)
        v0.21 : Placeholder-Shield-System
              : FCM Live-Rankings
              : isProperNoun() 200+ Denylist
              : Narrative Expansion (9→14 Charaktere)
              : SQLITE-BUSY-Fix · ZWSP-Removal
        v0.22 : P0 __OVERWRITE-Crash-Fix
              : Groq Garbage-Detection
              : 11 Provider (OpenAI + Custom API)
              : isFreeModel() + rankModel() DB-gestützt
              : Language-Tag + Translation-Credit
    section 🎨 Polish · Songs of Syx Refinement
        v0.23 : Bilinguales README (DE/EN)
              : Code-Refactoring M-1..M-4
              : RimWorld Plugin Foundation
              : Narrative Commit-Layer komplett
              : Doku-Divergenz-Audit (DD-001–DD-007)
              : 14 Erzähler mit Voice-Templates
        v0.24 : ESLint-Hardening (7669→96 Issues)
              : 3 Domain-DAOs (mod-tracker, run-metrics, admin)
              : PREF-IGNORE 5 Routing-Bugs
              : GUI Modularisierung (5 Module)
              : Provider-Extraktion (chat-config, argos, gemini)
    section 🖥️ v0.25 · GUI, i18n & SoS-Abschluss (RELEASED)
        v0.25 : GUI-Rebuild (3-Tab-Layout)
              : i18n-System (14 Sprachen)
              : ML-7 E2E Tests (166/166 PASS)
              : Grammar Context Files (14 Sprachen)
              : PROPER-NOUN Pluginisierung
              : FCM-Entfernung · Commit-Layer-Fix
              : Dispatch-Routing DB-Score + Verfügbarkeit
              : Uptime-Tracking availability_pct
              : Deep Polish Schwelle >100
              : start.js Cross-Platform-Launcher
              : DB-Härtung P8-1..P8-8 (Schema v10)
              : BU-025 Vendor-Sync bidirektional
              : P8-7 DB-Stats GUI-Sidebar
              : WAL-Checkpointing · FK-Cascades
        v0.25 DONE : GUI Visual Polish (erledigt)
              : Dashboard Command Center (Hero Metrics, System Health, Provider Uplink, Live Stream, Leaderboard)
              : Prompt-Konsolidierung 7/7 (CRITICAL JSON-Standard, sprachabhängige System-Prompts, quality_benchmark entkoppelt)
              : Multi-Game Mod-Scanner (Workshop + lokale Ordner via Plugin-System)
              : Game-Switch ohne Neustart (MOD_ROOT dynamisch)
              : Audio-Engine per-mode Playlist-Resume
              : RimWorld Plugin Boundary Contract aktiviert
              : i18n German Leak bereinigt (13 Non-DE Dateien)
              : Sprachen-Strategie RULES.md Regel 14
    section 🚀 v0.26 · RimWorld E2E + Post-Release Polish (RELEASED)
        v0.26 : GUI-Refactoring Phase 2.7 (11/11 Tasks)
              : Map-basiertes Routing · parseJsonBody-Bugfix · Quick-Wins · Utils-Fundament
              : Audit-001..003 (2 Passes · 11 Agents · ~2.700 LOC Redundanz)
              : db_repair.js → admin-db.js Merge · Canvas-Helper → ui-utils.js
              : RimWorld Phase 3.3 (RW-17..19 Plugin-Boundary, E2E, Doku)
              : RimWorld Post-Phase 4 (Hierarchy Walker, DefType-Hints, Structure-Filter,
              : Context-Packet-Splice · ~+1028 LOC produktiv)
              : v0.25.1 Repo-Hygiene (Stale-Bug-Aufräumung inkludiert)
    section 🎯 v0.27–v0.30 · Scope-Finish (kein neues Spiel)
        v0.27 : Minigame v2
              : MP3-Beat-Sync · Patterns · Combo · One-Click-Feedback
        v0.28 : Audio-Paket
              : MP3-Verifikation · BPM · Fallbacks
        v0.29 : Doku-Sync
              : CHANGELOG bereinigen · Archive entrümpeln
        v0.30 : Polish-Pass
              : Alles fertig · GitHub-Ready · 100% Tests/Docs
    section 🌍 v1.0 · Multi-Game (after v0.30)
        v1.0a : Kenshi Plugin
              : Lua/JSON-Hybrid · Plugin-Boundary-Contract
        v1.0b : Stardew Valley
              : JSON-Fokus · SMAPI-i18n-Sync
        v1.0c : Workshop + Glossare
              : 1-Click-Publish · Community-Glossare · Cloud
```

---

## 📋 Versionstabelle — Features & Status

| Version | Name | Schwerpunkt | Provider | Tests | Status |
|:---:|:---|:---|:---:|:---:|:---:|
| **v0.10** | Proof of Concept | Übersetzungslauf funktioniert | 3 | — | 🟢 DONE |
| **v0.15** | First Release | start.bat, .env-System | 3 | — | 🟢 DONE |
| **v0.19** | Plugin Foundation | 3-Ebenen-Architektur, SQLite | 7 | 84 | 🟢 DONE |
| **v0.20** | Commit RNG | Web-Dashboard, Composite-Hash | 9 | 84+35 | 🟢 DONE |
| **v0.21** | Shield & Lore | Placeholder-Schutz, Narrative | 9 | 119 | 🟢 DONE |
| **v0.22** | Crunch Time | Crash-Fixes, 11 Provider | 11 | 119 | 🟢 DONE |
| **v0.23** | Polish Pass | Refactoring, RimWorld-Basis | 11 | 111 | 🟢 DONE |
| **v0.24** | Hardening | ESLint, DAOs, PREF-IGNORE | 10* | 119 | 🟢 DONE |
| **v0.25** | **GUI, i18n & SoS** | **Dashboard Command Center, Prompt-Konsolidierung, Multi-Game Mod-Scanner, 14 Sprachen, DB-Härtung, Visual Polish** | **10*** | **216 (Jest, post-v0.26) / 6 Suites / 127 syntax** | 🟢 **RELEASED** *(0/0 ESLint, 7 Smoke-Skripte nach v0.26 verschoben)* |
| **v0.25.1** | **Repo-Hygiene** | **Stale Bugs entfernt, Syntax-Scan-Lücke gefixt, Dead Exports aufgelöst, README-Korrekturen** | **10*** | **140+** | 🟢 **RELEASED** *(als Subset von v0.26.0 inkludiert)* |
| **v0.26** | **RimWorld E2E + GUI-Polish** | **GUI-Refactoring Phase 2.7 (11/11), Map-Routing, db_repair-Merge, utils-Fundament, Audit 3-Pässe, RimWorld Phase 3.3 + Post-Phase 4** | **10*** | **216 (Jest) / 6 Suites / 127 syntax** | 🟢 **RELEASED** *(0/0 ESLint, composite c244–c272)* |
| **v0.27** | **Minigame v2** | **MP3-Beat-Sync, diverse Patterns, Combo-Multiplier, One-Click-Feedback mit Logs** | **10*** | **150+** | ⚪ **GEPLANT** *(~10h)* |
| **v0.28** | **Audio-Paket** | **MP3-Verifikation, BPM-Konstanten, Synth-Fallbacks, Runtime-Melody-Quantize** | **10*** | **150+** | ⚪ **GEPLANT** *(~4h)* |
| **v1.0** | Multi-Game | Kenshi, Stardew Valley | TBD | TBD | 🔮 VISION |

> \* FCM in v0.24 entfernt, Player2 in v0.25 entfernt, Puter in v0.25 hinzugefügt. 11→10 Provider (10 aktiv).
>
> **Version-Hinweis:** Public Release-Tag ist `v0.26.0`. v0.25.1 (Repo-Hygiene) wurde als Subset in v0.26.0 inkludiert (kein separater Hotfix-Tag). v0.25.0 → v0.26.0 enthält: Phase 2.7 GUI-Refactoring (11/11), AUDIT-001..003, Map-Routing, db_repair-Merge, utils-Fundament, RimWorld Phase 3.3 (RW-17..19) und RimWorld Post-Phase 4 (~+1028 LOC).

---

## 📦 v0.25 Deliverables

### ✅ Erledigt (Code)

| ID | Was | Dateien |
|----|-----|---------|
| GUI | 3-Tab-Layout, i18n (14 Sprachen), Modularisierung | `GUI/public/*`, `modules/*` |
| P8-1 | Transaktionsgrenzen `saveTranslation()` | `translation-db.js` |
| P8-2 | FK-Cascades (Schema v8) | `db.js` |
| BU-025 | Bidirektionaler Vendor-Sync + Manifest | `vendor-sync.js`, `vendor-utils.js`, `release.js` |
| P8-6 | `checkpointWal()` PASSIVE/TRUNCATE | `db.js`, `preflight.js`, `index.js` |
| P8-7 | `/api/db/stats` + Sidebar-Diagnostik | `db_stats.js`, `server-routes.js`, `ui-core.js` |
| P8-8 | `processed_files` Cascade-Trigger (Schema v10) | `db.js` |
| START | `start.js` Cross-Platform-Launcher | `start.js`, `start.bat` |
| DISP | Dispatch-Routing Score + Uptime-Tracking | `router.js`, `dispatcher.js`, `ui-core.js` |
| I18N-FIX | 19 Cross-Language-Contamination-Fixes in 8 Sprachdateien | `lang/*.js` (8 Dateien) |
| I18N-SMOKE | Unified i18n Smoke-Test (58 Checks: Syntax+Completeness+Tokens) | `tests/i18n-unified-smoke.js` |
| I18N-CI | i18n-Smoke in CI-Pipeline (9 Plattform-Kombinationen) | `.github/workflows/ci.yml` |
| MOD-LOADER | Mod Loader Lite + Game Selector + 4 REST-Endpoints | `index.html`, `server-routes.js`, `server-handlers.js` |
| GUI-001 | GUI Visual Improvements (Gradienten, Design-Tokens) | `index.html` |
| GUI-002 | Minigame Flow Fix (Start/End-Screen, Score) | `minigame.js`, `index.html` |
| GUI-004 | Custom Prompter (200 Chars, Config-Persistenz) | `text-prompts.js`, `server-routes.js` |
| OLLAMA-CLOUD | Ollama Cloud Toggle (UI, Persistenz, i18n) | `ui-settings.js`, `index.html`, 15× `lang/*.js` |
| PUTER-GUI | Puter API Key Support im GUI | `ui-data.js`, `ui-settings.js` |
| PROMPT-001 | LLM Prompt Optimization (Duplikat-Bug, metaSuffix, striktere Rules, ~50% Token-Einsparung) | `text-prompts.js` |

**npm:** `vendor:check` · `vendor:sync` · `vendor:sync:dry`

### ✅ Erledigt — GUI Visual Polish

| ID | Was | Ziel |
|----|-----|------|
| GUI-V1 | Performante visuelle Highlights | Pipeline/Status ohne FPS-Drop |
| GUI-V2 | Persistente Status-Darstellung | Erfolg/Fehler/Running bleibt sichtbar |
| GUI-V3 | Kontrast & Lesbarkeit | Kontrollfeld, Provider-Stats, Sidebar |
*Details: Siehe [GUI_ENTERPRISE_CHECKLIST.md](GUI_ENTERPRISE_CHECKLIST.md)
**Betroffen:** `core/GUI/public/index.html`, `modules/ui-core.js`, `modules/ui-sse.js`

---

## 🎯 Checkpoints

| Checkpoint | Version | Status | Kriterium |
|:---:|:---:|:---:|:---|
| 🏁 **CP-1** | v0.20 | ✅ | Plugin-Architektur, SQLite-Cache, erster Sync ohne Crash |
| 🏁 **CP-2** | v0.22 | ✅ | 11 Provider, Vanilla-Texte nicht mehr zerstört |
| 🏁 **CP-3** | v0.23 | ✅ | Code aufgeräumt, RimWorld Foundation, README professionell |
| 🏁 **CP-4** | v0.25 | ✅ | Dashboard Command Center, Prompt-Konsolidierung, Multi-Game Mod-Scanner, i18n, DB-Härtung, Vendor-Sync, Visual Polish. GUI-Refactoring Phase 2.7 (11/11). ESLint 0/0. |
| ✅ **CP-4.1** | v0.25.1 | ✅ | Repo-Hygiene: stale Bugs entfernt, Syntax-Scan-Lücke gefixt, Dead Exports aufgelöst, README-Korrekturen (~2h, in v0.26.0 inkludiert) |
| ✅ **CP-4.2** | v0.26 | ✅ | RimWorld E2E (RW-17..19) + Phase 2.7 GUI-Refactoring (11/11) + AUDIT 3-Pässe + smoky→Jest-Migration (~16h) |
| 🔄 **CP-4.3** | v0.27 | ⚪ | Minigame v2: MP3-Sync, Patterns, Combo, One-Click-Feedback (~10h) |
| 🔄 **CP-4.4** | v0.28 | ⚪ | Audio-Paket: MP3-Verifikation, BPM, Fallbacks (~4h) |
| 🔄 **CP-4.5** | v0.29 | ⚪ | Doku-Sync + Repo-Hygiene Phase 2 (~4h) |
| 🔄 **CP-5** | v0.30 | ⚪ | Alles fertig, poliert, erweiterbar. GitHub-Ready. 100% Tests/Docs/Syntax. (~4h) |
| 🔮 **CP-6** | v1.0 | 🔮 | Kenshi + Stardew Valley, Community-Glossare |

---

## 📊 Mermaid Gantt — Geplanter Ablauf

```mermaid
gantt
    title SyxBridge — Entwicklungsplan (v0.25 → v1.0)
    dateFormat  YYYY-MM-DD
    axisFormat  %b %d
    
    section 🟢 v0.25 · GUI, i18n & SoS (RELEASED)
        GUI-Rebuild 3-Tab-Layout       :done, gui1, 2026-06-29, 2d
        i18n-System 14 Sprachen         :done, i18n, 2026-06-30, 2d
        ML-7 E2E Tests                  :done, e2e, 2026-07-01, 1d
        Dashboard Command Center        :done, dash, 2026-07-04, 2d
        Prompt-Konsolidierung 7/7       :done, prompt, 2026-07-04, 2d
        Multi-Game Mod-Scanner          :done, modscan, 2026-07-04, 1d
        Audio per-mode Playlist-Resume  :done, audiofix, 2026-07-04, 1d
        Game-Switch ohne Neustart       :done, gamesw, 2026-07-04, 1d
        RimWorld Plugin Boundary        :done, rwbound, 2026-07-04, 1d
        DB-Härtung (P8-1..P8-8)         :done, dbhard, 2026-07-02, 2d
        Vendor-Sync (BU-025)            :done, vendor, 2026-07-02, 1d
        GUI Visual Polish               :done, guiv, 2026-07-02, 2d
        Release v0.25.0                 :milestone, rel25, 2026-07-04, 0d
    
    section 🔧 v0.25.1–v0.30 · Scope-Finish
        v0.25.1 Repo-Hygiene           :done, hyg1, 2026-07-05, 0.5d
        v0.26 RimWorld E2E+Tests        :done, rw17, after hyg1, 2d
        v0.26 Refactor+Audit            :done, refac, after rw17, 2d
        Release v0.26.0                 :milestone, rel26, 2026-07-05, 0d
        v0.27 Minigame v2               :mini1, after refac, 3d
        v0.28 Audio-Paket               :audio1, after mini1, 1d
        v0.29 Doku-Sync                 :docu1, after audio1, 1d
        v0.30 Polish-Pass               :milestone, v30, after docu1, 1d
    
    section 🔮 v1.0 · Multi-Game (after v0.30)
        Kenshi Plugin                   :kenshi, after v30, 7d
        Stardew Valley Plugin           :sdv, after v30, 7d
        Community-Glossare              :gloss, after kenshi, 5d
```

---

## 🔗 Referenzen

- **Aktueller Plan:** [PLAN.md](PLAN.md) — Detaillierte Task-Liste mit Aufwandschätzungen
- **Changelog:** [CHANGELOG.md](CHANGELOG.md) — Vollständige Commit-Historie
- **Architektur:** [ARCHITECTURE.md](ARCHITECTURE.md) — Plugin-Schicht, GUI, Projekt-Struktur
- **Vision (Langzeit-Open):** [VISION.md](VISION.md) — Multi-Game, Tool→Platform-Wachstum, alle offenen Repo-weiten Schritte

---

*Erstellt 2026-07-02 — Roadmap als zentrale Single Source of Truth.*
*Versionen rückwirkend aus CHANGELOG.md abgeleitet.*
*2026-07-02: v0.26 als Zwischenversion entfernt — alles unter v0.25 konsolidiert.*
*2026-07-05: v0.26 wieder eingeführt + released als „RimWorld E2E + GUI-Polish" nach erfolgreichem Abschluss von Phase 2.7 (11/11), AUDIT-001..003 und RimWorld RW-17..19. v0.25.1 als Hotfix-Subset in v0.26 integriert (kein separater Tag).*

