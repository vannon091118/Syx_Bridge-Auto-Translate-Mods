# ARCHITECTURE.md — Plugin / GUI / DB Architecture

> **Version:** v0.25.0-alpha | **Stand:** 2026-07-02

---

## 13.1 Plugin-Schicht (3 Ebenen)

### Ebene 1 — `GameAdapter.js`
Abstraktes Base-Interface. 18 Methoden für Datei-/Verzeichnisoperationen:
`getLauncherSettingsPath`, `parseMetadata`, `formatMetadata`, `getCoreModFolderName`,
`getCoreModMetadata`, `applyPatchModifications`, `getBackupDirectoryName`, `isBackupDirectory`,
`isVersionDirectory`, `getOverrideHeader`, `formatPatchNotice`, `getParserFormat`,
`classifyFile`, `isTranslatableFile`, `scanMod`, `getDefaultModRoot`, `getWorkshopContentPath`.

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
- `RimWorldPlugin.js` (~229 LOC, 15 Stub-Methoden) — **STUB.** Format-Hooks vollständig (11/11),
  Adapter-Hooks werfen "not yet implemented" (15/15, inkl. getDefaultModRoot/getWorkshopContentPath).

### Factory — `plugin-registry.js`
`createPlugin(gameName)` → instanziiert das richtige Plugin.
`DEFAULT_GAME = 'songs_of_syx'`. Neues Spiel? → Plugin-Klasse registrieren, fertig.

> **Neues Spiel hinzufügen (4 Schritte):**
> 1. Neue Klasse `extends GamePlugin` — Format-Hooks implementieren (XML/JSON/...)
> 2. In `Translation/plugin-registry.js` registrieren: `PLUGIN_REGISTRY['dein_spiel'] = DeinPlugin`
> 3. Adapter-Hooks implementieren (scanMod, getLauncherSettingsPath, ...)
> 4. Testen via `plugin-boundary-contract.js` (92 dynamische Interface-Checks)

### 13.2 RimWorld-Status (v0.23 Scope, ~16h)

> RimWorld Plugin: `Translation/plugins/RimWorldPlugin.js`

**FERTIG — Format-Hooks (11 Methoden):**
- `serializeTranslation` — XML Entity-Escaping + Tag-Wrapping (`<key>escaped</key>`)
- `extractTextValue` — XML Entity-Unescaping
- `validateFileSyntax` — Tag-Balance, Closing-Tag-Count, Line-Count-Sanity
- `getPlaceholderRegex` — `{N}`, `$VAR`, `%d/s/f` (KEINE strukturellen XML-Tags shielden)
- `validateTranslation` — Tag-Balancing pro Einzelübersetzung
- `getPromptContext` — Sci-fi/Survival-Tone, 3 Prompt-Rules
- `getPathRules` — Defs/, Languages/, Patches/
- `getFileHeader` — `<?xml version="1.0" encoding="utf-8"?>\n`
- `classifyFile`, `getParserFormat`, `isTranslatableFile`

**STUB — Adapter-Hooks (13 Methoden):** Werfen via Base-Class aktuell `"not yet implemented"`:
`getLauncherSettingsPath`, `parseMetadata`, `formatMetadata`, `getCoreModFolderName`,
`getCoreModMetadata`, `applyPatchModifications`, `getBackupDirectoryName`, `isBackupDirectory`,
`isVersionDirectory`, `getOverrideHeader`, `formatPatchNotice`, `scanMod`.

**Was fehlt:** RimWorld-Mod-Ordnerstruktur (`Mods/` statt SoS `V71/assets/text/`),
Launcher-Settings-Pfad (Steam-Installation), _Info.txt-Äquivalent (About.xml?).

---

## 13.3 GUI-Architektur

### Server — `GUI/server.js` + `GUI/server-routes.js`
- `GuiServer extends EventEmitter` — HTTP-Server auf `localhost:3000` (server.js)
- SSE (Server-Sent Events) für Echtzeit-Logs, Status-Updates, DB-Samples, Payloads
- REST-Endpoints in server-routes.js: `/api/config`, `/api/system-health`, `/api/models/*`, `/api/db/*`,
  `/api/action/*`, `/api/backups/*`, `/api/preflight-status`, `/api/db-repair`,
  `/api/key-check`, `/api/revisions/*`, `/api/runtime-score`,
  `/api/run-evaluation`, `/api/provider-status`, `/api/session`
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
- Version-Highlights-Modal (v0.25.0-alpha, 10 Einträge)
- Responsive: Ops Rail 280px | Center flex | Insight Panel 320px; Insight-Toggle in Header, localStorage-Persist, @media (max-width: 1280px) mit insight-collapsed

---

## Projekt-Struktur (Domänen)

| Domäne | Pfad | Dateien | Zweck |
|--------|------|---------|-------|
| **Translation** | `core/Translation/` | 37 | Übersetzung: Pipeline, Plugins, Providers, Config |
| **GUI** | `core/GUI/` | 7 | Web-Interface: Server, Handler, Frontend, i18n |
| **Scripts** | `core/scripts/` | 16 | DevOps: Checks, Build, Release, Vendor |
| **Tests** | `core/tests/` | 14 | Test-Suiten: Smoke, E2E, Contract |
| **DB** | `core/DB/` | 11 | Datenbank: Schema, Repair, Audit, Snapshots |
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
