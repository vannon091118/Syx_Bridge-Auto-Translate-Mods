# SyxBridge — Verdichteter Report 2026-07-05
> Memory Dump + 4 Modularisierungsplaene fusioniert

---

## SCOPE
Systematische Modularisierung + LOC-Reduktion (~6,8%) + Redundanz-Eliminierung bei Feature-Erhalt.
Weg von Monolithen/Indirektion → direkte Funktionsaufrufe, SSE-Push, SSOT.

---

## IST-STAND (40.062 LOC / 133 Dateien / Syntax 133/133 ✅)

| Domain | LOC | Status |
|--------|-----|--------|
| Translation | 14.500 | Provider-Status 3-fach, Config ueberabstrahiert |
| GUI | 13.498 | Frisch refaktorisiert (Split+SSE+Handler) |
| Scripts | 5.476 | Ueberdimensionierte Dev-Tools |
| DB | 3.060 | db_repair redundant, db_audit ueberladen |
| Commit-Layer | 2.880 | author_system + verify zu komplex |
| Root | 646 | inline_1/3 fraglich |

---

## REFACTORING-CHRONOLOGIE (letzte 4 Tage)

| Tag | Massnahme | Resultat |
|-----|----------|----------|
| 1 | gui-handlers.js (670 LOC) eliminiert | 25 Handler direkt statt server.emit() |
| 2 | server-routes.js → 3 Module + Polling→SSE | 1000→380 LOC Routing, 5 Intervalle weg |
| 3 | handlers['key'] → handlers.camelCase | 26 String-Keys → benannte Funktionen |
| 4 | Komplett-Audit (2 Passe, 11 Agents) | 2.670-2.770 LOC Redundanz identifiziert |

---

## REDUNDANZ-MUSTER (projektweit)

| Muster | Vorkommen | Loesung | Einsparung |
|--------|-----------|---------|------------|
| `fs.existsSync`+`readFileSync` | 100+ (verify: 17x) | `readFileIfExists()` | ~200 LOC |
| Leere `catch(e){}` | 104+ | `safeJsonParse()`/`silentClose()` | ~100 LOC |
| HTML-Escaping | 4x (ui-sse, ui-data, RimWorld 2x) | `escHtml()` in utils | ~25 LOC |
| Manuelle Body-Parser | 4x in server-routes.js | `parseJsonBody` | ~35 LOC |
| Provider-Status | 3x (config, router, factory) | SSOT in router.js | ~175 LOC |
| Quality-Checks | 4x (text-core, Plugins, factory, batch) | `quality-shield.js` | ~125 LOC |
| Chained `.replace()` | verify_commit, ui-sse | Array-basiert | ~25 LOC |
| `path.relative().replace()` | 10+ | `normalizePath()` | ~15 LOC |
| Canvas-Helper | 2x (pipeline, minigame) | `ui-utils.js` | ~40 LOC |
| DOM-Badge-Toggles | 3x (app, ui-core, settings) | `toggleAccent()` | ~35 LOC |
| db_repair Wrapper | 1x | → admin-db.js | ~100 LOC |
| inline_1/3.js | 2x | → app.js/loeschen | ~70 LOC |
| if/else server-routes | ~30 Bedingungen | Map-Pattern | ~140 LOC |
| config-runtime Singletons | 10+ ensure*Model() | datengetrieben | ~275 LOC |
| Deep Callbacks phases | translation-phases.js | async/await Pipeline | ~150 LOC |
| author if/else | author_system.js | author-config.json | ~120 LOC |
| quality_benchmark Hardcode | TEST_CASES inline | → JSON + console.table | ~165 LOC |
| diagnose_db_mods Overkill | .envf-Parser, ANSI | fs.existsSync, JSON | ~180 LOC |
| start.js Dopplung | .env + Game-Wahl | config-builder + wizard | ~100 LOC |
| **Summe** | | | **~2.095 LOC** |

---

## MODULARISIERUNG (4 blinde Plaene, konvergent)

### core/utils/ (NEU — Cross-Cutting)
- `fs-utils.js`: `readFileIfExists()`, `safeJsonParse()`, `silentClose()`
- `string-utils.js`: `escHtml()`, `normalizePath()`

### core/GUI/
- `ui-utils.js` (NEU): Canvas-Helper + escHtml
- `server-routes.js`: Map-Pattern (~240 LOC)
- `i18n/` [FROZEN]: 16 Dateien, ~3.500 LOC
- Reduktion: ~275 LOC

### core/Translation/
- `pipeline/`: async/await Phasen
- `providers/`: SSOT in router.js, Factory liest nur
- `quality/`: Zentrale quality-shield.js
- `plugins/` [FROZEN]: RimWorld + SongsOfSyx
- `grammar/` [FROZEN]: 13 Kontexte
- Reduktion: ~650 LOC

### core/DB/ + core/scripts/
- db_repair → admin-db.js
- db_audit gestrafft, quality_benchmark JSON-basiert
- diagnose_db_mods eingedampft
- Reduktion: ~475 LOC

### core/commit-layer/ + Root
- author_system → author-config.json
- verify_commit_msg → Regex-Array + readFileIfExists
- inline_1/3 geloescht
- Reduktion: ~570 LOC

---

## FREEZE-KANDIDATEN (~7.289 LOC = 18,2%)

i18n+15 Sprachen (~3.500) | grammar-contexts 13x (~2.000) | RimWorldPlugin (~500) | SongsOfSyxPlugin (598) | validator (259) | parser (~200) | rng (232)

---

## PRIORITAETS-MATRIX

| # | Massnahme | LOC | Risiko |
|---|-----------|-----|--------|
| 1 | Body-Parser + HTML-Escaping + Inline-Skripte | ~130 | 0-1 |
| 2 | core/utils/ anlegen (readFileIfExists, safeJsonParse) | ~300 | 2 |
| 3 | server-routes.js Map-Pattern | ~140 | 4 |
| 4 | db_repair→admin-db + Canvas-Helper | ~140 | 1 |
| 5 | quality_benchmark + diagnose_db_mods trimmen | ~345 | 1 |
| 6 | config-runtime datengetrieben | ~275 | 3 |
| 7 | author_system + verify_commit_msg | ~270 | 3-4 |
| 8 | Provider-Status SSOT | ~175 | 6 |
| 9 | Quality-Checks SSOT + Bulk-Inserts | ~275 | 5-7 |

---

## COMMITS
c22c934 (c254j99n11a3p2) Handler→benannteFunktionen | a9ef338 (c251j25n12a3p18) gui-handlers+SSE+Split

*Verdichtet 2026-07-05 | 277→99 Zeilen | extern: C:/Users/Vannon/Desktop/SyxBridge_Analysis/*
