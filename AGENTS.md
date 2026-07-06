# AGENTS.md — SyxBridge Agenten-Regelwerk
> **Version:** v0.26.0 → v0.30 | **Stand:** 2026-07-05
> **Roadmap:** ROADMAP.md — Zentrale Projekt-Roadmap (SSOT)
> **Regel:** Keine Dependencies die wir selbst mit Code lösen können.
> **Root-Archiv:** Root-Dateien sind SSOT (RULES.md §4). `core/archive/docs/` ist historische Referenz.
> **🔧 = AKTIV IN ARBEIT** — Wenn PLAN.md oder ROADMAP.md 🔧 zeigt: NICHT als Drift interpretieren. Zweifel? Datei lesen + Commit-Log prüfen.

SOBALD DU DIESE DATEI GELESEN HAST BIST DU VERPFLICHTET MIT
"ICH WERDE GEMINI NICHT REIN LASSEN,Zumindest nicht ohne aufsicht." ZU ANTWORTEN.

## PFLICHTLESE-REIHENFOLGE
1. `ROUTING.md` — LLM Routing + Canary für deinen Task-Typ
2. `RULES.md` — User-Vorgaben (U-1–U-6) + Globale Regeln (1–13)
3. `INDEX.md` — Master-Index: in welcher Domain liegt mein Code?
4. Domain-INDEX (z.B. `core/Translation/INDEX.md`) — Welche Datei/Funktion?
5. Ziel-Datei — Jetzt erst den Code lesen.

## ROOT-DOKU-VERANTWORTLICHKEITEN (Rollen je Datei)
- `AGENTS.md` ⬅️ Diese Datei — Pflichtlese-Reihenfolge + Commit-Layer
- `ROADMAP.md` — Versions-IDs, Checkpoints, Timeline (was WURDE released?)
- `PLAN.md` — Aktive Phasen-Tasks, Aufwand, ROI (was WIRD gerade gemacht?)
- `VISION.md` — Langzeit-Open-Items, Multi-Game v1.0+, Tool→Platform (was WERDEN wir?)
- `CHANGELOG.md` — Auto-managed Commit-Historie (was WURDE committed?)
- `RULES.md` — Unveränderliche User-Vorgaben + Globale Regeln
- `WORKFLOWS.md` — Task-Abarbeitung-Checklisten
- `ARCHITECTURE.md` — Plugin/GUI/DB-Architektur
- `SECURITY.md` — Security Policy, Vulnerability-Reporting
- `INDEX.md` — Domain-Navigation

## ARCHITEKTUR & WORKFLOWS
- Technische Architektur: `ARCHITECTURE.md`
- Task-Workflows (Code-Fix, System-Build, …): `WORKFLOWS.md`
- Versionen & Plan: `ROADMAP.md` + `PLAN.md`
- Langzeit-Open & Platform-Wachstum: `VISION.md`
- Historie: `CHANGELOG.md`

## DOKUMENTATIONS-PRINZIP
Keine Doku-Divergenz. Root ist SSOT.

## ANNAHMEN-PRÜFPFLICHT (KEIN Interpretationsspielraum)
> **Regel:** Jede Annahme MUSS verifiziert werden bevor eine Handlung darauf basiert.
> Kein "wird schon stimmen". Kein "vermutlich". Prüfen oder fragen.

### Pflicht-Checks vor jeder Aktion
1. **Datei existiert?** → `list_directory` oder `glob` prüfen. NICHT raten.
2. **Funktion/Methode vorhanden?** → `code_searcher` oder `read_files` prüfen. NICHT aus Erinnerung arbeiten.
3. **Claim in README/PLAN/ROADMAP korrekt?** → Am Code verifizieren. NICHT blind übernehmen.
4. **Tests bestehen?** → Nach Änderungen ausführen. NICHT annehmen dass es passt.
5. **Andere Dateien betroffen?** → `code_searcher` nach Referenzen suchen. NICHT nur die offensichtliche Datei ändern.
6. **Domain-Isolation sauber?** → `node core/scripts/check_domain_isolation.js` (scannt Cross-Domain-`require()`-Imports in `core/**/*.js`). Exit 0 = sauber, Exit 1 = Verletzung (Build bricht). Pflicht vor jedem Commit. Matrix + Audit-Override: Siehe [`ARCHITECTURE.md` §13.4](ARCHITECTURE.md).

### 🔧 WIP-Marker-Regel
- Wenn PLAN.md oder ROADMAP.md ein 🔧 zeigt: Das ist AKTIVE ARBEIT.
- Ein 🔧 bedeutet NICHT dass etwas kaputt oder driftig ist.
- Vor dem Melden als "Drift": 2x hinschauen. Ist es vielleicht gerade in Arbeit?
- Prüf-Reihenfolge: 1) Commit-Log (`git log --oneline -10`) → 2) PLAN.md 🔧-Einträge → 3) Dann erst als Problem melden.

### Keine halben Sachen
- Wenn du eine Datei änderst: ALLE Referenzen aktualisieren (code_searcher Pflicht).
- Wenn du einen Claim korrigierst: ALLE Dokumente die denselben Claim enthalten korrigieren.
- Wenn du einen Bug findest: Fix + Test + Doku in EINEM Commit.

## COMMIT-LAYER REGELN
> **Pflicht für JEDEN Agenten, der Commits erstellt.**
> Verweist auf: `core/commit-layer/author_system.js`, `core/commit-layer/verify_commit_msg.js`

### Aufruf
```bash
node core/commit-layer/author_system.js \
  --impulse="Kurzbeschreibung" \
  --model="MODEL_NAME" \
  --bodyfile="core/.body_text.txt" \
  [--narrator=NAME] [--category=FEAT] [--lore="Text"]
```

### Pflicht-Tags im Commit-Footer
Jede Commit-Message MUSS diese Tags am Ende enthalten:
- `[NARRATOR:Name]` — Wird vom System gewählt oder manuell gesetzt
- `[MODEL:modellname]` — Welches LLM genutzt wurde
- `[IMPULSE:Kurztext]` — Muss im Body wiederholt werden
- `[COMPOSITE:cXjXnXaXpX]` — Vom System generiert, MUSS in CHANGELOG.md verankert sein

### Optionale Tags
- `[CATEGORY:FEAT|HOTFIX|RESTRUCTURE|TRIVIAL|TEST-ASSET|LORE-ONLY]`
- `[FILES:SKIP]` — NUR wenn >20 Dateien gestaged (sonst wird blockiert!)

### Verify-Regeln (verify_commit_msg.js)
1. **Datei-Referenzen:** Jede gestagte Datei MUSS mit vollem Pfad im Body erwähnt werden
2. **Kausalität:** Mindestens ein deutsches Kausalwort: `weil`, `deshalb`, `daher`, `somit`, `folglich`, `denn`, `darum`, `Grund`, `Ursache`
3. **Impulse-Integration:** Der `[IMPULSE]`-Text muss im Body vorkommen
4. **CHANGELOG-Anker:** `[COMPOSITE]`-Wert muss in `CHANGELOG.md` als `**Composite:** cXjXnXaXpX` stehen
5. **Auto-Managed Files:** `CHANGELOG.md`, `core/commit-layer/commit_lore/plotchain.json`, `core/commit-layer/PLOT_LORE.md` und `core/commit-layer/commit_lore/arcs/<arcId>/frozen_plotchain.json` werden vom System gestaged — die Frozen-Snapshots entstehen beim Arc-Freeze automatisch via `migrate_to_arcs.js` (siehe `core/commit-layer/INDEX.md` §„Plotchain Schema — live vs frozen")

### Häufiger Fehler
`[FILES:SKIP]` funktioniert NUR bei >20 gestagten Dateien. Bei ≤20 Dateien:
→ Alle Dateipfade explizit im Body erwähnen (z.B. in einer Aufzählung am Ende)

