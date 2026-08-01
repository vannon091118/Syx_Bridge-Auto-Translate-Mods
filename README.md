<div align="center">

<img src="banner-main.webp" alt="SyxBridge — Auto-Translate Your Mods with AI" width="100%">

<br/>

<!-- BADGES — STATUS BOARD -->
<a href="https://github.com/vannon091118/Syx_Bridge-Auto-Translate-Mods/releases"><img src="https://img.shields.io/badge/version-v0.26.0-10B981?style=for-the-badge&logo=git&logoColor=white" alt="Version"/></a>&nbsp;
<a href="#"><img src="https://img.shields.io/badge/tests-356%20PASS%20%C2%B7%208%20FAIL-10B981?style=for-the-badge&logo=checkmarx&logoColor=white" alt="Tests"/></a>&nbsp;
<a href="#-quality-metrics--qualit%C3%A4tsmetriken"><img src="https://img.shields.io/badge/syntax-128%2F128-10B981?style=for-the-badge" alt="Syntax"/></a>&nbsp;
<a href="#-quality-metrics--qualit%C3%A4tsmetriken"><img src="https://img.shields.io/badge/runtime%20score-90.1%25-F59E0B?style=for-the-badge" alt="Score"/></a>&nbsp;
<a href="#"><img src="https://img.shields.io/badge/providers-10-8B5CF6?style=for-the-badge" alt="Providers"/></a>&nbsp;
<a href="#"><img src="https://img.shields.io/badge/languages-14-3B82F6?style=for-the-badge" alt="Languages"/></a>&nbsp;
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-6B7280?style=for-the-badge" alt="MIT License"/></a>

<br/><br/>

<a href="#-schnellstart--quickstart"><img src="https://img.shields.io/badge/%E2%96%B6%20QUICKSTART-7C3AED?style=for-the-badge" alt="Quickstart"/></a>&nbsp;
<a href="#-das-dashboard--the-dashboard"><img src="https://img.shields.io/badge/%F0%9F%96%A5%20DASHBOARD-1D4ED8?style=for-the-badge" alt="Dashboard"/></a>&nbsp;
<a href="#-roadmap"><img src="https://img.shields.io/badge/%F0%9F%97%BA%20ROADMAP-059669?style=for-the-badge" alt="Roadmap"/></a>&nbsp;
<a href="mailto:vannon858@gmail.com"><img src="https://img.shields.io/badge/%F0%9F%90%9B%20REPORT%20BUG-DC2626?style=for-the-badge" alt="Bug Report"/></a>

</div>

---

> **🇩🇪 / 🇬🇧 Dieses README ist vollständig bilingual.** Jede Sektion gibt es auf Deutsch und Englisch. Klappe aus, was du brauchst.

> [!NOTE]
> **Zu den Commit-Messages:** Ja, unsere Commits lesen sich wie ein Rollenspiel. Das ist Absicht. SyxBridge hat ein narratives Commit-System mit 14 fiktiven Charakteren (Ghost, Squizzle, Null, Devin, ...), die per Zufallsgenerator gewählt werden. Die technischen Infos stehen trotzdem drin — im Footer jedes Commits. Siehe [core/commit-layer/](core/commit-layer/) für Details.

> **About the commit messages:** Yes, our commits read like a role-playing game. That's intentional. SyxBridge has a narrative commit system with 14 fictional characters (Ghost, Squizzle, Null, Devin, ...) chosen by a random generator. The technical info is still there — in the footer of every commit. See [core/commit-layer/](core/commit-layer/) for details.

---

# SyxBridge — „Ich wollte nur meine Mods auf Deutsch spielen."

<details open>
<summary><b>🇩🇪 Deutsch</b></summary>
<br/>

Dann hab ich eine KI-Pipeline mit Web-Dashboard, lokalem SQLite-Cache und einer Audio-Engine gebaut, die Übersetzungsfehler in Pentatonik summt. Irgendwas ist eskaliert.

**SyxBridge** übersetzt Mod-Dateien für Strategiespiele vollautomatisch — per KI, mit Placeholder-Schutz, Glossar-System und einem Dashboard das live zeigt was passiert. Zweiter Run kostet 0 € weil SQLite. Kein API-Key nötig weil Argos/Google lokal laufen. Und wenn die KI Mist baut, prüft ein zweites Modell nach.

> **Ehrlich?** Das ist kein Google-Translate-Wrapper. Es ist eine Pipeline die Strings extrahiert, Platzhalter schützt, LLMs befragt, Ergebnisse scored, Revisionen trackt und dabei hoffentlich nichts zerstört. Hoffentlich.

</details>

<details>
<summary><b>🇬🇧 English</b></summary>
<br/>

I just wanted to play my mods in German. Now I have an AI pipeline with a web dashboard, local SQLite cache, and an audio engine that hums translation errors in pentatonic. Things escalated.

**SyxBridge** fully automatically translates mod files for strategy games — using AI, with placeholder protection, a glossary system, and a dashboard that shows you live what's happening. Second run costs €0 because SQLite. No API key needed because Argos/Google run locally. And when the AI screws up, a second model double-checks.

> **Honestly?** This is not a Google Translate wrapper. It's a pipeline that extracts strings, protects placeholders, queries LLMs, scores results, tracks revisions, and hopefully doesn't destroy anything. Hopefully.

</details>

---

## 📑 Inhaltsverzeichnis / Table of Contents

<details open>
<summary><b>📋 Navigation</b></summary>

- [⚡ Was es tut / What it does](#-was-es-tut--what-it-does)
- [🎯 Use-Cases](#-use-cases)
- [🖥 Das Dashboard / The Dashboard](#-das-dashboard--the-dashboard)
- [🔀 Native vs. Patch Mode](#-native-vs-patch-mode)
- [📊 Quality Metrics](#-quality-metrics--qualit%C3%A4tsmetriken)
- [🛠 10 Provider — Smart Routing](#-10-provider--smart-routing)
- [▶ Schnellstart / Quickstart](#-schnellstart--quickstart)
- [🗺 Roadmap](#-roadmap)
- [📋 Release Notes (v0.19–v0.25)](#-release-notes)
- [🐛 Bugs melden / Report a Bug](#-bugs-melden--report-a-bug)
- [📄 Lizenz / License](#-lizenz--license)

</details>

---

## ⚡ Was es tut / What it does

<details open>
<summary><b>🇩🇪 Die Pipeline in 6 Schritten</b></summary>
<br/>

```
📁  SCAN      →  Findet alle übersetzbaren Strings im Mod-Ordner
🛡️  SHIELD    →  Ersetzt Platzhalter ({NAME}, {VAR}) mit internen Markern
🤖  TRANSLATE →  KI übersetzt Batch-weise. Schlecht? Zweites Modell prüft nach.
✨  POLISH    →  Lore-Anpassung, Glossar-Matching, Stil-Konsistenz
💾  CACHE     →  SQLite. Nächster Run: nur neue Strings kosten API-Budget
📝  WRITE     →  Direkt in Mod-Dateien (Native) oder als separater Patch-Mod
```

Keine Black Box. Das Dashboard zeigt live welcher String gerade läuft, welcher Provider antwortet, was das Ergebnis ist — inklusive Revisionshistorie pro String.

</details>

<details>
<summary><b>🇬🇧 The Pipeline in 6 Steps</b></summary>
<br/>

```
📁  SCAN      →  Finds all translatable strings in the mod folder
🛡️  SHIELD    →  Replaces placeholders ({NAME}, {VAR}) with internal markers
🤖  TRANSLATE →  AI translates in batches. Bad result? Second model double-checks.
✨  POLISH    →  Lore adaptation, glossary matching, style consistency
💾  CACHE     →  SQLite. Next run: only new strings cost API budget
📝  WRITE     →  Directly into mod files (Native) or as separate Patch mod
```

No black box. The dashboard shows live which string is running, which provider is responding, what the result is — including full revision history per string.

</details>

---

## 🎯 Use-Cases

<details open>
<summary><b>🇩🇪 Drei Situationen in denen SyxBridge nützlich ist</b></summary>
<br/>

| Situation | Was SyxBridge tut |
|:---|:---|
| 50 Mods, alle EN, Familie will mitspielen | `npm start` → Kaffee → Mods auf DE |
| Du willst deinen Mod übersetzt im Workshop hochladen | Patch-Mode: separater Übersetzungsmod, Original unangetastet |
| Google Translate zerstört deinen Lore | Glossar-System + Placeholder-Schutz + Audit-Pass |

</details>

<details>
<summary><b>🇬🇧 Three situations where SyxBridge is useful</b></summary>
<br/>

| Situation | What SyxBridge does |
|:---|:---|
| 50 mods, all EN, family wants to play | `npm start` → get coffee → mods in DE |
| You want to upload your translated mod to Workshop | Patch Mode: separate translation mod, original untouched |
| Google Translate destroys your lore | Glossary system + placeholder protection + audit pass |

</details>

---

## 🖥 Das Dashboard / The Dashboard

<details open>
<summary><b>🇩🇪 Was du siehst</b></summary>
<br/>

| 📊 Dashboard | 🖥 Terminal | 🗄 Database |
|:---:|:---:|:---:|
| <img src="screenshots/gui-dashboard-idle.png" alt="Dashboard" width="300"/> | <img src="screenshots/gui-terminal-running.png" alt="Terminal" width="300"/> | <img src="screenshots/gui-database-browser.png" alt="Database" width="300"/> |
| **Command Center:** Hero Metrics, System Health, Provider Uplink, Live Stream, Hall of Fame | **Live-Terminal:** Farbcodierte Pipeline-Schritte, LLM Request/Response Stream | **SQLite-Browser:** Übersetzungen durchsuchen, editieren, Revisionshistorie |

**Features auf einen Blick:**
- 🎯 **Pipeline-Visualizer** — 4 Phasen live: `SCAN → LLM → QA → SAVE`
- 📊 **Runtime Score** — Echtzeit-Qualitätsmetriken nach jedem Sync
- 🔧 **DB-Repair** — Automatische Integritätsprüfung mit visuellen Warnstufen
- 💾 **Mod-Backups** — One-Click Restore
- 🔑 **API-Key-Manager** — Keys verwalten und direkt testen
- 🎮 **Minigame** — Noten fallen im Takt, Score geht hoch, Leaderboard für Top 10

</details>

<details>
<summary><b>🇬🇧 What you see</b></summary>
<br/>

| 📊 Dashboard | 🖥 Terminal | 🗄 Database |
|:---:|:---:|:---:|
| <img src="screenshots/gui-dashboard-idle.png" alt="Dashboard" width="300"/> | <img src="screenshots/gui-terminal-running.png" alt="Terminal" width="300"/> | <img src="screenshots/gui-database-browser.png" alt="Database" width="300"/> |
| **Command Center:** Hero Metrics, System Health, Provider Uplink, Live Stream, Hall of Fame | **Live Terminal:** Color-coded pipeline steps, LLM request/response stream | **SQLite Browser:** Search, edit translations, full revision history |

**Features at a glance:**
- 🎯 **Pipeline Visualizer** — 4 phases live: `SCAN → LLM → QA → SAVE`
- 📊 **Runtime Score** — Real-time quality metrics after each sync
- 🔧 **DB Repair** — Automatic integrity check with visual warning levels
- 💾 **Mod Backups** — One-click restore
- 🔑 **API Key Manager** — Manage and test keys directly
- 🎮 **Minigame** — Notes fall on beat, score goes up, leaderboard for top 10

</details>

---

## 🔀 Native vs. Patch Mode

<details open>
<summary><b>🇩🇪 Zwei Modi — unterschiedliche Use-Cases</b></summary>
<br/>

| | **Native Mode** *(Standard)* | **Patch Mode** *(opt-in via `.env`)* |
|:---|:---:|:---:|
| **Ziel** | Deine installierten Mod-Dateien | Separater Übersetzungsmod-Ordner |
| **Original** | Backup automatisch vor dem Run | Komplett unangetastet |
| **Für wen** | Persönlicher Spielgebrauch | Modder, die was in den Workshop hochladen |
| **Rückgängig** | One-Click Restore aus dem Dashboard | Ordner einfach löschen |

</details>

<details>
<summary><b>🇬🇧 Two modes — different use cases</b></summary>
<br/>

| | **Native Mode** *(default)* | **Patch Mode** *(opt-in via `.env`)* |
|:---|:---:|:---:|
| **Target** | Your installed mod files | Separate translation mod folder |
| **Original** | Automatic backup before run | Completely untouched |
| **For** | Personal gameplay | Modders uploading to Workshop |
| **Undo** | One-click restore from dashboard | Just delete the folder |

</details>

---

## 📊 Quality Metrics / Qualitätsmetriken

<details open>
<summary><b>🇩🇪 Die nackten Zahlen</b></summary>
<br/>

> [!CAUTION]
> **Public Release v0.26.0** — Die Zahlen unten sind der reale Stand, nicht was wir gerne hätten. Die 7 Smoke-Skripte laufen noch nicht in Jest (offen für v0.30 Polish). Released, aber nicht größenwahnsinnig. Teste auf einem Backup.

| Metrik | Wert | Status |
|:---|:---:|:---:|
| Syntax-Check | **128/128 PASS** | 🟢 |
| Test-Suite (Jest) | **356 PASS · 8 FAIL · 17 Suites** | 🟡 |
| ESLint | **0 errors · 0 warnings** | 🟢 |
| Provider | **10 aktiv** | 🟢 |
| UI-Sprachen | **14** | 🟢 |
| DB-Schema | **v10** (FK-Cascades + WAL-Checkpoint) | 🟢 |
| Runtime Score | **90.1%** | 🟢 |
| Übersetzte Strings im Cache | **2.575** | 🟢 |
| Watermarks / LLM-Artefakte | **0** | 🟢 |
| Smoke-Tests separat | **7 Skripte via `npm run test:smoke+test:e2e`** | 🟡 |
| Plattform | **Windows** *(Linux experimentell)* | 🟡 |

</details>

<details>
<summary><b>🇬🇧 The bare numbers</b></summary>
<br/>

> [!CAUTION]
> **Public Release v0.26.0** — The numbers below are the real state, not what we'd like them to be. The 7 smoke scripts don't run in Jest yet (open for v0.30 polish). Released, but not megalomaniac. Test on a backup.

| Metric | Value | Status |
|:---|:---:|:---:|
| Syntax-Check | **128/128 PASS** | 🟢 |
| Test Suite (Jest) | **364 PASS · 0 FAIL · 17 Suites** | 🟢 |
| ESLint | **0 errors · 0 warnings** | 🟢 |
| Providers | **10 active** | 🟢 |
| UI Languages | **14** | 🟢 |
| DB Schema | **v10** (FK-Cascades + WAL-Checkpoint) | 🟢 |
| Runtime Score | **90.1%** | 🟢 |
| Cached translations | **2,575** | 🟢 |
| Watermarks / LLM artifacts | **0** | 🟢 |
| Smoke tests separate | **7 scripts via `npm run test:smoke+test:e2e`** | 🟡 |
| Platform | **Windows** *(Linux experimental)* | 🟡 |

</details>

> [!NOTE]
> Releases bekommen `-untested` im Tag bis jemand außer mir das auf einer anderen Maschine bestätigt hat. Kein Marketingsprech — das ist einfach der aktuelle Stand.

---

## 🛠 10 Provider — Smart Routing

<details open>
<summary><b>🇩🇪 Automatische Provider-Auswahl</b></summary>
<br/>

Das System hat eine interne Capability-Matrix. Du gibst Strings rein, es wählt automatisch den besten verfügbaren Provider. Automatische Key-Rotation gegen Rate-Limits. Keys liegen nur lokal in deiner `.env`.

| Tier | Provider | Was du brauchst |
|:---:|:---|:---|
| 🟢 **Free** | Google Translate *(Built-in)* | Nix — läuft sofort |
| 🟡 **Offline** | Argos Translate | Nix — lokale Modelle, kein Internet |
| 🔵 **API** | Groq, OpenRouter, Gemini, NVIDIA NIM, OpenAI, Custom API, Puter | API-Key in `.env` |
| ⚡ **Local AI** | Ollama | Lokale KI + GPU |

> [!TIP]
> **Kein API-Key? Kein Problem.** SyxBridge läuft vollständig offline mit Argos Translate oder gratis mit Google Translate. Keys erweitern nur die Qualität — sie sind keine Pflicht.

</details>

<details>
<summary><b>🇬🇧 Automatic Provider Selection</b></summary>
<br/>

The system has an internal capability matrix. Feed it strings, it automatically picks the best available provider. Automatic key rotation against rate limits. Keys live only locally in your `.env`.

| Tier | Provider | What you need |
|:---:|:---|:---|
| 🟢 **Free** | Google Translate *(Built-in)* | Nothing — works immediately |
| 🟡 **Offline** | Argos Translate | Nothing — local models, no internet |
| 🔵 **API** | Groq, OpenRouter, Gemini, NVIDIA NIM, OpenAI, Custom API, Puter | API key in `.env` |
| ⚡ **Local AI** | Ollama | Local AI + GPU |

> [!TIP]
> **No API key? No problem.** SyxBridge runs completely offline with Argos Translate or for free with Google Translate. Keys only extend quality — they're not required.

</details>

---

## ▶ Schnellstart / Quickstart

<details open>
<summary><b>🇩🇪 In 4 Schritten loslegen — oder Ein-Befehl-Setup</b></summary>
<br/>

**⚡ Ein-Befehl-Setup (empfohlen):** Clone + Dependencies + erster Start in einem Befehl:

```bash
# Windows (PowerShell):
powershell -ExecutionPolicy Bypass -File install.ps1

# Linux/macOS:
./install.sh
```

**Oder manuell in 4 Schritten:**

```bash
# 1. Node.js v18+ von nodejs.org installieren

# 2. Repo klonen
git clone https://github.com/vannon091118/Syx_Bridge-Auto-Translate-Mods.git
cd Syx_Bridge-Auto-Translate-Mods

# 3. (Optional) API-Keys konfigurieren
cp .env.example .env
# .env öffnen, gewünschten Key eintragen — läuft auch komplett ohne!

# 4. Starten (Windows: start.bat, Linux/macOS: ./start.sh — oder überall:)
npm start
# → Installiert Dependencies, startet Server, öffnet Browser automatisch
```

`localhost:3000` öffnet sich. **Mod-Pfad eintragen → Sprache wählen → Apply Changes → Start.** Fertig.

</details>

<details open>
<summary><b>🇬🇧 Get started in 4 steps — or one-command setup</b></summary>
<br/>

**⚡ One-command setup (recommended):** Clone + dependencies + first launch in a single command:

```bash
# Windows (PowerShell):
powershell -ExecutionPolicy Bypass -File install.ps1

# Linux/macOS:
./install.sh
```

**Or manually in 4 steps:**

```bash
# 1. Install Node.js v18+ from nodejs.org

# 2. Clone the repo
git clone https://github.com/vannon091118/Syx_Bridge-Auto-Translate-Mods.git
cd Syx_Bridge-Auto-Translate-Mods

# 3. (Optional) Configure API keys
cp .env.example .env
# Open .env, add your key — works without one too!

# 4. Launch (Windows: start.bat, Linux/macOS: ./start.sh — or everywhere:)
npm start
# → Installs dependencies, starts server, opens browser automatically
```

`localhost:3000` opens up. **Enter mod path → choose language → Apply Changes → Start.** Done.

</details>

---

## 🗺 Roadmap

> **Vollständige Roadmap:** [ROADMAP.md](ROADMAP.md) — Mermaid-Timeline, Gantt-Chart, Versionstabelle, Checkpoints.

<details open>
<summary><b>🇩🇪 Wo wir stehen und wohin es geht</b></summary>
<br/>

| Version | Schwerpunkt | Status |
|:---:|:---|:---:|
| **v0.25** 🟢 | Dashboard, Prompts, Multi-Game, i18n, DB-Härtung | 🟢 RELEASED |
| **v0.25.1** 🟢 | Repo-Hygiene: stale Bugs, Syntax-Scan, Dead Exports | 🟢 RELEASED |
| **v0.26** 🟢 | RimWorld E2E + GUI-Refactoring Phase 2.7 + Audit | 🟢 RELEASED |
| **v0.27** ⚪ | Minigame v2: MP3-Sync, Patterns, Combo, Feedback | ⚪ GEPLANT |
| **v0.28** ⚪ | Audio-Paket: MP3-Verifikation, BPM, Fallbacks | ⚪ GEPLANT |
| **v0.29** ⚪ | Doku-Sync: CHANGELOG bereinigen, Archive entrümpeln | ⚪ GEPLANT |
| **v0.30** ⚪ | Polish-Pass: Alles fertig, GitHub-Ready, 100% Tests | ⚪ GEPLANT |
| **v1.0** 🔮 | Kenshi · Stardew Valley · Community-Glossare | 🔮 VISION |

> **Regel:** Kein neues Spiel vor v0.30 DONE. Alles was existiert muss fertig, poliert, erweiterbar sein.

</details>

<details>
<summary><b>🇬🇧 Where we stand and where we're going</b></summary>
<br/>

| Version | Focus | Status |
|:---:|:---|:---:|
| **v0.25** 🟢 | Dashboard, Prompts, Multi-Game, i18n, DB Hardening | 🟢 RELEASED |
| **v0.25.1** 🟢 | Repo Hygiene: stale bugs, syntax scan, dead exports | 🟢 RELEASED |
| **v0.26** 🟢 | RimWorld E2E + GUI Refactoring Phase 2.7 + Audit | 🟢 RELEASED |
| **v0.27** ⚪ | Minigame v2: MP3 sync, patterns, combo, feedback | ⚪ PLANNED |
| **v0.28** ⚪ | Audio package: MP3 verification, BPM, fallbacks | ⚪ PLANNED |
| **v0.29** ⚪ | Docs sync: CHANGELOG cleanup, archive declutter | ⚪ PLANNED |
| **v0.30** ⚪ | Polish pass: everything works, GitHub-ready, 100% tests | ⚪ PLANNED |
| **v1.0** 🔮 | Kenshi · Stardew Valley · Community glossaries | 🔮 VISION |

> **Rule:** No new game before v0.30 DONE. Everything that exists must be finished, polished, extensible.

</details>

---

## 📋 Release Notes

<details>
<summary><b>🟢 v0.25.0 — „Das Command Center"</b> (2026-07-04)</summary>
<br/>

*Das Dashboard war die nutzloseste Seite der ganzen UI. Jetzt ist es ein datendichtes Command Center mit Hero Metrics, System Health, Provider Uplink, Live Translation Stream und Hall of Fame Leaderboard.*

**Highlights:**
- **Dashboard Command Center:** 4 Hero-Karten, 2-Spalten-Layout, SSE-Live-Daten
- **Prompt-Konsolidierung 7/7:** Ein CRITICAL-JSON-Standard für alle 10 Provider
- **Multi-Game Mod-Scanner:** Workshop + lokale Ordner, `_Info.txt` (SoS) + `About.xml` (RimWorld)
- **Game-Switch ohne Neustart:** MOD_ROOT dynamisch aktualisiert
- **Audio-Engine:** Per-Mode Playlist-Resume mit 1.5s Crossfade
- **RimWorld Plugin Boundary:** Alle Adapter-Hooks implementiert
- **i18n:** 14 Sprachen, 117 deutsche Strings aus Non-DE-Dateien entfernt
- **DB-Härtung:** Schema v10, FK-Cascades, WAL-Checkpointing
- **GUI-Refactoring:** gui-handlers.js gelöscht, Monolith → 3 Module, Map-Routing

| Metrik | vorher | v0.25.0 |
|:---|:---:|:---:|
| Provider | 11 | **10** |
| UI-Sprachen | 1 | **14** |
| ESLint | ~100 Warnings | **0** |
| Dashboard | Nicht vorhanden | **Command Center** |
| Prompt-Formate | 7 inkonsistent | **1 CRITICAL-Standard** |

</details>

<details>
<summary><b>🔵 v0.24.0 — „Repo-Aufräumung"</b> (2026-07-02)</summary>
<br/>

*Das war die Phase, in der SyxBridge aufhörte wie ein erfolgreiches Experiment auszusehen und anfing wie ein benutzbares Tool zu funktionieren.*

- **ESLint-Hardening:** Tausende Issues → fast sauber (in v0.25.0 final auf 0/0)
- **3 Domain-DAOs:** mod-tracker, run-metrics, admin sauber getrennt
- **GUI-Modularisierung:** 5 fokussierte Module
- **Provider-Extraktion:** chat-config, argos, gemini entkoppelt

</details>

<details>
<summary><b>🟣 v0.23.0 — „30.000 Zeilen Code"</b> (2026-06-25)</summary>
<br/>

*Der Plan war RimWorld fertig machen. Stattdessen hab ich vier Wochen lang den Commit-Layer zu einem Autoren-System mit 14 fiktiven Charakteren ausgebaut. Priorities.*

- **OpenAI + Custom API** integriert (11 Provider total)
- **RimWorld Plugin Foundation:** 11 Format-Hooks, 13 Adapter-Stubs
- **README komplett neugeschrieben:** Bilingual DE/EN
- **Narrative Commit-Layer:** 14 Charaktere, Cross-Narrator-Referenzen

</details>

<details>
<summary><b>🔵 v0.22.0 — „Das Spiel hat gecrasht. Zweimal."</b> (2026-06-22)</summary>
<br/>

*`__OVERWRITE: true` hat alle Vanilla-Texte gekillt. Groq hat Zahlen statt Übersetzungen geliefert. Der Export war leer. Alles gleichzeitig.*

- **P0 — __OVERWRITE Crash:** getFileHeader() zerstörte alle Vanilla-DE-Texte → Fix
- **P0 — Basis-Fallback:** Letzte bekannte Übersetzung wenn alle Provider versagen
- **P1 — Groq Garbage-Detection:** Zähler für nutzlose Antworten
- **P1 — SHIELD-Preservation:** Placeholder überleben jetzt die LLM-Reise

</details>

<details>
<summary><b>🟢 v0.21.0 — „SQLITE-BUSY und unsichtbare Unicode-Geister"</b> (2026-06-22)</summary>
<br/>

*SQLite meinte 'database is locked'. Dann stürzte das Spiel wegen unsichtbarer Null-Width-Spaces ab. Gute Woche.*

- **SQLITE-BUSY-Fix:** Sequenzielle Writes statt Promise.all
- **ZWSP-Removal:** Unsichtbare Unicode-Zeichen komplett entfernt
- **Commit-Layer RNG Phase 5:** Charakterblatt-System mit 4 Erzählern

</details>

<details>
<summary><b>🟡 v0.20.0 — „Plugin-Overengineering"</b> (2026-06-21)</summary>
<br/>

*Aus einer einfachen Mod-Übersetzung wurde ein dreistufiges Plugin-System. Und weil normale Commits zu langweilig sind, würfeln jetzt Algorithmen welcher fiktive Charakter den Commit verfasst.*

- **Plugin-Architektur (3 Ebenen):** GameAdapter → GamePlugin → SongsOfSyxPlugin
- **Commit-Layer RNG:** XorShift128 + deterministische Composite-Hashes
- **Plugin-Boundary-Contract:** 84 dynamische Interface-Checks

</details>

<details>
<summary><b>⚪ v0.19.0 — „Es lebt!"</b> (2026-06-19)</summary>
<br/>

*Der allererste vollständige Sync lief durch. Der SQLite-Cache verhindert, dass uns die LLM-Provider in den Ruin treiben.*

- **Erster vollständiger Übersetzungslauf:** Songs of Syx Mod komplett auf Deutsch
- **SQLite-Cache:** Zweiter Run nutzt Cache, API-Kosten gegen Null
- **Placeholder-Schutz:** `{NAME}`, `{VAR}` werden vor LLM ausgeblendet
- **7 Provider** von Anfang an

</details>

---

## 🎮 Workflow-Features / Workflow Features

<details open>
<summary><b>🇩🇪 Weitere Eindrücke</b></summary>
<br/>

| 🌐 Sprachauswahl | ⚡ Quick Changes | 🎵 Pipeline-Rhythmus |
|:---:|:---:|:---:|
| <img src="screenshots/vargen-de.png" alt="Sprachauswahl" width="280"/> | <img src="screenshots/onari-de.png" alt="Quick Changes" width="280"/> | <img src="screenshots/garthimi-mixed.png" alt="Pipeline" width="280"/> |
| **In-GUI-Sprachauswahl** — 14 Sprachen, sofort umschaltbar | **Quick Changes** — V0.25 Live-Pipeline-Status | **Pipeline-Rhythmus** — Phasen-Visualisierung im Takt |

**Vergleich: V0.22 → V0.25:**

| ⏪ V0.22 (Alt) | ⏩ V0.25 (Aktuell) |
|:---:|:---:|
| <img src="screenshots/old-v022-gui.png" alt="V0.22 GUI" width="380"/> | <img src="screenshots/gui-dashboard-idle.png" alt="V0.25 Dashboard" width="380"/> |
| **V0.22:** Erste Version, rudimentäres UI | **V0.25:** Command Center mit Hero Metrics, SSE, Leaderboard |

</details>

<details>
<summary><b>🇬🇧 More Impressions</b></summary>
<br/>

| 🌐 Language Selection | ⚡ Quick Changes | 🎵 Pipeline Rhythm |
|:---:|:---:|:---:|
| <img src="screenshots/vargen-de.png" alt="Language Selection" width="280"/> | <img src="screenshots/onari-de.png" alt="Quick Changes" width="280"/> | <img src="screenshots/garthimi-mixed.png" alt="Pipeline" width="280"/> |
| **In-GUI language selection** — 14 languages, switch instantly | **Quick Changes** — V0.25 live pipeline status | **Pipeline rhythm** — phase visualization on beat |

**Comparison: V0.22 → V0.25:**

| ⏪ V0.22 (Old) | ⏩ V0.25 (Current) |
|:---:|:---:|
| <img src="screenshots/old-v022-gui.png" alt="V0.22 GUI" width="380"/> | <img src="screenshots/gui-dashboard-idle.png" alt="V0.25 Dashboard" width="380"/> |
| **V0.22:** First version, rudimentary UI | **V0.25:** Command Center with Hero Metrics, SSE, Leaderboard |

</details>

---

## 🐛 Bugs melden / Report a Bug

<details open>
<summary><b>🇩🇪 / 🇬🇧 So meldest du Bugs</b></summary>
<br/>

**Email:** [vannon858@gmail.com](mailto:vannon858@gmail.com)

> [!WARNING]
> **Bug-Reports:** aktuellen Snapshot aus `logs/` anhängen (z. B. `logs/server_log.txt`). API-Keys in `.env` vorher unkenntlich machen.
>
> **Bug reports:** attach the current snapshot from `logs/` (e.g. `logs/server_log.txt`). Redact any API keys from your `.env` first.

</details>

---

## 📄 Lizenz / License

<details open>
<summary><b>MIT License</b> — © 2026 Vannon</summary>
<br/>

Frei verwendbar. Kein Scrum Master wurde bei der Erstellung dieses Projekts verletzt.

Freely usable. No Scrum Master was harmed in the making of this project.

</details>

---

<div align="center">
<sub>Built accidentally. Runs intentionally.</sub>
</div>
