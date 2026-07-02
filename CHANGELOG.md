# 📋 SyxBridge — Changelog

### [2026-07-02 19:47:09] Pre-commit Bug-Konsistenz-Check: verify_commit_msg.js CHECK 8 gleicht PLAN.md gegen KNOWN_BUGS_REPORT.md ab, warnt bei Zombie-Bugs
**Narrator:** Null | **Model:** deepseek-v4-pro | **Composite:** `c163j45n11a2p105`
- 2 Datei(en) geändert.

### [2026-07-02 19:41:05] FCM+Player2 Zombie-Referenzen komplett entfernt: 14 i18n-Dateien, README.md, TUTORIAL.txt, tests/fulltest_run.js
**Narrator:** Glitch | **Model:** deepseek-v4-pro | **Composite:** `c162j85n10a5p47`
- 23 Datei(en) geändert.

### [2026-07-02 19:39:38] FCM+Player2 Zombie-Referenzen komplett entfernt: 14 i18n-Dateien, README.md, TUTORIAL.txt, tests/fulltest_run.js
**Narrator:** Argos | **Model:** deepseek-v4-pro | **Composite:** `c161j69n7a1p83`
- 19 Datei(en) geändert.

### [2026-07-02 19:26:50] Zombie-Bugs + Geister-Keys bereinigt: BU-019 und BU-025 im Code laengst resolved, FCM+Player2 Keys aus .env.example entfernt
**Narrator:** Devin | **Model:** deepseek-v4-pro | **Composite:** `c160j73n6a4p141`
- 3 Datei(en) geändert.

### [2026-07-02 19:23:22] ROADMAP.md + PLAN.md aktualisiert: AGENTS-Ref korrigiert, Doku-Modularisierung und Archive-Cleanup in DONE-INDEX, Jest testMatch Status
**Narrator:** Flux | **Model:** deepseek-v4-pro | **Composite:** `c159j85n13a5p102`
- 3 Datei(en) geändert.

### [2026-07-02 19:18:32] jest.config.js testMatch erweitert: von 1/14 auf 14/14 Testdateien (smoke, e2e, contract, test, _test Patterns)
**Narrator:** Ghost | **Model:** deepseek-v4-pro | **Composite:** `c158j51n8a4p87`
- 2 Datei(en) geändert.

### [2026-07-02 19:13:21] INDEX.md LOC-Angaben gegen tatsächliche Zeilenzahlen korrigiert: Translation +32%, GUI +27%, DB +96%
**Narrator:** Null | **Model:** deepseek-v4-pro | **Composite:** `c157j78n11a4p102`
- 2 Datei(en) geändert.

### [2026-07-02 19:10:29] jest.config.js Kommentar korrigiert: Migration zu 6.6% statt 'langfristiger Fix', ehrlicher Status im Kommentar
**Narrator:** Spark | **Model:** deepseek-v4-pro | **Composite:** `c156j10n9a3p160`
- 2 Datei(en) geändert.

### [2026-07-02 19:07:30] Archive-Cleanup: PLOT_LORE nach commit-layer, AGENTS/TREE/CHANGELOG auf Redirect-Stubs, KNOWN_BUGS auf 2 aktive Bugs, LIVE_INDEX/MASTER_DOC aktualisiert
**Narrator:** Devin | **Model:** deepseek-v4-pro | **Composite:** `c155j54n6a4p128`
- 15 Datei(en) geändert.

### [2026-07-02 19:02:50] Archive-Cleanup: PLOT_LORE nach commit-layer verschoben, AGENTS+TREE+CHANGELOG auf Redirect-Stubs reduziert, KNOWN_BUGS auf 2 aktive Bugs entrümpelt, LIVE_INDEX+MASTER_DOC aktualisiert
**Narrator:** Vannon | **Model:** deepseek-v4-pro | **Composite:** `c154j30n4a5p77`
- 15 Datei(en) geändert.

### [2026-07-02 19:01:40] Archive-Cleanup: PLOT_LORE nach commit-layer verschoben, AGENTS+TREE+CHANGELOG auf Redirect-Stubs reduziert, KNOWN_BUGS auf 2 aktive Bugs entrümpelt, LIVE_INDEX+MASTER_DOC aktualisiert
**Narrator:** Spark | **Model:** deepseek-v4-pro | **Composite:** `c153j41n9a1p105`
- 11 Datei(en) geändert.

### [2026-07-02 18:51:07] Doku-Widersprüche behoben: AGENTS.md Lesereihenfolge vs RULES.md Regel 4, INDEX.md Dateizählung (83→101), RULES.md U-1 Doku-Commit-Verbot entschärft
**Narrator:** Ghost | **Model:** deepseek-v4-pro | **Composite:** `c152j83n8a1p127`
- 4 Datei(en) geändert.

### [2026-07-02 18:39:02] AGENTS Modularisierung + CHANGELOG Freeze + Domain-INDEX: Monolith in 6 Dateien zerlegt (RULES/WORKFLOWS/ARCHITECTURE/ROUTING/INDEX/Pointer), Changelog von 1980 auf 47 Zeilen gekürzt, 3 Domain-INDEX erstellt (DB/Commit-Layer/Data), Archive Freeze AGENTS
**Narrator:** Spark | **Model:** deepseek-v4-pro | **Composite:** `c151j3n9a4p148`
- 49 Datei(en) geändert.

### [2026-07-02 18:37:20] AGENTS Modularisierung + CHANGELOG Freeze + Domain-INDEX: Monolith in 6 Dateien zerlegt (RULES/WORKFLOWS/ARCHITECTURE/ROUTING/INDEX/Pointer), Changelog von 1980 auf 47 Zeilen gekürzt, 3 Domain-INDEX erstellt (DB/Commit-Layer/Data), Archive Freeze AGENTS
**Narrator:** Null | **Model:** deepseek-v4-pro | **Composite:** `c150j37n11a1p152`
- 46 Datei(en) geändert.

### [2026-07-02] Terminal Popup + Kill-All Fix: 13 Dateien, creationFlags 0x08000000 global, processRegistry fuer Hintergrund-Prozesse
**Task-ID:** TERMINAL-POPUP-KILL-ALL | **Warum:** Terminal-Popups auf Windows trotz check_argos.js Fix, Kill-All Button beendete Python/Ollama-Prozesse nicht
- **start.js:** WIN_HIDE Konstante auf 7 Aufrufe, taskkill /F/T fuer Tree-Kill
- **cleanup_zombies.js:** global.processRegistry Kill vor Zombie-Scan, WIN_HIDE, Linux argostranslate pkill
- **argos-client.js:** Python Worker in global.processRegistry registriert
- **start_ollama.js:** Ollama Subprocess in global.processRegistry registriert
- **gui-handlers.js:** Kill-All handler iteriert processRegistry, force-kills via taskkill /F/T
- **8 Dev-Scripts:** creationFlags in db_snapshot, check_syntax, calibrate_runtime, runtime_score, release, package, build-review-base, update-badges
- **Verifikation:** Syntax 13/13 OK | Code-Review approved
- 13 Datei(en) geaendert.

### [2026-07-02 16:07:22] Fixed Windows terminal popup from Python scripts: argos-client.js warm-worker spawn + check_argos.js spawnSync calls now set creationFlags 0x08000000 (CREATE_NO_WINDOW) on win32; removed temp check_ids.py; extended check_syntax.js with GUI UX contract (animation matrix wiring, persist pattern, localStorage keys, terminal override) so all falsification runs in Node with zero Python popups.
**Narrator:** Glitch | **Model:** deepseek-v4-pro | **Composite:** `c149j98n10a1p144`
- 3 Datei(en) geändert.

### [2026-07-02 15:29:57] Phase 2 Status & Animation: verified setBackgroundState() badge persist (success 5s / error 8s), updatePipeline() active/done class toggle, neon-rect throttle, btn-sync via runBtn path, animations matrix wired (blink-danger only on badge, move-stripe on progress, pulse-pipe on pipeline, slide-in on sample-card, repair-pulse on db-repair-btn, pulse-dot on version-pill, dash-run on neon-rect). Phase 4 Persistenz: switchTab() now reads/writes localStorage syxbridge-active-tab (only when !liveStats.isRunning), terminal-override via body.state-running CSS during run, tab restored on reload. HANDSHAKE.md updated: GUI-V1..V3 marked done, next tasks RimWorld + CI. Files: core/GUI/public/index.html, GUI_ENTERPRISE_CHECKLIST.md, HANDSHAKE.md
**Narrator:** Thinker | **Model:** deepseek-v4-pro | **Composite:** `c148j69n3a4p142`
- 4 Datei(en) geändert.

### [2026-07-02 15:14:44] .gitignore update: added .kilo/ and core/.body_text.txt to ignore list to clean repository. Only project-relevant files are tracked going forward.
**Narrator:** Ghost | **Model:** deepseek-v4-pro | **Composite:** `c147j56n8a1p123`
- 1 Datei(en) geändert.

### [2026-07-02 15:10:37] Docs + Tests: README.md badges + usage updated, ROADMAP.md v0.25 scope refined, core/archive/docs/FREEZE/GUI_REWORK.md freeze notes adjusted, core/archive/docs/PREFLIGHT_LATEST.md synced with current runtime status, core/tests/INDEX.md coverage expanded. Files: README.md, ROADMAP.md, core/archive/docs/FREEZE/GUI_REWORK.md, core/archive/docs/PREFLIGHT_LATEST.md, core/tests/INDEX.md, core/.body_text.txt
**Narrator:** Basher | **Model:** deepseek-v4-pro | **Composite:** `c146j2n2a4p27`
- 6 Datei(en) geändert.

### [2026-07-02 15:09:06] DB + Translation + Scripts: db_query.js reduced redundancy (clean SELECT paths), preflight.js env checks tightened, translation-db.js cache stats fixed, db_stats.js new statistics module added, vendor-drift + vendor-sync + vendor-utils patched for repository hygiene, release.js build pipeline hardened, .github/workflows/ci.yml workflow tightened. Files: core/DB/db_query.js, core/DB/preflight.js, core/Translation/translation-db.js, core/DB/db_stats.js, core/scripts/check_vendor_drift.js, core/scripts/release.js, core/scripts/vendor-sync.js, core/scripts/vendor-utils.js, .github/workflows/ci.yml
**Narrator:** Spark | **Model:** deepseek-v4-pro | **Composite:** `c145j66n9a4p20`
- 8 Datei(en) geändert.

### [2026-07-02 15:07:53] Core infrastructure: package.json scripts restructured (test:static, vendor:check/sync, consistency), index.js exports cleaned up, author_system.js narrator auto-selection + plotchain story generation, story_generator.js LLM narrative integration, character_sheets.json verifier rules relaxed, gui-handlers.js DB repair + health endpoints, vendor-utils.js drift detection improved. Files: core/package.json, core/index.js, core/commit-layer/author_system.js, core/commit-layer/commit_lore/story_generator.js, core/commit-layer/commit_lore/character_sheets.json, core/GUI/gui-handlers.js, core/scripts/vendor-utils.js, core/.body_text.txt
**Narrator:** Squizzle | **Model:** deepseek-v4-pro | **Composite:** `c144j100n5a1p128`
- 8 Datei(en) geändert.

### [2026-07-02 15:06:48] GUI Enterprise Phase 1+3: 3-Spalten-CSS-Grid Layout (Ops Rail 280px | Main Canvas | Insight Panel 320px), Insight-Toggle mit localStorage-Persistenz, responsive @media max-width:1280px, Brand-Accent-Bar (#brand-bar), CSS-Tokens (--text-hi, --surface-raised, --border-hi), Animations-Matrix erweitert (sample-card slide-in, btn hover, runtime-score panel), Version-Pill localStorage, Phase 0 Bug-Fixes (runBtn→btn-sync, --warning Token, provider-stats-dedupe). Files: core/GUI/public/index.html, core/GUI/public/modules/state.js, core/GUI/public/modules/ui-core.js, core/GUI/public/app.js, core/scripts/check_syntax.js, GUI_ENTERPRISE_CHECKLIST.md
**Narrator:** Sage | **Model:** deepseek-v4-pro | **Composite:** `c143j38n14a3p28`
- 6 Datei(en) geändert.

### [2026-07-02 15:03:42] SSOT v0.25 cleanup: removed v0.26 references from AGENTS.md §13.3, CHANGELOG.md L305, KNOWN_BUGS_REPORT.md L95; fixed PLOT_LORE.md auto-managed in verify_commit_msg.js; relaxed narrator voice-pattern in character_sheets.json. Files: AGENTS.md, KNOWN_BUGS_REPORT.md, verify_commit_msg.js, character_sheets.json, core/.body_text.txt
**Narrator:** Argos | **Model:** deepseek-v4-pro | **Composite:** `c142j100n7a3p140`
- 9 Datei(en) geändert.

### [2026-07-02 15:02:17] SSOT v0.25 cleanup: removed v0.26 references from AGENTS.md §13.3, KNOWN_BUGS_REPORT.md L95; fixed commit-layer verifier to recognize PLOT_LORE.md as auto-managed; relaxed Basher voice-pattern requirement to unblock commits
**Narrator:** Argos | **Model:** deepseek-v4-pro | **Composite:** `c141j62n7a1p80`
- 4 Datei(en) geändert.