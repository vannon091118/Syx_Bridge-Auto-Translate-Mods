# 📖 INDEX — core/tests/ (14 Dateien, ~3.733 LOC)

> **Generiert:** 2026-06-21 | **Aktualisiert:** 2026-07-02 | **Version:** v0.25.0-alpha
> **Zweck:** Referenzbuch für Tests — Unified Testline Struktur (v0.25.0-alpha)
> **CL-Refs:** Kanonische Quelle ist `CHANGELOG.md` (Root). Lokale CL-Refs sind Kurzform.

---

## 🧪 Vereinheitlichte Test-Struktur (v0.25.0-alpha)

### npm Scripts

| Script | Inhalt | API-Calls | Dauer |
|--------|--------|-----------|-------|
| `test:static` | lint + syntax + consistency | ❌ | ~5s |
| `test:unit` | jest (runtime_score) | ❌ | ~2s |
| `test:smoke` | parser + validator + env + gate + freeze + boundary-smoke + v21 verify | ❌ | ~8s |
| `test:e2e` | contract + bug1 + multi-lang + risk + sprachauswahl | ❌ | ~15s |
| **`testline`** | **static + unit + smoke + e2e** | **❌** | **~30s** |
| `test` | = testline | ❌ | ~30s |
| `test:remote` | translation-runtime-smoke (argos/google_free) | ⚠️ | ~30-60s |
| `test:ollama` | ollama_cloud_e2e | ⚠️ | ~5s |

### CI-Workflow (`.github/workflows/ci.yml`)

Die CI läuft `npm run testline` — alle Offline-Tests in einem Schritt:
- Static (lint, syntax, consistency)
- Unit (Jest)
- Smoke (7 Offline-Tests)
- E2E (5 Contract/E2E-Tests)

---

## Übersicht

| Datei | LOC | Checks | Kategorie | Beschreibung |
|-------|-----|--------|-----------|--------------|
| e2e_multi_language.js | 581 | 166/166 | E2E | Multi-Language (5 Sprachen × 7 Suiten) |
| translation-runtime-smoke.js | 540 | — | Remote | Translation-Runtime 100-Item Batch-Test |
| e2e_bug1_native_mode.js | 412 | 35/35 | E2E | Native Mode Backup-Bug |
| plugin-boundary-contract.js | 329 | 86/86 | E2E | Contract-Test — Dynamische Interface-Erkennung |
| plugin-boundary-smoke.js | 320 | 100/100 | Smoke | Plugin-Boundary — 35 Methoden, 9 Sektionen |
| validator-smoke.js | 292 | 49/49 | Smoke | Validator — 16 Tests, 49 Checks |
| e2e_p5_sprachauswahl.js | 278 | 31/31 | E2E | P5 Sprachauswahl |
| item0a_auto_freeze_test.js | 241 | 4/4 | Smoke | Auto-Modus Freeze-Test |
| ollama_cloud_e2e.js | 200 | 11/11 | Ollama | Ollama Cloud-Mode E2E |
| runtime_score.test.js | 185 | 13/13 | Unit | Runtime-Score Unit + Persona-Smoke (Jest) |
| gate-counter-smoke.js | 109 | — | Smoke | Gate-Counter Telemetrie |
| env-protection-smoke.js | 106 | 31/31 | Smoke | .env-Protection-Test |
| e2e_p3_risk_scoring.js | 73 | 29/29 | E2E | Risk Scoring |
| parser_smoke.js | 67 | 26/26 | Smoke | Parser (SoS, Raw, JSON) |

### Root-Tests (`../tests/`)

| Datei | Kategorie | Beschreibung |
|-------|-----------|--------------|
| v21_p0_live_verify.js | Smoke | Code-pattern + DB-schema verification (keine API) |
| fulltest_run.js | Manuell | E2E mit ECHTEN API-Calls (3 Mods, verbraucht Credits) |

---

## Test-Kategorien

| Kategorie | Anzahl | Dateien | npm Script |
|-----------|--------|---------|------------|
| Static | 3 | check_syntax, consistency, lint | `test:static` |
| Unit | 1 | runtime_score | `test:unit` |
| Smoke | 7 | parser, validator, env, gate, freeze, boundary-smoke, v21 verify | `test:smoke` |
| E2E | 5 | contract, bug1, multi-lang, risk, sprachauswahl | `test:e2e` |
| Remote | 1 | translation-runtime | `test:remote` |
| Ollama | 1 | ollama_cloud | `test:ollama` |

---

## Neue Tests (seit v0.25)

### Vereinheitlichte Testline
*Alle Offline-Tests in einem Befehl: `npm run testline`*

- **Static:** `lint` + `check_syntax.js` (120 Dateien) + `check_consistency.js`
- **Unit:** `runtime_score.test.js` (13 Jest-Tests)
- **Smoke:** `parser_smoke.js` (26) + `validator-smoke.js` (49) + `env-protection-smoke.js` (31) + `gate-counter-smoke.js` + `item0a_auto_freeze_test.js` (4) + `plugin-boundary-smoke.js` (100) + `../tests/v21_p0_live_verify.js`
- **E2E:** `plugin-boundary-contract.js` (86) + `e2e_bug1_native_mode.js` (35) + `e2e_multi_language.js` (166) + `e2e_p3_risk_scoring.js` (29) + `e2e_p5_sprachauswahl.js` (31)

**Total: ~580+ Checks in ~30s, zero API calls, zero credits.**

---

*📖 Tests-INDEX v0.25.0-alpha — 14 Dateien, ~3.733 LOC, 580+ Checks, vereinheitlichte Testline*
