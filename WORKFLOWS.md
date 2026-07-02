# WORKFLOWS.md — Task Workflows

> **Version:** v0.25.0-alpha | **Stand:** 2026-07-02

---

# TEIL 3 — TASK-TYPEN (Referenz)

| Typ | Wann |
|-----|------|
| CODE-FIX | Bug, Feature, Refactoring |
| SYSTEM-BUILD | Neues Feature von Grund auf |
| HARDENING | Iterative Qualitäts-Härtung |
| DOKU-CLEAN | Archivierung, Aufräumen |
| DOKU-AUDIT | Doku vs Code prüfen |
| PRIOLISTE | Sequenzielle Abarbeitung |
| COMMIT | Code committen |
| SESSION | Start/Ende |

Alle Tasks unterliegen TEIL 1 + TEIL 2 + GLOBALE REGELN.
Fokus: Code-Anpassungen. Doku immer im selben Commit (U-1).
Versions-Roadmap: ROADMAP.md

---

# CODE-FIX

## Standard (1 Modul)
1. Context sammeln (code-searcher + read_files)
2. thinker-with-files-gemini bei nicht-trivialen Fällen
3. Fix via str_replace
4. code-reviewer-mimo-pro (Pflicht)
5. Syntax + Tests via basher
6. CHANGELOG.md aktualisieren
7. Commit + Push (U-1, U-2, U-6)

## Spezial (mehrere Module)
Zusätzlich: Plugin-Boundary-Test, pro Modul Review, 3-Wege-Doku-Abgleich

## Notfall
DB-Snapshot, minimal-invasiver Patch, EIN Agent, Review nach Fix

---

# SYSTEM-BUILD

1. Design (thinker-with-files-gemini)
2. Max 4 Dateien pro Schritt
3. Implement + Review + Syntax
4. Folder-INDEX aktualisieren
5. CHANGELOG + Commit

---

# HARDENING

Pro Funktion:
1. Baseline (Syntax + Smoke)
2. Deep Analysis (thinker)
3. P0+P1+P2 Fixes
4. Review + Syntax
5. Verification + Refutation (2 unabhängige Agents)
6. Ergebnis gut = nächste Funktion

---

# DOKU-CLEAN

NIE direkt löschen. Volle Kette:
ANALYSE → Härtung → Gegenprüfung → INDEX-Überführung → MASTER FREEZE → löschen

Alle 4 Lösch-Kriterien müssen erfüllt sein.

---

# DOKU-AUDIT

Prüfung von Doku vs Code auf Konsistenz.
1. Ist-Zustand erfassen (code-searcher + read_files)
2. Abweichungen dokumentieren (CHANGELOG.md)
3. Fixes in Doku oder Code via CODE-FIX-Workflow
4. Review + Archivierung bei Erfolg

---

# PRIOLISTE

Sequenzielle Abarbeitung nach Priorität.
1. Offene Tasks sammeln (INDEX, CHANGELOG, GIT-Status)
2. Bewertung nach Impact / Aufwand
3. Sequenzielle Abarbeitung unter Beachtung von Abhängigkeiten
4. Jeder Task via entsprechendem Workflow

---

# COMMIT (Standalone)

Das Narrative Commit Layer ist ein vollständig vernetztes Autoren-System. Force-Pushes (`--force`) sind **STRIKT VERBOTEN**, um die Kausalitätskette nicht zu brechen. CHANGELOG.md dient als Single Source of Truth (SSoT) und wird synchron gehalten.

## Workflow (Author System)
1. Dateien zum Staging hinzufügen (`git add`).
2. Den Unified Author System Layer aufrufen (dieser ersetzt `git commit`!):
   `node core/commit-layer/author_system.js --impulse="[Beschreibung]" --model="[Model-Name]"`
3. Das System berechnet **deterministisch** den Composite-Hash, wählt den Charakter (basierend auf Mood & Beziehungen im Pool), generiert den Joke, synct das SSoT `CHANGELOG.md` und commitet sicher.
4. Push durchführen (`git push`).
5. (Optional) Bei spezifischem Charakter-Wunsch: `--narrator=Buffy` anhängen.

---

# SESSION

## Start
- git status prüfen (clean?)
- HANDSHAKE lesen
- PREFLIGHT prüfen

## Ende
- HANDSHAKE schreiben
- CHANGELOG aktuell
- DB-Archivierung anbieten
