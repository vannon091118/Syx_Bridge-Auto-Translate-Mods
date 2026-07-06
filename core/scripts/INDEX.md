# 📖 INDEX — core/scripts/ (18 Dateien, ~3.280 LOC + commit_lore/)

> **Generiert:** 2026-06-21 | **Aktualisiert:** 2026-07-02 | **Version:** v0.25.0
> **Zweck:** Referenzbuch für Utility-Scripts — 100% Abdeckung in logischen Chains
> **CL-Refs:** Kanonische Quelle ist `CHANGELOG.md` (Root). Lokale CL-Refs sind Kurzform.

---

## 🔗 Chains — Logische Abhängigkeiten

### Chain A: Release Pipeline (7 Scripts)
```
vendor-utils.js ──► vendor-sync.js ──► check_vendor_drift.js
                                         │
                                         ▼
                                   release.js ──► package.js
                                         │
                                         ▼
                                   sync-version.js ──► update-badges.js
```
- **vendor-utils.js** → `findLatestRelease()`, `walkRelease()`, `computeSha256()` — Shared Utilities
- **vendor-sync.js** → Bidirektionaler Sync (Forward/Reverse/Auto) mit SHA256-Drift-Erkennung
- **check_vendor_drift.js** → DRIFT/MISSING/ORPHANED/STALE_MANIFEST Check zwischen Live-Core und Release-Bundle
- **release.js** → Release-Build (ZIP) + `.build-manifest.json` Generierung
- **package.js** → Release-Paketierung (npm package)
- **sync-version.js** → Version-Synchronisation über 7+ Root-Dateien
- **update-badges.js** → README-Badges auto-generieren aus `npm test`-Output

### Chain B: Quality Gates (3 Scripts)
```
check_syntax.js ──► check_consistency.js ──► build-review-base.js
```
- **check_syntax.js** → Syntax-Check aller JS-Dateien (`node -c`)
- **check_consistency.js** → Konsistenz-Checks (STALE_VERSION, ARCHIVE, Naming, Env, Versionen)
- **build-review-base.js** → Review-Base-Builder (Release-Snapshot für Code-Review)

### Chain C: Operations (3 Scripts)
```
check_argos.js ──► start_ollama.js ──► cleanup_zombies.js
```
- **check_argos.js** → Argos-Installation prüfen/installieren, Sprach-Modelle verwalten
- **start_ollama.js** → Ollama-Start + Modell-Management
- **cleanup_zombies.js** → Zombie-Prozesse bereinigen (Port-3000-Instanzen)

### Chain D: Dev Tools (3 Scripts)
```
gen-index.js ──► fresh-readme.js
                     │
                     ▼
               log_sorter.js
```
- **gen-index.js** → INDEX-Dateien auto-generieren (alle Folder-INDEX.md)
- **fresh-readme.js** → README-Neugenerierung
- **log_sorter.js** → Log-Sortierung und -Analyse

### Chain E: Doc Consistency (1 Script)
```
check_plan_baseline.js
```
- **check_plan_baseline.js** → PLAN.md §K-6 Session-Handoff-Marker vs `git rev-parse HEAD` Drift-Detection
  - Modi: `--warn` (Default, exit 0 + Warning-Print), `--enforce` (exit 1 bei Drift)
  - Erkennt Klassen: DRIFT (n Commits hinter HEAD), NON_ANCESTOR (Force-Push/Rebase), NO_K6_ROW (Marker fehlt)
  - Hot-Path aus Session-Handshahe: Nach Konsolidierungs-Welle muss Marker manuell aktualisiert werden
  - Aufrufbar als: `node core/scripts/check_plan_baseline.js [--enforce] [--planpath PLAN] [--head HASH]`

### Unterverzeichnis: commit_lore/
Eigenständiges Narrative Commit Layer — deterministisch via XorShift128.
`author_system.js`, `story_generator.js`, `rng.js`, `utils.js`, `verify_commit_msg.js` +
11 JSON-Datenquellen (`character_sheets.json`, `plotchain.json`, `writing_rules.json`, …).

---

## 📊 Vollständige Dateiliste

| # | Datei | LOC | Chain | Beschreibung |
|---|-------|-----|-------|--------------|
| 1 | vendor-utils.js | 150 | A | Vendor-Utilities: `findLatestRelease`, `walkRelease`, `computeSha256` |
| 2 | vendor-sync.js | 373 | A | Bidirektionaler Vendor-Sync (Forward/Reverse/Auto) |
| 3 | check_vendor_drift.js | 295 | A | Vendor-Drift: Live-Core vs Release-Bundle |
| 4 | release.js | 95 | A | Release-Build (ZIP) + `.build-manifest.json` |
| 5 | package.js | — | A | Release-Paketierung (npm package) |
| 6 | sync-version.js | 138 | A | Version-Synchronisation (7+ Root-Dateien) |
| 7 | update-badges.js | 204 | A | README-Badges auto-generieren |
| 8 | check_syntax.js | 47 | B | Syntax-Check aller JS-Dateien |
| 9 | check_consistency.js | 323 | B | Konsistenz-Checks (Naming, Env, Versionen) |
| 10 | build-review-base.js | 311 | B | Review-Base-Builder (Release-Snapshot) |
| 11 | check_argos.js | 296 | C | Argos-Installation prüfen/installieren |
| 12 | start_ollama.js | 213 | C | Ollama-Start + Modell-Management |
| 13 | cleanup_zombies.js | 54 | C | Zombie-Prozesse bereinigen |
| 14 | gen-index.js | 166 | D | INDEX-Dateien auto-generieren |
| 15 | fresh-readme.js | 191 | D | README-Neugenerierung |
| 16 | log_sorter.js | 277 | D | Log-Sortierung und -Analyse |
| 17 | **check_plan_baseline.js** | 188 | E | PLAN.md §K-6 Baseline-Drift-Check (warn/enforce Modi) |
| — | **commit_lore/** | — | — | Narrative Commit Layer (14+ Dateien) |
| **—** | **TOTAL** | **~3.388** | **5 Chains** | **18 Dateien + commit_lore/** |

---

## 🔍 Detail-Referenzen (ausgewählte Schlüssel-Scripts)

### check_argos.js (296 LOC)
| Zeile | Funktion | Beschreibung |
|-------|----------|--------------|
| 16 | `getPython()` | Python-Pfad finden (mit Cache) |
| 38 | `clearPythonCache()` | Python-Cache leeren |
| 43 | `isArgosInstalled()` | Argos-Installation prüfen |
| 61 | `clearArgosCache()` | Argos-Cache leeren |
| 65 | `async ensureArgos()` | Argos sicherstellen |
| 109 | `async getAvailableArgosLanguages()` | Verfügbare Sprachen |
| 144 | `async checkArgosLanguages(targetLangs)` | Sprachen prüfen |

### check_vendor_drift.js (295 LOC)
| Zeile | Funktion | Beschreibung |
|-------|----------|--------------|
| 68 | `findLatestRelease()` | Letztes Release-Verzeichnis finden |
| 76 | `isReviewBase(releaseDir)` | Review-Base vs Runtime-Release erkennen |
| 84 | `releaseToSource(relPath, dir)` | Release-Pfad → Source-Pfad mappen |
| 137 | `walkRelease(dir, baseDir)` | Release-Verzeichnis rekursiv scannen |
| 152 | `checkVendorDrift(target?)` | Haupt-Check: DRIFT/MISSING/ORPHANED/STALE_MANIFEST |

### vendor-sync.js (373 LOC)
| Zeile | Funktion | Beschreibung |
|-------|----------|--------------|
| 86 | `findLatestRelease()` | Letztes Release-Verzeichnis finden |
| 98 | `isExcludedByBasename(filePath)` | Exclude-Check: Basename |
| 106 | `isExcludedByDir(filePath)` | Exclude-Check: Verzeichnis-Struktur |
| 184 | `syncForward(src, dest, dryRun)` | Source → Release kopieren |
| 203 | `syncReverse(src, dest, dryRun)` | Release → Source (+ .bak-Backup) |
| 238 | `updateManifest(releasePath)` | .build-manifest.json nach Sync aktualisieren |
| 255 | `runVendorSync(release, dir, dry)` | Haupt-Sync — Analyse + Ausführung |

### update-badges.js (204 LOC)
Generiert README-Badges automatisch aus `npm test`-Output. `--cached` Mode für CI.
**CHANGELOG-Ref:** DD-004 Fix — struktureller Fix gegen Stale-Badges.

---

## 🗑️ Entfernte Dateien (nicht mehr hier)

> Diese Dateien wurden während der Domain-Restrukturierung (v0.23.0) in eigene Ordner verschoben oder gelöscht:

| Datei | Ziel | Grund |
|-------|------|-------|
| db_query.js | `core/DB/` | DB-Domäne |
| db_repair.js | `core/DB/` | DB-Domäne (thin re-export via admin-db.js) |
| db_snapshot.js | `core/DB/` | DB-Domäne |
| db_audit.js | `core/DB/` | DB-Domäne |
| cleanup_argos_stale.js | `core/DB/` | DB-Domäne |
| export_stage2.js | `core/Translation/` | Translation-Domäne |
| test_providers.js | `core/Translation/` | Provider-Test |
| reconstruct.js | gelöscht | Obsolet (DEAD-Code-Cleanup v0.25) |
| redteam_baseline.js | `core/Translation/` | Translation-Domäne |
| reset_now.js | `core/GUI/` | GUI-Reset |
| register_phase2.js | gelöscht | One-shot Injection (DEAD-Code-Cleanup v0.25) |
| migrate_pools.js | gelöscht | One-shot Migration (DEAD-Code-Cleanup v0.25) |
| transform-lang-strings.js | gelöscht | One-shot Migration (DEAD-Code-Cleanup v0.25) |
| verify_commit_msg.js | `core/commit-layer/` | Commit-Layer |
| verify_integrity.js | gelöscht | Obsolet |
| warm-model.js | gelöscht | Obsolet (BU-040) |
| workshop_export.js | `core/GUI/` | GUI-Export |
| runtime_score.js | `core/Translation/` | Translation-Score |

---

*📖 Scripts-INDEX v0.25.0 — 18 Dateien, ~3.388 LOC, 5 Chains, 100% Abdeckung*

