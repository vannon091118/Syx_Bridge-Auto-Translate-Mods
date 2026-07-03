# 🔭 VISION — SyxBridge v0.25.0-alpha+

> **Stand:** 2026-07-03 | **Status:** Long-Term-Plattform-Wachstum
> **Prinzip:** Tool → Platform. Alle offenen Repository-weiten Schritte, die das langfristige Wachstum **nicht aufhalten**, sondern **unterstützen**, landen hier.
> **Sync-Zuordnung:**
> - **Aktive kurz/mittelfristige Phasen** → [PLAN.md](PLAN.md)
> - **Versionen / Timeline / Checkpoints** → [ROADMAP.md](ROADMAP.md)
> - **Erledigte Items / Historische Snapshots** → `core/archive/docs/FREEZE/` + `core/archive/docs/reports/`
> - **Was wir WERDEN wollen** → diese Datei (VISION.md)

---

## 🧭 Prinzip: Tool → Plattform

SyXBridge startete als **Tool** (Mod → Sprache). Die Plattform-Vision erweitert das in folgende Richtungen:

| Dimension | Tool (heute) | Plattform (Langzeit) |
|:---|:---|:---|
| **Spiele** | 1 aktiv (Songs of Syx), 1 Stub (RimWorld) | n Spiele (Kenshi, Stardew Valley, …) |
| **Modder** | Konsumiert Mods | Erstellt + veröffentlicht Übersetzungen im Workshop |
| **Glossare** | Pro Mod isoliert | Community-Glossare, geteilt zwischen Spielen |
| **Distribution** | Lokal (Native + Patch Mode) | Workshop-Pipeline, Cloud-Worker, Multi-Tenant |
| **Knowledge** | Pro-Run-Score | Cross-User-Score, Lore-Drift-Erkennung |
| **Self-Host** | Localhost | Docker-Compose, Multi-Instance |

**Falsifikation (Langzeit):**
1. **Messbar:** Jedes Platform-Wachstums-Metrik wird quartalsweise gemessen (Multi-Game-Sync-Rate, Community-Glossar-Trefferquote,…)
2. **Reproduzierbar:** Multi-Instance-Deployment in 3 Bereitstellungen ohne Drift.
3. **Isoliert:** Platform-Features dürfen Tool-Funktionalität nicht brechen (Test-Suite bleibt 100% PASS).
4. **Reversibel:** Migration von Cloud-Pipeline zurück zu Local-Mode immer möglich.
5. **Negativ getestet:** Tool-only-Modus muss immer noch lauffähig bleiben (kein Feature-Blocker).

---

## 🟢 OFFENE Repository-weite Schritte (Land in VISION)

> **Konvention:** Was offen UND langfristig wachstumsunterstützend ist, lebt hier.
> Was offen ABER rein kurzfristige Ausführung ist, lebt in [PLAN.md](PLAN.md).
> Detailplan + ROI pro Item: siehe [PLAN.md](PLAN.md) Phase-Verweise.

### 🎯 Multi-Game Universe (Phase v0.27+ → v1.0)

| Spiel | Adapter-Status | Sync-Status | Aufwand | Impact |
|:---|:---|:---|:---:|:---|
| **Songs of Syx** | ✅ Vollständig | ✅ Production | — | Foundation |
| **RimWorld** | 🟡 16/19 Adapter+Scanner | 🟡 XML-Parser + Scanner ✅, E2E offen | ~3h | 🔴 |
| **Kenshi** | ⚪ Design | ⚪ Stub | ~16h | 🔴 |
| **Stardew Valley** | ⚪ Design | ⚪ Stub | ~16h | 🔴 |

### 🏗 Plattform-Infrastructure (Phase v0.25 Backlog → v1.0)

| Task | Quelle | Beschreibung | Vision-Rolle |
|:---|:---|:---|:---|
| **CI-3** sync-controller.js | PLAN Phase 4 | index.js Modularisierung (~120 LOC Rest) | Tool-Konsolidierung |
| **CI-4** Security-Hardening | PLAN Phase 4 | CSP-Header, Token-Gate für GUI bei externer Exposition | Platform-Voraussetzung |
| **OPT-1** Async-DB-Worker | PLAN + VISION alt | Better-sqlite3 in Worker-Thread | Platform-Performance |
| **OPT-2** Argos Warm-Server | PLAN + VISION alt | Persistenter Python-Prozess | Tool-Polish (Hybride Platform-Vorbereitung) |
| **OPT-3** 429-Cascade | PLAN | Circuit-Breaker (✅ DONE 2026-07-03, war VISION-Source) | n/a |
| **OPT-4** Runtime-Log-Level | PLAN | Dynamische Filterung (✅ DONE 2026-07-03) | n/a |
| **OPT-5** GateCounter-Trends | PLAN | Auto-Eskalation (✅ DONE 2026-07-03) | n/a |

### ✍ Commit-Layer Evolution (Phase 2 Stubs aus TEMPLATE_ENGINE_REWORK)

> **Quelle:** `core/archive/docs/reports/2026-07-03/COMMIT_LAYER_REWORK_CHECKLIST.md` Phase 2 (offene Stubs).

| Feature | Status | Vision-Rolle |
|:---|:---|:---|
| **Character Learning System** | ⚪ Design | Domain-Affinity lernt aus History; Beziehungs-Scores evolvieren |
| **Theme Detection System** | ⚪ Design | Narrative-Arc-Erkennung über Commit-Chains |
| **Relationship-Score Evolution** | ⚪ Design | Plotchain-basiertes Scoring statt Heuristik |
| **Mood-History Analysis** | ⚪ Design | Sequenzielle Mood-Konsistenz über Sessions |
| **Arc-Progress Calculation** | ⚪ Design | Theme-Continuity-Tracking |

### 🌐 Community-Glossare (Phase v0.30+ → v1.0)

| Feature | Status | Vision-Rolle |
|:---|:---|:---|
| **Shared Glossary Cache** | ⚪ Design | Cross-Mod, Cross-Spiel Glossar-Mapping |
| **Lore-Drift-Detection** | ⚪ Design | Erkennt inkonsistente Übersetzungen über Mods hinweg |
| **Workshop-Translation-Pipeline** | ⚪ Design | EN→DE Patch-Mode → Workshop-Upload direkt aus GUI |
| **Community-Contribution-Flow** | ⚪ Design | User-Validierung, Voting, Merge-Requests für Glossare |

### 🔍 Roadmap zu v1.0

```
v0.25 (jetzt)         GUI, i18n, DB-Härtung, Vendor-Sync, Visual Polish
   ↓
v0.27-0.30a           RimWorld vollständig
   ↓
v1.0 alpha            + Kenshi OR Stardew Valley Plugin
                      + Shared Community-Glossare
                      + Workshop-Pipeline
   ↓
v1.0 stable           + Multi-Instance
                      + Cloud-Pipeline (optional)
                      + Cross-User Score-System
```

---

## ✅ KRITISCHE ERFOLGSKRITERIEN (Langzeit)

| Kriterium | Warum | Wer misst |
|:---|:---|:---|
| **Provider-Robustheit ≥ 95%** | 10+ Provider → keine Single-Point-of-Failures | Router-Stats, aggregated by month |
| **Cache-Hit-Rate ≥ 70%** | Second-run = nearly-free | DB stats, runs.jsonl |
| **Multi-Game-Plugin-Boundary ≥ 90%** | Kenshi/Stardew müssen ≤ Songs-of-Syx sein | plugin-boundary-contract per game |
| **Test-Suite 100% PASS** | Niemand darf Platform-Features gegen Tests bauen | CI (3 OS × 3 Node) |
| **Provider-Drift-Detection in ≤ 5min** | Wenn ein Provider degradiert → User merkt es schnell | Runtime-Score Trend |
| **Workshop-Publish-Flow ≤ 3 Klicks** | Modder-UX | Workflow-Metriken |

---

## 🧊 Archivierung (Snapshot-Policy)

> **Was wandert wohin wenn fertig?**

| Was | Wohin | Trigger |
|:---|:---|:---|
| Abgeschlossene Task-Detail-Reports | `core/archive/docs/reports/YYYY-MM-DD/` | Nach DONE |
| Erledigte PLAN-Phasen-Details | `core/archive/docs/FREEZE/PLAN_MASTER_YYYY-MM-DD.md` | Nach Phasen-Abschluss |
| COMMIT_LAYER Phase 1 (✅) | `core/archive/docs/reports/2026-07-03/` | 2026-07-03 (DONE) |
| DB-Audit-Reports | `core/archive/docs/reports/YYYY-MM-DD/` | Nach DB-Reset |
| Alte CHANGELOG-Bulk-Einträge | `core/archive/docs/FREEZE/CHANGELOG_FREEZE_*.md` | Nach Major-Phase |
| Veraltete PLANs / Strategien | `core/archive/docs/FREEZE/PLAN_<name>_<date>.md` | Nach Supersession |

**Wichtig:** Root bleibt SSOT. Archive ist **historische Referenz**, niemals Quelle für aktive Tasks.

---

## 📊 Synergie mit anderen Root-Dateien

| Datei | Verantwortung | NICHT-Verantwortung (Vision owns) |
|:---|:---|:---|
| **PLAN.md** | Aktive Phasen-Tasks, ROI, Reihenfolge | Langzeit-Items außerhalb aktiver Phasen |
| **ROADMAP.md** | Versions-IDs, Checkpoints, Timeline | Was-WERDEN-wir (Zielzustand-Beschreibung) |
| **CHANGELOG.md** | Auto-managed Commit-Historie | Was-WIRD-gemacht (geplant) |
| **VISION.md** ⬅️ | Langzeit-Items, Multi-Game-v1.0+, Plattform-Wachstum, Tool→Platform | Detaillierte Phasen-Ausführung (→ PLAN) |

---

*Restructured 2026-07-03 — Root Cleanup Consolidation. Vorher: stale "Aktueller Stand"-Sync mit veralteten Zahlen (8 Provider, 84 Tests, 5 Bugs). Nachher: Saubere Tool→Platform-Architektur mit expliziter OFFEN-LISTE.*
