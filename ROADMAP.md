# 🗺 SyxBridge — Roadmap

> **Stand:** 2026-07-04 | **Aktuelle Version:** v0.25.0 🟢 **RELEASED** *(offene Nacharbeiten sind v0.26-Follow-ups, keine Release-Blocker)*
> **Hotfix-Backlog:** `v0.25.1` 🟡 HOTFIX-CANDIDATE — `ReferenceError: rel is not defined` in `core/GUI/server-routes.js:649` (Details in CHANGELOG.md → „Post-V0.25 Findings").
> **Transitional Post-Release:** Phase-4-Folgearbeiten (Hierarchischer XML-Walker, DefType-Aware Prompts, Plugin-Boundary L2b-Stubs, plugin-boundary-contract auf 181/181) sind seit 2026-07-04 aktiv und im `git log` unter Composite-Tags „v0.26 Phase 4" materialisiert, bleiben aber unter v0.25.0 aggregiert, weil die Policy „v0.26 als Zwischenversion entfernt" weiterhin gilt. Doku-Sync siehe `PLAN.md` §„🟡 POST-V0.25 FOLGEARBEITEN (in Bearbeitung)". Bei einem zukünftigen v0.26-Release: vorher Versions-Bump in dieser Datei + CHANGELOG-Bump-Hook im author_system dokumentieren.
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
    section 🎯 RimWorld · Implementierung
        v0.27 : RimWorld Adapter-Hooks (13 Methoden)
              : scanMod · parseMetadata · getLauncherSettings
              : applyPatchModifications · Backup-System
        v0.28 : RimWorld Scanner & Parser
              : XML-Parser für Def-Dateien
              : Mods/-Struktur-Scanner
              : XML-Exporter für LanguageData
        v0.29 : RimWorld Integration & Tests
              : Plugin-Boundary-Contract (89 Checks)
              : RimWorld E2E-Test
              : About.xml + Workshop-Integration
        v0.30a : RimWorld Alpha-Release
              : Vollständiger EN→DE Sync
              : Steam-Workshop Upload
              : Dokumentation abgeschlossen
    section 🌍 Multi-Game · Zukunft
        v1.0 : Kenshi · Stardew Valley
              : Mod-Loader · Community-Glossare
              : Geteilte Glossar-Caches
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
| **v0.25** | **GUI, i18n & SoS** | **Dashboard Command Center, Prompt-Konsolidierung, Multi-Game Mod-Scanner, 14 Sprachen, DB-Härtung, Visual Polish** | **10*** | **140 (Jest) / 5 Suites / 134 syntax** | 🟢 **RELEASED** *(0/0 ESLint, 7 Smoke-Skripte bleiben als v0.26-Polish offen)* |
| **v0.25.1** | **Server-Stability Hotfix (Backlog)** | **`ReferenceError: rel is not defined` in `core/GUI/server-routes.js:649` — Audio-Route Hardening + Reproduzierbarkeits-Test** | **10*** | **140 (Ziel: keine Regression)** | 🟡 **HOTFIX-CANDIDATE** *(nicht reproduziert; vor `v0.25.1`-Cut manueller Audio-Endpoint-Re-Test nötig)* |
| **v0.27** | RW Adapter | 13 Adapter-Hooks | 10* | 287+ | 🟡 GEPLANT |
| **v0.28** | RW Scanner | XML-Parser, Exporter | 10* | 287+ | 🟡 GEPLANT |
| **v0.29** | RW Integration | E2E-Test, Workshop | 10* | 300+ | 🟡 GEPLANT |
| **v0.30a** | **RW Alpha** | **Erster RimWorld-Sync** | **10*** | **300+** | 🔮 ZUKUNFT |
| **v1.0** | Multi-Game | Kenshi, Stardew Valley | TBD | TBD | 🔮 VISION |

> \* FCM in v0.24 entfernt, Player2 in v0.25 entfernt, Puter in v0.25 hinzugefügt. 11→10 Provider (10 aktiv).
>
> **Version-Hinweis:** Public Release-Tag ist `v0.25.0`. Kein Bump auf v0.26 — DB-Härtung, Vendor-Sync, GUI-Arbeit und i18n gehören abgeschlossen in den v0.25-Scope.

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
| MOD-LOADER | Mod Loader Lite + Game Selector + 4 REST-Endpoints | `index.html`, `server-routes.js`, `gui-handlers.js` |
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
| 🏁 **CP-4** | v0.25 | ✅ | Dashboard Command Center, Prompt-Konsolidierung, Multi-Game Mod-Scanner, i18n, DB-Härtung, Vendor-Sync, Visual Polish. **Post-Release offen:** 7 Smoke-Style-Scripts außerhalb Jest (Migration zu *.test.js) als v0.26-Folge-Tasks. ESLint ist sauber (0/0). **Hotfix-Backlog v0.25.1:** CRASH-001 (`server-routes.js:649` `rel is not defined`) — noch nicht reproduziert, vor Cut: manueller Audio-Endpoint-Re-Test. |
| 🔄 **CP-5** | v0.30a | 🟡 | Erster RimWorld EN→DE Sync, Workshop-Upload |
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
    
    section 🎯 v0.27–v0.30a · RimWorld
        Adapter-Hooks (13 Methoden)     :rw1, 2026-07-09, 4d
        XML-Parser + Scanner            :rw2, 2026-07-13, 3d
        Exporter + Integration          :rw3, after rw2, 3d
        E2E-Test + Workshop             :rw4, after rw3, 3d
        Alpha-Release v0.30a            :milestone, after rw4, 0d
    
    section 🔮 v1.0 · Multi-Game
        Kenshi Plugin                   :kenshi, after rw4, 7d
        Stardew Valley Plugin           :sdv, after rw4, 7d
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

