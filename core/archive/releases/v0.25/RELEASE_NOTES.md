# 🟢 SyxBridge v0.25.0-alpha — RELEASE NOTES

> **Codename:** "Das Command Center"  
> **Datum:** 2026-07-04  
> **Narrator:** Buffy | **Model:** deepseek-v4-pro  
> **Tests:** 140 PASS · 287 Assertions · 134 Syntax-Checks

---

## 🆕 Neue Features

### 🖥 Dashboard Command Center
Das Dashboard wurde von einem Canvas mit 4 schwebenden Overlay-Karten zu einem vollwertigen **Command Center** umgebaut:

- **Hero Metrics Row:** 4 große Live-Karten — Pipeline-Status, DB-Einträge, Avg Score, Runtime Score
- **System Health Panel:** CPU/RAM-Last, Service-Dots (Argos/Ollama/NVIDIA), Preflight-Status
- **Provider Uplink:** Alle Provider mit Erfolgsraten und Fortschrittsbalken
- **Live Translation Stream:** SSE-DB-Samples mit farbcodierten Phasen
- **Hall of Fame Leaderboard:** Integrierte Bestenliste
- **Quick Actions:** SYNC-Button und QA-Override direkt im Dashboard

### 🤖 Prompt-Konsolidierung (7/7 Tasks ✅)
Alle LLM-Prompt-Pfade wurden überarbeitet:

| Task | Beschreibung |
|------|-------------|
| PROMPT-002 | `buildBatchPrompt`/`buildProofreadPrompt` in Routing integriert |
| PROMPT-003 | System-Prompts vereinheitlicht (JSON-Retry mit CRITICAL-Standard) |
| PROMPT-004 | Doppelte System-Message in Chat-Completions beseitigt |
| PROMPT-005 | `executeStageRequest` System-Prompts sprachabhängig via Grammar-Context |
| PROMPT-006 | `quality_benchmark.js` von hartcodiertem Token entkoppelt, nutzt `text-prompts.js` |
| PROMPT-007 | Sprachen-Strategie in `RULES.md` als Regel 14 dokumentiert |
| PROMPT-008 | Alle JSON-Output-Anweisungen auf CRITICAL-Standard vereinheitlicht |

**CRITICAL JSON-Standard:** 
```
CRITICAL: Respond ONLY with a raw JSON array of strings.
NO markdown, NO code fences, NO explanation.
Just: ["result 1", "result 2"]
```

### 🔌 Multi-Game Mod-Scanner
Der Mod Manager (`/api/get-mods`) scannt jetzt:

- **Workshop-Ordner** (Steam Workshop Content)
- **Lokale Mod-Ordner** (manuell installierte Mods)
- **Beide Spiele:** Songs of Syx (`_Info.txt`) + RimWorld (`About/About.xml`)
- Deduplizierung via `mod_id` (Workshop priorisiert)

### 🎮 Game-Switch ohne Neustart
- `MOD_ROOT` wird dynamisch auf den Workshop-Pfad des neuen Spiels aktualisiert
- Kein Server-Neustart mehr nötig beim Wechsel zwischen Songs of Syx und RimWorld

### 🎵 Audio-Engine Fix
- **Per-Mode Playlist-Resume:** Track-Index wird pro Mode gespeichert
- Beim Wechsel TRANSLATE→QA→SAVE wird der letzte Track des Ziel-Modes resumed
- Kein Track-1-Replay mehr bei jedem Phasenwechsel

### 🌍 RimWorld Plugin Boundary Contract
- `RimWorldPlugin` vollständig aktiviert
- `getWorkshopContentPath()`, `getDefaultModRoot()`, `parseMetadata()`, `getMetadataFileName()`
- XML-Metadata-Parsing für `About/About.xml`

### 🌐 i18n Cross-Language Cleanup
- 117 deutsche Strings aus 13 nicht-deutschen Sprachdateien entfernt
- `fix_i18n_duplicates.js` als Ersatz für archiviertes `fix_i18n_german_leak.js`
- Alle 14 Sprachen sauber

---

## 📊 Metriken

| Metrik | v0.23 | v0.25.0-alpha |
|:---|:---:|:---:|
| Provider | 11 | **10** (Puter hinzugefügt, FCM+Player2 entfernt) |
| UI-Sprachen | 1 | **14** |
| Test-Assertions | 119 | **287** |
| Syntax-Checks | — | **134** |
| ESLint Warnings | ~100 | **96** (0 Errors) |
| DB-DAO-Module | 1 | **3** |
| Dashboard | Nicht vorhanden | **Command Center** |
| Prompt-Formate | 7 inkonsistent | **1 CRITICAL-Standard** |

---

## 📁 Geänderte Dateien (Highlights)

| Datei | Änderung |
|-------|----------|
| `core/GUI/public/index.html` | Dashboard-Tab komplett neu (Command Center) |
| `core/GUI/public/modules/ui-core.js` | Hero-Card-Mirroring, Dashboard-Provider-Renderer |
| `core/GUI/public/modules/ui-data.js` | Runtime-Score-Dashboard-Spiegelung |
| `core/GUI/public/app.js` | Leaderboard auf Dashboard-Container umgestellt |
| `core/GUI/public/modules/audio-engine.js` | Per-Mode Playlist-Resume |
| `core/GUI/gui-handlers.js` | Multi-Game Mod-Scanner via Plugin-System |
| `core/GUI/server-routes.js` | Game-Switch ohne Neustart |
| `core/Translation/text-prompts.js` | CRITICAL JSON-Standard in Batch/Proofread-Fallbacks |
| `core/Translation/providers/client-factory.js` | Sprachabhängige System-Prompts, CRITICAL JSON |
| `core/Translation/plugins/SongsOfSyxPlugin.js` | CRITICAL JSON in Plugin-Rules |
| `core/scripts/quality_benchmark.js` | Entkoppelt von PUTER_TOKEN, nutzt text-prompts.js |
| `RULES.md` | Regel 14: Prompt-Sprachen-Strategie |
| `ROADMAP.md` | v0.25 RELEASED |
| `CHANGELOG.md` | Release Summary Block |
| `README.md` | v0.25 Highlights (DE/EN) |
| `PLAN.md` | Prompt-Konsolidierung 7/7 ✅ |

---

## 🔗 Links

- **GitHub Release:** https://github.com/vannon091118/Syx_Bridge-Auto-Translate-Mods/releases/tag/v0.25.0-alpha
- **Roadmap:** [ROADMAP.md](../../../ROADMAP.md)
- **Changelog:** [CHANGELOG.md](../../../CHANGELOG.md)
- **Nächste Phase:** v0.27 RimWorld Adapter-Hooks

---

*Erstellt 2026-07-04 — Buffy · deepseek-v4-pro*
