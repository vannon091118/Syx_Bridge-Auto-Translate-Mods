# 📋 SyxBridge — Master-Plan (v0.26.0 → v0.30)

> **Stand:** 2026-07-05 | **MAX-EFFORT-Priorisierung**
> **Roadmap:** [ROADMAP.md](ROADMAP.md) — Zentrale Versionierungs-Übersicht (SSOT)
> **Smoke-Test-Suite:** `node core/scripts/check_syntax.js` + `npm run test`
> **🔧 = AKTIV IN ARBEIT** — Nicht als Drift interpretieren. Zweifel? → Datei lesen, Commit-Log prüfen.
> **Zielstand v0.30:** Alles was existiert ist fertig, poliert, erweiterbar. Kein neues Spiel vor v0.30.

---

## 🎯 PRIORITÄTS-MATRIX (MAX EFFORT)

> **Prinzip:** Höchster langfristiger ROI pro Stunde Aufwand.
> P0 = Release-Blocker · P1 = Kritisch · P2 = Wichtig · P3 = Backlog

| # | Task | Phase | Aufwand | ROI | Prio | Status |
|---|------|-------|---------|-----|------|--------|
| 1 | **P8-1: Transaktionsgrenzen saveTranslation()** | DB-HÄRTUNG | 2h | 🔴 Datenverlust | P0 | ✅ |
| 2 | **P8-2: Foreign Key Cascades** | DB-HÄRTUNG | 4h | 🔴 Waisen-Daten | P0 | ✅ |
| 3 | **BU-025: Vendor-Sync Drift** | SOS-POLISH | 3h | 🔴 Release-Blocker | P0 | ✅ |
| 4 | P8-6: WAL-Checkpointing | DB-HÄRTUNG | 1h | 🟡 Performance | P2 | ✅ |
| 5 | P8-7: DB-Stats im GUI | DB-HÄRTUNG | 2h | 🟢 Monitoring | P2 | ✅ |
| 6 | P8-8: FK processed_files | DB-HÄRTUNG | 0.5h | 🟢 Konsistenz | P2 | ✅ |
| 7 | **RW-1..RW-19: RimWorld** | RIMWORLD | ~16h | 🟢 Multi-Game | P3 | ✅ |
| 8 | P-001: Puter "Free Premium" Provider | SOS-POLISH | 2h | 🟡 Fallback-Qualität | P2 | ✅ |
| 9 | B-001: Quality Benchmark Script | SOS-POLISH | 1h | 🟢 Monitoring | P2 | ✅ |
| 10 | **GUI-001: GUI Verbesserungen** | GUI-POLISH | 4h | 🟡 UX/Visuell | P1 | ✅ |
| 11 | **GUI-002: Minigame Flow Fix** | GUI-POLISH | 2h | 🟡 UX | P1 | ✅ |
| 12 | **GUI-003: Mod Loader Lite** | GUI-POLISH | 4h | 🟢 Funktionalität | P1 | ✅ |
| 13 | **GUI-004: Custom Prompter** | GUI-POLISH | 3h | 🟡 UX | P1 | ✅ |
| 14 | **PROMPT-001: LLM Prompt Optimierung** | PROMPT-ENGINEERING | 3h | 🟢 Qualität | P1 | ✅ |
| 14a | **PROMPT-002: PROMPT_BATCH/PROOFREAD einbinden** | PROMPT-KONSOLIDIERUNG | 1.5h | 🔴 Toter Code | P0 | ✅ |
| 14b | **PROMPT-003: System-Prompts vereinheitlichen** | PROMPT-KONSOLIDIERUNG | 1.5h | 🔴 Inkonsistenz | P1 | ✅ |
| 14c | **PROMPT-004: Doppelte System-Message beseitigen** | PROMPT-KONSOLIDIERUNG | 0.5h | 🔴 Redundanz | P1 | ✅ |
| 14d | **PROMPT-005: executeStageRequest Mehrsprachigkeit** | PROMPT-KONSOLIDIERUNG | 1.5h | 🟡 Qualität | P1 | ✅ |
| 14e | **PROMPT-006: quality_benchmark entkoppeln** | PROMPT-KONSOLIDIERUNG | 2h | 🟡 Sicherheit | P1 | ✅ |
| 14f | PROMPT-007: Sprachen-Strategie | PROMPT-KONSOLIDIERUNG | 1h | 🟢 Konvention | P2 | ✅ |
| 14g | PROMPT-008: JSON-Anweisungen vereinheitlichen | PROMPT-KONSOLIDIERUNG | 1h | 🟢 Kosmetik | P2 | ✅ |
| 15 | OPT-3: 429-Cascade-Detection | PERFORMANCE | 1h | 🟡 Stabilität | P2 | ✅ |
| 16 | OPT-4: Runtime-Log-Level | PERFORMANCE | 1h | 🟢 Debugging | P2 | ✅ |
| 17 | OPT-5: GateCounter-Trends | PERFORMANCE | 2h | 🟢 Qualität | P2 | ✅ |
| 18 | **OPT-1: Async-DB-Worker** | PERFORMANCE | 8h | 🔴 Schwache HW | P1 | 🔵 Q3/Q4 — Hybrider Ansatz implementiert + Code-Review, **ABER: db-worker.js nie persisted (Session-Verlust)**. Re-Implementierung nötig. Blocker: getMetricsSnapshot() sync in Hot-Path, db()-Accessor. |
| ~~19~~ | ~~OPT-2: Argos-Warm-Server~~ | ~~PERFORMANCE~~ | ~~4h~~ | ~~🟡~~ | ~~P2~~ | ✅ Bereits erledigt als PERF-3 |
| 20 | **Ollama Cloud Toggle (Rest)** | SOS-POLISH | ~2h | 🟡 | P1 | ✅ |
| 21 | **F2 .env-Persistenz Bug-Fix** | USER-FEATURE-PLAN | 1.5h | 🔴 UX-Verlust | P0 | ⚪ geplant post-v0.30 |
| 22 | **F4 Email-Export (Inline-Body)** | USER-FEATURE-PLAN | 2.5h | 🟢 Reporting | P2 | ⚪ geplant post-v0.30 |
| 23 | **F1 Provider-Uplink GUI** | USER-FEATURE-PLAN | 4h | 🟡 Sichtbarkeit | P1 | ⚪ geplant post-v0.30 |
| 24 | **F3 GitHub-Auto-Update** | USER-FEATURE-PLAN | 6h | 🟡 Verteilung | P1 | ⚪ geplant post-v0.30 |

---

## 🎯 STRATEGISCHE PRIORISIERUNG (48h Roadmap)

> **Stand:** 2026-07-04 | **Total:** ~48h
> **Prinzip:** Höchster Impact bei kontrollierbarem Risiko. Quick-Wins zuerst, Risiko-Items nach Stabilisierung.

| Kategorie | Aufwand | Impact | Risiko | Empfehlung |
|-----------|---------|--------|--------|------------|
| ~~Ollama Cloud Toggle (Rest)~~ | ~~2h~~ | ~~🟡~~ | ~~🟢~~ | ✅ Erledigt |
| Bug-Fixes (P2) | ~6h | 🔴 | 🟡 | **Nächster Sprint** |
| Bug-Fixes (P3) | ~4h | 🟢 | 🟢 | Inkrementell |
| RimWorld Phase 1 | ~8h | 🔴 | 🔴 | Nach Bug-Fixes |
| RimWorld Phase 2+3 | ~8h | 🔴 | 🟢 | Phase 2 ✅, Phase 3 offen |
| Doku-Bereinigung | ~3h | 🟡 | 🟢 | Parallel |
| GUI-Hardcode | ~1h | 🟡 | 🟢 | Parallel |
| Optimierungen (OPT-1–5) | ~16h | 🟡 | 🟡 | **Q3/Q4** |
| **TOTAL** | **~48h** | | | |

---

## 🔍 FALSIFIZIERUNGS-KRITERIEN

> Jede Optimierung muss diese Fragen beantworten, bevor sie implementiert wird:

| # | Kriterium | Beschreibung |
|---|-----------|--------------|
| 1 | **Messbar** | Kann ich den Effekt in Zahlen zeigen? (z.B. Response-Zeit, Error-Rate) |
| 2 | **Reproduzierbar** | Tritt der Effekt bei 3 aufeinanderfolgenden Runs auf? |
| 3 | **Isoliert** | Ist der Effekt auf MEINE Änderung zurückzuführen (nicht Konfounding)? |
| 4 | **Reversibel** | Kann ich die Änderung rückgängig machen und den alten Zustand reproduzieren? |
| 5 | **Negativ getestet** | Gibt es einen Fall wo die Änderung SCHLECHTER ist? |

> **Anwendung:** Vor jedem OPT-Task: Falsifikations-Kriterien dokumentieren. Ohne Nachweis → OPT wird deprioritisiert.

---

## 🔴 PHASE 1 — DB-HÄRTUNG (v0.25 Prio 1) ⏱️ ~11.5h

> **Ziel:** Datenintegrität garantieren. Keine verwaisten Revisionen, keine FK-Orphans.
> **Betroffen:** `core/DB/db.js`, `core/Translation/translation-db.js`

### P0 — Release-Blocker

#### [x] P8-1: Transaktionsgrenzen in `saveTranslation()` ⏱️ 2h 🔴 ✅ 2026-07-02
- **Problem:** 4 separate DB-Operationen ohne Transaktionsgrenzen → Crash = verwaiste Revisionen
- **Fix:** SAVEPOINT/RELEASE/ROLLBACK TO wrappt Revision-System + UPSERT + neue Revision. Nesting-safe (funktioniert inside withTransaction() batches). recordModelTaskMetric bleibt outside (non-critical).
- **Betroffen:** `core/Translation/translation-db.js`

#### [x] P8-2: Foreign Key Cascades ⏱️ 4h 🔴 ✅ 2026-07-02
- **Problem:** FKs ohne `ON DELETE CASCADE` → orphans wachsen über Zeit
- **Fix:** ON DELETE CASCADE in CREATE TABLE (neue DBs) + BEFORE DELETE Triggers als Polyfill (existierende DBs). Schema v7→v8. Keine Tabellen-Neuerstellung nötig — Triggers sind zero-data-migration.
- **Betroffen:** `core/DB/db.js`

### P2 — Wichtig

#### [x] P8-5: Snapshot-Cleanup (auto, letzte 10) ⏱️ 30min 🟢 ✅ 2026-07-02
`core/DB/preflight.js`, `core/DB/db_snapshot.js`

#### [x] P8-6: Kontinuierliches WAL-Checkpointing ⏱️ 1h 🟡 ✅ 2026-07-02
`checkpointWal()` in db.js — PASSIVE nach Batch-Commit, TRUNCATE in preflight + nach Sync.
`core/DB/db.js`, `core/DB/preflight.js`, `core/index.js`

#### [x] P8-7: DB-Statistiken im GUI ⏱️ 2h 🟡 ✅ 2026-07-02
`/api/db/stats` Endpoint + Sidebar-Diagnostik (Flagged, Avg Score, Processed Files).
`core/DB/db_stats.js`, `core/GUI/server-routes.js`, `core/GUI/public/modules/ui-core.js`

#### [x] P8-8: FK in processed_files ⏱️ 30min 🟢 ✅ 2026-07-02
BEFORE DELETE Trigger auf mods → CASCADE processed_files by source_path prefix. Schema v10.
`core/DB/db.js`

### ✅ Bereits erledigt (v0.25)
P8-3 DB-Indizes ✅ · P8-4 SQLITE_BUSY Retry ✅ · P8-5 Snapshot-Cleanup ✅ · P4 SOS-RUNTIME Plugin ✅

---

## 🟡 PHASE 2 — SOS-POLISH (v0.25 Prio 2) ⏱️ ~3h

> **Ziel:** Letzter SoS-spezifischer Fix vor RimWorld-Start.

#### [x] BU-025: Vendor-Sync Drift (Release-Blocker) ⏱️ 3h 🔴 ✅ 2026-07-02
Bidirektionaler Sync zwischen Source und Release-Bundle. Forward/Reverse/Auto mit SHA256-Drift, Missing-File-Forward-Sync, Manifest-Generierung in release.js, npm scripts vendor:check/vendor:sync.
- **Betroffen:** `core/scripts/vendor-sync.js`, `vendor-utils.js`, `release.js`, `check_vendor_drift.js`

#### [x] P-001: Puter "Free Premium" Provider ⏱️ 2h 🟡 ✅ 2026-07-03
- **Problem:** Pipeline-Architektur hat blinde Flecken: Stress-Test nur maschinell (Google Free ~60/100), Polish Arbiter nur 2 Kandidaten, Deep-Polish-Backlog staut sich, kein hochwertiger Fallback.
- **Lösung:** Puter als 10. Provider integriert (costClass:2, defaultModel:'deepseek-chat'). OpenAI-kompatibel, $0.25/Monat Free-Tier, 95/100 Qualitäts-Score (Benchmark: 12 Strings × 6 Provider). Key-Rotation aktiv, 2 Keys unterstützt.
- **Pipeline-Support:** A/B Polish Arbiter (kostenloser 3. Kandidat), Deep Polish Backlog, Translate Fallback (Position 3), Audit/Review.
- **Betroffen:** `router.js`, `provider-chat-config.js`, `config-keys.js`, `config-discovery.js`, `config-persist.js`, `config-runtime.js`, `polish-arbiter.js`, `.env`
- **Code-Review:** 2 kritische Issues gefixt (checkCloudKey statt checkLocalProvider, polish-arbiter familyOrder)

#### [x] B-001: Quality Benchmark Script ⏱️ 1h 🟢 ✅ 2026-07-03
Standalone Batch-Test (`core/scripts/quality_benchmark.js`): 12 Testfälle × 6 Provider. Scoring: Placeholder-Erhaltung, deutsche Spracherkennung, Längenratio, Erwartungs-Ähnlichkeit. Ergebnis: puter-claude 95, puter-deepseek 95, groq 85.
- **Betroffen:** `core/scripts/quality_benchmark.js` (NEU)

#### [x] Ollama Cloud Toggle (Rest) ⏱️ ~2h 🟡 ✅ 2026-07-03
- **Problem:** Ollama-Status im GUI zeigt nur Installations-Check. Fehlende Möglichkeit, Ollama remote/cloud vs. local zu togglen.
- **Fix:** Toggle-UI in index.html (`cfg-ollama-cloud`, `cfg-ollama-cloud-url`), Status-Persistenz in ui-settings.js (`toggleOllamaCloud()`), i18n in allen 15 Sprachen (5 Keys: `ollamaCloudActive/Hint/Local/Mode/NoUrl`).
- **Betroffen:** `core/GUI/public/index.html`, `core/GUI/public/modules/ui-settings.js`, 15× `lang/*.js`

---

## 🎨 PHASE 2.5 — GUI-POLISH & PROMPT-ENGINEERING (v0.25 Prio 1) ⏱️ ~16h

> **Ziel:** Verbesserte UX, Visuals, Mod-Management und Prompt-Qualität

### 📊 Deepdive Analyse-Report

**Stand:** 2026-07-03  
**Analysiert:** GUI-Struktur, Minigame, Prompts, Mod-Management  
**Ergebnisse:**
1. ~~GUI ist ~60% fertig~~ → ✅ GUI Visual Improvements abgeschlossen (Gradienten, Design-Tokens, Kontrast)
2. ~~Minigame hat Flow-Probleme~~ → ✅ Minigame Flow Fix abgeschlossen (Start/End-Screen, Score, Practice)
3. ~~Kein Mod-Selection/Load-Order~~ → ✅ Mod Loader Lite + Game Selector implementiert
4. ~~LLM-Prompts sind lang und könnten präziser sein~~ → ✅ PROMPT-001 abgeschlossen (Duplikat-Bug gefixt, ~50% Token-Einsparung, striktere Rules)
5. ~~Kein Custom-Prompter~~ → ✅ Custom Prompter implementiert (200 Chars, Config-Persistenz)

**Status:** 5/5 Analysen abgeschlossen.

---

### P1 — Kritisch

#### [x] GUI-001: GUI Visual Improvements ⏱️ 4h 🟡 ✅ 2026-07-03
- **Problem:** GUI braucht mehr Schwarz-Weiß-Kontrast und Lila/Blau/Grün-Fading
- **Fix:** 11+ Gradient-Referenzen in index.html (Buttons, Highlights, Header, Progress-Bars), Design-Tokens, Kontrast-Verbesserungen, Purple/Blue/Green-Farbschema.
- **Betroffen:** `core/GUI/public/index.html` (CSS)

#### [x] GUI-002: Minigame Flow Fix ⏱️ 2h 🟡 ✅ 2026-07-03
- **Problem:** Minigame braucht korrekten Flow von Start → Spiel → Ende
- **Fix:** Start/End-Screen-Integration, Score-Anzeige, Fortschritt, Game-Strings-API (`/api/game/strings`), Practice-Modus.
- **Betroffen:** `core/GUI/GAME/minigame.js`, `core/GUI/public/index.html`

#### [x] GUI-003: Mod Loader Lite ⏱️ 4h 🟢 ✅ 2026-07-03
- **Problem:** Keine Möglichkeit, Mods direkt im GUI auszuwählen und Load-Order zu setzen
- **Fix:** Game-Selector-Dropdown (Songs of Syx / RimWorld), Mod-Liste mit Enable/Disable-Toggle, Load-Order-Input, 4 REST-Endpoints (`/api/mods`, `/api/mods/enable`, `/api/mods/loadorder`, `/api/game`), i18n-ready.
- **Betroffen:** `core/GUI/public/index.html`, `core/GUI/server-routes.js`, `core/GUI/server-handlers.js`

#### [x] GUI-004: Custom Prompter (max 200 Chars) ⏱️ 3h 🟡 ✅ 2026-07-03
- **Problem:** Kein einfacher Prompter für tonale Anpassungen, stattdellen LLM-Input/Output
- **Fix:** Custom-Prompter implementiert (max 200 Zeichen), Config-Persistenz, Integration in text-prompts.js.
- **Betroffen:** `core/GUI/public/modules/`, `core/GUI/server-routes.js`, `core/Translation/text-prompts.js`

#### [x] PROMPT-001: LLM Prompt Optimization ⏱️ 3h 🟢 ✅ 2026-07-03
- **Problem:** Prompts sind zu lang, nicht streng genug. `numbered` wurde doppelt eingefügt (doppelte API-Kosten). `metaLine` wurde berechnet aber nie verwendet.
- **Fix:**
  - Duplikat-Bug entfernt: `numbered` wird jetzt nur noch 1× eingefügt (~50% Token-Einsparung pro Request)
  - `metaLine` → `metaSuffix`: Kontext-Metadaten (field=, ctx:) jetzt tatsächlich im Prompt enthalten
  - Striktere RULES: "EXACTLY 1 translation. NO recommendations. NO multiple choices. NO explanations."
  - Response-Format in Rules integriert (statt separate Sektion)
- **Betroffen:** `core/Translation/text-prompts.js`

---

## 🟡 PHASE 2.6 — PROMPT-KONSOLIDIERUNG (v0.25 Prio 1) ⏱️ ~6h

> **Ziel:** Alle Prompt-Pfade konsolidieren, toten Code aktivieren, Sprachkonsistenz herstellen.
> **Quelle:** Vollständiger Prompt-Audit vom 2026-07-04 — 26 Dateien, 15 Grammar-Contexts, 7 Provider.
> **Audit-Ergebnis:** 1 P0 (kritisch), 5 P1 (wichtig), 2 P2 (moderat).

### 📊 Audit-Statistik

| Metrik | Wert |
|--------|------|
| Prompt-Dateien gesamt | 26 |
| Sprachspezifische Grammar-Contexts | 15 (de, fr, es, it, ja, ko, nl, pl, pt, ru, sv, tr, uk, zh + en) |
| Game-Plugins mit Prompt-Context | 2 (SoS + RimWorld) |
| Provider mit System-Prompts | 7 (groq, openrouter, nvidia, openai, puter, gemini, ollama) |
| Tote Prompt-Sektionen VOR Fix | 30 (15× PROMPT_BATCH + 15× PROMPT_PROOFREAD) |
| Hartcodierte API-Tokens | 1 (quality_benchmark.js) |

---

### P0 — Release-Blocker

#### [x] PROMPT-002: PROMPT_BATCH/PROMPT_PROOFREAD aus Grammar-Contexts einbinden ⏱️ 1.5h 🔴 ✅ 2026-07-04
- **Problem:** `parseGrammarContext()` parst die Sektionen `PROMPT_BATCH` und `PROMPT_PROOFREAD` aus allen 15 Grammar-Context-Dateien korrekt in `result.promptTemplates`. Aber `buildBatchPrompt()` und `buildProofreadPrompt()` nutzten NUR `templates.system_message` — die Sektionen `prompt_batch` und `prompt_proofread` waren **toter Code**. Alle sprachspezifischen Übersetzungsanweisungen (Deutsch, Französisch, Japanisch, Chinesisch, Russisch, etc.) wurden komplett ignoriert.
- **Fix:**
  - `buildBatchPrompt()`: Prüft jetzt auf `templates.prompt_batch`. Wenn vorhanden, ersetzt die sprachspezifische Anweisung den englischen Hardcode. Plugin-Regeln (`ctx.rules`) und Style-Guide werden weiterhin angehängt.
  - `buildProofreadPrompt()`: Selbes Pattern mit `templates.prompt_proofread`.
  - Fallback: Wenn keine Template-Sektion existiert → englischer Hardcode (bestehendes Verhalten).
- **Betroffen:** `core/Translation/text-prompts.js`
- **Validierung:** ✅ Syntax-Check, ✅ Code-Review (keine Blocking-Issues)

---

### P1 — Kritisch

#### [x] PROMPT-003: System-Prompts Translate/Polish vereinheitlichen ⏱️ 1.5h 🔴 ✅ 2026-07-04
- **Problem:** `callChatCompletions()` (Translate) nutzte nur `"Translate to ${TARGET_LANG}. Keep placeholders unchanged. Output only JSON."` als System-Prompt. `executeStageRequest()` (Polish) nutzte bereits `getGrammarContext()` — den vollen Grammar-Context mit SYSTEM_MESSAGE, Grammatikregeln, Stilanweisungen in der Zielsprache. Translate-Calls hatten also WENIGER Kontext als Polish-Calls.
- **Fix:**
  - `callChatCompletions()`: System-Prompt → `getGrammarContext() || <alter Fallback>`
  - `callOllamaBatch()`: Gleiche Änderung
  - `callChatCompletions()` JSON-Retry: `getGrammarContext()` wird vor die strikte JSON-Anweisung gesetzt
  - `callGeminiBatch()`: `getGrammarContext()` wird dem User-Prompt vorangestellt (Gemini hat keine system-role)
- **Betroffen:** `core/Translation/providers/client-factory.js`
- **Validierung:** ✅ Syntax-Check, ✅ Code-Review (1 Minor-Fix: fehlender `\n` im JSON-Retry)

#### [x] PROMPT-004: Doppelte System-Message beseitigen ⏱️ 0.5h 🔴 ✅ 2026-07-04
- **Problem:** `buildBatchPrompt()` und `buildProofreadPrompt()` begannen ihren Output mit einer System-Message (Rollen-Definition, z.B. `"Du bist ein professioneller Lokalisierungsexperte..."`). Gleichzeitig sendeten `callChatCompletions()` und `callOllamaBatch()` einen separaten System-Prompt. Die Rollen-Definition war also doppelt im Request — einmal im system-role, einmal im user-Prompt.
- **Fix:**
  - `buildBatchPrompt()`: `systemMsg`-Berechnung entfernt. User-Prompt startet jetzt direkt mit `customPrompt` oder Template/RULES — ohne Rollen-Definition.
  - `buildProofreadPrompt()`: `proofSystemMsg`-Berechnung entfernt. Gleiches Pattern.
  - Die Rollen-Definition steht jetzt NUR im system-role Prompt des API-Calls (via `getGrammarContext()`).
- **Betroffen:** `core/Translation/text-prompts.js`
- **Validierung:** ✅ Syntax-Check, ✅ Code-Review
- **Abhängigkeit:** Wurde zusammen mit PROMPT-003 implementiert.

#### [x] PROMPT-005: executeStageRequest Mehrsprachigkeit ⏱️ 1.5h 🟡 ✅ 2026-07-04
- **Problem:** `executeStageRequest()` hat hartcodierte deutsche System-Prompts für den flags-Mode:
  ```js
  const systemPrompt = mode === 'flags'
    ? 'Du bist ein Qualitaetspruefer fuer Spieltexte. Antworte nur in JSON.'
    : 'Du bist ein Lektor fuer Spieltexte. Antworte nur in JSON.';
  ```
  Diese sind immer Deutsch, unabhängig von der Zielsprache. Für Französisch, Japanisch, Chinesisch etc. bekommt das LLM deutsche Rollenanweisungen — was die Qualität der Flags/Polish-Ergebnisse beeinträchtigen kann.
- **Fix:**
  - `systemPrompt` aus `getGrammarContext()` ableiten: Die `SYSTEM_MESSAGE`-Sektion der Grammar-Context-Datei ist bereits in der Zielsprache.
  - Für flags-Mode: `templates.system_message` extrahieren und ggf. um "Antworte nur in JSON." ergänzen (sprachabhängig).
  - Fallback: Bestehende deutsche Strings wenn kein Grammar-Context verfügbar.
  - Alternativ: `systemPrompt` sprachabhängig machen via Lang-Map (de→Deutsch, fr→Français, etc.).
- **Fix:** `systemPrompt` wird aus `getGrammarContext()` abgeleitet: `parseGrammarContext().promptTemplates?.system_message` extrahiert die sprachspezifische SYSTEM_MESSAGE (z.B. Französisch: "Tu es un expert en localisation..."). Nur für flags-Mode relevant (text-Mode nutzt `getGrammarContext()` direkt). Fallback: deutsche Strings wenn kein Grammar-Context.
- **Betroffen:** `core/Translation/providers/client-factory.js`
- **Aufwand:** 1.5h ✅
- **Validierung:** ✅ Syntax-Check, ✅ Code-Review (3 Issues → auf simplen Ansatz reduziert)

#### [x] PROMPT-006: quality_benchmark.js entkoppeln ⏱️ 2h 🟡 ✅ 2026-07-04
- **Problem:**
  1. `PUTER_TOKEN` ist hartcodiert in `quality_benchmark.js:183` — Sicherheitsrisiko.
  2. Der Benchmark nutzt eigene Prompt-Templates statt `text-prompts.js`. Ergebnisse sind nicht repräsentativ für die echte Übersetzungs-Pipeline.
  3. Eigene Scoring-Logik statt `translation-quality.js` — Wartungsaufwand, Divergenz.
- **Fix:**
  - `PUTER_TOKEN`-Konstante entfernt → liest `PUTER_KEY`/`PUTER_KEYS`/`PUTER_TOKEN` aus `core/.env` via `parseKeys()`. Fehlt der Key → Warnung + Puter-Provider übersprungen.
  - Prompt-Building: `buildBatchPrompt()` aus `text-prompts.js` mit SoS-Plugin (repräsentative Ergebnisse).
  - Placeholder-Scoring: `restorePlaceholders()` aus `extractor.js` stellt Shields vor Scoring wieder her (Bugfix: `__SHLD_0__` → `[[0]]`).
  - `max_tokens`: 2000 → 4000 (längere Prompts durch buildBatchPrompt).
- **Betroffen:** `core/scripts/quality_benchmark.js`
- **Aufwand:** 2h ✅
- **Validierung:** ✅ Syntax-Check, ✅ Code-Review (2 Issues: unused shieldMaps + Import-Pfad)

---

### P2 — Wichtig

#### [x] PROMPT-007: Sprachen-Strategie für Prompts definieren ⏱️ 1h 🟢 ✅ 2026-07-04
- **Problem:** Keine konsistente Regel, wann Prompts auf Deutsch vs. Englisch vs. Zielsprache sind:

| Datei | Prompt-Sprache |
|-------|---------------|
| `text-prompts.js` RULES (Fallback) | Englisch |
| `grammar_context_*.txt` SYSTEM_MESSAGE | Zielsprache ✅ |
| `story_generator.js` | Deutsch |
| `client-factory.js` executeStageRequest flags | Deutsch |
| `quality_benchmark.js` | Englisch |

- **Fix:** Regelwerk in `RULES.md §14` dokumentiert: Drei-Ebenen-Modell (System-Prompt=Zielsprache, Format-Anweisungen=Englisch, Plugin-Regeln=Englisch). JSON-Output-Standard mit CRITICAL-Syntax. Fallback-Kette dokumentiert. Konsistenz-Prüfliste für zukünftige Prompt-Änderungen.
- **Betroffen:** `RULES.md` (Dokumentation)
- **Aufwand:** 1h ✅

#### [x] PROMPT-008: JSON-Output-Anweisungen vereinheitlichen ⏱️ 1h 🟢 ✅ 2026-07-04
- **Problem:** Drei verschiedene Formulierungen für dieselbe Anweisung:

| Quelle | Formulierung |
|--------|-------------|
| `text-prompts.js` Fallback RULES | `"RETURN ONLY a JSON array of exactly ${count} strings. No other text."` |
| `client-factory.js` JSON-Retry | `"CRITICAL: Respond ONLY with a raw JSON array. NO markdown, NO code fences, NO explanation. Just: [\"result 1\", \"result 2\"]"` |
| `quality_benchmark.js` | `"Output ONLY a JSON array of translated strings, nothing else."` |

  Die Retry-Variante ist die beste (explizites Verbot von Markdown/Code-Fences mit Beispiel).
- **Fix:**
  - Retry-Variante als Standard übernommen: `CRITICAL: Respond ONLY with a raw JSON array of strings. NO markdown, NO code fences, NO explanation. Just: ["result 1", "result 2"]`
  - 7 Stellen in 4 Dateien vereinheitlicht: `text-prompts.js` (2× Fallback-RULES), `client-factory.js` (2× System-Prompt), `quality_benchmark.js` (2× Plugin-Rules + System-Prompt), `SongsOfSyxPlugin.js` (1× getPromptContext-Regeln).
- **Betroffen:** `core/Translation/text-prompts.js`, `core/Translation/providers/client-factory.js`, `core/scripts/quality_benchmark.js`, `core/Translation/plugins/SongsOfSyxPlugin.js`
- **Aufwand:** 1h ✅
- **Validierung:** ✅ Syntax-Check (4/4), ✅ Code-Review (keine Issues)

---

### 📊 PROMPT-KONSOLIDIERUNG Fortschritt

| ID | Task | Prio | Status |
|----|------|------|--------|
| PROMPT-002 | PROMPT_BATCH/PROOFREAD einbinden | P0 | ✅ |
| PROMPT-003 | System-Prompts vereinheitlichen | P1 | ✅ |
| PROMPT-004 | Doppelte System-Message beseitigen | P1 | ✅ |
| PROMPT-005 | executeStageRequest Mehrsprachigkeit | P1 | ✅ |
| PROMPT-006 | quality_benchmark entkoppeln | P1 | ✅ |
| PROMPT-007 | Sprachen-Strategie definieren | P2 | ✅ |
| PROMPT-008 | JSON-Anweisungen vereinheitlichen | P2 | ✅ |
| **TOTAL** | **7 Tasks** | — | **7/7 ✅** |

---

## 🟡 PHASE 2.7 — GUI-REFACTORING & AUDIT (v0.25 Post-Release) ⏱️ ~16h

> **Ziel:** Monolith-Split, Polling→SSE, String-Keys eliminieren, Komplett-Audit, Map-Routing, Redundanz-Eliminierung
> **Zeitraum:** 2026-07-04–05 | **VISION-Sync:** [VISION.md](VISION.md) — RimWorld CP-5 heute fällig, Kenshi v0.31+ (15. Juli), Workshop-Pipeline ab August
> **Nachfolge:** v0.26-Phase-4-Transition

### GUI-REFACTOR-001: gui-handlers.js Elimination ⏱️ 2h ✅ 2026-07-05
- gui-handlers.js (670 LOC) komplett gelöscht. Alle 25+ Event-Handler von `server.emit('name')` → direkte Funktionsaufrufe.
- server.js: deferred `_requestHandler` Pattern, `_onIdle` Callback statt `emit('idle')`.
- Betroffen: `core/GUI/gui-handlers.js` (gelöscht), `core/GUI/server.js`, `core/index.js`

### GUI-REFACTOR-002: Monolith-Split server-routes.js ⏱️ 3h ✅ 2026-07-05
- server-routes.js (1000+ LOC) → 3 fokussierte Module:
  - `server-routes.js` (380 LOC) — reines HTTP-Routing
  - `server-handlers.js` (350 LOC) — 26 Business-Logik-Handler als `createHandlers(ctx, server)`
  - `server-broadcasts.js` (170 LOC) — SSE-Broadcasts + Stats + Idle-Handler
- Betroffen: `core/GUI/server-routes.js`, `core/GUI/server-handlers.js` (NEU), `core/GUI/server-broadcasts.js` (NEU)

### GUI-REFACTOR-003: SSE-Polling-Migration ⏱️ 2h ✅ 2026-07-05
- 5 Frontend-Polling-Intervalle durch SSE-Broadcasts ersetzt:
  - fetchHealth(5s) → health+db_stats SSE-Events vom Backend
  - fetchPreflightStatus(30s) → preflight SSE-Event
  - loadBackups(15s) → backups SSE-Event
  - fetchRuntimeScore(120s) → runtime_score SSE-Event
  - Session-Keepalive(30s) → SSE-Keepalive mit `?session=` Auto-Touch
- DOM-Update-Logik in `_applyXDOM`-Helfer extrahiert, von SSE-Wrappern und fetch-Funktionen geteilt.
- Client-Aware-Guard: Broadcasts nur wenn `clients.size > 0`.
- Betroffen: `core/GUI/server-routes.js`, `core/GUI/server-broadcasts.js`, `core/GUI/public/modules/ui-sse.js`, `core/GUI/public/modules/ui-core.js`, `core/GUI/public/modules/ui-data.js`, `core/GUI/public/app.js`

### GUI-REFACTOR-004: Handler-Objekt → benannte Funktionen ⏱️ 1h ✅ 2026-07-05
- 26 String-Keyed Handler (`handlers['get-health']`) → benannte CamelCase-Funktionen (`handlers.handleGetHealth`)
- server-routes.js: 47 `handlers['kebab-case']`-Aufrufe → `handlers.camelCase`
- Betroffen: `core/GUI/server-handlers.js`, `core/GUI/server-routes.js`

### AUDIT-001: Komplett-Audit (2 Passes) ⏱️ 4h ✅ 2026-07-05
- **Erster Pass (6 Subagents):** 40.062 LOC in 136 Dateien analysiert. 3 Strategien: Deduplikation (~425 LOC), Komplexität (~835 LOC), Trimming (~1.010 LOC).
- **Zweiter Pass (5 Code-Searcher + Thinker):** Muster-basiert: 104+ leere Catch-Blöcke, 4× HTML-Escaping, 100× `fs.existsSync+readFileSync`, 4× manuelle Body-Parser.
- **Gesamt-Redundanz:** ~2.670-2.770 LOC (6,7%). 7.289 LOC Freeze-Kandidaten (18,2%).
- **Verdichteter Report:** `core/archive/docs/VERDICHTET_2026-07-05.md`

### AUDIT-002: Modularisierungspläne (4 Subagents) ⏱️ 2h ✅ 2026-07-05
- 4 unabhängige Agenten (nur Memory Dump als Input) konvergieren auf ~1.970 LOC Reduktion.
- Pläne: GUI (~275), Translation (~650), DB+Scripts (~475), Commit-Layer+Root (~570).
- Neue Cross-Cutting-Module: `core/utils/fs-utils.js` + `core/utils/string-utils.js`.
- Report: `core/archive/docs/MODULARISIERUNGSPLAN_2026-07-05.md`

### SYNTAX-CHECK: Projektweit ⏱️ 0.5h ✅ 2026-07-05
- 133/133 Dateien syntaxfehlerfrei (core/GUI 35, core/DB 11, core/Translation 56, core/commit-layer 11, core/scripts 20).

### GUI-REFACTOR-005: Map-basiertes Routing ⏱️ 2h ✅ 2026-07-05
- if/else-Kette (21 Sektionen, ~255 LOC) → EXACT Map (34 Einträge, O(1)) + PREFIX Array (3 Einträge)
- `parseJsonBody` Bugfix: `resolve({})` → `reject(e)` bei JSON-Parse-Fehlern (4 POST-Routen bekamen vorher nie 400)
- Helper-Factories: `getRoute()`, `getRouteSimple()`, `postRoute()`, `postRouteValidated()`
- Response-Helper: `json200()`, `json400()`, `json500()`
- Code-Review: 1 Regression gefixt (`/api/mods` Timeout 504→200)
- Betroffen: `core/GUI/server-routes.js`

### GUI-REFACTOR-006: Super-Quick-Wins ⏱️ 1h ✅ 2026-07-05
- 4 manuelle Body-Parser → `parseJsonBody().then().catch()` (~35 LOC)
- HTML-Escaping: `ui-sse.js` + `ui-data.js` + `RimWorldPlugin.js` → shared `escHtml()`/`escXml()` (~25 LOC)
- Tote Inline-Skripte gelöscht: `inline_1.js` (62 LOC) + `inline_3.js` (14 LOC)
- Code-Review: `escapeHtmlAttr` `&#39;`-Regression gefixt
- Betroffen: `core/GUI/server-routes.js`, `core/GUI/public/modules/ui-sse.js`, `core/GUI/public/modules/ui-data.js`, `core/Translation/plugins/RimWorldPlugin.js`

### GUI-REFACTOR-007: core/utils/ Fundament ⏱️ 0.5h ✅ 2026-07-05
- `core/utils/fs-utils.js`: `readFileIfExists()`, `safeJsonParse()`, `safeCall()` — ersetzt 100× existsSync+readFileSync + 104+ leere Catch-Blöcke
- `core/utils/string-utils.js`: `escHtml()`, `escXml()` (Alias), `normalizePath()` — ersetzt 4× HTML-Escaping + 10× path.relative().replace()
- Betroffen: `core/utils/fs-utils.js` (NEU), `core/utils/string-utils.js` (NEU)

### AUDIT-003: db_repair.js Merge + Canvas-Helper ⏱️ 1.5h ✅ 2026-07-05
- `db_repair.js` → `admin-db.js` gemerged: CLI `main()` integriert, `preflight.js` nutzt jetzt `createAdminDb(dbManager)` direkt
- `db_repair.js` gelöscht, Fehlermeldung in preflight.js auf neuen Pfad aktualisiert
- Canvas-Helper: `roundRect()` + `hexToRgba()` → `core/GUI/public/modules/ui-utils.js` (NEU), Duplikate aus `pipeline.js` + `minigame.js` entfernt
- `index.html`: `<script src="/public/modules/ui-utils.js" defer>` vor allen Modulen
- Code-Review: 2 Issues gefixt (stale preflight-Pfad, dead `_q1` Variable)
- Betroffen: `core/DB/admin-db.js`, `core/DB/preflight.js`, `core/GUI/public/modules/ui-utils.js` (NEU), `core/GUI/public/modules/pipeline.js`, `core/GUI/GAME/minigame.js`, `core/GUI/public/index.html`

---

## 🟢 PHASE 3 — RIMWORLD (v0.26) ⏱️ ~16h

> **Detailplan:** `core/docs/plans/PLAN_RIMWORLD.md`
> **Status:** 19/19 Tasks — ✅ KOMPLETT (Phase 1+2+3+4)

### Phase 3.1: Adapter-Hooks ⏱️ ~8h ✅ 2026-07-03
RW-1..RW-13 — scanMod, parseMetadata, formatMetadata, applyPatchModifications, Launcher-Settings, Backup-System.
Alle 13 Stubs durch Real-Implementationen ersetzt in `RimWorldPlugin.js`.

### Phase 3.2: Scanner/Parser ⏱️ ~4h ✅
RW-14..RW-16 — XML-Parser, Mod-Scanner, XML-Exporter — **KOMPLETT (2026-07-03)**
- RW-14: `registerFormat('xml')` in parser.js — regex `<tag>text</tag>` mit Backreference + Entity-Unescaping
- RW-15: `getParserFormat()`, `classifyFile()`, `isTranslatableFile()` in RimWorldPlugin
- RW-16: `serializeTranslation()` + `getFileHeader()` bereits implementiert (RW-Phase 1)
- PATCH_FILE Typ eingeführt (Patches werden NICHT übersetzt)

### Phase 3.3: Integration & Tests ⏱️ ~4h ✅ 2026-07-05
RW-17..RW-19 — Plugin-Boundary, E2E-Test, Dokumentation
- RW-17: Plugin-Boundary-Smoke — 34 Jest-Tests (Instance-Chain, Callability, Return-Types, Edge-Cases, File-Classification, Launcher-Settings, Metadata-Roundtrip)
- RW-18: E2E Parser-Pipeline — 6 Jest-Tests (Parse→Filter→Hierarchie→Translate→Serialize→Validate-Roundtrip, Patch-Filter, supportedVersions-Filter)
- RW-19: ARCHITECTURE.md §13.2 + PLAN.md aktualisiert
- Bugs gefixt: classifyFile(null) Null-Guard, parseMetadata Regex-Escaping, isTranslatableEntry Patch-Filter (xpath/match/value)

---

## 🟡 POST-V0.25 FOLGEARBEITEN (in Bearbeitung)

> **Status:** v0.26-Phase-4-Transition ohne Versions-Bump. Diese Arbeit ist im `git log` sichtbar, aber NICHT im v0.25-Subtotal oben eingerechnet. SSOT für Versions-Pin: [ROADMAP.md](ROADMAP.md) (kein Bump vorgesehen — v0.26 bleibt „entfernt").
> **Zweck:** Sichtbarkeit der transitiven Arbeit herstellen — jetzt offiziell als v0.26.0-Release inkrement konsolidiert (composite c233–c272). Die Folge-Arbeit (RimWorld Phase 4) wurde zusammen mit Phase 2.7 GUI-Refactoring und den Audit-Wellen in v0.26.0 produziert; nur die Meta-Doku war verspätet.

| ID | Beschreibung | Commit-Hash | LOC | Status |
|----|--------------|-------------|-----|--------|
| RW-DEPTH | Hierarchischer XML-Walker (`parser.js`) mit `parentPath / parentTagChain / defType` je Leaf-Entry | `202cd8e` | ~+73 / -25 | ✅ |
| RW-DEF-CTX | `getDefTypeContext` + `isTranslatableEntry` Hooks (GamePlugin-Defaults + SoS-L2b-Stubs + Tests) | `202cd8e` | ~+200 | ✅ |
| RW-PLUG-OVR | RimWorldPlugin Per-DefType-Hints (ThingDef/BackstoryDef/PawnKindDef/IncidentDef/TraitDef/HediffDef/JobDef/ResearchProjectDef) + Struktur-Filter (`defName`, `MarketValue`, `PatchOperation*`, `<li>` in `<supportedVersions>`) + Per-Tag-Balance in `validateFileSyntax` | `202cd8e` | ~+340 | ✅ |
| RW-PLUG-INDEX | `core/Translation/plugins/INDEX.md` SongsOfSyxPlugin-Section auf 38 reale Methoden vollständig synchronisiert (10 neue Rows + 1 Phantom-Removed + Line-Numbers-Refresh) | `dd5f221` | Doc-only | ✅ |
| RW-CTX-SPL | `buildContextPacket._plugin` Splice in `context-packets.js` + `index.js`-Setter + 8 Jest-Tests | `d2ce390` | +19 / -5 | ✅ |
| **TOTAL** | **5 Post-Release-Commits (alle seit v0.25-Release)** | **~+1028 / -38** | **5/5 ✅** |

> **Hinweis zur Versions-Benennung:** Commit-Subjects trugen Prefix `v0.26 Phase 4` (composite-System auto-generated). Mit Release v0.26.0 (2026-07-05) ist die Policy „v0.25 als einziger Release-Tag" abgelöst — ab jetzt veröffentlicht SyxBridge iterativ mit v0.26.x → v0.30.0. Der nächste Versions-Bump (v0.27) folgt dem Standard-Bump-Pfad: ROADMAP.md Update → CHANGELOG-Sektion → `npm run sync 0.27.0` → `git tag v0.27.0`.

> **Bekannte Limitation:** `parser.parse(content, {adapter})` ist über `file-ops.js:43` bereits verdrahtet; in End-to-End-Smoke gegen reale RimWorld-Workshop-Mods fehlt eine Verifikations-Runde. Folge-Task: echte V70/V71-RimWorld-Mods scannen + Logging der defName/MarketValue/PatchOperation*-Maskierung bestätigen.

---

## ✅ DONE-INDEX

> Erledigte Tasks. Keine Maßnahmen nötig.

### GUI-Refactoring (2026-07-05)
| ID | Beschreibung | Erledigt |
|----|--------------|---------|
| GUI-REFACTOR-001 | gui-handlers.js (670 LOC) eliminiert — 25 Handler direkt statt server.emit() | 2026-07-05 |
| GUI-REFACTOR-002 | Monolith-Split: server-routes.js→3 Module (routes/handlers/broadcasts) | 2026-07-05 |
| GUI-REFACTOR-003 | SSE-Migration: 5 Polling-Intervalle→SSE-Push (health/db_stats/preflight/backups/runtime_score) | 2026-07-05 |
| GUI-REFACTOR-004 | Handler-Objekt: 26 String-Keys→benannte Funktionen (handleGetHealth etc.) | 2026-07-05 |
| AUDIT-001 | Komplett-Audit 2 Pässe (11 Agents): ~2.700 LOC Redundanz + 7.289 LOC Freeze-Kandidaten | 2026-07-05 |
| AUDIT-002 | 4 Modularisierungspläne (~1.970 LOC Reduktion, cross-cutting utils/) | 2026-07-05 |
| SYNTAX-133 | 133/133 Dateien projektweit syntaxfehlerfrei | 2026-07-05 |

### Quick-Wins + Map-Routing + Utils (2026-07-05)
| ID | Beschreibung | Erledigt |
|----|--------------|---------|
| GUI-REFACTOR-005 | Map-basiertes Routing: if/else-Kette→EXACT Map O(1) + PREFIX Array (34 Routen, parseJsonBody fix) | 2026-07-05 |
| GUI-REFACTOR-006 | Super-Quick-Wins: 4 Body-Parser→parseJsonBody, HTML-Escaping→escHtml(), inline_1/3 gelöscht | 2026-07-05 |
| GUI-REFACTOR-007 | core/utils/ Fundament: fs-utils.js (readFileIfExists/safeJsonParse/safeCall) + string-utils.js (escHtml/escXml/normalizePath) | 2026-07-05 |
| AUDIT-003 | db_repair.js→admin-db.js Merge + Canvas-Helper (roundRect/hexToRgba)→ui-utils.js | 2026-07-05 |

### Frühere Tasks
| ID | Beschreibung | Erledigt |
|----|--------------|---------|
| S-001–S-012 | Modularisierung (safeRecord, vendor-utils, config-*, translation-*, text-prompts, diagnostics, backup-utils) | 2026-06-23–29 |
| R-001..R-EXPORT | Refactorings (maskKey, countMatches, validateFileSyntax, shieldPlaceholders, __OVERWRITE) | 2026-06-23 |
| C-001, C-002 | Consolidation (export_stage2, DEFAULT_GAME) | 2026-06-23 |
| M-REFACTOR | withTransaction, parseJsonBody, _testOpenAiChat | 2026-06-25 |
| SEC-AUDIT | npm audit 5→0, ESLint 4→0 | 2026-06-25 |
| REPO-CLEAN + COMMIT-LAYER | Dev-Daten, author_system.js, SSoT CHANGELOG | 2026-06-25 |
| PROPER-NOUN + GUI-HARDCODE | Denylist Pluginisierung, 'Songs of Syx' dynamisch | 2026-06-29 |
| P6-GUI | GUI_REWORK: 13/13 Items | 2026-07-02 |
| I18N-MOD + PROMPT-LANG | Lang-Strings + 14 grammar_context | 2026-07-02 |
| GS-1..GS-6 | Global-Score-Tooling | 2026-06-23 |
| CL-RNG | Commit-Layer RNG | 2026-06-23 |
| FCM-REMOVAL | FCM komplett entfernt (22 Dateien) | 2026-07-02 |
| COMMIT-LAYER-FIX | Geschweifte Klammern + Doku-im-Code-Commit | 2026-07-02 |
| BT-2 | BU-019, BU-026, BU-030 (Shared-State, Jest, Scripts) | 2026-07-02 |
| P8-3 | DB-Indizes | 2026-07-02 |
| P4 | SOS config → Plugin | 2026-07-02 |
| PERF-1 | cleanupLegacyFolders parallelisiert (Promise.allSettled) | 2026-07-02 |
| PERF-2 | saveStressTestResult Batching (kein Fire-and-Forget mehr) | 2026-07-02 |
| PERF-3 | Argos Warm-Server Pattern (Persistenter Python-Worker) | 2026-07-02 |
| PLAYER2-REMOVAL | Player2-Provider vollstaendig entfernt (16 Dateien, ~130 Refs) | 2026-07-02 |
| PREFLIGHT-FIX | PREFLIGHT kritische Issues 440→0 (Post-LLM Auto-Flag, kulturelle Suffixe, DB Repair) | 2026-07-02 |
| INFO-BLOCK-EXTRACT | Selektive INFO-Block-Extraktion: DESC_LONG, PROS, CONS jetzt uebersetzbar | 2026-07-02 |
| LIVE1-FIX | LIVE-1 Dry Run Fix: dotenv-Laden + PLAYER2-Bereinigung, 21/21 PASS | 2026-07-02 |
| DISPATCH-ROUTING | DB-Score + Verfügbarkeit statt hardcoded Provider (audit/polish) | 2026-07-02 |
| UPTIME-TRACKING | availability_pct, last_success_at, last_failure_at | 2026-07-02 |
| DEEP-POLISH-GUARD | Schwelle >100 statt >0 | 2026-07-02 |
| GUI-AVAILABILITY | Provider-Stats ↑XX% in ui-core.js | 2026-07-02 |
| BU-025 | Vendor-Sync bidirektional, Manifest, npm vendor:* | 2026-07-02 |
| P8-6 | WAL-Checkpointing checkpointWal() | 2026-07-02 |
| P8-7 | DB-Stats GUI /api/db/stats | 2026-07-02 |
| P8-8 | processed_files Cascade Schema v10 | 2026-07-02 |
| START-JS | Cross-Platform-Launcher start.js + start.bat Wrapper | 2026-07-02 |
| DOKU-MODULAR | AGENTS-Monolith in 6 Root-Dateien zerlegt (RULES/WORKFLOWS/ARCHITECTURE/ROUTING/INDEX/Pointer) | 2026-07-02 |
| DOKU-CLEANUP | Archive-Cleanup: PLOT_LORE nach commit-layer, 3 Redirect-Stubs, KNOWN_BUGS entruempelt, LOC korrigiert | 2026-07-02 |
| JEST-MATCH | jest.config.js testMatch von 1/14 auf 14/14 Testdateien erweitert | 2026-07-02 |
| CI-1 | GitHub Actions Workflow (ci.yml: lint + test on push/PR) | 2026-07-02 |
| CI-5 | Git-Tracking Aufräumen (.gitignore audit + cleanup) | 2026-07-02 |
| GUI-VISUAL-POLISH | GUI Visual Polish (Highlights, Status-Persistenz, Kontrast) | 2026-07-02 |
| OPT-3 | 429-Cascade-Detection (router.js Circuit-Breaker) | 2026-07-03 |
| OPT-4 | Runtime-Log-Level via Config (logger.js dynamische Filterung) | 2026-07-03 |
| OPT-5 | GateCounter-Trends + Auto-Eskalation (gate-counter.js Trend-Berechnung) | 2026-07-03 |
| RW-ADAPTER | RimWorld Adapter-Hooks 13/13 implementiert (RimWorldPlugin.js) | 2026-07-03 |
| CI-SPLIT | ci.yml in 4 separate Steps aufgeteilt (static/unit/smoke/e2e) | 2026-07-03 |
| DOM-FIX | check_syntax.js DOM-Contract: runtime-score-floating → insight-runtime-score | 2026-07-03 |
| STORY-FIX | story_generator.js: LLM-Stub → generateNarrativeStory (14 Narratoren) | 2026-07-03 |
| PLOTCHAIN-FREEZE | freeze_plotchain.js: Auto-Archivierung bei >25 Nodes | 2026-07-03 |
| CI-2 | Jest-Migration: parser.test.js (42), validator.test.js (26), translation-runtime.test.js (7) | 2026-07-03 |
| CI-6 | SECURITY.md + API_REFERENCE.md (30 Endpunkte) | 2026-07-03 |
| CI-7 | ci.yml Matrix: 3 OS × 3 Node = 9 Jobs | 2026-07-03 |
| OPT-1-ANALYSE | Async-DB-Worker: Hybrider Ansatz analysiert + geplant (Blocker dokumentiert) | 2026-07-03 |
| RW-14 | XML-Parser in parser.js (registerFormat 'xml', Regex + Entity-Unescaping) | 2026-07-03 |
| RW-15 | RimWorldPlugin: getParserFormat + classifyFile + isTranslatableFile | 2026-07-03 |
| RW-16 | XML-Exporter (serializeTranslation + getFileHeader bereits in RW-Phase 1) | 2026-07-03 |
| I18N-FIX | 19 Cross-Language-Contamination-Fixes in 8 Sprachdateien (fr/de/pl/ko/zh/en/es/nl) | 2026-07-03 |
| I18N-SMOKE | Unified i18n Smoke-Test: 58 Checks in 3 Phasen (Syntax+Completeness+Tokens) | 2026-07-03 |
| I18N-CI | i18n-Smoke-Test in CI-Pipeline (9 Plattform-Kombinationen) | 2026-07-03 |
| GUI-MOD-LOADER | Mod Loader Lite + Game Selector + REST-Endpoints | 2026-07-03 |
| GUI-001 | GUI Visual Improvements (Gradienten, Design-Tokens, Kontrast) | 2026-07-03 |
| GUI-002 | Minigame Flow Fix (Start/End-Screen, Score, Practice) | 2026-07-03 |
| GUI-004 | Custom Prompter (200 Chars, Config-Persistenz) | 2026-07-03 |
| OLLAMA-CLOUD | Ollama Cloud Toggle (UI, Persistenz, i18n 15 Sprachen) | 2026-07-03 |
| PUTER-GUI | Puter API Key Support in GUI (Key-Modal, Onboarding) | 2026-07-03 |
| PROMPT-001 | LLM Prompt Optimization (Duplikat-Bug, metaSuffix, striktere Rules, ~50% Token-Einsparung) | 2026-07-03 |

---

## 📊 Fortschritt

| Phase | Tasks | Erledigt | Offen | Status |
|-------|-------|----------|-------|--------|
| DB-HÄRTUNG (P0–P2) | 8 | 8 | 0 | 🟢 v0.25 |
| SOS-POLISH | 4 | 4 | 0 | 🟢 v0.25 |
| RIMWORLD | 19 | 19 | 0 | 🟢 KOMPLETT — Phase 1+2+3+4 ✅ |
| GUI-POLISH | 5 | 5 | 0 | 🟢 v0.25 |
| GUI-REFACTORING (Phase 2.7) | 11 | 11 | 0 | 🟢 11/11 (100%) — inkl. Audit-001..003, Map-Routing, Quick-Wins, Utils |
| PERFORMANCE (OPT-1–5) | 5 | 4 | 1 | 🔵 OPT-1 analysiert, Implementation Q3/Q4 |
| CODE-QUALITÄT (CI-1–CI-7) | 7 | 6 | 1 | 🟢 CI-3 ✅, CI-4 (Security Hardening) offen |
| PROMPT-ENGINEERING | 1 | 1 | 0 | 🟢 v0.25 |
| PROMPT-KONSOLIDIERUNG | 7 | 7 | 0 | 🟢 7/7 (100%) |
| REPO-HYGIENE (v0.25.1) | 6 | 6 | 0 | 🟢 DONE — stale bugs ✅, syntax scan ✅, dead exports ✅, README ✅, SSOT-Validator ✅, CI-Workflow ✅ |
| MINIGAME-ENHANCEMENT | 5 | 0 | 5 | ⚪ v0.27 — MP3-Sync, Patterns, Combo, Feedback, Logs |
| USER-FEATURE-PLAN | 4 | 0 | 4 | ⚪ Phase 5 (post-v0.30) — F1/F2/F3/F4 handshake 2026-07-06 |
| **TOTAL** | **73** | **67** | **6** | **~92%** |

---

## 🔭 VISION-SYNC — Nächste Meilensteine (aus VISION.md)

> **Regel:** VISION.md = Langzeit-Horizont (Datum-Ranges, Owner, DoD). PLAN.md = aktive Phasen.
> **Sync-Datum:** 2026-07-05 | **Nächster Checkpoint:** v0.25.1 Repo-Hygiene, dann RimWorld RW-17..19, dann v0.30

| VISION-Milestone | Deadline | PLAN-Phase | Status |
|:---|:---|:---|:---|
| **v0.25.1 Repo-Hygiene** | ✅ 2026-07-05 | Repo-Hygiene | 🟢 6 Sofort-Maßnahmen in v0.26.0 Release inkludiert (stale bug, syntax scan, dead export, README, SSOT-Validator, CI-Workflow) |
| **RimWorld E2E** | v0.26 | Phase 3.3+4 | 🟢 KOMPLETT — 19/19 Tasks erledigt (Phase 1+2+3+4), Plus Post-Phase-4 Hierarchie-Walker + DefType-Hints. Smoke→Jest-Migration teilweise umgesetzt (utils + routes abgedeckt). |
| **Minigame v2** | v0.27 | Minigame-Enhancement | ⚪ MP3-Beat-Sync, diverse Patterns, Combo-Multiplier, One-Click-Feedback (~10h) |
| **Audio-Engine Polish** | v0.28 | Audio-Paket | ⚪ MP3-Verifikation, BPM-Konstanten, Fallbacks (~4h) |
| **Doku-Sync** | v0.29 | Repo-Hygiene-2 | ⚪ CHANGELOG bereinigen, Archive entrümpeln (~4h) |
| **v0.30 Polish-Pass** | v0.30 | Final-Pass | ⚪ Everything-works, GitHub-Ready, Screenshots aktuell (~4h) |
| **Kenshi v0.31+** | After v0.30 | Noch keine Phase | ⚪ Plugin-Design + Format-Hooks (Lua/JSON-Hybrid) |
| **Stardew Valley v0.32+** | After v0.30 | Noch keine Phase | ⚪ JSON-Fokus, geringere Komplexität |
| **Workshop-Pipeline** | After v0.30 | Noch keine Phase | ⚪ 4 Phasen: Builder→Validation→Metadata→One-Click-Publish |

> **Regel ab v0.25.1:** Kein neues Spiel (Kenshi, SDV) wird implementiert bevor v0.30 DONE ist. Alles was existiert muss fertig, poliert und erweiterbar sein.

---

## 📚 Archiv-Referenz

| Datei | Status |
|-------|--------|
| `GUI_REWORK.md` | ✅ → `core/archive/docs/` |
| `PLAN_GLOBAL_SCORE.md` | ✅ → `core/archive/docs/plans/` |
| `PLAN_COMMIT_LAYER_RNG.md` | ✅ → `core/archive/docs/plans/` |
| `PLAN_MASTER_2026-06-20.md` | ✅ → `core/archive/docs/FREEZE/` |
| `PLAN_DB_PERSISTENCE.md` | → P8 konsolidiert, Source gelöscht |

---

## 📖 Sub-Pläne (nur aktive)

> **Konsolidierung 2026-07-03:** 9 stale Pläne (BYPASS_REMOVAL, DEAD_FLAGS, FEATURE_GAPS, LATENT_RISKS, PLAN_AUDIT, PRIORISIERUNG, RUNTIME_PROBABILITY, STABILISIERUNG, BUG_TRIAGE) aus `core/archive/docs/plans/` zu **Master-Snapshot** konsolidiert inkl. Action-Item-Aggregation + Cross-Reference-Map → `core/archive/docs/plans/2026-07-03/INDEX.md`. `PLAN_RIMWORLD.md` aus dem Archiv heraus nach `core/docs/plans/PLAN_RIMWORLD.md` bewegt (Archive = niemals Quelle aktiver Tasks gem. RULES.md §4).

| Plan | Offen | Status | Pfad |
|------|-------|--------|------|
| `PLAN_RIMWORLD.md` | 19 | 🟡 Phase 3 | `core/docs/plans/PLAN_RIMWORLD.md` |
| 9 stale Pläne | ~49 | 🔵 Backlog (konsolidiert 2026-07-03) | `core/archive/docs/plans/2026-07-03/INDEX.md` |

> **MAX-EFFORT-Entscheidung:** P9 (Hardening, ~25h) und P10 (Runtime, ~15h) sind als **Backlog** markiert. Kein aktiver Aufwand — erst nach RimWorld v0.26 relevant.

---

## 🔵 PHASE 4 — CODE-QUALITÄT & INFRASTRUKTUR (Backlog) ⏱️ ~8–10 Tage

> **Ziel:** Langfristige Wartbarkeit, CI/CD-Automatisierung, Testabdeckung, Sicherheit.
> **Status:** Backlog — wird nach v0.25 (GUI-Polish) abgearbeitet, blockiert nichts.
> **Maximal-Einsatz:** Alle 8 Items sind geplant, priorisiert nach ROI.

### P1 — Höchster ROI

#### [x] CI-1: GitHub Actions Workflow ⏱️ 30min 🔵 ✅ 2026-07-02
- **Problem:** Keine automatisierte CI. Tests laufen nur manuell.
- **Fix:** `.github/workflows/ci.yml` — `npm run lint` + `npm run test` auf push/PR.
- **Betroffen:** `.github/workflows/ci.yml`
- **Status:** ✅ i18n bereits erledigt (P6-GUI + I18N-MOD). CI Workflow implementiert.

#### [x] CI-2: Unit-Tests → Jest Migration ⏱️ ~1 Tag 🔵 ✅ 2026-07-03
- **Problem:** Router, Parser, Export haben nur Smoke-Tests mit manuellen pass/fail-Zählern, nicht `describe/it/expect`.
- **Fix:** 3 neue Jest-Testdateien: `parser.test.js` (42 Tests), `validator.test.js` (26 Tests), `translation-runtime.test.js` (7 Tests, DRY-refactored). Alte Smoke-Files bleiben für manuellen Aufruf. `jest.config.js`: `*smoke*` aus testMatch entfernt (process.exit crasht Jest-Worker).
- **Betroffen:** `core/tests/parser.test.js`, `core/tests/validator.test.js`, `core/tests/translation-runtime.test.js`, `core/jest.config.js`
- **Code-Review:** 8 Issues identifiziert, 3 kritische gefixt (Duplikation, Cleanup, Test-Name)

### P2 — Hoher ROI

#### [x] CI-3: Modulares Refactoring — index.js ⏱️ ~1 Tag 🔵 ✅ 2026-07-04
- **Problem:** `core/index.js` ist 657 Zeilen und vermischt CONFIG-Construction, Sync-Logik, CLI-Menu und GUI-Setup.
- **Analyse (2026-07-03):** Section-Mapping durchgeführt. S-010 hat bereits 3 Module extrahiert (startup-wizard, file-ops, reset-ops). Rest: CONFIG (~180 LOC), synchronize+managePatches (~120 LOC), main() (~180 LOC).
- **Fix — 2 Extraktionen:**
  - `config-builder.js` (~180 LOC): buildConfig(), applyEnvToConfig(), persistConfig(), getGrammarContext(), getModelForProvider(), getGeminiModelName(), extractErrorMessage(), Provider-Inheritance, Ollama-Cloud-Resolution
  - `sync-controller.js` (~120 LOC): createSyncController(deps) → { synchronize, managePatches }. RECOVERY-Logik, PREFLIGHT-Check, WAL-Checkpoint.
- **Ergebnis:** index.js → ~200 LOC (Imports, Global State, DB-Wiring, main() als Orchestrator). **-70% Reduktion.**
- **Betroffen:** `core/index.js`, `core/Translation/config-builder.js`, `core/Translation/sync-controller.js`
- **Status:** ✅ **Vollständig done.** Commit c229j16n4a4p5 (2026-07-04 02:40:24 „CI-3 sync-controller.js extrahiert“) bestätigt die Extraktion beider Module.

#### [ ] CI-4: Security Hardening ⏱️ ~1 Tag 🔵
- **Problem:** Kein `SECURITY.md`, keine CSP-Header, GUI-Server ohne Auth.
- **Fix:** `SECURITY.md` (Reporting-Policy). CSP-Header in `server.js`. Optionales Token-Gate für GUI bei externer Exposition.
- **Betroffen:** `SECURITY.md` (NEU), `core/GUI/server.js`
- **Status:** npm audit 5→0 bereits erledigt (SEC-AUDIT, 2026-06-25) ✅
- **Langzeit-Perspektive:** → [VISION.md](VISION.md) (Platform-Voraussetzung für Public Exhibition)

### P3 — Wichtig

#### [x] CI-5: Git-Tracking Aufräumen ⏱️ 0.5 Tag 🔵 ✅ 2026-07-02
- **Problem:** `core/archive/` hat ~50+ Doku-Dateien, potentiell stale. Prüfen ob `.jsonl`, `test_mods/`, Backup-Artefakte korrekt gitignored sind.
- **Fix:** Audit + .gitignore-Erweiterung bei Bedarf.
- **Betroffen:** `.gitignore`, `core/archive/`
- **Status:** ✅ DB-FRESH-RESET + .gitignore-Cleanup erledigt (2026-06-24). Archive audit abgeschlossen.

#### [x] CI-6: Dokumentation — SECURITY.md + API-Doku ⏱️ ~1 Tag 🔵 ✅ 2026-07-03
- **Problem:** Keine SECURITY.md, keine API-Endpoint-Referenz.
- **Fix:** SECURITY.md mit Reporting-Policy (48h Ack / 14d Fix), Cross-Platform Empfehlungen. API-Doku für alle 30 REST-Endpunkte in `server-routes.js` (13 Kategorien).
- **Betroffen:** `SECURITY.md` (NEU), `core/archive/docs/API_REFERENCE.md` (NEU)
- **Code-Review:** Placeholder-Email vermerkt, chmod→Cross-platform, npm audit Datum

### P4 — Nice-to-have

#### [x] CI-7: Cross-Platform CI Validation ⏱️ 0.5 Tag 🔵 ✅ 2026-07-03
- **Problem:** better-sqlite3 prebuilt binaries nur lokal getestet.
- **Fix:** Matrix-Strategie: 3 OS (ubuntu, windows, macos) × 3 Node (18, 20, 22) = 9 CI-Jobs. `fail-fast: false`. Smoke/E2E nur auf Ubuntu (brauchen argos/Python).
- **Betroffen:** `.github/workflows/ci.yml`
- **Code-Review:** Smoke/E2E Guard `if: matrix.os == 'ubuntu-latest'`

### ✅ Bereits erledigt
|i18n (14 Sprachen) ✅ | npm audit 5→0 ✅ | DB-FRESH-RESET ✅ | logger.js ✅ | LICENSE ✅ | Jest 30.4.2 ✅ | P8-3 Indizes ✅ | P8-4 Retry ✅ | PERF-3b Argos -u ✅ |

---

## 🟣 PHASE 5 — USER-FEATURE-PLAN (geplant, GATE: post-v0.30) ⏱️ ~14h

> **Handshake 2026-07-06:** User + AI-Orchestrator fixieren hiermit verbindlich die Implementierungs-Reihenfolge für 4 explizit angefragte Features. GATE: Keines wird vor v0.30-Polish-Pass angefasst (Regel: kein neues Feature vor v0.30 DONE). Jedes Feature beantwortet WHY/WHAT/USEFUL gem. ZIELSTAND §3.

> **Implementierungs-Reihenfolge (verbindlich):** F2 → F4 → F1 → F3. Begründung: F2 ist kleinster Aufwand + P0 UX-Win (sofort spürbar), F4 ist reines Frontend, F1 hat Backend-Vorarbeit, F3 hat höchstes Risk (Versions-Drift, Brick-Potential) und kommt zuletzt mit staged-rollout.

---

### [ ] F2 — .env-Persistenz Bug-Fix ⏱️ 1.5h 🔴 P0 ⚪

- **WHY:** User berichtet "meine Keys setze ich immer zurück" — Provider-Wechsel scheint Config mit leeren Strings zu überschreiben. Schwere UX-Reibung bei jedem Settings-Klick.
- **WAS FEHLT:** Investigate wo `persistConfigToEnv(config)` mit leerem String aufgerufen wird. Fix: `PERSISTED_KEYS`-Set in `config-persist.js:21` erweitern um "filter-empty-strings"— leere Strings werden NICHT in `.env` geschrieben, vorhandene `.env`-Keys bleiben unangetastet.
- **NÜTZLICH:** User behält API-Keys über Updates, Provider-Wechsel und Session-Restarts hinweg.
- **Betroffen:** `core/Translation/config/config-persist.js`, `core/tests/env-protection-smoke.js`
- **Tests:** 1 neuer Jest-Test "partial-config-merge-preserves-existing-env-keys": Setzt 3 Keys in `.env.backup`, ruft `persistConfigToEnv({KEY1:'val',KEY2:'',KEY3:undefined})`, erwartet Alle-3-erhalten.
- **Risk:** 🟢 Niedrig. Smoke-Test deckt Regression.

---

### [ ] F4 — 1-Klick Email-Export (Inline-Body-Lösung) ⏱️ 2.5h 🟢 P2 ⚪

- **User-Entscheidung:** "Inline: Logs in Body" (kein Zip). Grund: RFC 6068 `mailto:`-URIs unterstützen KEINE Attachments — User-Click auf `mailto:` öffnet Browser-Mail-Client mit Body, aber kann kein Zip mitsenden. Inline ist die einzige kettenreine Lösung ohne externe Share-Services oder SMTP-Credentials.
- **WHY:** User will Run-Reports (Highscores + Logs + SOLL/IST-Vergleich) per Email teilen/archivieren ohne App-Screenshots.
- **WAS FEHLT:**
  - (a) Server: `POST /api/export/email` generiert Body-Inhalt: Markdown-formatiert mit SOLL (CONFIG.GAME/PROVIDER/MODEL aus `.env`) vs IST (tatsächlich genutzte Provider/Modelle aus `model_task_metrics` last_used_at).
  - (b) SOLL/IST-Indikator: ✅ wenn matched, ⚠️ wenn nicht. Visuell als Tabelle (pipe-format für Markdown-Email-Clients).
  - (c) Subject-Format: `SyxBridge Report — YYYY-MM-DD — <GAME> — <STATUS>` (Datums-Token wie User gefordert).
  - (d) Browser-Frontend: Button "📧 Email-Report" → `window.location.href = 'mailto:' + encodeURI(...)`. Öffnet Default-Mail-Client (Gmail-Web, Outlook-Web, Thunderbird) — Finaler Sendebutton liegt dort beim User (Privacy-by-Design).
  - (e) Inline-Logs: Body enthält Logs als Markdown-Code-Block (gekürzt auf letzte 50 Zeilen für Email-Größe-Limit).
- **NÜTZLICH:** Ein-Klick-Reporting ohne Drittanbieter, keine SMTP-Credentials, Mail-Client des Users.
- **Betroffen:** `core/GUI/server-routes.js` (Endpoint), `core/GUI/server-handlers.js` (Handler), `core/GUI/public/modules/ui-core.js` (Button), `core/Translation/report-generator.js` (NEU)
- **Tests:** 3 Jest-Tests für SOLL/IST-Vergleich, Subject-Format-Pattern, Body-Markdown-Generation (10 Zeilen Inhalt).
- **Risk:** 🟢 Niedrig. Kein externer Service, kein SMTP, mailto ist Standard-Browser-API.

---

### [ ] F1 — Provider Uplink GUI Enhancement ⏱️ 4h 🟡 P1 🔵 (Change Request: User-approved early start)

- **WHY:** Backend hat vollständige Provider-Score-Logik (`getDynamicScore()` in `provider-registry.js:76`, `model_task_metrics` Tabelle mit avg_quality/success_count/fail_count/availability_pct), aber **Frontend zeigt nichts davon**. User hat Black-Box über Provider-Qualität.
- **WAS FEHLT:**
  - (a) **Dashboard-Sektion "📡 Provider Uplink":** Kurzfassung pro Provider (Name + quality-Score-Bar + availability_pct + avg_success_rate). Backend (5 Zeilen JS via neuer `/api/providers/stats` Endpoint) ist trivial — `/api/providers/stats` aggregiert `SELECT provider, AVG(avg_quality), AVG(availability_pct), SUM(success_count)/(SUM(success_count)+SUM(fail_count)) FROM model_task_metrics GROUP BY provider`.
  - (b) **Klickbar — Detail-Modal:** Bei Klick auf Provider-Zeile: Modal mit full-stats-Tabelle (success_count, fail_count, total_calls, last_success_at, last_failure_at, success_rate, quality-trend über letzte 24h).
  - (c) **Score-Re-Audit + Optimization:** `getDynamicScore()` Algorithmus in `provider-registry.js:76` durchgehen. Heuristik-Faktoren validieren: costClass-weight (current: 30%), latency-weight (current: 20%), quality-weight (current: 50%). Tuning-Koeffizienten mit Benchmark-Output (`quality_benchmark.js`, Ground-Truth: Puter-Claude 95, Puter-Deepseek 95, Groq 85) korrelieren. Ziel: Score korreliert mit `quality_benchmark.js`-Ergebnis > 0.8.
- **NÜTZLICH:** User sieht Provider-Rankings in Echtzeit, kann manuell auf besseren Provider switchen wenn Primary ausfällt.
- **Betroffen:** `core/GUI/public/modules/ui-core.js` (neue Sektion + DOM-Updater), `core/GUI/public/modules/provider-uplink.js` (NEU), `core/GUI/public/index.html` (HTML), `core/GUI/server-routes.js` (`/api/providers/stats` Endpoint), `core/Translation/providers/provider-registry.js` (getDynamicScore Audit + ggf. Tuning)
- **Tests:** 3 Jest-Tests: SQL-Aggregation-Query liefert korrekte Zahlen aus Test-Fixture, Score-Audit-Regression (vorher-bekannte Tuningkoeffizienten dürfen sich nicht ändern absent expliziten Audit-Commit), Modal-DOM-Update.
- **Risk:** 🟢 Niedrig. Read-only UI auf existierender DB-Tabelle.

---

### [ ] F3 — Patchbare Schnittstelle + GitHub-Release-Auto-Update ⏱️ 6h 🟡 P1 ⚪

- **WHY:** User muss neue Versionen manuell Download+Entpacken+Überschreiben. Auto-Update-Popup spart Reibung.
- **WAS FEHLT (staged-rollout aus Risk-Gründen):**
  - **Phase A — Read-only-Check:** `GET https://api.github.com/repos/<owner>/<repo>/releases/latest` → `tag_name` + `body` (Markdown-Changelog) + `assets[0].browser_download_url`. Bei `tag_name !== currentVersion`: GUI zeigt passives "New version v0.X available" Banner KEIN Auto-Download.
  - **Phase B — Opt-in via Settings-Toggle:** User aktiviert Auto-Update in Settings. Banner wird zu "Update now?"-Button mit Modal-Changelog-Anzeige.
  - **Phase C — Auto-Apply (nur nach explizitem User-Accept):** Asset-Download → tar.gz-Entpacken in `core/.updates/<version>/` → dry-run Diff-Anzeige → auf Confirm: `fs.cp` neuer Source-Tree + DB-Migration wenn vorhanden + Server-restart-Prompt.
- **Sicherheits-Maßnahmen (verpflichtend vor Phase C):**
  - Patch-Signatur: SHA256-Hash in `syxbridge-patch.json` neben `tar.gz`-Asset; gepinnt gegen Repo-Public-Key (manuell editiert — nicht im Bundle).
  - Rollback: `core/.updates/<prevVersion>/` Snapshot vor Apply; `core/.updates/rollback.json` zeigt "letzter bekannter guter Stand".
  - Versions-Pin: `semver`-Compare; nur Update wenn `latest.major === current.major` (kein Auto-Upgrade zwischen Major-Versionen — Risk-Reduktion).
  - Dry-run-Diff: Vor Apply zeigt Modal Liste geänderter Files (read-only); User entscheidet per Checkbox-Liste welche Files überschrieben werden.
- **NÜTZLICH:** User bleibt ohne manuellen Aufwand auf aktueller Version; Mehrstufiger Confirm verhindert versehentliches Brick bei Auto-Update.
- **Betroffen:** `core/GUI/server-routes.js` (Endpoints), `core/GUI/server-handlers.js` (Handlers), `core/Translation/updater/version-checker.js` (NEU), `core/Translation/updater/patch-applier.js` (NEU), `core/Translation/updater/signature-verifier.js` (NEU), `core/GUI/public/index.html` (Banner + Modal), `core/GUI/public/modules/ui-settings.js` (Toggle), `package.json` (NEU: `semver`)
- **Tests:** 3 Jest-Tests: Version-Compare (semver Delta korrekt), Patch-Diff (Mock-tarball entpackt + Diff-Liste generiert), Signature-Verify (SHA256-Hash-Check gültig + ungültig).
- **Risk:** 🟡 HOCH. Versions-Drift, Inkompatibilität, Brick-Potential. Mitigation: 3-Phasen-Rollout (A→B→C) mit User-Opt-in zwischen jeder Stufe. Repository-Setup (Releases + Asset-Upload) muss parallel vorbereitet werden.

---

### 📊 PHASE 5 Statistik

| Metrik | Wert |
|---|---|
| Features | 4 |
| Gesamt-Aufwand | ~14h |
| ✅ P0 | 1 (F2) |
| 🟡 P1 | 2 (F1, F3) |
| 🟢 P2 | 1 (F4) |
| Neue Module | 3 (updater/, report-generator.js, provider-uplink.js) |
| Neue npm-Dependencies | 1 (`semver` für F3 Versions-Compare) |
| Jest-Tests (neu) | 10 (1+3+3+3) |
| Commits geplant | 4 (eines pro Feature + docs-updates) |
| Risk-Profile | F2/F4=🟢 · F1=🟢 · F3=🟡 (staged-rollout) |

### 🔐 Handshake-Protokoll (verbindlich)

1. **GATE:** Phase 5 wird NUR nach v0.30-Polish-Pass aktiviert (`ROADMAP.md` CP-5 = grün).
2. **Reihenfolge:** F2 → F4 → F1 → F3 ist fix. Abweichung nur via User-Opt-in-Change-Request.
3. **Staged-Rollout F3:** Phase A (read-only) → 2 Wochen Beobachtung → Phase B (opt-in) → 2 Wochen Beobachtung → Phase C (auto-apply).
4. **Reviewer-Pflicht:** Jedes Phase-5-Feature MUSS vor Commit die Runde `code-reviewer-minimax-m3` durchlaufen (Defense-in-Depth gegen v0.23 Drama-Recurrence).
5. **Commit-Layer:** 4 separate Commits via `author_system.js`, jeweils mit `--category=FEAT` und eigenem `[IMPULSE]`-String (per AGENTS.md §COMMIT-LAYER).
6. **PLAN.md-Update nach jedem Feature:** Status ⚪ → 🔵 (in-progress) → ✅ bei Abschluss, mit Commit-Hash in DONE-INDEX.

### 📍 Status-Sync mit anderen SSOT-Dateien

| Datei | Was muss dort aktualisiert werden | Nach |
|---|---|---|
| ROADMAP.md | CP-5.x Checkpoints für F1/F2/F3/F4 hinzufügen | Nach v0.30 |
| CHANGELOG.md | 4 Feature-Commits dokumentieren | Pro Feature |
| VISION.md | "User-Platform-Initiative" Subsection für Auto-Update-Traction | Nach F3 Phase A |
| RULES.md | Neue Regel: "Phase-5-Reihenfolge F2→F4→F1→F3 ist verbindlich" | Sofort (Doc-only) |

---


> **Regel ab sofort:** Vor JEDER Implementierung diese 3 Fragen beantworten:
> 1. **WARUM?** — Welches konkrete Problem löst das für den User?
> 2. **WAS FEHLT?** — Was braucht es damit es kein Platzhalter wirkt?
> 3. **NÜTZLICH?** — Würde ein User das merken wenn es weg wäre?

### Was v0.30 DONE bedeutet:

| Kriterium | Messung |
|-----------|---------|
| Jedes Feature beantwortet WHY/WHAT/USEFUL | Doku in PLAN.md pro Feature |
| `npx jest` = 100% PASS (inkl. Smoke-Migration) | CI grün |
| `check_syntax.js` = 100% PASS (inkl. utils/) | Keine blinden Flecken |
| `npx eslint .` = 0/0 | Code-Qualität |
| README = exakt wie IST | Kein überholter Badge, kein gelogener Claim |
| RimWorld = E2E bestätigt | RW-17..19 DONE |
| Minigame = MP3-sync + Combo + Feedback | Fühlt sich fertig an |
| GitHub = sauber, überzeugend, aktuell | Screenshots, Badges, Doku = Realität |

### Was AFTER v0.30 kommt (NICHT vorher):
- Kenshi Plugin (v0.31+)
- Stardew Valley Plugin (v0.32+)
- Workshop-Pipeline (v0.33+)
- Community-Glossare (v1.0)
- Cloud/Multi-Instance (v1.0+)

---

## 🔍 Verifikation

- [x] `node core/scripts/check_syntax.js` — **127/127 PASS** (2026-07-05)
- [x] `npx jest` — **6 Suites, 216 Tests PASS, 0 failed** (2026-07-05)
- [x] `npm run test:smoke` + `npm run test:e2e` — führen die 7 smoke-Style-Scripts separat aus (migration zu .test.js offen, dokumentiert in CHANGELOG)
- [x] `npx eslint .` — **0 errors, 0 warnings** (2026-07-04, ESLint komplett sauber)
- [x] CHANGELOG-Eintrag vorhanden (2026-07-04, finaler Public-Release auf `v0.25.0` dokumentiert)
- [x] Code-Review (>10 Zeilen, U-3) — Bunthe-Layer+Reviewer-Reihenfolge, 2 Runden

## 🟡 Bekannte Einschränkungen (Stand 2026-07-04, Post-Release)

| ID | Item | Status | Aktion |
|----|------|--------|--------|
| K-2 | 7 e2e/contract smoke-Scripts laufen NICHT in Jest (process.exit crasht Worker) | 🟡 Architektur-Gap | v0.30 Polish: Migration zu `*.test.js` mit `describe/it/expect`. Smoke-Runner via `npm run test:smoke+test:e2e` bleibt aktiv. |
| K-3 | `tests/translation-runtime.test.js` leakt Worker-Timer (`force-exit` Warning) | 🟢 Tests pass | v0.26 Polishing |
| K-5 | README-Badges "Tests 140 PASS · 0 FAIL" waren vor dem 2026-07-04 Docs-Update suggestiv falsch | 🟡 Dokumentationslücke | Erledigt: README, PLAN, ROADMAP, CHANGELOG mit echten Zahlen synchronisiert |
| K-6 | Session-Handoff 2026-07-04/05 (Konsolidierungs-Welle seit v0.25.0-Release: 9 Pushes auf origin/main) | 🟢 Baseline-Anker | Erledigt: HEAD bei v0.26.0-Release-Anker (Tag-Name folgt Bump-Konvention; `composite c272j93n4a5p18` Doku-Drift-Drilling als letzter v0.25-Arc-Commit, dann `c244–c272` Matter-Aktivität unter v0.26.0-Bump). Anker dient künftigen Sessions zur Trennung von pre/post-v0.26-Commits. Pushes seit v0.25.0: ① `247cc61` (Doku-Konsolidierung), ② `7385d0e` (Init-Junk-Cleanup), ③ `df84ae7` (Gitignore-Redundancy), ④ `810f6f9` (Plotchain-Schema-Doku), ⑤ `4626984` (AGENTS Auto-Managed-Liste), ⑥ `496f31f` (Routine-Baseline-Checker + v0.25.0-final-Vorbereitung), ⑦ `c250`–`c272` (Phase 2.7 GUI-Refactoring + RimWorld Phase 3.3 + Audit-Wellen, v0.26.0-Materialisierung). |

---

*MAX-EFFORT-Restrukturierung 2026-07-02 — P4-P10 → 3 Phasen mit klarer Priorität.*
*P9+P10 als Backlog. Doku-Arbeit in Code-Commits integriert (U-1).*
*
* **2026-07-03 Root-Cleanup-Konsolidierung:**
* - 3 Task-spezifische Reports verschoben → `core/archive/docs/reports/2026-07-03/` (DB\_AUDIT, TEMPLATE\_ENGINE, COMMIT\_LAYER\_REWORK)
* - `VISION.md` erweitert: Tool → Platform-Wachstums-Vision, alle offenen Repo-weiten Schritte
* - **Synergie:** [VISION.md](VISION.md) = Langzeit-Open-Items · [PLAN.md](PLAN.md) = aktive Phasen · [ROADMAP.md](ROADMAP.md) = Versionen/Timeline

