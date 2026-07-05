# 🔍 SyxBridge — Komplett-Audit 2026-07-05

> **Modus:** READ ONLY | **Subagents:** 6 (3 Domain-Analyse + 3 LOC-Reduktion)
> **Gesamt-LOC (Produktion):** ~40.062 | **Untersuchte Domains:** 6

---

## 📊 1. LOC-Übersicht pro Domain

| Domain | LOC | Dateien | Anteil |
|--------|-----|---------|--------|
| `core/Translation/` | 14.500 | 56 | 36,2% |
| `core/GUI/` | 13.498 | 37 | 33,7% |
| `core/scripts/` | 5.476 | 18 | 13,7% |
| `core/DB/` | 3.060 | 11 | 7,6% |
| `core/commit-layer/` | 2.880 | 10 | 7,2% |
| Root `*.js` | 646 | 4 | 1,6% |
| **Gesamt** | **40.062** | **136** | **100%** |

> Tests, Archive, Release und node_modules sind ausgeschlossen.

---

## 🧬 2. Pro-Domain Analyse

### 2.1 `core/GUI/` (13.498 LOC)

#### 🔴 Toter Code
- `stopSettingsPolling()` in `ui-settings.js` — wird exportiert aber nie aufgerufen (Polling ist auf SSE umgestellt)
- `_jtUid`, `nodeCounter` in `ui-sse.js` — ungenutzte Fallback-Variablen für Tree-Updates
- `togglePatchOverride` und `_toggleMode` — redundante Config-Flag-Toggles
- Globale Variablen in `state.js` (`_lastAudioPhase`, `liveStats`) — Race-Condition-Risiko durch Mehrfach-Mutation

#### 🟡 Duplikate
- `roundRect()` + `hexToRgba()` — 1:1 kopiert in `pipeline.js` (Z.493) und `minigame.js` (Z.598)
- DOM-Status-Badges — `app.js`, `ui-core.js`, `ui-settings.js` holen dieselben Elemente per `getElementById`
- Provider-Validierung — `ui-data.js` (Frontend) und `server-handlers.js` (Backend) tracken API-Keys parallel
- Manuelles Body-Parsing — `/api/backups/restore`, `/api/db/update` u.a. duplizieren `parseJsonBody`-Logik inline

#### 🟠 Überkomplex
- `server-routes.js` (656 LOC): ~30 verschachtelte `if (url.pathname === ...)` — ein Map-Pattern würde 150 LOC sparen
- `ui-sse.js` `_renderJsonTree()`: 150 Zeilen String-Konkatenation für JSON-Viewer — `<pre>JSON.stringify` oder DOM-Creation wäre kürzer
- `audio-engine.js`: Prozeduraler WebAudio-Synth mit Kick/Snare/Hi-Hat/Arpeggiator — 400+ LOC für Hintergrundmusik
- `_applyHealthSSE` dupliziert `_applyHealthDOM` — SSE-Wrapper statt Delegation

#### 🟢 Freeze-Kandidaten
| Datei | Grund |
|-------|-------|
| `backup-utils.js` (239 LOC) | Stabile Backup-Logik, keine Änderungen seit Wochen |
| `run-evaluation.js` | Abgeschlossenes Evaluationstool |
| `server-broadcasts.js` (205 LOC) | Frisch refaktorisiert, stabil |
| `pipeline.js` Canvas-Logik | Fertiges Visualisierungssystem |
| `i18n.js` + alle `lang/*.js` | UI-Übersetzungen sind abgeschlossen |

---

### 2.2 `core/Translation/` (14.500 LOC)

#### 🔴 Toter Code
- `FCM` Provider in `router.js` — Local-Daemon-Proxy ist tot/entfernt
- `callNvidiaBatch`, `callFcmBatch` — durch generisches `callProvider` ersetzt
- **Legacy Re-Exports** in `config-runtime.js` (40 Zeilen): `firstDefined`, `parseEnvFlag`, `parseKeys` etc.
- Tote Flags: `GOOGLE_FREE_ENABLED`, `MOD_PATH` (durch `GAME_MOD_ROOT` ersetzt)
- `PROPER_NOUN_DENY_COMMON_ENGLISH` in `text-core.js` — leeres `Set`, Inhalte in Plugins verschoben

#### 🟡 Duplikate — Provider-Status (Dreifach-Buchführung!)
| Datei | Was sie trackt |
|-------|---------------|
| `config-runtime.js` | `providerStats`, Rate-Limits, 429 via `updateProviderRateLimit` |
| `router.js` | `failureCount`, `cooldownUntil`, `_cascade429` |
| `client-factory.js` | `batchMultipliers`, lokale Key-Cooldowns, `handleRateLimits` |

**→ Drei Dateien tracken dasselbe. Eine muss SSOT werden.**

#### 🟡 Duplikate — Quality-Checks
- `text-core.js`: `translationCriticalCheck`, `restoreAndValidateTranslation`
- Plugins: `validateFileSyntax`
- `translateBatchWithRouting`: `__shieldResults`
- `client-factory.js`: `executeStageRequest` prüft Shields beim Entpacken

**→ Prüfung auf zerstörte Strings wird 4× unabhängig durchgeführt.**

#### 🟠 Überkomplex
- `translation-phases.js` (753 LOC): Tiefe `withTransaction`-Callbacks, Schleifen mit Einzel-`saveTranslation` statt Bulk-Inserts
- `config-runtime.js` (737 LOC): 10+ singuläre `ensure*Model`-Methoden trotz `PROVIDER_REGISTRY` — datengetrieben umbaubar
- `client-factory.js` (605 LOC): Stage-basierte Request-Pipeline mit manuellem Retry — Stream-basiert vereinfachbar
- `router.js`: Verschachtelte Prioritäts-Schleifen für Provider-Fallback

#### 🟢 Freeze-Kandidaten
| Datei | Grund |
|-------|-------|
| `plugins/RimWorldPlugin.js` | DefType-Mapping ist komplett, stabil |
| `plugins/SongsOfSyxPlugin.js` (598 LOC) | Game-Konstanten ändern sich selten |
| `validator.js` (259 LOC) | Validierungsregeln sind ausgereift |
| `parser.js` | XML/TSV-Parser ist stabil |
| `scanner.js` (56 LOC) | Datei-Scan ist abgeschlossen |
| `grammar-contexts/*.txt` (13 Dateien) | Linguistik-Daten sind final |

---

### 2.3 `core/DB/` (3.060 LOC)

#### 🔴 Toter Code / Überlappung
- `db_repair.js` (123 LOC) — reiner CLI-Wrapper für `admin-db.js`, kann gelöscht werden (CLI-Logik nach `admin-db.js`)
- `db_query.js` — prüfen ob noch verwendet (kein Import in INDEX.md gelistet)

#### 🟠 Überkomplex
- `db_audit.js` (733 LOC): Manuelles CLI-Parsing (`--count`, `--flags`, `--snapshot`, ...), redundante `section()`/`subSection()`/`tableRow()`-Helper, viele Einzel-Queries statt Aggregation
- `preflight.js` (402 LOC): Tief verschachtelte Warnungslogik

#### 🟢 Freeze-Kandidaten
| Datei | Grund |
|-------|-------|
| `db.js` (553 LOC) | DB-Core (connect, WAL, migrations) ist stabil |
| `db_stats.js` (163 LOC) | Statistik-Queries sind ausgereift |
| `db_snapshot.js` | Snapshot-Mechanik ist stabil |

---

### 2.4 `core/scripts/` (5.476 LOC)

#### 🔴 Überdimensionierte Dev-Scripts
- `quality_benchmark.js` (618 LOC): 100 Zeilen hartkodierte `TEST_CASES`, manuelle ASCII-Tabellen — `console.table()` existiert
- `diagnose_db_mods.js` (423 LOC): Custom `.envf`-Parser, ANSI-Farb-Objekte, redundanter `checkModDir`-Scanner
- `vendor-sync.js` (430 LOC): Komplexe Diff-Logik für selten genutzten Sync

#### 🟡 Dopplung
- `check_vendor_drift.js` + `vendor-sync.js` — beide prüfen `core/release/SyxBridge_vX.XX/`
- `check_consistency.js` + `check_plan_baseline.js` — überlappende Integritäts-Checks

#### 🟢 Freeze-Kandidaten
| Datei | Grund |
|-------|-------|
| `vendor-utils.js` | Vendor-Helfer sind fertig |
| `release.js` | Release-Prozess ist standardisiert |
| `gen-index.js` | Index-Generator ist stabil |
| `log_sorter.js` | Log-Tool ist abgeschlossen |

---

### 2.5 `core/commit-layer/` (2.880 LOC)

#### 🟠 Überkomplex
- `author_system.js` (619 LOC): `buildVoiceIntro`- und `buildSubject`-Funktionen mit massiven if/else-Ketten — sollte in `character_sheets.json` ausgelagert werden
- `verify_commit_msg.js` (541 LOC): Extrem detaillierte Regex-Checks, redundante `fs.readFileSync` Try-Catch-Blöcke pro Config-Datei

#### 🟢 Freeze-Kandidaten
| Datei | Grund |
|-------|-------|
| `commit_lore/rng.js` (232 LOC) | Hash/XorShift sind mathematisch final |
| `commit_lore/template_engine.js` (346 LOC) | Template-System ist stabil |
| `commit_lore/utils.js` (252 LOC) | Utilities sind ausgereift |

---

### 2.6 Root-Dateien (646 LOC)

#### 🔴 Tote Dateien / Fraglich
- `inline_1.js` (62 LOC), `inline_3.js` (14 LOC) — Fragment-Skripte; prüfen ob noch von `index.html` geladen
- `inline_2.js` — ebenfalls prüfen
- `puter.js` — klären ob Puter-Integration noch aktiv ist

#### 🟡 Dopplung
- `start.js` (413 LOC): `.env`-Erstellung dupliziert `config-builder.js`, Game-Selection dupliziert `startup-wizard.js`

---

## 🎯 3. Cross-Cutting Muster

### 3.1 Top-Duplikate (projektweit)

| Muster | Dateien | Typ |
|--------|---------|-----|
| Provider-Status-Tracking | `config-runtime.js`, `router.js`, `client-factory.js` | 🔴 Dreifach |
| Quality-Validation | `text-core.js`, `client-factory.js`, Plugins | 🔴 Vierfach |
| Body-Parsing (HTTP) | `server-routes.js` (4× inline) | 🟡 Intern |
| Canvas-Helper | `pipeline.js`, `minigame.js` | 🟡 Zweifach |
| DOM-Badge-Updates | `app.js`, `ui-core.js`, `ui-settings.js` | 🟡 Dreifach |
| `.env`-Erstellung | `start.js`, `config-builder.js` | 🟡 Zweifach |
| Game-Selection | `start.js`, `startup-wizard.js` | 🟡 Zweifach |

### 3.2 Top-Freeze-Kandidaten (projektweit)

Diese Dateien/Module sind stabil und können als **"locked" (fertig)** markiert werden:

| Priorität | Datei/Modul | LOC | Domain |
|-----------|------------|-----|--------|
| ⭐⭐⭐ | `plugins/RimWorldPlugin.js` | ~500 | Translation |
| ⭐⭐⭐ | `plugins/SongsOfSyxPlugin.js` | 598 | Translation |
| ⭐⭐⭐ | `db.js` | 553 | DB |
| ⭐⭐⭐ | `i18n.js` + 15 `lang/*.js` | ~3.500 | GUI |
| ⭐⭐ | `validator.js` | 259 | Translation |
| ⭐⭐ | `parser.js` | ~200 | Translation |
| ⭐⭐ | `backup-utils.js` | 239 | GUI |
| ⭐⭐ | `rng.js` | 232 | Commit-Layer |
| ⭐⭐ | `grammar-contexts/*.txt` | 13 Dateien | Translation |
| ⭐ | `scanner.js` | 56 | Translation |
| ⭐ | `db_stats.js` | 163 | DB |

**→ ~6.300 LOC (15,7%) sind freeze-reif.**

---

## 📉 4. LOC-Reduktion — 3 Strategien ohne harte Cuts

### Strategie #1: Deduplikation & DRY-Konsolidierung (GUI + Scripts)

| # | Maßnahme | Einsparung | Risiko | Freeze? |
|---|----------|-----------|--------|---------|
| 1.1 | Canvas-Helper in `ui-utils.js` auslagern | ~40 LOC | 1/10 | 🔒 Ja |
| 1.2 | Manuelles Body-Parsing → `parseJsonBody` in allen Routen | ~60 LOC | 2/10 | 🔒 Ja |
| 1.3 | `server-routes.js`: if/else-Kette → Map-Dispatcher | ~140 LOC | 4/10 | 🔒 Ja |
| 1.4 | DOM-Helper: `text(id,val)`, `show(id)`, `hide(id)` | ~100 LOC | 2/10 | 🔒 Ja |
| 1.5 | API-Key-Listen: Loop über Provider-Map statt Hardcode | ~50 LOC | 3/10 | 🔒 Ja |
| 1.6 | Badge-Toggles: `toggleAccent(btn, active)` | ~35 LOC | 1/10 | 🔒 Ja |
| **Σ** | | **~425 LOC** | | |

### Strategie #2: Komplexitäts-Kollaps (Translation)

| # | Maßnahme | Einsparung | Risiko | Freeze? |
|---|----------|-----------|--------|---------|
| 2.1 | Provider-Status: `router.js` als SSOT | ~175 LOC | 6/10 | API-Freeze nötig |
| 2.2 | Tote Configs + Legacy Re-Exports löschen | ~110 LOC | 2/10 | — |
| 2.3 | `config-runtime.js`: `ensureProviderModels(id)` datengetrieben | ~275 LOC | 3/10 | — |
| 2.4 | `translation-phases.js`: Bulk-Inserts statt Einzel-Saves | ~150 LOC | 5/10 | DB-Writer Freeze |
| 2.5 | Quality-Checks: `Validator`-Klasse als SSOT | ~125 LOC | 7/10 | Core-Pipeline Freeze |
| **Σ** | | **~835 LOC** | | |

### Strategie #3: Inkrementelles Trimming (DB + Commit-Layer + Root + Scripts)

| # | Maßnahme | Einsparung | Risiko | Freeze? |
|---|----------|-----------|--------|---------|
| 3.1 | `db_repair.js` → `admin-db.js` mergen (1 Datei weniger) | ~100 LOC | 1/10 | Sofort |
| 3.2 | `author_system.js`: Charakter-Logik → `character_sheets.json` | ~120 LOC | 3/10 | Refactoring |
| 3.3 | `verify_commit_msg.js`: `loadJsonSafe()`-Helper, Regex streamlinen | ~150 LOC | 4/10 | Mit Tests |
| 3.4 | `quality_benchmark.js`: `TEST_CASES` → JSON + `console.table` | ~165 LOC | 1/10 | Sofort |
| 3.5 | `diagnose_db_mods.js`: ANSI/Table-Renderer entfernen, `fs.existsSync` | ~180 LOC | 1/10 | Sofort |
| 3.6 | `db_audit.js`: Aggregations-Query, CLI-Helper streichen | ~125 LOC | 2/10 | Sofort |
| 3.7 | `start.js`: `.env` rein in `config-builder`, Wizard nutzen | ~100 LOC | 5/10 | Plattform-Test |
| 3.8 | `inline_1.js` + `inline_3.js` → in `app.js` integrieren | ~70 LOC | 0/10 | Sofort |
| **Σ** | | **~1.010 LOC** | | |

---

## 📋 5. Master-Prioritäts-Matrix

Sortiert nach **Kosten/Nutzen** (Einsparung ÷ Risiko):

| Rang | Maßnahme | Strategie | Einsparung | Risiko | ROI | Empfehlung |
|------|----------|-----------|-----------|--------|-----|------------|
| 🥇 | 3.8 Inline-Skripte eliminieren | #3 | 70 LOC | 0 | ∞ | **Sofort machen** |
| 🥈 | 1.1 Canvas-Helper auslagern | #1 | 40 LOC | 1 | 40 | **Sofort machen** |
| 🥉 | 3.1 db_repair → admin-db | #3 | 100 LOC | 1 | 100 | **Sofort machen** |
| 4 | 3.4 quality_benchmark trimmen | #3 | 165 LOC | 1 | 165 | **Sofort machen** |
| 5 | 3.5 diagnose_db_mods trimmen | #3 | 180 LOC | 1 | 180 | **Sofort machen** |
| 6 | 1.6 Badge-Toggles | #1 | 35 LOC | 1 | 35 | Machen |
| 7 | 1.2 Body-Parser vereinheitlichen | #1 | 60 LOC | 2 | 30 | Machen |
| 8 | 2.2 Tote Configs löschen | #2 | 110 LOC | 2 | 55 | Machen |
| 9 | 3.6 db_audit straffen | #3 | 125 LOC | 2 | 62 | Machen |
| 10 | 1.4 DOM-Helper einführen | #1 | 100 LOC | 2 | 50 | Machen |
| 11 | 3.2 author_system vereinfachen | #3 | 120 LOC | 3 | 40 | Machen |
| 12 | 2.3 config-runtime datengetrieben | #2 | 275 LOC | 3 | 91 | Machen |
| 13 | 1.5 API-Key-Loop | #1 | 50 LOC | 3 | 17 | Machen |
| 14 | 1.3 Routes-Map-Pattern | #1 | 140 LOC | 4 | 35 | Machen |
| 15 | 3.3 verify_commit_msg straffen | #3 | 150 LOC | 4 | 37 | Mit Vorsicht |
| 16 | 2.4 Bulk-Inserts | #2 | 150 LOC | 5 | 30 | Mit Vorsicht |
| 17 | 3.7 start.js entrümpeln | #3 | 100 LOC | 5 | 20 | Plattform-Tests nötig |
| 18 | 2.1 Provider-Status SSOT | #2 | 175 LOC | 6 | 29 | Größter Impact, höchstes Risiko |
| 19 | 2.5 Quality-Checks SSOT | #2 | 125 LOC | 7 | 18 | Core-Pipeline — letzter Schritt |

---

## 🧊 6. Freeze-Status: Was kann jetzt gelockt werden?

**Sofort freeze-bar (keine Code-Änderungen nötig):**

| Modul | LOC | Begründung |
|-------|-----|------------|
| `i18n.js` + `lang/*.js` (16 Dateien) | ~3.500 | UI-Übersetzungen: Sprachen sind komplett, neue Keys nur additiv |
| `grammar-contexts/*.txt` (13 Dateien) | ~2.000 | Linguistik-Daten: Grammatik-Regeln sind final |
| `plugins/RimWorldPlugin.js` | ~500 | DefType-Mapping: Spiel-Update bräuchte neues Plugin |
| `plugins/SongsOfSyxPlugin.js` | 598 | Game-Konstanten: Ändern sich nur mit neuem Spiel-Build |
| `validator.js` | 259 | Validierungsregeln: Ausgereift und bewährt |
| `parser.js` | ~200 | XML/TSV-Parser: Dateiformate sind stabil |
| `rng.js` | 232 | Hash-Funktionen: Mathematisch endgültig |
| **Σ sofort freeze-bar** | **~7.289 LOC** | **18,2% der Codebase** |

**Nach Refactoring freeze-bar:**

| Modul | Nach Maßnahme | Einsparung |
|-------|--------------|------------|
| `server-routes.js` → Map-Pattern | #1.3 | ~140 LOC |
| `backup-utils.js` | bereits stabil | — |
| `server-broadcasts.js` | bereits stabil | — |
| Canvas-Helper (`ui-utils.js`) | #1.1 | ~40 LOC |
| DOM-Helper (`text/show/hide`) | #1.4 | ~100 LOC |

---

## 📊 7. Zusammenfassung

| Metrik | Wert |
|--------|------|
| **Produktions-LOC** | 40.062 |
| **Sofort freeze-bar** | ~7.289 LOC (18,2%) |
| **Potenzial LOC-Reduktion** | **~2.270 LOC (5,7%)** |
| **Davon risikoarm (Risiko ≤3)** | ~1.570 LOC |
| **Davon mittleres Risiko (4-5)** | ~560 LOC |
| **Davon hohes Risiko (6-7)** | ~140 LOC (nur Strategie 2.5) |
| **Tote Dateien (löschbar)** | `db_repair.js`, `inline_1.js`, `inline_3.js` |
| **Tote Funktionen** | `stopSettingsPolling`, `FCM`-Provider, Legacy Re-Exports |
| **Kritischste Duplikate** | Provider-Status (3-fach), Quality-Checks (4-fach) |
| **Komplexeste Datei** | `translation-phases.js` (753 LOC) + `config-runtime.js` (737 LOC) |

### Empfohlene Reihenfolge

1. **Quick Wins (Risiko 0-1, ~560 LOC):** Inline-Skripte, Canvas-Helper, db_repair, quality_benchmark, diagnose_db_mods
2. **Strukturelle Cleanups (Risiko 2-3, ~710 LOC):** Body-Parser, tote Configs, db_audit, DOM-Helper, config-runtime
3. **Architektur-Refactors (Risiko 4-5, ~710 LOC):** Routes-Map, Bulk-Inserts, start.js, verify_commit_msg, translation-phases
4. **SSOT-Konsolidierung (Risiko 6-7, ~300 LOC):** Provider-Status, Quality-Checks — **größter Hebel, zuletzt anfassen**

---

*Generiert von SyxBridge CODEBASE AUDIT — 2026-07-05 | 6 Subagents | READ ONLY | 40.062 LOC analysiert*
