---
type: archive-snapshot
topic: plan-consolidation-2026-06
status: frozen
created: 2026-07-03
consolidates: 9 stale 2026-06-21 PLAN_*.md files
supersedes-history-of: BYPASS_REMOVAL, DEAD_FLAGS, FEATURE_GAPS, LATENT_RISKS, PLAN_AUDIT, PRIORISIERUNG, RUNTIME_PROBABILITY, STABILISIERUNG, BUG_TRIAGE
---

# PLAN_BACKLOG_HISTORY_2026-06 — Master Konsolidierungs-Snapshot

> **Erstellt:** 2026-07-03 | **Zweck:** SSOT für historische Plan-Historie vor v0.25.
> **Pattern:** Spiegelung der 3-Report-Archivierung (`core/archive/docs/reports/2026-07-03/`).
> **Quelle:** Konsolidiert 9 stale `PLAN_*.md` Dateien aus `core/archive/docs/plans/` (alle 2026-06-21 vintage).
> **Aktives SSOT:** Aktuelle Tasks in [PLAN.md](../../../../PLAN.md) · [VISION.md](../../../../VISION.md) · [ROADMAP.md](../../../../ROADMAP.md) · [CHANGELOG.md](../../../../CHANGELOG.md).
> **Ausnahme (NICHT archiviert):** `core/docs/plans/PLAN_RIMWORLD.md` — RimWorld hat ACTIVE Phase-3-Arbeit (16/19 Task fertig, RW-17..RW-19 offen).

---

## 1. Konsolidierungs-Kontext

Vor v0.25 enthielt `core/archive/docs/plans/` 10 Plan-Dateien. Nach dem Root-Cleanup vom 2026-07-03 sind 9 davon stale Backlogs aus dem Juni-Audit-Zyklus und werden in diesem Verzeichnis eingefroren. Die ursprünglichen Raw-Inhalte bleiben 1:1 vorhanden, eine Action-Item-Aggregation mit Cross-References zu aktuellem Stand ist hier zentral zugänglich.

**Sync-Policy:**
- Aktive Tasks landen in [PLAN.md](../../../../PLAN.md) als zentrales SSOT.
- Erledigte Items landen automatisch in [CHANGELOG.md](../../../../CHANGELOG.md) via Commit-Layer.
- Veraltete Plan-Historie bleibt hier eingefroren ohne Beziehung zu Live-Tasks.
- RimWorld-Ausnahme: `core/docs/plans/PLAN_RIMWORLD.md` ist live (Phase 3 aktiv).

---

## 2. Dateien-Index (Historischer Ursprung)

| Original-Filename | Größe | Topic | Original-Datum | Erstellt für |
|:---|:---:|:---|:---|:---|
| [`PLAN_BYPASS_REMOVAL.md`](PLAN_BYPASS_REMOVAL.md) | 2.8 KB | Bypass-Beseitigung | 2026-06-21 | 36 Funde aus [BYPASS_AUDIT_2026-06-21.md](../../BYPASS_AUDIT_2026-06-21.md) auf 0 bringen |
| [`PLAN_BUG_TRIAGE.md`](PLAN_BUG_TRIAGE.md) | 2.3 KB | Bug-Triage | 2026-06-21 | OFFEN-Bugs aus [KNOWN_BUGS_REPORT.md](../../KNOWN_BUGS_REPORT.md) systematisch closen |
| [`PLAN_DEAD_FLAGS.md`](PLAN_DEAD_FLAGS.md) | 2.2 KB | Dead-Flag-Cleanup | 2026-06-21 | Flags ohne Code-Wirkung aus [DEAD_FLAG_REPORT_2026-06-19.md](../../DEAD_FLAG_REPORT_2026-06-19.md) entfernen |
| [`PLAN_FEATURE_GAPS.md`](PLAN_FEATURE_GAPS.md) | 2.2 KB | Feature-Closure | 2026-06-21 | [FEATURE_VERIFICATION_2026-06-21.md](../../FEATURE_VERIFICATION_2026-06-21.md) von 85%→95% |
| [`PLAN_LATENT_RISKS.md`](PLAN_LATENT_RISKS.md) | 2.1 KB | Latent-Risk-Mitigation | 2026-06-21 | Risiken aus [CONTROL_TOWER_AUDIT_2026-06-19.md](../../CONTROL_TOWER_AUDIT_2026-06-19.md) präventiv entschärfen |
| [`PLAN_PLAN_AUDIT.md`](PLAN_PLAN_AUDIT.md) | 22.4 KB | Plan-Audit (IST/SOLL) | 2026-06-22 | 175 Funktionen in 7 Clustern auditiert |
| [`PLAN_PRIORISIERUNG.md`](PLAN_PRIORISIERUNG.md) | 2.4 KB | 5-Stufen-Priorisierung | 2026-06-21 | Backlog nach P0–P5 sequenziell durcharbeiten |
| [`PLAN_RUNTIME_PROBABILITY.md`](PLAN_RUNTIME_PROBABILITY.md) | 2.3 KB | Fremdmaschinen-Härtung | 2026-06-21 | Use-Cases 4/7/8 (Schwache HW/Power-API/Offline) auf ≥85% |
| [`PLAN_STABILISIERUNG.md`](PLAN_STABILISIERUNG.md) | 2.7 KB | 9-Punkt-Stabilisierung | 2026-06-21 | System so stabilisieren dass Bypässe überflüssig werden |

---

## 3. AGGREGIERTE ACTION-ITEM-TABELLE (47 Items)

> Spalten-Legende: ITEM-ID | Ursprungs-Plan | Aufgabe | Aufwand | Status zur Konsolidierung | Aktueller Verweis.

### Stabilisierung (ST-1..ST-9)

| ID | Plan | Aufgabe | Aufwand | Status | Aktueller Stand |
|:---|:---|:---|:---:|:---|:---|
| ST-1 | PLAN_STABILISIERUNG | ROOT_SYSTEM_PATHS-Hardcoding aufbrechen | 1h | 🟡 OFFEN → DONE in v0.24 | Erledigt per index.js Modularisierung S-010 |
| ST-2 | PLAN_STABILISIERUNG | Plugin-Init lazy + idempotent | 1h | 🟡 OFFEN | offen — siehe [VISION.md](../../../../VISION.md) Plattform-Infrastructure |
| ST-3 | PLAN_STABILISIERUNG | pre-build.js Validierungsskript | 2h | 🟡 OFFEN | offen — CI-3 sync-controller ähnelt |
| ST-4 | PLAN_STABILISIERUNG | better-sqlite3-Prebuild-Fallback auf sql.js | 4h | 🟡 OFFEN | OPT-1 in [VISION.md](../../../../VISION.md) |
| ST-5 | PLAN_STABILISIERUNG | Watermark-Stripping P0-1 | 1h | ✅ DONE | Commit-Layer erledigt |
| ST-6 | PLAN_STABILISIERUNG | patchOverrideEnabled Konsolidierung | 1h | ✅ DONE | P1-1 |
| ST-7 | PLAN_STABILISIERUNG | Bypass-Klassen-Inventur | 1h | 🟡 OFFEN | Siehe PLAN_BYPASS_REMOVAL BR-1 |
| ST-8 | PLAN_STABILISIERUNG | Hardware-Tier Validierung | 30m | 🟡 OFFEN | Im Runtime-Score verankert |
| ST-9 | PLAN_STABILISIERUNG | Re-Audit-Lauf mit Score-Werkzeug | 30m | 🟡 OFFEN | runtime_score.js existiert |

### Bug-Triage (BT-1..BT-6)

| ID | Plan | Aufgabe | Aufwand | Status | Aktueller Stand |
|:---|:---|:---|:---:|:---|:---|
| BT-1 | PLAN_BUG_TRIAGE | BU-Liste pro Sprint durchgehen | pro Sprint | 🟡 OFFEN | sieh CHANGELOG Premortems |
| BT-2 | PLAN_BUG_TRIAGE | 5 Bug-Fixes (BU-019, BU-026, BU-030, BU-019, -026) | 1h | ✅ DONE | Im [PLAN.md DONE-INDEX](../../../../PLAN.md#done-index) 2026-07-02 |
| BT-3 | PLAN_BUG_TRIAGE | Verification-Probe pro Bug | ~15m pro Bug | 🟡 OFFEN | Subpraktisch erledigt |
| BT-4 | PLAN_BUG_TRIAGE | Resolution-Dokumentation | ~5m pro Bug | 🟡 OFFEN | implizit |
| BT-5 | PLAN_BUG_TRIAGE | bug-triage-report.js generieren | 2h | 🟡 OFFEN | noch nicht implementiert |
| BT-6 | PLAN_BUG_TRIAGE | Cross-Check Status + Commit-SHA | pro Sprint | 🟡 OFFEN | teilweise erledigt via PLAN.md Updates |

### Bypass-Removal (BR-1..BR-6)

| ID | Plan | Aufgabe | Aufwand | Status | Aktueller Stand |
|:---|:---|:---|:---:|:---|:---|
| BR-1 | PLAN_BYPASS_REMOVAL | Bypass-Klassen Inventory | 1h | 🟡 OFFEN | Im PLUG-BOUNDARY-Contract verankert |
| BR-2 | PLAN_BYPASS_REMOVAL | Reparieren vs Doku-Entscheidung pro Fund | 2h | 🟡 OFFEN | in Freezing |
| BR-3 | PLAN_BYPASS_REMOVAL | Code-Review pro Reparatur | pro Fix | 🟡 OFFEN | teilweise |
| BR-4 | PLAN_BYPASS_REMOVAL | Test-Coverage für entfernte Bypässe | 3h | 🟡 OFFEN | FREEZE_INDEX_2 §16 abgebildet |
| BR-5 | PLAN_BYPASS_REMOVAL | Audit-Re-Run | 30m | 🟡 OFFEN | - |
| BR-6 | PLAN_BYPASS_REMOVAL | Stabilisierungs-Scope Tasks ableiten | 30m | ✅ DONE | ST-1..ST-9 (siehe oben) |

### Dead-Flags (DF-1..DF-5)

| ID | Plan | Aufgabe | Aufwand | Status | Aktueller Stand |
|:---|:---|:---|:---:|:---|:---|
| DF-1 | PLAN_DEAD_FLAGS | Re-Inventur `*_ENABLED` Flags | 30m | 🟡 OFFEN | - |
| DF-2 | PLAN_DEAD_FLAGS | Flag-Klassifikation RUNTIME vs DOKU | 1h | 🟡 OFFEN | - |
| DF-3 | PLAN_DEAD_FLAGS | Pro DOKU-Flag: Bug oder bewusst tot | 1h | 🟡 OFFEN | - |
| DF-4 | PLAN_DEAD_FLAGS | Löschen mit Deprecation-Guarantee | 2h | 🟡 OFFEN | Nativer-Mode Ollama Cloud Toggle = Analog |
| DF-5 | PLAN_DEAD_FLAGS | check_runtime_flags.js Audit | 30m | 🟡 OFFEN | - |

### Feature-Gaps (FG-1..FG-5)

| ID | Plan | Aufgabe | Aufwand | Status | Aktueller Stand |
|:---|:---|:---|:---:|:---|:---|
| FG-1 | PLAN_FEATURE_GAPS | Identifikation 2–3 nicht-erfüllter Features | 15m | ✅ DONE | FREEZE_INDEX_2 §8/§9/§11 → Score 85→95% |
| FG-2 | PLAN_FEATURE_GAPS | Reviewer pro Lücke | 30m pro Lücke | 🟡 OFFEN | - |
| FG-3 | PLAN_FEATURE_GAPS | Fix-Plan pro Lücke | 1h pro Lücke | 🟡 OFFEN | - |
| FG-4 | PLAN_FEATURE_GAPS | Re-Run FEATURE_VERIFICATION mit 100% | 30m | 🟡 OFFEN | - |
| FG-5 | PLAN_FEATURE_GAPS | README sync | 15m | 🟡 OFFEN | teilweise (Bilingual aktualisiert) |

### Latent-Risks (LR-1..LR-5)

| ID | Plan | Aufgabe | Aufwand | Status | Aktueller Stand |
|:---|:---|:---|:---:|:---|:---|
| LR-1 | PLAN_LATENT_RISKS | Latent-Risk-Liste Regenerierung | 30m | 🟡 OFFEN | - |
| LR-2 | PLAN_LATENT_RISKS | Impact-Schätzung (likelihood × severity) | 15m pro Risiko | 🟡 OFFEN | - |
| LR-3 | PLAN_LATENT_RISKS | Mitigation-Plan mit Tests pro Hochrisiko | 1h pro Item | 🟡 OFFEN | OPT-3..OPT-5 analog |
| LR-4 | PLAN_LATENT_RISKS | Stress-Test-Skript `scripts/run-stress.js` | 3h | 🟡 OFFEN | - |
| LR-5 | PLAN_LATENT_RISKS | Smoke-Test nach Mitigation | 30m | 🟡 OFFEN | - |

### Plan-Audit (L-1..L-9 IST/SOLL-Lücken)

| ID | Plan | Aufgabe | Aufwand | Status | Aktueller Stand |
|:---|:---|:---|:---:|:---|:---|
| L-1 | PLAN_PLAN_AUDIT | ensureGroqModel/ensureOllamaModel POLISHER | - | ✅ BEHOBEN | CONF Pl-7 implementiert |
| L-2 | PLAN_PLAN_AUDIT | Gemini Free-Cache befüllen | - | 🟡 OFFEN | in global score work |
| L-3 | PLAN_PLAN_AUDIT | GateCounter Trend-Analyse | - | 🟡 OFFEN | OPT-5 (✅ DONE v0.25) |
| L-4 | PLAN_PLAN_AUDIT | DB-Snapshot automatisch | - | ✅ BEHOBEN | preflight.js automatic |
| L-5 | PLAN_PLAN_AUDIT | vendor-drift vor Release-Check | - | ✅ BEHOBEN | release.js integriert |
| L-6 | PLAN_PLAN_AUDIT | Player2/FCM Free-Cache | - | 🟡 OFFEN | beide Provider entfernt v0.25 |
| L-7 | PLAN_PLAN_AUDIT | callOllamaBatch handleRateLimits | - | 🟡 OFFEN | via OPT-3 analog |
| L-8 | PLAN_PLAN_AUDIT | Dead-Flag-Cleanup | - | 🟡 OFFEN | siehe DF-Reihe |
| L-9 | PLAN_PLAN_AUDIT | Runtime-Log-Level | - | 🟡 OFFEN | OPT-4 (✅ DONE v0.25) |

### Priorisierung (PR-1..PR-6)

| ID | Plan | Aufgabe | Aufwand | Status | Aktueller Stand |
|:---|:---|:---|:---:|:---|:---|
| PR-1 | PLAN_PRIORISIERUNG | Stufe 1 (P0) OFFEN-Items durcharbeiten | 4h | 🟡 OFFEN | siehe PLAN.md Phase 4 |
| PR-2 | PLAN_PRIORISIERUNG | Stufe 2 (P1) Stabilisierung | 8h | 🟡 OFFEN | siehe PLAN.md Phase 4 |
| PR-3 | PLAN_PRIORISIERUNG | Stufe 3 (P2) Tooling/Score | 12h | 🟡 OFFEN | OPT-Reihe größtenteils commit |
| PR-4 | PLAN_PRIORISIERUNG | Stufe 4 (P3) Doku-Cleanup | 16h | 🟡 OFFEN | partiell DOKU-MODULAR/CLEANUP |
| PR-5 | PLAN_PRIORISIERUNG | Stufe 5 (Backlog) | offen | 🟡 OFFEN | siehe [VISION.md](../../../../VISION.md) |
| PR-6 | PLAN_PRIORISIERUNG | Dependency-Check pro Stufe | 30m | 🟡 OFFEN | - |

### Runtime-Probability (RP-1..RP-5)

| ID | Plan | Aufgabe | Aufwand | Status | Aktueller Stand |
|:---|:---|:---|:---:|:---|:---|
| RP-1 | PLAN_RUNTIME_PROBABILITY | `check-build.js` Validation | 2h | 🟡 OFFEN | löschenderweise erledigt |
| RP-2 | PLAN_RUNTIME_PROBABILITY | Async-DB-Worker (better-sqlite3 in Worker) | 8h | 🟡 OFFEN | OPT-1 in [VISION.md](../../../../VISION.md) |
| RP-3 | PLAN_RUNTIME_PROBABILITY | Argos-Warm-Server | 4h | 🟡 OFFEN | PERF-3 ✅ DONE 2026-07-02 |
| RP-4 | PLAN_RUNTIME_PROBABILITY | 429-Cascade-Detection | 1h | 🟡 OFFEN | OPT-3 ✅ DONE 2026-07-03 |
| RP-5 | PLAN_RUNTIME_PROBABILITY | Runtime-Score-Telemetry-Bridge | 2h | 🟡 OFFEN | runtime_score.js existiert |

---

## 4. CROSS-REFERENCE MAP (Stale → Aktuelles SSOT)

| Altes Item | Aktueller Status | Wo gelöst? |
|:---|:---|:---|
| ST-1 ROOT_SYSTEM_PATHS-Hardcoding | erledigt | `core/index.js` S-010 Modularisierung |
| BT-2 BU-019/BU-026/BU-030 | erledigt | [PLAN.md DONE-INDEX](../../../../PLAN.md#done-index) 2026-07-02 |
| FG-1 Feature-Gap Identifikation | erledigt | FREEZE_INDEX_2 §8/§9/§11 |
| ST-5 Watermark-Stripping | erledigt | P0-1 Commit-Layer |
| ST-6 patchOverrideEnabled | erledigt | P1-1 |
| L-1 Groq/Ollama POLISHER | erledigt | Polish-Arbiter Implementation |
| L-4 DB-Snapshot auto | erledigt | preflight.js:259 |
| L-5 vendor-drift auto | erledigt | release.js |
| L-9 Runtime-Log-Level | erledigt | OPT-4 (Logger dynamisch) |
| RP-3 Argos-Warm-Server | erledigt | PERF-3 |
| RP-4 429-Cascade | erledigt | OPT-3 |
| OPT-3/4/5 Reihe | erledigt | siehe PLAN.md "OPT-3..OPT-5 ✅" |
| L-6 Player2/FCM | obsolet | Beide Provider in v0.24/v0.25 entfernt |
| BT-5 bug-triage-report.js | offen | Priority Backlog |
| DF-Reihe | offen | Priority Backlog |
| LR-Reihe | offen | Priority Backlog |
| BR-Reihe | offen | Priority Backlog |
| OPT-1 Async-DB-Worker | offen | [VISION.md](../../../../VISION.md) (Q3/Q4 Backlog) |

---

## 5. RAW FILES POINTER

Die vollständigen Original-Inhalte der 9 Pläne liegen unverändert in diesem Verzeichnis:

| File | Topic |
|:---|:---|
| [PLAN_BYPASS_REMOVAL.md](PLAN_BYPASS_REMOVAL.md) | 6 Action-Items |
| [PLAN_BUG_TRIAGE.md](PLAN_BUG_TRIAGE.md) | 6 Action-Items |
| [PLAN_DEAD_FLAGS.md](PLAN_DEAD_FLAGS.md) | 5 Action-Items |
| [PLAN_FEATURE_GAPS.md](PLAN_FEATURE_GAPS.md) | 5 Action-Items |
| [PLAN_LATENT_RISKS.md](PLAN_LATENT_RISKS.md) | 5 Action-Items |
| [PLAN_PLAN_AUDIT.md](PLAN_PLAN_AUDIT.md) | 9 Lücken (L-1..L-9) |
| [PLAN_PRIORISIERUNG.md](PLAN_PRIORISIERUNG.md) | 6 Action-Items |
| [PLAN_RUNTIME_PROBABILITY.md](PLAN_RUNTIME_PROBABILITY.md) | 5 Action-Items |
| [PLAN_STABILISIERUNG.md](PLAN_STABILISIERUNG.md) | 9 Action-Items |

**Summe Action-Items:** 47 (vor Konsolidierung verstreut auf 9 Files, jetzt zentral aggregiert).

---

## 6. Snapshot-Policy (Doku-Archivierungs-Konvention)

Erst die Pattern-Definition für Reports (3 Dateien):
- **3 Reports** (v0.25-fertig, zeitpunkt-spezifisch) → `core/archive/docs/reports/2026-07-03/` direkt als Files
- **9 Stale Pläne** (alte Backlogs) → `core/archive/docs/plans/2026-07-03/` als Files + INDEX für Aggregation
- **RimWorld-Plan** (active) → `core/docs/plans/PLAN_RIMWORLD.md` (im Live-Bereich)

**Wann weitere Konsolidierung sinnvoll?**
- Wenn `PLAN_<name>_2026-XX.md` Snapshots existieren, deren Action-Items in PLAN.md DONE-INDEX abgebildet sind.
- Wenn eine PLAN-Datei `status: archived` in den Frontmatter hat aber gleichzeitig im plans/-Verzeichnis liegt.
- Wenn ein neuer Sub-Plan entsteht: erst in `core/docs/plans/` (active) oder `core/archive/docs/plans/<Datum>/` (frozen).

---

*Snapshot erstellt 2026-07-03 während Root-Cleanup. Pattern-Mirror mit `core/archive/docs/reports/2026-07-03/`.*
*Wartung: Wenn PLAN.md DONE-INDEX wächst, sollte diese INDEX.md-Map aktualisiert werden.*
