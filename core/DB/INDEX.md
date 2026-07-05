# 📖 INDEX — core/DB/ (6 Dateien)

> **Version:** v0.25.0 | **Stand:** 2026-07-02 | **Aktualisiert:** 2026-07-05
> **Zweck:** Referenzbuch für die Datenbank-Schicht
> **CL-Refs:** Kanonische Quelle ist `../../CHANGELOG.md`.

---

## Dateien

| Datei | LOC | Funktionen | Beschreibung |
|-------|-----|------------|--------------|
| db.js | 528 | 14 | SQLite Connection, Init, PRAGMAs, Migration, WAL-Mode |
| db_query.js | 138 | 7 | DB Query Layer, CLI Reports |
| db_stats.js | 163 | 5 | DB Statistics, Stats-Endpoint |
| db_snapshot.js | 303 | 3 | DB Snapshots, Auto-Cleanup |
| preflight.js | 402 | 5 | Preflight Checks, Auto-Repair, WAL-Checkpoint |
| admin-db.js | ~200 | 6 | Admin-DB: Repair, CLI main(), createAdminDb() (merged aus db_repair.js) |

## db.js
| Zeile | Funktion | Beschreibung |
|-------|----------|--------------|
| 30 | connect() | Verbindet zur Datenbank (synchron mit better-sqlite3) |
| 47 | withBusyRetry(fn) | Retry-Logik mit exponential backoff für SQLITE_BUSY |
| 68 | run(sql, params) | Führt SQL-Query aus, Promise-wrapped Statement#run() |
| 79 | get(sql, params) | Holt einzelne Zeile, Promise-wrapped Statement#get() |
| 92 | all(sql, params) | Holt alle Zeilen, Promise-wrapped Statement#all() |
| 108 | connectReadOnly() | Legacy-Wrapper für WAL-Modus Reads |
| 113 | allReadOnly(sql, params) | Delegiert an all() |
| 120 | addColumnIfMissing(table, column, type) | Fügt Spalte nur hinzu wenn nicht existent |
| 135 | init() | Initialisiert Schema, führt Migrationen durch |
| 440 | migrateRiskScore() | Migriert risk_score-Spalte in translation_revisions |
| 450 | getMetricsSnapshot() | Lädt model_task_metrics in synchrone Map |
| 481 | beginTransaction() | Startet Transaktion für Batch-Writes |
| 490 | checkpointWal(mode) | WAL checkpoint (PASSIVE/FULL/TRUNCATE) |
| 499 | commitTransaction() | Commitet Transaktion + passive checkpoint |
| 508 | rollbackTransaction() | Rollbackt Transaktion |

## db_query.js
| Zeile | Funktion | Beschreibung |
|-------|----------|--------------|
| 63 | output(data) | Gibt Daten als JSON oder console.table aus |
| 71 | runQuery(sql, params) | Führt SQL-Query aus (SELECT oder DML) |
| 85 | reportFull() | Vollständiger DB-Report |
| 89 | reportLive() | Live-Metriken für laufende Übersetzung |
| 93 | reportPostRun() | Post-Run Report für Vergleich |
| 100 | reportProviders() | Provider-Übersichtsstatistik |
| 105 | done(code) | Schließt DB und beendet Prozess |

## db_stats.js
| Zeile | Funktion | Beschreibung |
|-------|----------|--------------|
| 11 | openReadonlyDb() | Öffnet DB im Readonly-Modus |
| 15 | getWalSizeBytes() | Gibt WAL-Dateigröße in Bytes zurück |
| 23 | reportFull(db) | Volle Statistik-Abfrage (meta, providers, flags, scores, work) |
| 92 | reportLive(db) | Live-Statistik-Abfrage (meta, providers, stages) |
| 125 | reportProviders(db) | Provider-Split Statistik |
| 143 | getDbStats(mode) | Zentraler Stats-Endpunkt für CLI/GUI |

## db_snapshot.js
| Zeile | Funktion | Beschreibung |
|-------|----------|--------------|
| 239 | cleanupSnapshots(keepN) | Löscht alte Snapshots, behält nur letzten N |
| 285 | _cleanupOldSnapshots() | Interner Wrapper für Auto-Cleanup |
| 296 | _findNextSnapshotNumber() | Ermittelt nächste Snapshot-Nummer für Trend-Report |

## preflight.js
| Zeile | Funktion | Beschreibung |
|-------|----------|--------------|
| 20 | createPreflight(dbManager) | Factory-Funktion, erstellt Preflight-Instanz |
| 28 | runPreflight(options) | Hauptroutine: Check, Repair, Report |
| 209 | countIssues() | Aggregiert alle Issue-Kategorien in einem Query |
| 241 | runRepairs(issues) | Delegiert Reparaturen an admin-db.js (createAdminDb) |
| 290 | writeReport(report) | Schreibt PREFLIGHT_LATEST.md Report |

> **2026-07-05:** db_repair.js → admin-db.js gemerged (AUDIT-003). preflight.js nutzt createAdminDb(dbManager) direkt.

*📖 DB-INDEX v0.25.0*
