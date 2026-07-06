# Plotchain Delta — Frozen-vs-Live · 2026-07-05

> **Range:** `c1` → `c272`
> **Quellen:**
> - Frozen: `core/commit-layer/commit_lore/arcs/a5/frozen_plotchain.json` (Arc-Snapshot Form, kein Schema-Drift laut INDEX.md §„Plotchain Schema — live vs frozen")
> - Live:   `core/commit-layer/commit_lore/plotchain.json` (Live-Form, vollständig)
> - CHANGELOG: `CHANGELOG.md` (für C4-Verstoß-Detection direkt sichtbar machen)
>
> **Methodik:** Sorted by `composite` ascending. Status-Spalte per Composite:
> - 🟢 **BOTH** = in Frozen und Live
> - 🟡 **FROZEN-ONLY** = nur im Arc-Snapshot (durch `freeze_plotchain.js` archiviert, nicht im Live-Fenster)
> - 🔵 **LIVE-ONLY** = nur in Live (noch nicht eingefroren, lebt im Hauptfenster)
> - **Δ** = unterschiedliche Felder/Schemata zwischen Frozen- und Live-Form (Warnung: laut INDEX.md erlaubt — Frozen hält nur Kernfelder)
> - **CHANGELOG-Spalte:** `changelogContent.includes(composite)` — gleicher Mechanismus wie `verify_commit_msg.js` CHECK 5. ✅ True = Composite ist in CHANGELOG.md verankert (würde Hook passieren); ❌ False = C4-Verletzung (würde Hook blocken + `git commit --no-verify` erzwingen).

---

## 📊 1. Composite-Delta-Tabelle

| Composite | p_id | Timestamp | Narrator | Model | Status | CHANGELOG? (C4) | Summary-Kurz |
|---|---|---|---|---|---|---|---|

| `c169j5n8a3p5` | p174 | 2026-07-03 02:46:42 | Ghost | mimo-v2 | 🟡 FROZEN-ONLY | ✅ True | Phase 2.5: GUI Polish, Mod Loader Lite, Custom Prompter, Prompt Optimization |
| `c170j23n2a2p19` | p175 | 2026-07-03 03:21:08 | Basher | mimo-v2 | 🟡 FROZEN-ONLY | ✅ True | CI-2 Jest-Migration (81 Tests), CI-6 SECURITY.md+API-Doku, CI-7 Cross-Platform-CI, RW-14.. |
| `c171j24n3a5p13` | p176 | 2026-07-03 05:40:20 | Buffy | mimo-v2.5-pro | 🟡 FROZEN-ONLY | ✅ True | i18n cross-language contamination repair and unified smoke test |
| `c172j76n10a1p8` | p177 | 2026-07-03 05:40:42 | Glitch | mimo-v2.5-pro | 🟡 FROZEN-ONLY | ✅ True | i18n cross-language contamination repair and unified smoke test |
| `c173j79n10a3p14` | p178 | 2026-07-03 05:47:06 | Glitch | mimo-v2.5-pro | 🟡 FROZEN-ONLY | ✅ True | i18n CI integration and ESLint fixes for unified smoke test |
| `c174j44n12a4p6` | p179 | 2026-07-03 05:52:24 | Echo | mimo-v2.5-pro | 🟡 FROZEN-ONLY | ✅ True | GUI Mod Loader rework, Game Selector, Puter provider, backend fixes and cleanup |
| `c175j25n3a2p17` | p180 | 2026-07-03 05:53:06 | Thinker | mimo-v2.5-pro | 🟡 FROZEN-ONLY | ✅ True | GUI Mod Loader rework, Game Selector, Puter provider, backend fixes and cleanup |
| `c176j17n12a1p4` | p181 | 2026-07-03 05:53:45 | Echo | mimo-v2.5-pro | 🟡 FROZEN-ONLY | ✅ True | GUI Mod Loader rework, Game Selector, Puter provider, backend fixes and cleanup |
| `c177j56n10a2p18` | p182 | 2026-07-03 06:38:34 | Glitch | mimo-v2.5-pro | 🟡 FROZEN-ONLY | ✅ True | Doku-Update + Modularisierung + PROMPT-001 |
| `c178j27n6a2p1` | p183 | 2026-07-03 06:50:57 | Devin | mimo-v2.5-pro | 🟡 FROZEN-ONLY | ✅ True | Doku-Update PROMPT-001 Status |
| `c179j72n4a5p5` | p184 | 2026-07-03 07:38:43 | Vannon | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | v0.25 GUI Polish and Bootscreen with Jest test coverage for syxhl and sortTable and _adapt |
| `c180j67n11a1p22` | p185 | 2026-07-03 07:40:27 | Null | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | v0.25 GUI Polish and Bootscreen with Jest test coverage for syxhl and sortTable and _adapt |
| `c181j94n2a4p7` | p186 | 2026-07-03 11:40:21 | Basher | claude-sonnet-4-6-thinking | 🟡 FROZEN-ONLY | ✅ True | Multi-Bug-Fix: Modloader, Minigame-Dashboard, Keybindings, Performance, CSS |
| `c182j29n2a2p4` | p187 | 2026-07-03 11:47:44 | Basher | claude-sonnet-4-6-thinking | 🟡 FROZEN-ONLY | ✅ True | DB Schema Recovery Fix: mods table enabled/load_order columns |
| `c183j89n4a3p5` | p188 | 2026-07-03 11:48:14 | Vannon | claude-sonnet-4-6-thinking | 🟡 FROZEN-ONLY | ✅ True | Server Features: Audio Static Route + Session Pruning |
| `c184j86n6a3p22` | p189 | 2026-07-03 11:48:51 | Devin | claude-sonnet-4-6-thinking | 🟡 FROZEN-ONLY | ✅ True | Backup System: Single .bak-latest + Config Guard |
| `c185j56n8a3p8` | p190 | 2026-07-03 11:49:46 | Ghost | claude-sonnet-4-6-thinking | 🟡 FROZEN-ONLY | ✅ True | Utility Scripts: Audio Inventory + Backup Cleanup + CI |
| `c186j48n8a5p3` | p191 | 2026-07-03 11:58:52 | Ghost | claude-sonnet-4-6-thinking | 🟡 FROZEN-ONLY | ✅ True | Commit-Layer Rework Checklist erstellt |
| `c187j68n3a4p5` | p192 | 2026-07-03 12:04:15 | Basher | claude-sonnet-4-6-thinking | 🟡 FROZEN-ONLY | ✅ True | Template-Engine Phase 1: Core Module + Integration + Tests |
| `c188j25n11a4p18` | p193 | 2026-07-03 12:04:33 | Null | claude-sonnet-4-6-thinking | 🟡 FROZEN-ONLY | ✅ True | Template-Engine Phase 1: Core Module + Integration + Tests |
| `c189j50n4a5p14` | p194 | 2026-07-03 12:04:50 | Vannon | claude-sonnet-4-6-thinking | 🟡 FROZEN-ONLY | ✅ True | Template-Engine Phase 1: Core Module + Integration + Tests |
| `c190j94n4a5p11` | p195 | 2026-07-03 12:06:34 | Vannon | claude-sonnet-4-6-thinking | 🟡 FROZEN-ONLY | ✅ True | Template-Engine Phase 1 Quality Report: All Tests Passed |
| `c191j16n6a5p23` | p196 | 2026-07-03 13:33:54 | Devin | deepseek-v4-pro | 🟡 FROZEN-ONLY | ✅ True | Bugfix+UI/UX: GAME Tab, API-Key-Maskierung, Terminal-JSON, DB-Pagination, Farb-Konsistenz |
| `c192j22n2a2p13` | p197 | 2026-07-03 15:58:53 | Basher | deepseek-v4-pro | 🟡 FROZEN-ONLY | ✅ True | Console-Fixes: Minigame-Syntax, Audio-System, Tree-View, Boot-Timing |
| `c193j35n11a5p20` | p198 | 2026-07-03 19:55:58 | Null | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Root-Cleanup-Konsolidierung: 3 Reports archiviert, VISION.md erweitert, PLAN/ROADMAP/AGENT |
| `c194j98n12a4p6` | p199 | 2026-07-03 19:58:27 | Echo | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Root-Cleanup-Konsolidierung: 3 Reports archiviert, VISION.md erweitert, PLAN/ROADMAP/AGENT |
| `c195j2n10a5p2` | p200 | 2026-07-03 20:02:51 | Glitch | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Root-Cleanup-Konsolidierung: 3 Reports archiviert, VISION.md erweitert, PLAN/ROADMAP/AGENT |
| `c196j62n3a3p2` | p201 | 2026-07-03 20:04:16 | Thinker | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Root-Cleanup-Konsolidierung: 3 Reports archiviert, VISION.md erweitert, PLAN/ROADMAP/AGENT |
| `c197j80n6a1p6` | p202 | 2026-07-03 20:29:14 | Devin | minimax-m3 | 🟡 FROZEN-ONLY | ❌ False | Plan-Konsolidierung + INDEX-Snapshot |
| `c198j98n10a2p5` | p203 | 2026-07-03 20:31:41 | Glitch | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Plan-Konsolidierung + INDEX-Snapshot |
| `c199j17n2a5p14` | p204 | 2026-07-03 21:51:43 | Basher | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Multi-Issue UX-Konsolidierung: Favicon-Inline-SVG, Audio-Pfad-Fallback, Backup-Button-End- |
| `c200j49n3a5p20` | p205 | 2026-07-03 21:56:54 | Thinker | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Multi-Issue UX-Konsolidierung: Favicon-Inline-SVG, Audio-Pfad-Fallback, Backup-Button-End- |
| `c201j90n5a5p22` | p206 | 2026-07-03 22:04:27 | Squizzle | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Push-Blocker geloest: core/.envf aus Tracking entfernt, alle *_KEY/Cloud-URL nach core/.en |
| `c202j70n10a5p1` | p207 | 2026-07-03 22:26:11 | Basher | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | GUI-Hardcode i18n + Doku-Bereinigung |
| `c203j2n5a1p8` | p208 | 2026-07-03 22:26:49 | Basher | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | GUI-Hardcode i18n + Doku-Bereinigung |
| `c204j64n6a4p10` | p209 | 2026-07-03 22:28:24 | Devin | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | GUI-Hardcode i18n + Doku-Bereinigung |
| `c205j2n8a5p20` | p210 | 2026-07-03 22:29:33 | Ghost | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | GUI-Hardcode i18n + Doku-Bereinigung |
| `c206j91n13a1p14` | p211 | 2026-07-03 22:46:24 | Flux | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | i18n-Langfiles: Deutsche Uebersetzungen in 13 Non-EN Files |
| `c207j33n7a4p22` | p212 | 2026-07-03 22:47:23 | Argos | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | i18n-Langfiles: Deutsche Uebersetzungen in 13 Non-EN Files |
| `c208j90n1a3p14` | p213 | 2026-07-03 22:53:57 | Buffy | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Plugin Boundary Contract: RimWorldPlugin aktiviert |
| `c209j46n1a1p6` | p214 | 2026-07-03 22:54:55 | Buffy | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Plugin Boundary Contract: RimWorldPlugin aktiviert |
| `c210j97n3a5p16` | p215 | 2026-07-03 23:01:05 | Thinker | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | GUI i18n: ui-pages.js Hardcoded-Strings uebersetzt |
| `c211j57n6a2p20` | p216 | 2026-07-03 23:07:43 | Devin | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | GUI i18n: Minigame Hardcoded-Strings uebersetzt |
| `c212j6n12a1p10` | p217 | 2026-07-03 23:08:39 | Echo | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | GUI i18n: Minigame Hardcoded-Strings uebersetzt |
| `c213j86n1a2p17` | p218 | 2026-07-03 23:13:16 | Buffy | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Cleanup: ui-pipeline.js archiviert |
| `c214j90n1a1p10` | p219 | 2026-07-03 23:20:09 | Buffy | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Cleanup: Temporaere Dateien entfernt |
| `c215j94n12a1p3` | p220 | 2026-07-03 23:20:48 | Echo | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Cleanup: Temporaere Dateien entfernt |
| `c216j88n1a1p22` | p221 | 2026-07-03 23:28:46 | Buffy | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Audio: Boot-Musik verkabelt + unused MP3s aus Tracking entfernt |
| `c217j76n12a1p9` | p222 | 2026-07-03 23:37:03 | Echo | mimo-v2.5-pro | 🟡 FROZEN-ONLY | ✅ True | i18n Smoke Test Phase 4: Untranslated Duplicate Detection für en.js |
| `c218j48n6a5p10` | p223 | 2026-07-03 23:44:18 | Devin | mimo-v2.5-pro | 🟡 FROZEN-ONLY | ✅ True | Audio Inventory Drift bereinigt: INDEX.md resynced (21→20 Tracks), IdleoundMusic.mp3 Heuri |
| `c219j78n9a2p7` | p224 | 2026-07-03 23:57:43 | Spark | mimo-v2.5-pro | 🟡 FROZEN-ONLY | ✅ True | i18n Phase-3 German Leak bereinigt: 117 Ersetzungen, en.js/de.js Duplicate-Block-Fix, Phas |
| `c220j98n10a4p4` | p225 | 2026-07-03 23:58:59 | Glitch | mimo-v2.5-pro | 🟡 FROZEN-ONLY | ✅ True | i18n Phase-3 German Leak bereinigt: 117 Ersetzungen, en.js/de.js Duplicate-Block-Fix, Phas |
| `c227j58n4a4p14` | p232 | 2026-07-04 02:28:40 | Vannon | mimo-v2.5-pro | 🟡 FROZEN-ONLY | ✅ True | Server-Stabilitaet: Port-Management, Error-Handling, Null-Safety |
| `c228j28n1a1p24` | p233 | 2026-07-04 02:29:50 | Buffy | mimo-v2.5-pro | 🟡 FROZEN-ONLY | ✅ True | Server-Stabilitaet: Port-Management, Error-Handling, Null-Safety |
| `c229j16n4a4p5` | p234 | 2026-07-04 02:40:24 | Vannon | mimo-v2.5-pro | 🟡 FROZEN-ONLY | ✅ True | CI-3 sync-controller.js extrahiert: synchronize und managePatches aus index.js |
| `c230j98n9a2p6` | p235 | 2026-07-04 02:50:40 | Spark | mimo-v2.5-pro | 🟡 FROZEN-ONLY | ✅ True | Mod Manager: Workshop-Ordner direkt scannen statt nur DB |
| `c231j69n7a5p17` | p236 | 2026-07-04 06:14:13 | Argos | mimo-v2.5-pro | 🟡 FROZEN-ONLY | ✅ True | v0.25.0-alpha release-prep: ESLint 2,281→0, Doku-Drift-Korrektur auf echte 0/0, Audio fade |
| `c232j98n8a2p3` | p237 | 2026-07-04 07:30:46 | Ghost | gpt-5.4 | 🟡 FROZEN-ONLY | ✅ True | v0.25.0 final release: public release notes, global version bump, README banner, GitHub su |
| `c233j1n4a4p16` | p238 | 2026-07-04 07:31:33 | Vannon | gpt-5.4 | 🟡 FROZEN-ONLY | ✅ True | v0.25.0 final release: public release notes, global version bump, README banner, GitHub su |
| `c234j80n7a3p17` | p239 | 2026-07-04 08:06:55 | Argos | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | v0.25 Post-Release Drift-Bereinigung + v0.25.1-Hotfix-Backlog |
| `c235j84n9a1p20` | p240 | 2026-07-04 08:30:19 | Spark | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | v0.26 Phase 4: RimWorld Hierarchical XML Walker + DefType-Aware Prompts |
| `c236j50n12a3p13` | p241 | 2026-07-04 08:30:44 | Echo | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | v0.26 Phase 4: RimWorld Hierarchical XML Walker + DefType-Aware Prompts |
| `c237j15n14a5p6` | p242 | 2026-07-04 08:38:14 | Sage | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | v0.26 Phase 4 L2b-Stub-Doku-Sync: SongsOfSyxPlugin INDEX.md |
| `c238j30n7a2p14` | p243 | 2026-07-04 08:48:50 | Argos | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | v0.26 Phase 4: RimWorld DefType-Aware Prompts — Production-Wiring |
| `c239j27n7a4p1` | p244 | 2026-07-04 08:52:16 | Argos | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | v0.26 Phase 4: SongsOfSyxPlugin INDEX.md Tabelle vollstaendiger Sync auf 38 reale Methoden |
| `c240j25n14a5p15` | p245 | 2026-07-04 08:58:02 | Sage | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Repo-Konsolidierungs-Pass: PLAN+ROADMAP Doku-Sync auf aktive Follow-up-Arbeit |
| `c241j54n6a1p11` | p246 | 2026-07-04 09:01:35 | Devin | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Init-Junk-Cleanup-Pass: .gitignore-Haertung + frozen_plotchain-Progression uebernehmen |
| `c242j32n8a3p5` | p247 | 2026-07-04 09:06:17 | Ghost | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Gitignore-Redundancy-Cleanup: e2e-live-backup-Zeile entfernen |
| `c243j54n2a1p14` | p248 | 2026-07-04 09:09:48 | Basher | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Plotchain-Schema-Doku: frozen-vs-live-Form-Differenz in commit-layer INDEX.md dokumentiere |
| `c244j83n11a2p3` | p249 | 2026-07-04 09:14:21 | Null | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Auto-Managed-Aufnahme: arcs/frozen_plotchain.json explizit in AGENTS.md Regel 5 aufnehmen |
| `c245j69n13a4p20` | p250 | 2026-07-04 09:17:41 | Flux | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Session-Handoff-Marker 2026-07-04: PLAN.md K-6 Baseline-Anker in Bekannte Einschränkungen |
| `c246j86n9a1p11` | p251 | 2026-07-04 09:33:42 | Spark | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Routine-Baseline-Checker: PLAN.md K-6 Drift-Detection via repo-tracked CLI-Script |
| `c247j17n4a4p11` | p252 | 2026-07-04 09:34:24 | Vannon | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Routine-Baseline-Checker: PLAN.md K-6 Drift-Detection via repo-tracked CLI-Script |
| `c248j67n10a5p16` | p253 | 2026-07-04 09:40:59 | Glitch | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | Routine-Baseline-Checker + v0.25.0-final Tag-Vorbereitung: 3 neue Dateien |
| `c249j41n13a1p4` | p254 | 2026-07-04 09:41:56 | Flux | minimax-m3 | 🟡 FROZEN-ONLY | ✅ True | K-6 Marker-Bump vor v0.25.0-final Tag-Lock: HEAD bei 496f31f, Tag als kanonischer Anker |
| `c250j89n12a3p9` | p255 | 2026-07-05 15:51:29 | Echo | deepseek-v4 | 🟡 FROZEN-ONLY | ✅ True | Datenstrom-Cleanup: parseJsonBody Fix, apiClient Sichtbarkeit, Config Fire-and-Forget, Boo |
| `c251j25n12a3p18` | p256 | 2026-07-05 16:28:04 | Echo | deepseek-v4-pro | 🔵 LIVE-ONLY | ✅ True | gui-handlers.js Eliminierung + Monolith-Split server-routes.js + SSE-Polling-Migration |
| `c252j66n12a1p24` | p257 | 2026-07-05 16:28:42 | Echo | deepseek-v4-pro | 🔵 LIVE-ONLY | ✅ True | gui-handlers.js Eliminierung + Monolith-Split server-routes.js + SSE-Polling-Migration |
| `c253j43n6a2p4` | p258 | 2026-07-05 16:29:14 | Devin | deepseek-v4-pro | 🔵 LIVE-ONLY | ✅ True | gui-handlers.js Eliminierung + Monolith-Split server-routes.js + SSE-Polling-Migration |
| `c254j99n11a3p2` | p259 | 2026-07-05 16:36:45 | Null | deepseek-v4-pro | 🔵 LIVE-ONLY | ✅ True | handlers-Objekt String-Keys durch benannte Funktionen ersetzt (handleGetHealth statt handl |
| `c255j22n5a2p6` | p260 | 2026-07-05 16:58:41 | Squizzle | deepseek-v4-pro | 🔵 LIVE-ONLY | ✅ True | PLAN.md Phase 2.7 GUI-Refactoring + Audit einsortiert, INDEX.md LOC-Zahlen + neue Sub-Doma |
| `c256j14n4a2p19` | p261 | 2026-07-05 17:38:01 | Vannon | deepseek-v4-pro | 🔵 LIVE-ONLY | ✅ True | Phase 2.7 GUI-Refactoring komplett: Map-Routing, parseJsonBody Fix, Quick-Wins, db_repair  |
| `c257j17n8a3p7` | p262 | 2026-07-05 19:23:18 | Buffy | mimo-v2.5-pro | 🔵 LIVE-ONLY | ✅ True | SSOT-Konsistenz + README + Repo-Hygiene |
| `c258j76n5a2p9` | p263 | 2026-07-05 19:23:40 | Squizzle | mimo-v2.5-pro | 🔵 LIVE-ONLY | ✅ True | SSOT-Konsistenz + README + Repo-Hygiene |
| `c259j88n8a5p13` | p264 | 2026-07-05 19:52:44 | Ghost | mimo-v2.5-pro | 🔵 LIVE-ONLY | ✅ True | Screenshots + README-In-Game-Sektion |
| `c260j29n8a5p4` | p265 | 2026-07-05 19:56:22 | Ghost | mimo-v2.5-pro | 🔵 LIVE-ONLY | ✅ True | README V0.22-Vergleich ergaenzt |
| `c261j90n11a2p7` | p266 | 2026-07-05 19:58:57 | Null | mimo-v2.5-pro | 🔵 LIVE-ONLY | ✅ True | v0.25.1 Repo-Hygiene Fixes |
| `c262j89n8a4p21` | p267 | 2026-07-05 20:09:50 | Ghost | mimo-v2.5-pro | 🔵 LIVE-ONLY | ✅ True | Repo-Rework: Banner, Issue-Templates, Disclaimer |
| `c263j51n12a5p15` | p268 | 2026-07-05 20:12:58 | Echo | mimo-v2.5-pro | 🔵 LIVE-ONLY | ✅ True | Repo-Rework Code-Review-Fixes |
| `c264j89n9a3p17` | p269 | 2026-07-05 20:31:07 | Spark | mimo-v2.5-pro | 🔵 LIVE-ONLY | ✅ True | Datenlast-Befreiung: 1868 Dateien aus Tracking entfernt |
| `c265j3n10a1p13` | p270 | 2026-07-05 20:33:01 | Glitch | mimo-v2.5-pro | 🔵 LIVE-ONLY | ✅ True | Datenlast-Befreiung: 1868 Dateien aus Tracking entfernt |
| `c266j18n6a2p14` | p271 | 2026-07-05 20:36:16 | Devin | mimo-v2.5-pro | 🔵 LIVE-ONLY | ✅ True | Code-Review-Fix: commit-layer Scripts restored |
| `c267j19n8a3p11` | p272 | 2026-07-05 20:37:02 | Ghost | mimo-v2.5-pro | 🔵 LIVE-ONLY | ✅ True | Code-Review-Fix: commit-layer Scripts restored |
| `c268j37n13a2p7` | p273 | 2026-07-05 20:54:56 | Flux | mimo-v2.5-pro | 🔵 LIVE-ONLY | ✅ True | Test-Suite Reparatur: 4 Bugs in 3 Dateien gefixt |
| `c269j49n12a5p24` | p274 | 2026-07-05 21:07:17 | Echo | mimo-v2.5-pro | 🔵 LIVE-ONLY | ✅ True | Startup-Crash Fix: Runtime-Scripts ins Repo zurueckgeholt |
| `c270j87n13a1p20` | p275 | 2026-07-05 21:08:22 | Flux | mimo-v2.5-pro | 🔵 LIVE-ONLY | ✅ True | Code-Review-Fix: .env.example optional keys ergaenzt |
| `c271j49n12a3p14` | p276 | 2026-07-05 21:29:51 | Echo | mimo-v2.5-pro | 🔵 LIVE-ONLY | ✅ True | RimWorld Phase 3.3 Integration: RW-17..RW-19 abgeschlossen |
| `c272j93n4a5p18` | p277 | 2026-07-05 21:33:16 | Vannon | mimo-v2.5-pro | 🔵 LIVE-ONLY | ✅ True | Doku-Drift-Drilling: 3 INDEX.md Korrekturen |


## 📈 2. Bereichs-Metriken

| Status | Anzahl | Range |
|---|---|---|
| 🟢 BOTH         | 0 | — |
| 🟡 FROZEN-ONLY  | 76 | c169 → c250 |
| 🔵 LIVE-ONLY    | 22 | c251 → c272 |
| **Total**       | **98** | c1 → c272 |

### 🔍 C4-CHANGELOG-Coverage (Composite ↔ CHANGELOG.md)

| Zustand | Anzahl | Anteil |
|---|---|---|
| ✅ Liegt im CHANGELOG | 97 | 99.0% |
| ❌ C4-Verletzung      | 1    | 1.0% |

**C4-Verstoesse (fehlen in CHANGELOG.md):** c197

## 📋 3. Empfehlungen

- **BOTH-Count: 0** — Arc a5 nimmt Composites symmetrisch auf → gesund.
- **FROZEN-ONLY: 76** — Composites die schon in den Arc-Snapshot gewandert sind (Archiv-Phasen).
- **LIVE-ONLY: 22** — Composites die noch im Live-Fenster leben (noch nicht eingefroren).
- **CHANGELOG-Coverage: 97/98** — Composites mit CHANGELOG-Anker. **⚠ 1 C4-Verletzung(en) erkannt** — Diese Composites würden einen `git commit` mit aktiviertem `hooks/commit-msg` blocken (verify_commit_msg.js CHECK 5). Nach CHANGELOG.md manuell ergänzen oder Composite korrigieren.
- **DELTA-Hinweise (Δ)** — Wenn die Spalte „Δ" einen Wert enthält, gibt es Schema-Unterschiede zwischen Frozen- und Live-Eintrag (z. B. Live hat zusätzlich \`data_changes\`, \`recent_commits\`, \`causal_chain_summary\`). Das ist **by-design**, kein Drift — siehe INDEX.md §„Plotchain Schema — live vs frozen".


---

*Generiert: 2026-07-05 · SyxBridge Plotchain-Audit · Range c1–c272 · Frozen=76 entries · Live=22 entries · CHANGELOG-Coverage=97/98 (99.0%)*
