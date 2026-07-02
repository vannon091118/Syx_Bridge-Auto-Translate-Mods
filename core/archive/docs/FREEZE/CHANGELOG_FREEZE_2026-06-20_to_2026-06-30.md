# 📋 SyxBridge — Changelog (Frozen Entries: 2026-06-20 to 2026-06-30)

>This archive contains CHANGELOG entries predating July 2026. These entries were moved from the main CHANGELOG.md to maintain a concise recent history (~10 entries). See core/archive/docs/FREEZE/FREEZE_INDEX.md for archive organization.

### [2026-07-02] GUI-PHASE-0 — Enterprise GUI Blocker-Fixes (Live-Bugs LB-01..LB-09)
**Task-ID:** GUI-PHASE-0 | **Warum:** Phase-0-Blocker vor Layout-Umzug — tote DOM-Refs, fehlende Tokens, Status-Owner, Provider-Dedupe
**Dateien:** `core/GUI/public/modules/state.js`, `core/GUI/public/modules/ui-core.js`, `core/GUI/public/index.html`, `core/scripts/check_syntax.js`, `GUI_ENTERPRISE_CHECKLIST.md`, `CHANGELOG.md`
- `state.js`: `tickDomCache.runBtn` → `#btn-sync` (LB-01)
- `ui-core.js`: Status-Owner `#bridge-status-badge` via `setBackgroundState()`, Sync-i18n-Contract (idle=fullAutoSync/running=stopBtn), Provider-Stats Dirty-Check, Neon-Throttle (LB-02/05/06/09)
- `index.html`: `--warning` Token, Duplicate `#provider-stats-container` entfernt, stop-btn CSS, responsive/reduced-motion prep, body.state-error ohne Full-Body-Blink (LB-03/04/07/08)
- `check_syntax.js`: DOM-Contract-Smoke Phase 0.5 integriert

### [2026-07-02 12:41:17] Script-INDEX.md auf 100% Abdeckung: 4 Chains, package.js hinzugefuegt, tote Eintraege entfernt
**Narrator:** Spark | **Model:** mimo-v2.5-pro | **Composite:** `c135j15n9a4p36`
- 2 Datei(en) geändert.

### [2026-07-02 12:33:28] STALE_VERSION Warnings in db.js behoben — Kommentar-Versionen auf historical migration aktualisiert
**Narrator:** Glitch | **Model:** mimo-v2.5-pro | **Composite:** `c134j90n10a5p107`
- 5 Datei(en) geändert.

### [2026-07-02 12:29:49] STALE_VERSION Warnings in db.js behoben — Kommentar-Versionen auf historical migration aktualisiert
**Narrator:** Null | **Model:** mimo-v2.5-pro | **Composite:** `c133j7n11a5p70`
- 1 Datei(en) geändert.

### [2026-07-02 12:07:22] Doku-Konsolidierung: Phantom-CHANGELOG-Eintrag geloescht, start.js implementiert, start.bat optimiert, HANDSHAKE+PLAN synchronisiert
**Narrator:** Echo | **Model:** mimo-v2.5-pro | **Composite:** `c132j75n12a2p57`
- 8 Datei(en) geändert.

### [2026-07-02 12:03:55] Doku-Konsolidierung: Phantom-CHANGELOG-Eintrag geloescht, start.js implementiert, start.bat optimiert, HANDSHAKE+PLAN synchronisiert
**Narrator:** Squizzle | **Model:** mimo-v2.5-pro | **Composite:** `c131j93n5a4p35`
- 7 Datei(en) geändert.

### [2026-07-02 12:02:23] Doku-Konsolidierung: Phantom-CHANGELOG-Eintrag geloescht, start.js implementiert, start.bat optimiert, HANDSHAKE+PLAN synchronisiert
**Narrator:** Vannon | **Model:** mimo-v2.5-pro | **Composite:** `c130j36n4a1p89`
- 8 Datei(en) geändert.

### [2026-07-02 12:00:02] Doku-Konsolidierung: Phantom-CHANGELOG-Eintrag geloescht, start.js implementiert, start.bat optimiert, HANDSHAKE+PLAN synchronisiert
**Narrator:** Thinker | **Model:** mimo-v2.5-pro | **Composite:** `c129j94n3a4p38`
- 5 Datei(en) geändert.

### [2026-07-02 11:33:44] Commit-Layer: Große Überarbeitung, Modularisierung & Story-Generator Fix
**Narrator:** Ghost | **Model:** mimo-v2.5-pro | **Composite:** `c128j32n8a3p44`
- 36 Datei(en) geändert.

### [2026-07-02 10:10:22] Comprehensive Author System Rework: Utils Module, PLOT_LORE Integration, Quality Control
**Narrator:** Null | **Model:** mimo-v2.5-pro | **Composite:** `c115j77n11a1p56`
- 5 Datei(en) geändert.

### [2026-07-02] Commit-Layer Comprehensive Rework: Utils Modul, PLOT_LORE Integration, Quality Improvements
**Narrator:** Buffy | **Model:** mimo-v2.5-pro | **Composite:** pending
- **Neue Datei:** commit_lore/utils.js — Zentrales Modul für alle shared Funktionen (findRepoRoot, getCommitLorePaths, loadJSON, saveJSON, getShortHeadHash, getStagedFiles, getRecentCommits, getDiffStats, selectNarrator, calculateFinalAttitudes, getCounts, getPrevComposite, getPrevNarratorFromPlotchain).
- **author_system.js:** Komplette Refactorisierung mit utils-Modul, neue Option --lore, AUTOMATISCHE PLOT_LORE.md Integration (Erstellt Eintrag automatisch bei jedem Commit wenn --lore oder customBody.length >10), Plotchain Node ergänzt um recent_commits/data_changes/causal_chain_summary, Verbesserte Fehlerbehandlung, Clearere Struktur.
- **Qualitätsverbesserungen:** Eliminierung von Redundanzen (keine doppelten JSON-Leser mehr), Bessere Wartbarkeit durch zentrales utils-Modul, Automatisierte PLOT_LORE-Integration, Verbesserte Fehlerlogs.
- **Verifikation:** Syntax OK für utils.js, author_system.js, rng.js, get_sidejoke.js.
- 3 Datei(en) geändert, 1 neu erstellt.

### [2026-07-02 09:41:04] Dispatch-Routing Score+Verfuegbarkeit statt Fail-Save, Uptime-Tracking last_success_at/last_failure_at/availability_pct, Deep Polish Schwelle >100 statt >0, GUI Provider-Availability Anzeige
**Narrator:** Vannon | **Model:** mimo-v2.5-pro | **Composite:** `c114j15n4a2p22`
- 9 Datei(en) geändert.

### [2026-07-02] Dispatch-Routing + Uptime-Tracking + Deep Polish Schwelle + GUI Availability — 4 Fixes
**Narrator:** Buffy | **Model:** mimo-v2.5-pro | **Composite:** pending
- **FIX-1: Dispatch-Routing audit/polish IMMER zu openrouter.** Root Cause: `buildRoutePlan()` in router.js sortierte mit harter `isUserPriority` Bool-Variable → konfigurierter Provider ging IMMER an Position 1 egal wie schlecht der DB-Score. `runRoute()` in dispatcher.js lud DB-Metriken nur fuer Translate, nie fuer audit/polish. Fix: (a) `getMetricsSnapshot()` wird jetzt fuer ALLE Stages geladen in dispatcher.js. (b) Harte `isUserPriority` Bool durch `+50` Score-Boost ersetzt in router.js (identisch mit `pickBestFromPool()` Pattern). User-Provider bekommt starken Boost aber kann uebersteuert werden wenn DB-Score dramatisch schlechter ist.
- **FIX-2: Uptime-Tracking in model_task_metrics.** `recordModelTaskMetric()` in translation-db.js erweitert: SELECT liest jetzt `success_count`, `fail_count`. UPDATE mit CASE WHEN fuer `last_success_at`/`last_failure_at` (Code-Reviewer Bug-Fix: `undefined` ueberschrieb vorher mit NULL). `availability_pct` = Math.round((newSuccessTotal / newCount) * 100 * 10) / 10. INSERT: availability_pct = 100 bei success, 0 bei fail.
- **FIX-3: Deep Polish Schwelle korrigiert.** Guard wurde in vorheriger Session komplett entfernt (cnt > 0) statt Schwelle einzubauen. Jetzt: `shouldRun = forcePolish || runDeepPolish || pendingCount > 100`. Doppelte dbGet-Query entfernt (nur noch 1 Query vor dem Guard). Kommentar und Code stimmen jetzt ueberein.
- **FIX-4: GUI Provider-Availability-Anzeige.** `getProviderStatus()` in config-runtime.js laedt jetzt DB-Metriken via `_getMetricsSnapshot()`, berechnet `availability_pct` Durchschnitt pro Provider. `setMetricsSnapshotProvider()` injiziert die DB-Quelle in index.js. `renderProviderStats()` in ui-core.js zeigt `↑XX%` neben Provider-Name. Nur sichtbar wenn !== 100%. Farbkodierung: ≥90% gruen, ≥70% gelb, <70% rot.
- **dispatcher.js:** getMetricsSnapshot() fuer alle Stages in runRoute()
- **router.js:** isUserPriority Bool → +50 Score-Boost in buildRoutePlan()
- **translation-db.js:** recordModelTaskMetric() mit CASE WHEN, availability_pct
- **translation-phases.js:** Deep Polish Guard: forcePolish || runDeepPolish || pendingCount > 100
- **config-runtime.js:** setMetricsSnapshotProvider(), availability_pct in getProviderStatus()
- **index.js:** configRuntime.setMetricsSnapshotProvider()
- **ui-core.js:** renderProviderStats() mit availability_pct Anzeige
- **Verifikation:** Syntax 4/4 OK | Jest 13/13 ✅ | Code-Review approved ✅
- 7 Datei(en) geaendert.

### [2026-07-02 09:07:55] Provider-Status 8 Fixes: markKeyStatus Sets statt Counter, PREFLIGHT Schwelle 5->15%, Ollama Cloud-URL Maskierung, Argos Cooldown-Bypass + Multi-Pair Detection, RUN_PERMANENT_COOLDOWN 24h->5min, Deep Polish Auto-Start, Schema v9 model_task_metrics availability
**Narrator:** Ghost | **Model:** mimo-v2.5-pro | **Composite:** `c113j35n8a3p96`
- 11 Datei(en) geändert.

### [2026-07-02] Provider-Status + Argos + Deep Polish + Cooldown — 8 Fixes
**Narrator:** Buffy | **Model:** mimo-v2.5-pro | **Composite:** pending
- **BUG-1 (KRITISCH): Provider-Status falsch (GROQ "10/4 Keys", NVIDIA "0/2").** `markKeyStatus()` in config-runtime.js zaehlte pro API-Call statt pro Key-Index. Fix: `_validKeys`/`_invalidKeys` Sets zaehlen einzigartige Key-Indizes. Alle 5 `markKeyStatus`-Calls in client-factory.js uebergeben jetzt keyIndex. gui-handlers.js `check-api-key` Handler schreibt Ergebnis in `providerStats`.
- **BUG-2: PREFLIGHT DB-Repair Button nach jedem Run.** Schwelle von 5% auf 15% angehoben. Frische Eintraege (< 1h alt) werden von kritischer Zaehlung ausgenommen (normale Pipeline-Zustaende nach Sync). Blink-Tiers: 15/20/25/30%. Snapshot-Guard: nur bei >5 total Issues.
- **BUG-3: Ollama Cloud-URL zeigt Key unmaskiert.** Startup-Log in index.js und Status-Text in ui-settings.js maskieren OLLAMA_CLOUD_URL (erste 8 + letzte 4 Zeichen). Input-Feld bleibt editierbar.
- **BUG-4: Argos erkennt Deutsch nicht obwohl installiert.** `getAvailableArgosLanguages()` (5s Timeout) schlug auf Windows fehl → triggerte 30s Cooldown → `checkArgosLanguages()` (20s Timeout) gab sofort `false` zurueck OHNE zu pruefen. Fix: Cooldown-Check aus `checkArgosLanguages()` entfernt.
- **BUG-5: Argos prueft nur EN→XX statt alle Sprachpaare.** `checkArgosLanguages()` nutzt jetzt `translations_from`/`translations_to` aller installierten Languages statt nur `translate.get_translation_from_codes('en', code)`. Fallback auf EN→XX wenn neue API fehlschlaegt.
- **BUG-6: RUN_PERMANENT_COOLDOWN 24h blockiert Provider.** 24h Cooldown bei 429 deaktivierte Keys fuer den gesamten Run. Bei 2 NVIDIA-Keys = Provider tot. Fix: 24h → 5min (300000ms).
- **BUG-7: Deep Polish laeuft nie automatisch.** `deepPolishPhase()` verlangte explizites `forcePolish` oder `runDeepPolish`. 1855 pending Eintraege wurden ignoriert. Fix: Guard entfernt — Phase laeuft jetzt immer, zaehlt pending und startet automatisch.
- **BUG-8: Provider-Uptime nicht getrackt.** `model_task_metrics` erweitert um `last_success_at`, `last_failure_at`, `availability_pct`. Schema v8→v9. Migration via `addColumnIfMissing`. `getMetricsSnapshot()` liefert jetzt Availability-Daten.
- **config-runtime.js:** markKeyStatus() mit Sets statt Counter
- **client-factory.js:** keyIndex in allen markKeyStatus-Calls, RUN_PERMANENT_COOLDOWN 24h→5min
- **gui-handlers.js:** check-api-key Handler schreibt in providerStats
- **preflight.js:** Schwelle 5%→15%, freshEntries-Ausnahme, Blink-Tiers, Snapshot-Guard
- **index.js:** OLLAMA_CLOUD_URL Maskierung im Startup-Log
- **ui-settings.js:** OLLAMA_CLOUD_URL Maskierung im Status-Text
- **check_argos.js:** Cooldown-Bypass, Multi-Pair Detection, sys.argv[1] Inline-Ersetzung
- **translation-phases.js:** Deep Polish Auto-Start Guard entfernt
- **db.js:** Schema v9, model_task_metrics Availability-Spalten
- **Verifikation:** Syntax 8/8 OK | Jest 13/13 ✅ | Argos DE: INSTALLED ✅
- 9 Datei(en) geaendert.

### [2026-07-02 08:07:23] Provider-Auto-Detect: ensurePrimaryModel prueft Key vor Auto-Discovery. Ollama-Key-Modal bereinigt. Ollama-Key-Test implementiert.
**Narrator:** Devin | **Model:** mimo-v2.5-pro | **Composite:** `c112j69n6a1p56`
- 5 Datei(en) geändert.

### [2026-07-02 08:30:00] Provider-Auto-Detect, Ollama-Key-Modal bereinigt, Ollama-Key-Test implementiert. 3 Routing/UI-Bugs gefixt.
**Narrator:** Buffy | **Model:** mimo-v2.5-pro | **Composite:** pending
- 4 Datei(en) geändert.

### [2026-07-02] Provider-Auto-Detect + Ollama-Key-Modal + Ollama-Key-Test — 3 Bugs gefixt
**Narrator:** Buffy | **Model:** mimo-v2.5-pro | **Composite:** pending
- **BUG-1 (KRITISCH): Run ohne OpenRouter spuckte nur Errors.** `ensurePrimaryModel()` in config-runtime.js: Default `PRIMARY_PROVIDER='openrouter'` fuehrte dazu dass fetchOpenRouterModels() ueber oeffentliche API Modelle fand, `EFFECTIVE_PRIMARY_MODEL='openrouter/free'` setzte und early-returned. Zur Laufzeit: `hasAccess('openrouter')` = false (kein Key) → alle 3 Rollen (translate/audit/polish) scheiterten mit kaskadierenden Errors. Fix: Access-Check VOR Auto-Discovery. Kein Key → direkt auf Fallback-Chain umschalten (nvidia→groq→gemini→openai→openrouter→ollama).
- **BUG-2: Ollama Keys 2x eintragbar.** Ollama war im Key-Modal UND im Settings-Panel (Cloud-URL). Fix: Ollama-Sektion aus Key-Modal entfernt (Cloud-URL bleibt im Settings). TEST-Button zu neu hinzugefügten Key-Zeilen ergänzt (addKeyRow hatte keinen).
- **BUG-3: Ollama-Key-Test fehlte.** `checkCloudKey()` und `testApiKey()` hatten keinen 'ollama'-Fall → TEST-Button gab "Unbekannter Provider" zurueck. Fix: Ollama-Fall in beide Methoden + GUI-Handler (check-api-key → checkLocalProvider für ollama).
- **config-runtime.js:** ensurePrimaryModel() Access-Guard, checkCloudKey() ollama-Fall, testApiKey() ollama-Fall
- **ui-data.js:** Ollama aus Key-Modal entfernt, addKeyRow() TEST-Button, OLLAMA_KEYS nicht mehr aus Modal ueberschrieben
- **gui-handlers.js:** check-api-key handler routet ollama auf checkLocalProvider()
- **Verifikation:** Syntax 3/3 OK | Code-Review approved ✅
- 4 Datei(en) geaendert.

### [2026-07-02 07:01:08] Doku-Audit 9 BROKEN 1 RISK: AGENTS Plugin-Schicht 16 auf 18, GUI-Server 667 auf 187 plus 403, Plugin-Boundary 84 auf 92, MASTER_DOC korrigiert, FCM bereinigt, writing_rules body_text_format Prosa-Regel hinzugefuegt, Root Archive sync. Syntax OK.
**Narrator:** Vannon | **Model:** mimo-v2.5-pro | **Composite:** `c111j79n4a5p56`
- 7 Datei(en) geändert.

### [2026-07-02 06:47:46] Nachtraegliche Code-Fixes: translation-db const zu let, db_snapshot CLI-Nesting, eslint Jest Globals, check_consistency SHA256, smoke-test dbGet entfernt. Syntax OK.
**Narrator:** Null | **Model:** mimo-v2.5-pro | **Composite:** `c110j30n11a4p39`
- 5 Datei(en) geändert.

### [2026-07-02 06:42:04] DOKU-Sync: Provider-Zahl 10 auf 9, KNOWN_BUGS BU-026 BU-030 behoben, DONE-Index erweitert
**Narrator:** Basher | **Model:** mimo-v2.5-pro | **Composite:** `c109j25n2a2p13`
- 6 Datei(en) geändert.

### [2026-07-02 06:33:50] PREFLIGHT-Fixes: 440 kritische Issues auf 0 reduziert (Post-LLM Auto-Flag, kulturelle Suffixe, DB Repair)
**Narrator:** Sage | **Model:** mimo-v2.5-pro | **Composite:** `c108j10n14a2p15`
- 5 Datei(en) geändert.

### [2026-07-02 06:30:42] Selektive INFO-Block-Extraktion: DESC_LONG PROS CONS jetzt uebersetzbar, isProperNoun Denylist erweitert
**Narrator:** Devin | **Model:** mimo-v2.5-pro | **Composite:** `c107j12n6a4p92`
- 4 Datei(en) geändert.

### [2026-07-02] DOKU-Sync: Provider-Zahl 10→9 (Player2+FCM), KNOWN_BUGS BU-026/BU-030 behoben, DONE-Index erweitert, providers/INDEX.md bereinigt
**Narrator:** TBD | **Model:** mimo-v2.5-pro | **Composite:** pending
- ROADMAP.md: Provider-Zahl 10*→9 in allen Versionen v0.25+ nach Player2-Removal
- PLAN.md: DONE-Index erweitert um PLAYER2-REMOVAL, PREFLIGHT-FIX, INFO-BLOCK-EXTRACT, LIVE1-FIX
- KNOWN_BUGS_REPORT.md: BU-026 (Jest) und BU-030 (Scripts) als BEHOBEN markiert, aktive Bugs 4→2
- providers/INDEX.md: FCM/Player2-Referenzen bereinigt, 9 Provider dokumentiert
- 4 Datei(en) geaendert.

### [2026-07-02] PREFLIGHT-Fixes: 440 kritische Issues auf 0 reduziert (Post-LLM Auto-Flag, kulturelle Suffixe, DB Repair)
**Narrator:** TBD | **Model:** mimo-v2.5-pro | **Composite:** pending
- translation-db.js: Post-LLM Auto-Flag in saveTranslation() — src=tgt mit QS>=70 wird automatisch als native_proper_noun markiert. Verhindert neue UNFLAGGED_STALE Eintraege.
- text-core.js: isProperNoun() erkennt kulturelle Eigennamen-Suffixe (iranisch, griechisch: dokht, spia, anes, nases, dane, yuka, rane, sine, atis, aere, aste) vor der englischen Suffix-Heuristik.
- PREFLIGHT_LATEST.md: Aktualisiert auf 0 kritische Issues nach DB Repair (836 UNFLAGGED_STALE + 896 NATIVE_STALE + 1 LOW_SCORE geflaggt).
- 3 Datei(en) geaendert.

### [2026-07-02] Selektive INFO-Block-Extraktion: DESC_LONG, PROS, CONS jetzt uebersetzbar + isProperNoun Denylist erweitert
**Narrator:** TBD | **Model:** mimo-v2.5-pro | **Composite:** pending
- extractor.js: INFO-Block-Extraktion von Blanket-Skip auf selektiven Allowlist-Modus umgestellt. DESC_LONG, PROS und CONS werden jetzt extrahiert waehrend NAME, DESC, VERSION und andere Engine-Metadaten geschuetzt bleiben. Prefix-Scanning fuer bare Array-Strings (PROS/CONS). INFO_TRANSLATABLE Set outside loop. key-Variablen-Placement korrigiert.
- SongsOfSyxPlugin.js: 19 SoS-Trait-Worte zur PROPER_NOUN_DENYLIST hinzugefuegt (hardy, nocturnal, diurnal, agile, docile, comely, fecund, beastly, deft, hale, wily, sly, nimble, robust, stout, hearty, lanky, gaunt). isProperNoun() False-Positive-Fix fuer PROS/CONS/ARMY_NAMES Werte.
- 2 Datei(en) geaendert.

### [2026-07-02 06:01:01] LIVE-1 Dry Run Fix: dotenv-Laden in live1_dryrun.js, PLAYER2-Bereinigung in .env, 21 von 21 PASS
**Narrator:** Vannon | **Model:** mimo-v2.5-pro | **Composite:** `c106j35n4a2p24`
- 4 Datei(en) geändert.

### [2026-07-02 07:55:00] LIVE-1 Dry Run Fix: dotenv-Laden + PLAYER2-Bereinigung, 21/21 PASS
**Narrator:** Buffy | **Model:** mimo-v2.5-pro | **Composite:** pending
- live1_dryrun.js: dotenv-Laden hinzugefuegt (API-Key-Check war gebrochen)
- .env: Stale PLAYER2_KEY, PLAYER2_URL, PLAYER2_ENABLED entfernt
- PREFLIGHT_LATEST.md: Aktualisiert auf 21/21 PASS
- 3 Datei(en) geaendert.

### [2026-07-02 05:48:32] Player2-Provider vollstaendig entfernt (16 Dateien)
**Narrator:** Squizzle | **Model:** mimo-v2.5-pro | **Composite:** `c105j29n5a2p79`
- 21 Datei(en) geändert.

### [2026-07-02 05:08:23] Modularisierung REQ 1-8: 11 Dateien, 6 Verstoesse behoben
**Narrator:** Flux | **Model:** mimo-v2.5-pro | **Composite:** `c104j97n13a2p37`
- 12 Datei(en) geändert.

### [2026-07-02 04:34:55] DOKU-Konsolidierung 34: frozen_*.js geloescht, Provider 11->9, Baum korrigiert, Buch-Eintraege 246
**Narrator:** Argos | **Model:** mimo-v2.5-pro | **Composite:** `c103j46n7a4p46`
- 12 Datei(en) geändert.

### [2026-07-02 04:28:47] PLOT_LORE: Commit-Lesson-Learned fuer TEIL 9 Verletzungen bei 2bf02ee und cbc8b99
**Narrator:** Argos | **Model:** mimo-v2.5-pro | **Composite:** `c102j35n7a5p59`
- 2 Datei(en) geändert.

### [2026-07-02 04:26:19] PLOT_LORE: Dokumentation zweier Geister-Commits die TEIL 9 verletzten
**Narrator:** Devin | **Model:** mimo-v2.5-pro | **Composite:** `c101j36n6a3p5`
- 2 Datei(en) geändert.

### [2026-07-02 04:17:28] LIVE-to-FREEZE Transfer: Veraltete Referenz-Docs archiviert, SSOT verifiziert
**Narrator:** Argos | **Model:** mimo-v2.5-pro | **Composite:** `c100j81n7a3p24`
- 10 Datei(en) geändert.

### [2026-07-02 04:00:06] Loesche redundante MD Daten global clean Repo
**Narrator:** Vannon | **Model:** mimo-v2.5-pro | **Composite:** `c99j77n4a5p59`
- 23 Datei(en) geändert.

### [2026-07-02 03:12:28] P8-2: Foreign Key Cascades. ON DELETE CASCADE fuer alle 5 FKs + BEFORE DELETE Triggers als Polyfill fuer existierende DBs. Schema v7→v8. Zero-daten-migration. PLAN.md P8-2 als DONE markiert.
**Narrator:** Argos | **Model:** mimo-v2.5-pro | **Composite:** `c98j54n7a4p64`
- 4 Datei(en) geändert.

### [2026-07-02 03:06:30] CI-1: GitHub Actions Workflow eingerichtet. .github/workflows/ci.yml mit 5 Steps (lint:check informational, test:syntax, consistency, plugin-boundary, jest). lint:check Script in package.json. Node 20, ubuntu-latest, npm ci mit Caching.
**Narrator:** Echo | **Model:** mimo-v2.5-pro | **Composite:** `c97j68n12a2p78`
- 4 Datei(en) geändert.

### [2026-07-02 02:59:18] checkAllKeys DOM-Polling eliminiert. checkSingleKey gibt jetzt Promise zurueck, checkAllKeys chained direkt statt setInterval-Text-Polling. Defensive .catch() pro Key. Code-Review approved.
**Narrator:** Ghost | **Model:** mimo-v2.5-pro | **Composite:** `c96j39n8a5p99`
- 3 Datei(en) geändert.

### [2026-07-02 02:54:36] DOM-Cache: tickDomCache in state.js — 8 getElementById + 1 querySelector aus tick() eliminiert. ~540 DOM-Lookups/Sekunde eingespart. Code-Review approved.
**Narrator:** Buffy | **Model:** mimo-v2.5-pro | **Composite:** `c95j81n1a3p42`
- 4 Datei(en) geändert.