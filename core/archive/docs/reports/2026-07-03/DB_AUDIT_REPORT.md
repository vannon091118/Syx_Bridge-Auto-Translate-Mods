# 📊 SyxBridge Datenbank-Audit Report
> **Erstellt:** 2026-07-03 06:10 UTC+2  
> **Aktualisiert:** 2026-07-03 06:25 UTC+2 (Run-Auswertung + Cleanup-Ergebnisse)  
> **Aktion:** DB-Restore + Datenvergleich + Cleanup + Run-Auswertung  
> **Autor:** Buffy (AI Assistant)

---

## 1. Zusammenfassung

Die `translations.db` wurde auf den Stand **2026-07-02 00:22 (pre-reset-v0.25a)** zurückgesetzt, da der vorherige Zustand stark degradiert war (30% flagged, 53% unübersetzt). Die wiederhergestellte DB ist sauberer, hat aber ebenfalls noch Optimierungsbedarf.

### ⚠️ Kritische Befunde
| Metrik | Vorher (degradiert) | Nachher (restored) | Bewertung |
|--------|---------------------|-------------------|-----------|
| Translations | 4,355 | 4,256 | ✅ OK |
| Flagged | 1,321 (30.3%) | 666 (15.6%) | ✅ Besser |
| Unübersetzt (src==tgt) | 2,302 (52.9%) | 2,438 (57.3%) | ⚠️ Noch hoch |
| Low Quality (<50) | 601 (13.8%) | 1,017 (23.9%) | ⚠️ Höher |
| Ø Qualität | 82.7 | 74.3 | ⚠️ Tiefer |
| Revisions | 60,101 | 29,232 | ✅ Reduziert |
| Glossary Terms | 775 | 668 | ✅ OK |

---

## 2. DB-Zustände im Vergleich

### 2.1 Aktuell (restored) — `pre-reset-v0.25a`
- **Datei:** `core/translations.db` (11 MB)
- **Quelle:** `core/archive/dbold/translations_2026-07-02_002214_pre-reset-v0_25a.db`
- **Zeitpunkt:** 2026-07-02 00:22:14

| Metrik | Wert |
|--------|------|
| Translations | 4,256 |
| Flagged | 666 (15.6%) |
| Unübersetzt (src==tgt) | 2,438 (57.3%) |
| Low Quality (<50) | 1,017 (23.9%) |
| Ø Qualität | 74.3 |
| Glossary Terms | 668 |
| Revisions | 29,232 |
| Processed Files | 434 |
| Runs | 15 |

**Provider-Verteilung:**
| Provider | Anteil | % |
|----------|--------|---|
| openrouter | 2,572 | 60.4% |
| native_runtime | 742 | 17.4% |
| google_free | 490 | 11.5% |
| groq | 216 | 5.1% |
| custom_api | 123 | 2.9% |
| nvidia | 52 | 1.2% |
| fcm | 39 | 0.9% |
| native_fallback | 15 | 0.4% |
| argos | 7 | 0.2% |

**Audit-Stufen:**
| Stage | Anzahl | % |
|-------|--------|---|
| Stage 2 (vollständig) | 2,970 | 69.8% |
| null (unauditiert) | 1,099 | 25.8% |
| Stage 1 (partial) | 187 | 4.4% |

**Flag-Gründe:**
| Grund | Anzahl |
|-------|--------|
| stale_unflagged | 502 |
| stale_retranslate | 145 |
| all_routes_failed | 15 |
| free_machine_translation\|source_reused | 3 |
| free_machine_translation | 1 |

---

### 2.2 Vorher (degradiert) — vor Restore
- **Datei:** `core/translations.db` (20 MB)
- **Zeitpunkt:** 2026-07-03 01:23

| Metrik | Wert |
|--------|------|
| Translations | 4,355 |
| Flagged | 1,321 (30.3%) |
| Unübersetzt (src==tgt) | 2,302 (52.9%) |
| Low Quality (<50) | 601 (13.8%) |
| Ø Qualität | 82.7 |
| Glossary Terms | 775 |
| Revisions | 60,101 |
| Processed Files | 613 |
| Runs | 34 |

**Provider-Verteilung:**
| Provider | Anteil | % |
|----------|--------|---|
| openrouter | 1,967 | 45.2% |
| native_runtime | 1,025 | 23.5% |
| google_free | 491 | 11.3% |
| native_proper_noun | 452 | 10.4% |
| groq | 288 | 6.6% |
| custom_api | 37 | 0.8% |
| argos | 37 | 0.8% |
| nvidia | 36 | 0.8% |
| fcm | 12 | 0.3% |
| native_fallback | 10 | 0.2% |

**Flag-Gründe:**
| Grund | Anzahl |
|-------|--------|
| native_reuse | 452 |
| stale_retranslate | 437 |
| stale_unflagged | 382 |
| terminology_violation_persistent | 36 |
| all_routes_failed | 10 |
| free_machine_translation\|source_reused | 3 |
| free_machine_translation | 1 |

---

### 2.3 Archive-Vergleich

| DB | Größe | Translations | Flagged | Sprache |
|----|-------|-------------|---------|---------|
| pre-reset-v0.25a (07-02 00:22) | 11 MB | 4,256 | 666 (15.6%) | German |
| Preflight (07-02 15:22) | 17 MB | — | — | — |
| Preflight (07-02 19:49) | 19 MB | — | — | — |
| Preflight (07-03 01:22) | 19 MB | 4,355 | 1,276 (29.3%) | German |
| Preflight (07-03 05:08) | 1.6 MB | 988 | 3 (0.3%) | German |
| **Degradiert (vor Restore)** | **20 MB** | **4,355** | **1,321 (30.3%)** | **German** |

> **Hinweis:** Die Preflight-DB vom 07-03 05:08 (1.6 MB, 988 Translations) ist ein Reset-Zustand nach einem frischen Run — sehr sauber (nur 3 flagged) aber nur 988 Einträge. Nicht als Restore-Quelle geeignet.

---

## 3. System-Konfiguration

### 3.1 Aktuelle `.env`-Einstellungen
| Key | Wert | Bewertung |
|-----|------|-----------|
| TARGET_LANG | French | ⚠️ Französisch — DB hat nur German-Einträge |
| PRIMARY_PROVIDER | puter | ⚠️ Puter-Token fehlte (jetzt via GUI eingebbar) |
| PRIMARY_MODEL | claude-sonnet-5 | ✅ Gutes Modell |
| NATIVE_MODE | true | ✅ Standard |
| PATCH_MODE_ENABLED | false | ℹ️ Patch Mode deaktiviert |
| BATCH_SIZE | 24 | ✅ OK |
| GAME | songs_of_syx | ✅ Korrekt |
| PUTER_ENABLED | true | ✅ |
| OLLAMA_CLOUD_ENABLED | true | ✅ |
| GRAMMAR_CHECK | true | ✅ |

### 3.2 Provider-Status
| Provider | Keys konfiguriert | Status |
|----------|-------------------|--------|
| Gemini | ✅ | Aktiv |
| Groq | ✅ | Aktiv |
| OpenRouter | ✅ | Aktiv |
| NVIDIA | ✅ | Aktiv |
| OpenAI | ⚠️ | 401-Fehler (Key abgelaufen?) |
| Puter | ⚠️ | War leer — jetzt via GUI eingebbar |
| Custom API | ✅ | Aktiv |
| Argos | ✅ | Lokal installiert |
| Ollama | ✅ | Cloud aktiv |

---

## 4. Patches & Mods

### 4.1 Übersetzte Mods (8 Patches — nach Bereinigung)
| Patch | Größe | Sprache |
|-------|-------|--------|
| Hunter_Expanded_GERMAN_German | 105K | DE |
| Hunter_erweitert_DEUTSCH_Deutschland_GERMAN_FRENCH_French | 105K | FR |
| Traits_Expanded_GERMAN_German | 206K | DE |
| Merkmale_Erweitert_DEUTSCH_GERMAN_FRENCH_French | 206K | FR |
| Vargen_Rennen_GERMAN_German | 4.9M | DE |
| Vargen_Rennen_GERMAN_FRENCH_French | 4.9M | FR |
| Zus_tzliche_Informationen_GERMAN_German | 3.2M | DE |
| Zus_tzliche_Informationen_GERMAN_FRENCH_French | 3.2M | FR |

**Gesamtgröße:** 17 MB (vorher 39 MB)  
**Backups:** 8.3 MB (4 Mod-Backups in `core/backups/`)

### 4.2 Bereinigte Duplikate
✅ **11 Duplikate gelöscht** — Datei-Inhalte via MD5-Hash als identisch bestätigt:
- Hunter: 2 DE-Duplikate + 1 FR-Duplikat
- Traits/Merkmale: 2 DE-Duplikate + 1 FR-Duplikat
- Vargen: 2 DE-Duplikate + 1 FR-Duplikat
- Extra Info: 1 DE-Duplikat + 1 FR-Duplikat

**Ersparnis: ~22 MB**

---

## 5. Datenträger-Nutzung

| Verzeichnis | Vorher | Nachher | Beschreibung |
|-------------|--------|---------|--------------|
| `core/patches/` | 39 MB | 17 MB | Übersetzte Mod-Patches (11 Duplikate gelöscht) |
| `core/archive/dbold/` | 137 MB | 13 MB | DB-Archive (7 alte Snapshots gelöscht) |
| `core/backups/` | 8.3 MB | 8.3 MB | Mod-Backups (4 Stück) |
| `core/translations.db` | 20 MB | 11 MB | Aktive DB (restored) |
| `core/DB/translations.db` | 4.0 MB | 4.0 MB | Kopie (GUI-intern) |
| **Gesamt** | **~199 MB** | **~53 MB** | **Ersparnis: ~146 MB (73%)** |

---

## 6. Bekannte Bugs & Probleme

### 6.1 Behoben in dieser Session
| Bug | Status | Datei |
|-----|--------|-------|
| BU-031: EN→XX Translation-Blockade (Suffix-Heuristik) | ✅ Fixed | `translation-quality.js` |
| BU-032: Puter fehlte im GUI Key-Modal | ✅ Fixed | `ui-data.js`, `ui-settings.js` |
| BU-033: .bak-Backups in AppData statt BACKUP_ROOT | ✅ Fixed | `runtime-ops.js` |
| BU-034: Mods-Tab CSS fehlend (nie sichtbar) | ✅ Fixed | `index.html` |
| BU-035: Runtime-Score als Floating-Panel statt Insight | ✅ Fixed | `index.html`, `ui-data.js` |

### 6.2 Offene Probleme
| Problem | Priorität | Beschreibung |
|---------|-----------|--------------|
| OpenAI Key ungültig (401) | 🔴 Hoch | Key erneuern oder entfernen |
| 57% unübersetzte Einträge | 🟡 Mittel | Viele src==tgt in DB — Re-Translation nötig |
| TARGET_LANG=French aber DB=German | 🟡 Mittel | DB enthält nur DE-Einträge, FR-Run nötig |
| Run #15 stuck (running) | 🟡 Mittel | In DB-Tabelle nie abgeschlossen |
| 12× all_routes_failed | 🟡 Mittel | Provider-Failures → native_fallback |

---

## 7. Empfohlene nächste Schritte

1. **OpenAI Key erneuern** — 401-Fehler blockiert einen Provider
2. **Puter-Token im GUI eingeben** — Settings → API Keys → Puter
3. **Französisch-Run starten** — DB ist restored, Provider konfiguriert
4. **EN→XX Fix validieren** — Französisch-Run sollte jetzt englischen Quelltext korrekt übersetzen
5. **Archive aufräumen** — Alte DB-Snapshots löschen (saves ~120 MB)
6. **Patch-Duplikate bereinigen** — Identische Patches zusammenführen

---

## 8. Run-Auswertung

### 8.1 Run-Statistiken
| Metrik | Wert |
|--------|------|
| Gesamt-Runs (runs.jsonl) | 26 |
| Erfolgreich | 25 (96.2%) |
| Fehlgeschlagen | 1 (Run #17) |
| Gate-Counter-Runs (logs/runs.jsonl) | 6 |
| Route-Failures (Logs) | 12× `all_routes_failed` |
| Native-Fallback aktiviert | 12× |

### 8.2 Letzter erfolgreicher Run
| Metrik | Wert |
|--------|------|
| Strings verarbeitet | 48,288 |
| Neu übersetzt | 226 |
| Aus Cache | 455 |
| Provider | puter → native_fallback |
| Self-Evaluation | 85.0% |
| A/B-Polish | Übersprungen (< 2 Provider) |

### 8.3 Runtime Score
| Metrik | Wert |
|--------|------|
| Global Score | 90.1% (berechnet 2026-06-21) |
| Beste Kategorie | casual (97.5%) |
| Schlechteste Kategorie | offline (60.0%) |

### 8.4 DB-Runs-Tabelle (pre-reset DB)
| Run | Datum | Status | Modus |
|-----|-------|--------|-------|
| #15 | 2026-07-01 23:36 | ⚠️ running (stuck) | sync |
| #14 | 2026-07-01 23:33 | ✅ success | sync |
| #13 | 2026-07-01 23:30 | ✅ success | sync |
| #12 | 2026-07-01 22:38 | ✅ success | sync |
| #11 | 2026-07-01 22:35 | ✅ success | sync |
| #10 | 2026-07-01 22:28 | ✅ success | sync |
| #9 | 2026-07-01 22:25 | ✅ success | sync |

### 8.5 Provider-Fehler-Analyse
| Problem | Häufigkeit | Auswirkung |
|---------|------------|------------|
| all_routes_failed | 12× | Batch → native_fallback |
| Puter nicht konfiguriert | Letzter Run | Fallback-Kette aktiviert |
| OpenAI 401 | Unbekannt | Provider blockiert |
| A/B-Polish übersprungen | Letzter Run | Keine Qualitätsvergleiche |

---

## 9. Cleanup-Ergebnisse

### 9.1 Patch-Bereinigung
- **Gelöscht:** 11 Duplikate (via MD5-Hash bestätigt)
- **Ersparnis:** 22 MB (39 MB → 17 MB)
- **Verbleibend:** 8 Patches (je 1 DE + 1 FR pro Mod)

### 9.2 Archive-Bereinigung
- **Gelöscht:** 7 alte Preflight-Snapshots + WAL/SHM-Dateien
- **Ersparnis:** 124 MB (137 MB → 13 MB)
- **Verbleibend:** 2 Dateien (Restore-Source + neuester Preflight)

### 9.3 Gesamtersparnis
| Bereich | Vorher | Nachher | Ersparnis |
|---------|--------|---------|----------|
| Patches | 39 MB | 17 MB | 22 MB |
| Archive | 137 MB | 13 MB | 124 MB |
| **Gesamt** | **176 MB** | **30 MB** | **146 MB (83%)** |

---

## 10. DB-Restore-Log

```
[06:07] Backup erstellt: translations.db.bak-current-20260703_0607xx
[06:07] Restore: translations_2026-07-02_002214_pre-reset-v0_25a.db → translations.db
[06:07] Verifiziert: 4,256 translations, 666 flagged ✅
[06:10] Report erstellt: DB_AUDIT_REPORT.md
```

---

## 11. Empfohlene nächste Schritte (priorisiert)

1. 🔴 **OpenAI Key erneuern** — 401-Fehler blockiert einen wichtigen Provider
2. 🔴 **Puter-Token im GUI eingeben** — Settings → API Keys → Puter → Token einfügen
3. 🟡 **Französisch-Run starten** — EN→XX Fix ist implementiert, DB ist restored
4. 🟡 **Run #15 stuck bereinigen** — Status in DB auf 'failed' setzen
5. 🟢 **DB-Desktop-Kopie syncen** — `core/DB/translations.db` mit restored DB synchronisieren

---

*Report generiert von SyxBridge AI Assistant (Buffy)  
*Letztes Update: 2026-07-03 06:25 UTC+2*
