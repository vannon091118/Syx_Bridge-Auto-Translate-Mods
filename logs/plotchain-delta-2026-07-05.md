# Plotchain Delta — Frozen-vs-Live · 2026-07-05

> **Range:** `c242` → `c272`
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
| 🟡 FROZEN-ONLY  | 9 | c242 → c250 |
| 🔵 LIVE-ONLY    | 22 | c251 → c272 |
| **Total**       | **31** | c242 → c272 |

### 🔍 C4-CHANGELOG-Coverage (Composite ↔ CHANGELOG.md)

| Zustand | Anzahl | Anteil |
|---|---|---|
| ✅ Liegt im CHANGELOG | 31 | 100.0% |
| ❌ C4-Verletzung      | 0    | 0.0% |

## 📋 3. Empfehlungen

- **BOTH-Count: 0** — Arc a5 nimmt Composites symmetrisch auf → gesund.
- **FROZEN-ONLY: 9** — Composites die schon in den Arc-Snapshot gewandert sind (Archiv-Phasen).
- **LIVE-ONLY: 22** — Composites die noch im Live-Fenster leben (noch nicht eingefroren).
- **CHANGELOG-Coverage: 31/31** — Composites mit CHANGELOG-Anker. Vollständige Abdeckung — kein C4-Block-Risiko.
- **DELTA-Hinweise (Δ)** — Wenn die Spalte „Δ" einen Wert enthält, gibt es Schema-Unterschiede zwischen Frozen- und Live-Eintrag (z. B. Live hat zusätzlich \`data_changes\`, \`recent_commits\`, \`causal_chain_summary\`). Das ist **by-design**, kein Drift — siehe INDEX.md §„Plotchain Schema — live vs frozen".


---

*Generiert: 2026-07-05 · SyxBridge Plotchain-Audit · Range c242–c272 · Frozen=9 entries · Live=22 entries · CHANGELOG-Coverage=31/31 (100.0%)*
