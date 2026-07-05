# 🔭 VISION — SyxBridge v0.25.0+ → v1.0

> **Stand:** 2026-07-05 | **Stand-Back:** 2026-W27 (Beginn Q3) | **Ziel-Horizont:** v1.0 stable = Q4 2027
> **Scope-Regel:** Kein neues Spiel vor v0.30 DONE (ROADMAP.md SSOT).
> **Prinzip:** Tool → Platform. Langfristiges Wachstum ohne Tool-Funktionalität zu blockieren.
> **Verantwortung dieser Datei:** Datum-Ranges, Aufwand, Owner und Definition-of-Done für jedes offene Repo-weite Schritt-Item, das Multi-Game, Workshop-Pipeline, Community-Glossare oder Multi-Instance-Cloud adressiert.
> **Sync-Zuordnung:**
> - **Aktive kurz/mittelfristige Phasen** → [PLAN.md](PLAN.md)
> - **Versionen / Timeline / Checkpoints** → [ROADMAP.md](ROADMAP.md)
> - **Erledigte Items / Historische Snapshots** → `core/archive/docs/FREEZE/` + `core/archive/docs/reports/`
> - **Was wir WERDEN wollen + wie** → diese Datei (VISION.md)

---

## 🧭 Prinzip: Tool → Plattform

SyxBridge startete als **Tool** (Mod → Sprache). Die Plattform-Vision erweitert das in folgende Dimensionen:

| Dimension | Tool (heute) | Plattform (v1.0+) |
|:---|:---|:---|
| **Spiele** | 2 (Songs of Syx ✅, RimWorld 🟢 Phase 1+2 done, Phase 3 offen) | 4 (Songs of Syx, RimWorld, Kenshi, Stardew Valley) |
| **Modder** | Konsumiert Mods | Erstellt + veröffentlicht Übersetzungen im Workshop (1-Click) |
| **Glossare** | Pro Mod isoliert | Community-Glossare geteilt zwischen Spielen + Mods |
| **Distribution** | Lokal (Native + Patch Mode) | Workshop-Pipeline + Docker-Compose + Optional Cloud |
| **Knowledge** | Pro-Run-Score | Cross-User-Score, Lore-Drift-Erkennung |
| **Self-Host** | Localhost | Docker-Compose + Multi-Instance-Locking |

**Falsifikations-Kriterien (Langzeit):**
1. **Messbar:** Quartalsmessung Platform-Wachstum (Multi-Game-Sync-Rate, Community-Glossar-Trefferquote, Workshop-Upload-Rate).
2. **Reproduzierbar:** Multi-Instance-Deployment in 3 Bereitstellungen ohne Drift.
3. **Isoliert:** Platform-Features dürfen Tool-Funktionalität nicht brechen (`npm test` + `check_syntax.js` 100% PASS bleiben).
4. **Reversibel:** Cloud-Pipeline → Local-Mode Migration jederzeit möglich (kein Lock-in).
5. **Negativ getestet:** Tool-only-Modus lauffähig ohne Platform-Features (kein required dependency).

---

## 📅 MEILENSTEIN-PLAN (v0.26 → v1.0)

> **Velocity-Basis:** ~5h/Tag Solo-Plugin-Arbeit, ~3h/Tag Konsolidierung/Cleanup.
> **Bearbeitungs-Reihenfolge:** Erst RimWorld E2E (v0.26) → Scope-Finish (v0.27–v0.30) → Kenshi/SDV → Workshop → Glossare → Cloud-Reife.
> **⚠️ Scope-Regel:** ROADMAP.md ist SSOT für Versionen. v0.30a als RimWorld-Version existiert nicht mehr — RimWorld E2E ist v0.26.

### 🎯 TABELLE 1 — Multi-Game Plugin-Meilensteine

| Spiel | Version | Phasen | Aufwand | Ziel-Datum | Owner | DoD (Definition of Done) |
|:---|:---|:---|:---:|:---|:---|:---|
| **Songs of Syx** | `v0.25` | ✅ DONE — Production | — | 2026-07-02 erledigt | Basher | 100% Coverage, E2E PASS, alle 14 Sprachen übersetzbar |
| **RimWorld** | `v0.26` | 🟡 Phase 3 — RW-17..19: Boundary-Test, E2E-Test, Doku | ~4h | **CP-4.2** (ROADMAP.md) | Vannon | E2E RimWorld-Mod PASS, Plugin-Boundary-Contract vollständig, Dokumentation aktuell |
| **Kenshi** | `v0.31+` | ⚪ Format-Hooks → Adapter-Hooks → Scanner → Exporter → Integration → Tests | ~16h | **2026-07-15** | Ghost | Lua/JSON-Hybrid parst korrekt, Exporter schreibt Workshop-kompatible .cfg-Dateien, Plugin-Boundary-Contract ≥ 90% Coverage |
| **Stardew Valley** | `v0.32+` | ⚪ Hook-Design → Format-Mapping → Integration (JSON-Fokus, geringere Komplexität) | ~12h | **2026-07-25** | Devin | `.zh-CN.json` korrekt verarbeitet, SMAPI-i18n-Sync läuft isoliert, kein Doppel-Plugin-Conflict mit SoS-Glossar |

**Owner-Rollen-Map (Naming Convention):** Basher = Bugfixer, Vannon = User/Regisseur, Ghost = Docs/Archive, Devin = Refactoring/Struktur, Thinker = Root-Cause-Analyse.

---

### 📦 TABELLE 2 — Workshop-Pipeline (Steam Integration)

> **Start nach Scope-Finish (v0.30).** Sequenzielle Phasen — jede baut auf der vorherigen auf.

| Phase | Funktionsumfang | Aufwand | Ziel-Datum | DoD |
|:---|:---|:---:|:---|:---|
| **1. Paket-Builder** | Patch-Mode-Output → Workshop-Asset-Paket (Zip-Struktur, Preview.png, About-Metadata, Translations-Folder) | 3h | **2026-08-05** | `npm run workshop:build` erzeugt kompatiblen Paket-Output ohne manuellen Eingriff |
| **2. Auto-Validation** | README-Sanity, License-Check (MIT/CC-BY), String-Coverage-Map (per File-Type), GameKey-Konformität (RimWorld PackageId / SoS Author.Name) | 2h | **2026-08-10** | Pre-Publish-CI bricht mit aussagekräftiger Fehlermeldung ab, kein fehlerhafter Upload möglich |
| **3. Metadata-Generator** | Auto-Credit-Snippet, Multi-Language-Tag-Generation (ISO 639-1), Asset-Preview-Bild-Generator (Text→Vorschau) | 4h | **2026-08-15** | Lokal erzeugte Assets + Tags in `./dist/workshop/` liegen strukturiert vor |
| **4. One-Click-Publish** | Workshop-Login-API (via Steam Web API Key), Upload-Stream-Integration (Chunked-Upload für große Mods), Metadata-Sync (RimWorld About.xml ↔ SoS _Info.txt Mapping) | 5h | **2026-08-20** | Erfolgreicher Test-Upload auf Steam Workshop, Rückgabe-PublishedFileId, Modder-UX ≤ 3 Klicks |

**Dependency:** RimWorld E2E (v0.26) MUSS DONE sein vor Workshop-Phase 1. Kenshi und SDV MÜSSEN vor Workshop-Phase 4 stable sein. Alle nach v0.30.

---

### 🌐 TABELLE 3 — Community-Glossare

> **Start nach Workshop-Phase 2 DONE.** Schafft die Datenbasis für v1.0-Multi-Game-Wissen.

| Feature | Architektur-Komponenten | Aufwand | Ziel-Datum | DoD |
|:---|:---|:---:|:---|:---|
| **1. Shared-Cache** | DB-Schema-Erweiterung (`community_glossar` Table mit TTL, Cross-Mod/Cross-Spiel IDs), TTL-Cache (24h Default), LRU-Eviction (max 10k Einträge) | 8h | **2026-10-15** | Fallback-Treffer in Fremd-Mods möglich, Glossar-Hit-Rate ≥ 30% gemessen via DB-Stats |
| **2. Lore-Drift-Detection** | Levenshtein-Distance über Owner-Named-Sets, Cross-Mod-Cluster-Analyse (≥ 80% Similarity = Cluster-Member), Dashboard-Reporting | 10h | **2026-11-05** | Inkonsistenzen via Dashboard sichtbar, automatische Warn-Sidebar-Einträge bei Drift > 15% |
| **3. User-Contribution-Flow** | User-Submit-Form (Validierungsregeln: max 200 chars/term), Voting-UI (Up-Vote / Down-Vote mit Reputation-Gating), Maintainer-Merge-Tool (Diff-View + Accept/Reject) | 8h | **2026-11-20** | UI erlaubt PR-ähnlichen Merge-Prozess ohne Datenbank-Zugang, Voting-State persistiert pro User |

**Risks:** Glossar-Spam (Mitigation: Voting + Maintainer-Review), Cross-Game-Konflikte (Mitigation: Glossar-Scoped per GameKey).

---

### ☁️ TABELLE 4 — Multi-Instance + Cloud-Ready Infrastructure

> **Start nach Glossar-Feature 3 DONE.** Bereitet v1.0 stable auf Self-Host- und Cloud-Edge-Cases vor.

| Phase | Infrastruktur-Komponenten | Aufwand | Ziel-Datum | DoD |
|:---|:---|:---:|:---|:---|
| **1. Docker-Compose** | Server + DB (SQLite-Volume) + Argon-Server-Container + Ollama-Container, `docker-compose.yml` Template, `.env`-Propagation (env_file mount), healthchecks | 4h | **2027-02-01** | `docker compose up` startet komplette Umgebung ohne manuellen Schritt, Cleanup mit `docker compose down -v` |
| **2. Multi-Instance-Locking** | DB-Table `instances` (PK + Heartbeat-Timestamp), `acquireInstanceLock()` Pre-flight-Check, Race-Condition-Prevention (transient + permanent Locks) | 6h | **2027-02-15** | Concurrent Syncs crashen Datenbank nicht, Lock-Timeout mit klarer Error-Message bei Kollision |
| **3. Cloud-Worker** | Stateless-Webhook-Calls (Server-push statt Pull), Queue-basierter Translate (RabbitMQ/Redis kompatibel), `.env-Cloud-Mode` (Worker-Nodes via `CLOUD_WORKER_NODE_ID`) | 10h | **2027-04-01** | Jobs werden via Queue an Worker-Nodes übergeben, Server kann horizontal skalieren (Stateless) |

**Dependency:** Glossar Shared-Cache MUSS DONE sein (Cloud-Worker braucht DB-Schema). Docker-Compose ist isoliert von Multi-Instance-Locking — kann parallel laufen.

---

## ✅ KRITISCHE ERFOLGSKRITERIEN (v1.0 stable target)

| Kriterium | Warum | Messung | Ziel-Datum |
|:---|:---|:---|:---|
| **Provider-Robustheit ≥ 95%** | 10+ Provider → keine Single-Point-of-Failures | `runs.jsonl` Aggregat monatlich | Bereits erfüllt v0.25 ✅ |
| **Cache-Hit-Rate ≥ 70%** | Second-Run ≈ kostenlos | DB-Stats pro Run | 2026-Q4 (nach Glossar) |
| **Multi-Game-Plugin-Boundary ≥ 90%** | Kenshi/SDV-RimWorld-Konform | `plugin-boundary-contract` per game | 2026-Q3 (Tabelle 1) |
| **Test-Suite 100% PASS** | Niemand baut Platform gegen Tests | CI Matrix 3 OS × 3 Node | Bereits erfüllt v0.25 ✅ |
| **Provider-Drift-Detection ≤ 5min** | User merkt Degradation schnell | Runtime-Score-Trend | 2026-Q3 |
| **Workshop-Publish-Flow ≤ 3 Klicks** | Modder-UX Akzeptanz | Workflow-Metriken + Modder-Feedback | 2026-08-20 (Tabelle 2 Phase 4) |
| **Community-Glossar-Hit-Rate ≥ 30%** | Reduziert Übersetzungskosten | DB-Cache-Stats nach Glossar-Deployment | 2026-10-15 (Tabelle 3 Phase 1) |
| **Multi-Instance Concurrent-Syncs kein Crash** | Race-Condition-Free | CI-Test mit 2 parallelen Instanzen | 2027-02-15 (Tabelle 4 Phase 2) |

---

## 🧊 ARCHIVIERUNG (Snapshot-Policy)

> **Was wandert wohin, wenn ein Item als DONE markiert wird?**

| Was | Wohin | Trigger |
|:---|:---|:---|
| Abgeschlossene Task-Detail-Reports | `core/archive/docs/reports/YYYY-MM-DD/` | Nach DONE |
| Erledigte PLAN-Phasen-Details | `core/archive/docs/FREEZE/PLAN_MASTER_YYYY-MM-DD.md` | Nach Phasen-Abschluss |
| COMMIT_LAYER Phase 1 (✅ DONE) | `core/archive/docs/reports/2026-07-03/` | 2026-07-03 (DONE) |
| Veraltete VISION-Snapshots | `core/archive/docs/FREEZE/VISION_<datum>_<trigger>.md` | Bei Supersession (z.B. nach v1.0) |
| DB-Audit-Reports | `core/archive/docs/reports/YYYY-MM-DD/` | Nach DB-Reset |
| Alte CHANGELOG-Bulk-Einträge | `core/archive/docs/FREEZE/CHANGELOG_FREEZE_*.md` | Nach Major-Phase |
| Veraltete PLANs / Strategien | `core/archive/docs/FREEZE/PLAN_<name>_<date>.md` | Nach Supersession |

**Wichtig:** Root bleibt SSOT. Archive ist **historische Referenz**, niemals Quelle für aktive Items.

---

## 📊 Synergie mit anderen Root-Dateien

| Datei | Verantwortung | NICHT-Verantwortung (VISION owns) |
|:---|:---|:---|
| **PLAN.md** | Aktive Phasen-Tasks, ROI, Reihenfolge | Datum-Ranges, Owner (außerhalb aktiver Phasen) |
| **ROADMAP.md** | Versions-IDs, Checkpoints, Timeline | Aufwand-Schätzungen pro Phase |
| **CHANGELOG.md** | Auto-managed Commit-Historie | Was-WIRD-gemacht (geplant) |
| **VISION.md** ⬅️ | Datum-Ranges, Owner, DoD pro Langzeit-Item, Milestone-Tabellen | Detaillierte Phasen-Ausführung (→ PLAN) |

---

## 📋 Action-Checkliste für den nächsten Agent

> **Wenn du als nächster Agent dieses Repository übernimmst, gehe so vor:**

1. **Prüfe Scope-Finish:** Ist v0.30 (Polish-Pass) erreicht? Falls nein → ROADMAP.md Checkpoints CP-4.1–CP-5 abarbeiten.
2. **Prüfe RimWorld:** Sind RW-17..19 (Boundary-Test, E2E-Test, Doku) DONE? Falls nein → v0.26 Scope abschließen.
3. **Prüfe Kenshi:** Wurde `core/Translation/plugins/KenshiPlugin.js` + `plugin-registry.js` Eintrag erstellt? Falls nein → erst nach v0.30 starten.
4. **Prüfe Workshop:** Existiert `core/scripts/workshop-builder.js`? Falls nein → erst nach v0.30 starten.
5. **Prüfe Push-Status:** Vergleiche `git log origin/main..HEAD`. Falls lokale Commits vorhanden → `git push origin main` zuerst.

---

*Rebuilt 2026-07-03 — Actionable Langzeit-Roadmap. Vorher: vague "~16h"-Schätzungen ohne Datum/Owner. Nachher: 4 konkrete Milestone-Tabellen mit Datum 2026-07-05 → 2027-04-01, Owner, Aufwand und Definition-of-Done pro Phase — direkter Handlungs-Pfad für den nächsten Agent.*

