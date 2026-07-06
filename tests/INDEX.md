# 📖 INDEX — core/tests/ (28 Dateien)

> **Stand:** 2026-07-05 | **Version:** v0.25.0
> **Zweck:** Test-Suiten: Jest-Unit, Smoke, E2E, Contract

---

## Jest-Tests (*.test.js — 7 Dateien, 140 Tests)

| Datei | Tests | Beschreibung |
|-------|-------|--------------|
| parser.test.js | 42 | Parser: Format-Erkennung, String-Extraktion, Escape/Unescape |
| validator.test.js | 26 | Validator: Placeholder-Restore, Quote-Balance, Score-Berechnung |
| translation-runtime.test.js | 7 | Runtime: Batch-Dispatch, Provider-Routing, Error-Handling |
| context-packets.test.js | — | Context-Packets: Plugin-Splice, Feld-Mapping |
| parser-xml.test.js | — | XML-Parser: Walker, parentPath, defType-Inferenz, Self-Close, CDATA |
| rimworld-plugin.test.js | — | RimWorld: DefType-Mapping, isTranslatableEntry, per-tag Balance |
| runtime_score.test.js | — | Runtime-Score: Persona-Berechnung, Trend-Analyse |
| v025_gui_polish.test.js | 49 | GUI: syxhl XSS, sortTable, getNextSortDirection, _adaptRuntimeInterval |

## Smoke-Tests (*.smoke.js / e2e_*.js — 14 Dateien)

| Datei | Beschreibung |
|-------|--------------|
| parser_smoke.js | Parser-Grundfunktion (manuell pass/fail) |
| validator-smoke.js | Validator-Grundfunktion |
| translation-runtime-smoke.js | Runtime-Pipeline Smoke |
| gate-counter-smoke.js | Gate-Counter Trend-Berechnung |
| i18n-unified-smoke.js | 58 Checks: Syntax + Completeness + Tokens (15 Sprachen) |
| env-protection-smoke.js | .env Schutz-Validierung |
| check_plan_baseline_smoke.js | PLAN.md Baseline-Konsistenz |
| e2e_bug1_native_mode.js | E2E: Native-Mode Bug-Reproduktion |
| e2e_multi_language.js | E2E: Multi-Sprach-Pipeline |
| e2e_p3_risk_scoring.js | E2E: Risk-Score Routing |
| e2e_p5_sprachauswahl.js | E2E: Sprachauswahl-Persistenz |
| ollama_cloud_e2e.js | E2E: Ollama Cloud Toggle |

## Contract & Utility (7 Dateien)

| Datei | Beschreibung |
|-------|--------------|
| plugin-boundary-contract.js | 181 Interface-Checks für alle Plugins |
| plugin-boundary-smoke.js | Plugin-Boundary Quick-Check (100 Checks) |
| v21_p0_live_verify.js | v0.21 P0 Verifikation (6 Behauptungen) |
| check-backup-config.js | Backup-Konfiguration Validierung |
| fulltest_run.js | Orchestrierer: führt alle Smoke-Tests sequenziell aus |
| inventory-audio.js | Audio-Dateien Inventur |
| cleanup-bak.js | .bak-Dateien Aufräumen |
| item0a_auto_freeze_test.js | Plotchain Auto-Freeze Test |

---

## Test-Runner

| Befehl | Beschreibung |
|--------|--------------|
| `npm test` / `npx jest` | Jest-Tests (7 Suites, 140 Tests) |
| `npm run test:smoke` | Smoke-Tests (separat, process.exit-basiert) |
| `npm run test:e2e` | E2E-Tests (separat) |

> **Hinweis:** Smoke/E2E-Scripts laufen NICHT in Jest (process.exit crasht Worker). Migration zu `*.test.js` ist ein v0.26-Folge-Task (K-2).

---

*📖 Tests-INDEX v0.25.0 — 28 Dateien, 140 Jest-Tests, 5 Suites.*
