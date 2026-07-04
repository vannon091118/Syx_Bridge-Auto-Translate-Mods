# Modularization Plan — SyxBridge
> **Stand:** 2026-07-04 | **Analyse:** LoC-Scan + Gemini Deep-Think
> **Scope:** Alle aktiven JS-Dateien >500 LoC (excl. `core/release/` Snapshots)

---

## 1. Executive Summary

- **Gescannte Dateien:** 22 aktive JS-Dateien über 500 LoC
- **Gesamt-LoC (analyzed):** ~13.500 Zeilen in den Top-14 Quelldateien
- **Ziel:** Monolithen in Single-Responsibility-Module aufteilen → bessere Testbarkeit, weniger Merge-Konflikte, geringere kognitive Last

### Top-3 Prioritäten
1. **`translation-phases.js`** (753 LoC) — Kern-Pipeline-Logik, hohe Kopplung
2. **`translation-runtime.js`** (682 LoC) — Orchestrator, Provider-Interaktion
3. **`client-factory.js`** (595 LoC) — Rate-Limiting, Provider-APIs

---

## 2. Per-File Analyse

### Quelldateien (>500 LoC, sortiert nach Größe)

| LoC | Datei | Domain | Split-Vorschlag | Priority | Aufwand |
|-----|-------|--------|-----------------|----------|---------|
| **1080** | `core/GUI/public/modules/audio-engine.js` | GUI/Audio | `audio-jingle.js`, `audio-runtime.js`, `audio-bgm.js`, `audio-synths.js` | LOW | 3h |
| **848** | `core/GUI/public/modules/pipeline.js` | GUI | `pipeline-physics.js`, `pipeline-renderer.js`, `pipeline-events.js` | LOW | 4h |
| **761** | `core/GUI/GAME/minigame.js` | GUI/Game | `minigame-engine.js`, `minigame-ui.js`, `minigame-scoring.js` | LOW | 2.5h |
| **753** | `core/Translation/translation-phases.js` | Translation | `phases/phase-cache.js`, `phases/phase-translate.js`, `phases/phase-qa.js`, `phases/phase-polish.js` | **HIGH** | 3h |
| **733** | `core/DB/db_audit.js` | DB | `scripts/audit/count.js`, `scripts/audit/flags.js`, `scripts/audit/snapshot.js`, `scripts/audit/report.js` | LOW | 1.5h |
| **682** | `core/Translation/translation-runtime.js` | Translation | `stress-test.js`, `batch-translator.js`, `grammar-fixer.js` | **HIGH** | 3.5h |
| **680** | `core/GUI/server-routes.js` | GUI/Server | `routes/api-models.js`, `routes/api-db.js`, `routes/api-mods.js`, `routes/api-system.js` | MED | 2h |
| **632** | `core/GUI/public/modules/ui-data.js` | GUI | `ui-db-browser.js`, `ui-revisions.js`, `ui-key-manager.js`, `ui-backups.js` | LOW | 2h |
| **615** | `core/commit-layer/author_system.js` | Commit | `causal-analyzer.js`, `voice-generator.js`, `commit-writer.js` | MED | 2h |
| **606** | `core/GUI/gui-handlers.js` | GUI | `handlers/health.js`, `handlers/db-actions.js`, `handlers/mod-actions.js` | MED | 2h |
| **595** | `core/Translation/providers/client-factory.js` | Providers | `rate-limiter.js`, `batch-profiler.js`, `api/openai.js`, `api/gemini.js`, `api/ollama.js` | **HIGH** | 4h |
| **573** | `core/Translation/plugins/SongsOfSyxPlugin.js` | Plugins | `sos-denylist.js`, `sos-config.js`, `sos-metadata.js` | MED | 1h |
| **563** | `core/Translation/translation-db.js` | Translation/DB | `db-glossary.js`, `db-translations.js`, `db-metrics.js`, `db-recovery.js` | **HIGH** | 3h |
| **553** | `core/DB/db.js` | DB | `db-schema.js`, `db-transactions.js`, `db-connection.js` | **HIGH** | 2h |

### Test-/Script-Dateien (>500 LoC, niedrigere Priorität)

| LoC | Datei | Bemerkung |
|-----|-------|-----------|
| 721 | `core/tests/i18n-unified-smoke.js` | Smoke-Test — Splitten wenn er wächst |
| 699 | `core/tests/v025_gui_polish.test.js` | GUI-Test — Splitten wenn er wächst |
| 581 | `core/tests/e2e_multi_language.js` | E2E-Test — OK als Monolith |
| 578 | `core/scripts/quality_benchmark.js` | Benchmark-Script — Splitten in Phasen |
| 541 | `core/commit-layer/verify_commit_msg.js` | Commit-Verify — OK, logisch kohärent |
| 526 | `core/GUI/public/modules/ui-core.js` | UI-Core — Grenzfall, gerade so drüber |
| 500 | `core/index.js` | Entry-Point — Splitten wenn er wächst |

---

## 3. Modularization Roadmap

### Phase 1: Translation Core (Das Gehirn) — ~10h
**Dateien:** `translation-phases.js`, `translation-runtime.js`, `client-factory.js`
- Separate Phase-Logik in `phases/`-Verzeichnis
- Extrahiere Provider-Implementierungen (Ollama, Gemini, OpenAI) in eigene Dateien
- Rate-Limiting-State in injizierbare `RateLimiterRegistry` auslagern
- **Warum zuerst?** Diese Dateien bestimmen Übersetzungsqualität und Pipeline-Stabilität. Änderungen sind aktuell gefährlich wegen Dateigröße.

### Phase 2: Database Layer (Der Zustand) — ~5h
**Dateien:** `translation-db.js`, `db.js`
- Trenne Connection/Schema von Business-Logic
- Konvertiere `translation-db.js` in Domain-spezifische DAOs (`GlossaryDAO`, `TranslationDAO`)
- **Warum zweiter?** Sicherstes Refactoring nachdem der Translation-Core standardisiert ist.

### Phase 3: GUI Backend (Die Brücke) — ~6h
**Dateien:** `server-routes.js`, `gui-handlers.js`, `author_system.js`
- Implementiere Standard-Routing-Patterns mit `routes/` und `handlers/`-Verzeichnissen
- `author_system.js` in Causal-Analyzer, Voice-Generator, Commit-Writer aufteilen

### Phase 4: Frontend & Tooling (Der Rand) — ~13h
**Dateien:** `audio-engine.js`, `pipeline.js`, `ui-data.js`, `minigame.js`, `db_audit.js`, `SongsOfSyxPlugin.js`
- UI-Logik in ES6-freundliche Module aufteilen
- `db_audit.js` in Subcommands zerlegen
- Denylists aus Plugins extrahieren

---

## 4. Risiko-Assessment

| Risiko | Beschreibung | Mitigation |
|--------|-------------|------------|
| **DB-Transaktions-Scope** | Split von `db.js`/`translation-db.js` könnte `withTransaction`-Blöcke brechen | Transaction-Contexts explizit übergeben |
| **Stateful Side Effects** | `client-factory.js` trackt `batchMultipliers` im Closure-Scope | State in injizierbare `RateLimiterRegistry` verschieben |
| **UI Global Variables** | `ui-data.js` hängt von `window`-Globals ab (`dbSearchResults`, `apiClient`) | Exposed Functions explizit an `window` binden als API-Boundary |
| **Test-Abdeckung** | Keine Unit-Tests für die meisten Module — Split ohne Tests ist riskant | Vor Phase 1: kritische Pfade mit Smoke-Tests absichern |

---

## 5. Quick Wins (Niedriger Aufwand, hoher Impact)

1. **Denylist-Extraktion (~1h)**
   - `SongsOfSyxPlugin.js`: 100+ Zeilen `PROPER_NOUN_DENYLIST` → `resources/proper-nouns.json`
   - Drastisch bessere Lesbarkeit der Plugin-Logik

2. **Audit-Script-Dekonstruktion (~1.5h)**
   - `db_audit.js` ist eine Sammlung isolierter CLI-Funktionen
   - Aufteilen in `scripts/audit/`-Baum mit `index.js` als CLI-Router
   - Null Impact auf Runtime

3. **Route-Grouping (~2h)**
   - `server-routes.js` in unabhängige Dateien aufteilen (`routes/models.js`, `routes/db.js`)
   - Quick Win für Entwickler die HTTP-Endpunkte suchen

---

## 6. Zusammenfassung

| Metric | Wert |
|--------|------|
| Dateien >500 LoC | 22 (14 Quellcode, 7 Tests/Scripts, 1 Entry-Point) |
| Gesamt-LoC der Kandidaten | ~13.500 |
| Geschätzter Gesamtaufwand | ~34 Stunden |
| Quick Wins (sofort umsetzbar) | ~4.5 Stunden |
| Kritische Pfade (Phase 1+2) | ~15 Stunden |
