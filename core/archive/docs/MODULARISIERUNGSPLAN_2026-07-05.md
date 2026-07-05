# SyxBridge — Modularisierungsplan 2026-07-05
> 4 Subagents OHNE Kontext — nur Memory Dump als Input

---

## PLAN #1: core/GUI/ (13.498 LOC)

### Neue Module
- `ui-utils.js`: Canvas-Helper + zentrales HTML-Escaping
- `server-utils.js`: JSON-Body-Parser + Datei-Lese-Helfer

### Massnahmen
- Canvas-Code aus pipeline.js/minigame.js → ui-utils.js
- HTML-Escaping aus ui-sse.js + ui-data.js → ui-utils.js
- 4 manuelle Body-Parser → parseJsonBody
- server-routes.js: if/else-Kette → Map-Pattern
- fs.existsSync+readFileSync → readFileIfExists()
- Leere Catch-Bloecke → safeJsonParse/silentClose

### Dateistruktur
```
core/GUI/
  server/
    server-routes.js (Map-Pattern, ~240 LOC)
    server-handlers.js (26 CamelCase Handler)
    server-broadcasts.js (SSE)
  frontend/
    ui-sse.js
    ui-data.js
    ui-utils.js (NEU: escHtml, Canvas-Helper)
  i18n/ [FROZEN]
    i18n.js + 15 lang/*.js
```

### LOC-Reduktion: ~260-290 LOC

---

## PLAN #2: core/Translation/ (14.500 LOC)

### Massnahmen
- Provider-Status SSOT: Alles in router.js (oder neues provider-state.js)
- config-runtime.js: if/else → statisches Mapping-Objekt
- translation-phases.js: Callbacks → flache async/await-Pipeline
- Quality-Checks: 4-fache Duplikation → zentrale quality-shield.js

### Dateistruktur
```
core/Translation/
  pipeline/ (Phasen-Logik mit async/await)
  providers/ (State, Router, Factory)
  quality/ (Zentraler Shield/Checker)
  plugins/ [FROZEN] (SongsOfSyx, RimWorld)
  grammar/ [FROZEN] (Kontexte)
```

### LOC-Reduktion: ~600-700 LOC

---

## PLAN #3: core/DB/ + core/scripts/ (8.536 LOC)

### Massnahmen
- db_repair.js → admin-db.js mergen (1 Datei weniger)
- db_audit.js: redundante Helper + Anti-Patterns ersetzen
- quality_benchmark.js: TEST_CASES → JSON, console.table()
- diagnose_db_mods.js: Regel-Arrays statt if/else
- inline_1.js + inline_3.js loeschen

### Dateistruktur
```
core/DB/
  admin-db.js (inkl. Repair-Funktionen)
  db_audit.js (gestrafft)
core/scripts/
  quality_benchmark.js (entschlackt)
  diagnose_db_mods.js (eingedampft)
core/shared/
  fs-utils.js (readFileIfExists, safeJsonParse)
```

### LOC-Reduktion: ~400-550 LOC

---

## PLAN #4: core/commit-layer/ + Root + Cross-Cutting (3.526 LOC)

### Neue Cross-Cutting Module
- `core/utils/fs-utils.js`: readFileIfExists() — loest 100+ Anti-Patterns
- `core/utils/string-utils.js`: escHtml(), safeJsonParse(), silentClose()

### Massnahmen
- author_system.js: if/else → author-config.json (Daten von Logik trennen)
- verify_commit_msg.js: 17x readFileSync → readFileIfExists()
- verify_commit_msg.js: Regex-Blöcke → iterierbares Regel-Array
- inline_1.js + inline_3.js eliminieren (~70 LOC)

### Dateistruktur
```
core/
  utils/ (NEU)
    fs-utils.js
    string-utils.js
  commit-layer/
    author_system.js (Wrapper)
    author-config.js (Daten)
    verify_commit_msg.js (Regex-Array)
```

### LOC-Reduktion: ~545-595 LOC

---

## GESAMT-SUMME

| Plan | Domain | Reduktion |
|------|--------|-----------|
| #1 | core/GUI | ~260-290 LOC |
| #2 | core/Translation | ~600-700 LOC |
| #3 | core/DB + Scripts | ~400-550 LOC |
| #4 | Commit-Layer + Root + Cross-Cutting | ~545-595 LOC |
| **Gesamt** | | **~1.805-2.135 LOC (4,5-5,3%)** |

---

*Generiert von 4 unabhaengigen Subagents — nur Memory Dump als Input — 2026-07-05*
