# SyxBridge v0.25.0

![SyxBridge Banner](https://raw.githubusercontent.com/vannon091118/Syx_Bridge-Auto-Translate-Mods/main/banner-main.png)

> **Codename:** Das Command Center  
> **Datum:** 2026-07-04  
> **Status:** Public Release  
> **Tests:** 140 PASS · 5 Suites · 134 Syntax-Checks · ESLint 0/0

SyxBridge `v0.25.0` ist der Punkt, an dem das Repo nicht nur viel kann, sondern es auch endlich ordentlich zeigt. Die Oberfläche ist kein Bastelplatz mehr, die Release-Doku luegt nicht mehr, und die Zahlen passen wieder zu dem, was der Code wirklich liefert.

## Was Nutzer seit v0.22 merken

### v0.25.0
- **Dashboard Command Center:** Das alte Canvas-Dashboard wurde durch ein datendichtes Live-Command-Center ersetzt.
- **14 UI-Sprachen:** i18n ist quer durch die GUI angekommen, inklusive sprachspezifischer Prompt-Pfade.
- **Prompt-Konsolidierung 7/7:** Einheitlicher CRITICAL-JSON-Standard statt verstreuter Sonderfaelle.
- **Multi-Game Mod-Scanner:** Songs of Syx und RimWorld lassen sich ueber dasselbe Plugin-System scannen.
- **Game-Switch ohne Neustart:** MOD_ROOT aktualisiert sich dynamisch beim Spielwechsel.
- **DB-Haertung:** FK-Cascades, WAL-Checkpointing, DB-Stats und Vendor-Sync sind im Release-Stand enthalten.
- **GUI-Polish:** Mod Loader Lite, Game Selector, Minigame-Flow, Custom Prompter und visuelles Polish sind abgeschlossen.
- **Release-Hygiene:** ESLint ist final auf `0 errors / 0 warnings`, Jest auf `140/140 PASS`, Syntax auf `134/134 PASS`.

### v0.24.0
- **ESLint-Hardening:** Die Codebasis wurde von massivem Warnungsrauschen auf einen fast sauberen Zwischenstand gebracht.
- **3 Domain-DAOs:** `mod-tracker`, `run-metrics` und `admin` wurden sauber getrennt.
- **PREF-IGNORE Fixes:** 5 Routing-Bugs wurden beseitigt.
- **GUI-Modularisierung:** Die spaetere Dashboard- und i18n-Arbeit wurde dadurch erst wartbar.
- **Provider-Extraktion:** `chat-config`, `argos` und `gemini` wurden aus dem alten Knoten geloest.

### v0.23.0
- **Bilinguales README:** Das Repo bekam erstmals eine brauchbare GitHub-Oberflaeche.
- **RimWorld Foundation:** Plugin-Basis und Adapter-Richtung fuer Multi-Game wurden gelegt.
- **Narrative Commit-Layer:** Das Autoren-System wurde voll ausgebaut.
- **Refactoring M-1..M-4:** Mehrere Duplikationsmuster und Infrastruktur-Knoten wurden aufgeloest.
- **Doku-Divergenz-Audit:** Root-Doku und Projektstruktur wurden sichtbar konsistenter.

### Basis aus v0.22.0
- **Crash-Fixes zuerst:** `__OVERWRITE`-Desaster, Groq-Garbage und fehlende Fallbacks wurden behoben.
- **Provider-Ausbau:** OpenAI + Custom API kamen dazu, Ranking und Free-Detection wurden datenbasierter.
- **Translation-Metadaten:** Language-Tag und Credit wurden fuer exportierte Mods verankert.

## Kurzbilanz in Zahlen

| Bereich | v0.22 | v0.25.0 |
|:--|:--:|:--:|
| Provider | 11 | 10 |
| UI-Sprachen | 1 | 14 |
| Jest-Tests | 119 | 140 |
| Syntax-Checks | - | 134 |
| ESLint | instabil | 0/0 |
| Dashboard | MVP / frueh | Command Center |
| Mod-Scan | Ein Spiel / begrenzt | Multi-Game |

## Wichtige Highlights fuer den Release-Post
- **Command Center statt Canvas-Ruine**
- **14 Sprachen statt 1**
- **Multi-Game statt SoS-only-Denke**
- **0/0 ESLint statt "wird schon gehen"**
- **Mod Loader Lite + Game Selector direkt im GUI**
- **Finale Release-Doku statt Alpha-/RC-Divergenz**

## Ehrlicher Rest-Backlog
- 7 Smoke-/Contract-Skripte laufen weiterhin ausserhalb von Jest und bleiben `v0.26`-Polish.
- `tests/translation-runtime.test.js` leakt noch einen Worker-Timer, ist aber nicht release-blockierend.
- Cross-Platform-Verifikation ausserhalb Windows bleibt willkommen.

## Links
- **Repository:** https://github.com/vannon091118/Syx_Bridge-Auto-Translate-Mods
- **Changelog:** ../../../CHANGELOG.md
- **Roadmap:** ../../../ROADMAP.md

*Selbstironisch professionelle Kurzfassung: Aus "funktioniert irgendwie" wurde in `v0.25.0` endlich "kann man mit geradem Ruecken veroeffentlichen".*

