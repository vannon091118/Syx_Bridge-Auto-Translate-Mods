# ARCHITECTURE.md — Plugin / GUI / DB Architecture

> **Version:** v0.25.0 | **Stand:** 2026-07-02 | **Aktualisiert:** 2026-07-05 | **RW-17..19:** 2026-07-05

---

## 13.1 Plugin-Schicht (3 Ebenen)

### Ebene 1 — `GameAdapter.js`
Abstraktes Base-Interface. 18 Methoden für Datei-/Verzeichnisoperationen:
`getMetadataFileName`, `parseMetadata`, `formatMetadata`, `getCoreModFolderName`,
`getCoreModMetadata`, `applyPatchModifications`, `getBackupDirectoryName`, `isBackupDirectory`,
`isVersionDirectory`, `getOverrideHeader`, `formatPatchNotice`, `getLauncherSettingsPath`,
`getParserFormat`, `classifyFile`, `isTranslatableFile`, `scanMod`, `getDefaultModRoot`, `getWorkshopContentPath`.

### Ebene 2 — `GamePlugin.js extends GameAdapter`
Erweitert Adapter um Format-spezifische Hooks. 13 Methoden:
`serializeTranslation`, `extractTextValue`, `validateTranslation`,
`validateFileSyntax` (R-VAL Plugin-Delegation), `getPlaceholderRegex` (R-SHIELD Plugin-Delegation),
`getPromptContext`, `getLoreTerms`, `getGameTerms`, `getPathRules`,
`getTranslationMetadataPattern`, `getFileHeader`, `getProperNounDenylist`, `getTranslationCredit`.
Jede Methode hat sinnvolle Defaults — konkrete Plugins überschreiben nur was spielspezifisch ist.

### Ebene 3 — Konkrete Implementierungen
- `SongsOfSyxPlugin.js` (~573 LOC, 36 Contract-Methoden) — Vollständig. SoS-Format (KEY:"value"),
  Backslash-Escaping, V71-Dateien, _Info.txt-Metadaten, BridgeCore-Generierung, Proper-Noun-Denylist.
- `RimWorldPlugin.js` (~577 LOC, 36 Methoden) — **✅ KOMPLETT.** Format-Hooks (11/11), Adapter-Hooks (13/13, RW-1..RW-13), Scanner/Parser (RW-14..RW-16), v0.26 Phase-4 Hierarchical Hooks (getDefTypeContext, isTranslatableEntry, Per-DefType-Hints), Integration-Tests (RW-17..RW-19, 54 Jest-Tests).

### Factory — `plugin-registry.js`
`createPlugin(gameName)` → instanziiert das richtige Plugin.
`DEFAULT_GAME = 'songs_of_syx'`. Neues Spiel? → Plugin-Klasse registrieren, fertig.

> **Neues Spiel hinzufügen (4 Schritte):**
> 1. Neue Klasse `extends GamePlugin` — Format-Hooks implementieren (XML/JSON/...)
> 2. In `Translation/plugin-registry.js` registrieren: `PLUGIN_REGISTRY['dein_spiel'] = DeinPlugin`
> 3. Adapter-Hooks implementieren (scanMod, getLauncherSettingsPath, ...)
> 4. Testen via `plugin-boundary-contract.js` (92 dynamische Interface-Checks)

### 13.2 RimWorld-Status (✅ KOMPLETT — Phase 1+2+3+4)

> RimWorld Plugin: `Translation/plugins/RimWorldPlugin.js` (~420 LOC, 36 Methoden)
> Detailplan: `core/docs/plans/PLAN_RIMWORLD.md`

**✅ FERTIG — Format-Hooks (11 Methoden):**
`serializeTranslation`, `extractTextValue`, `validateFileSyntax`, `getPlaceholderRegex`,
`validateTranslation`, `getPromptContext`, `getPathRules`, `getFileHeader`,
`classifyFile`, `getParserFormat`, `isTranslatableFile`

**✅ FERTIG — Adapter-Hooks (13 Methoden, RW-1..RW-13):**
`scanMod`, `parseMetadata`, `formatMetadata`, `applyPatchModifications`,
`getLauncherSettingsPath`, `getCoreModFolderName`, `getCoreModMetadata`,
`getBackupDirectoryName`, `isBackupDirectory`, `isVersionDirectory`,
`getOverrideHeader`, `formatPatchNotice`, `getDefaultModRoot`, `getWorkshopContentPath`

**✅ FERTIG — Scanner/Parser (RW-14..RW-16):**
XML-Parser (`registerFormat('xml')`), Mod-Scanner, XML-Exporter

**✅ FERTIG — v0.26 Phase-4 Hooks:**
Hierarchischer XML-Walker, getDefTypeContext, isTranslatableEntry, Per-DefType-Hints
(ThingDef/BackstoryDef/PawnKindDef/IncidentDef/TraitDef/HediffDef/JobDef/ResearchProjectDef)

**✅ FERTIG — Phase 3.3 Integration (RW-17..RW-19):**
- RW-17: Plugin-Boundary-Smoke — 34 Jest-Tests für alle 36 Methoden (Instance-Chain, Callability, Return-Types, Edge-Cases, File-Classification, Launcher-Settings)
- RW-18: E2E Parser-Pipeline — 6 Jest-Tests: Parse→Filter(defName, numerische Stats, PatchOperation*)→Hierarchie(parentPath, defType)→Translate→Serialize→Validate-Roundtrip, Patch-Struktur-Filter, supportedVersions-Filter
- RW-19: Dokumentation — ARCHITECTURE.md §13.2 + INDEX.md aktualisiert
- Bugs gefixt: classifyFile(null) Null-Guard, parseMetadata Regex-Escaping, isTranslatableEntry Patch-Filter (xpath/match/value als Keys)
- Verifikation: 216/216 Jest PASS, 126/126 Syntax PASS

---

## 13.3 GUI-Architektur

### Server — `GUI/server.js` + `GUI/server-routes.js` + `server-handlers.js` + `server-broadcasts.js`
- `GuiServer extends EventEmitter` — HTTP-Server auf `localhost:3000` (server.js)
- SSE (Server-Sent Events) für Echtzeit-Logs, Status-Updates, DB-Samples, Payloads
- **server-routes.js** (~380 LOC): Map-basiertes Routing (EXACT Map O(1) + PREFIX Array). Response-Helper: json200/400/500
- **server-handlers.js** (~350 LOC): 26 Business-Logik-Handler als `createHandlers(ctx, server)` mit benannten CamelCase-Funktionen
- **server-broadcasts.js** (~170 LOC): SSE-Broadcasts (health, preflight, backups, runtime_score, db_stats). Client-Aware-Guard
- gui-handlers.js (ehem. 670 LOC) wurde 2026-07-05 gelöscht — direkte Funktionsaufrufe statt server.emit()
- Auto-Shutdown bei Inaktivität (1.5s nach letzter Session-Close)
- Port-Fallback: EADDRINUSE → Port+1

### Client — `GUI/public/app.js` + 6 Module
- app.js: Bootstrap, Session-Keepalive, Event-Bindings
- `modules/state.js`: Zentraler State + apiClient-Wrapper + tickDomCache
- `modules/ui-core.js`: `tick()` — requestAnimationFrame Hauptloop (60fps im Run, 4fps im Idle), Pipeline-Visualizer
- `modules/ui-data.js`: DB-Browser, API-Key-Check, Model-Status, Backups, Runtime-Score, Run-Evaluation
- `modules/ui-settings.js`: Settings-Dropdown, Provider/Modell/Language/Batch-Size, Config-Persist
- `modules/ui-sse.js`: SSE-Verbindung für Echtzeit-Logs + Status-Updates + Provider-Stats + DB-Samples
- `modules/i18n.js`: Internationalisierung (14 Sprachen, localizeDOM)
- Runtime Score Floating Panel (standardmäßig minimiert)
- DB-Repair-Button: 4 Blink-Tiers je nach kritischem DB-Zustand
- Mode-UI: NATIVE vs PATCH Status-Anzeige

### Frontend — `GUI/public/index.html`
- Dark-Theme mit CSS-Variablen (--bg, --accent, --success, --danger)
- 3-Spalten-Layout: Ops Rail (Status + Aktionen) | Main Canvas (KPIs + Activity Stream + Terminal/DB) | Insight Panel (Diagnostics + Services + Provider Stats + Backups + Danger)
- Neon-Progress-Border via SVG (animiert bei laufendem Sync)
- State-abhängige Hintergründe (running=Gelb, success=Grün, error=Rot-Blink)
- Version-Highlights-Modal (v0.25.0, 10 Einträge)
- Responsive: Ops Rail 280px | Center flex | Insight Panel 320px; Insight-Toggle in Header, localStorage-Persist, @media (max-width: 1280px) mit insight-collapsed

---

## Projekt-Struktur (Domänen)

| Domäne | Pfad | Dateien | Zweck |
|--------|------|---------|-------|
| **Translation** | `core/Translation/` | 56 | Übersetzung: Pipeline, Plugins, Providers, Config |
| **GUI** | `core/GUI/` | 38 | Web-Interface: Server (8), Public (3), Modules (13), i18n-Lang (15), Game (1) |
| **Scripts** | `core/scripts/` | 16 | DevOps: Checks, Build, Release, Vendor |
| **Tests** | `core/tests/` | 14 | Test-Suiten: Smoke, E2E, Contract |
| **DB** | `core/DB/` | 10 | Datenbank: Schema, Repair, Audit, Snapshots |
| **Commit-Layer** | `core/commit-layer/` | 15 | Narrative Commit System, Author, RNG, Lore |
| **Data** | `core/data/` | 1 | Runtime-Daten: runs.jsonl, scores |

### Pipeline-Phasen (7 Phasen)

| Phase | Modul | Funktion |
|-------|-------|----------|
| 1 | `scanner.js` | Mod-Dateien finden |
| 2 | `parser.js` | Format erkennen, Strings extrahieren |
| 3 | `planner.js` | Batches planen |
| 4 | `dispatcher.js` | Risk-Routing, Provider-Auswahl |
| 5 | `translation-runtime.js` | LLM-Übersetzung, A/B-Polish |
| 6 | `validator.js` | Validierung, Placeholder-Restore |
| 7 | `exporter.js` | Write-Back ins Mod-Format |

---

*Restructuriert 2026-06-23 — User-Vorgaben getrennt von Agent-Regeln.*
*Synchronisiert 2026-07-02 — TREE.md integriert, INDEX.md-Zahlen abgeglichen.*

