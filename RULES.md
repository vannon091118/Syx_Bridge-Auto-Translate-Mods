# RULES.md — SyxBridge Regeln

> Quelle: AGENTS.md TEIL 1 + TEIL 11
> Status: Unveränderlich, falls User-Vorgaben geändert werden → hier anpassen.

## USER-VORGABEN (TEIL 1) — unveränderlich, Priorität 1

### U-1: COMMIT-PFLICHT
Nach JEDER Code-Anpassung: Commit + Push auf den aktiven Branch (main).
Kein Code bleibt uncommitted. Kein Push ohne Review.
Dokumentation (CHANGELOG, AGENTS, PLAN, INDEX, HANDSHAKE, README) wird
möglichst zusammen mit den Code-Änderungen committed.
Reine Doku-Commits sind die Ausnahme, nicht die Regel. Fokus liegt auf Code-Anpassungen.

### U-2: CHANGELOG-PERSISTENZ
Nach jedem Task MUSS das CHANGELOG.md weitergeführt werden.
Jeder Eintrag braucht: Datum, Task-ID, Was geändert, Warum, Welche Dateien.
CHANGELOG wird NIEMALS archiviert oder gelöscht.

### U-3: CODE-REVIEW PFLICHT
Nach >10 Zeilen Änderung: code-reviewer-mimo-pro (Pflicht).
Kein Merge ohne Review. Review-Issues werden SOFORT gefixt.

### U-4: DOKU-PRIORITÄT (Prio 2)
Doku-Arbeit hat absolute Priorität nach Code-Arbeit.
Doku ist der Aufräum-Teil — wird aber nicht vernachlässigt.
Jeder Task braucht vollständige Kausalitäts-Dokumentation.

### U-5: KONTEXT-REGEL
Nur den Kontext erfassen der benötigt wird — aber dafür VOLLSTÄNDIG.
Kausalitäten müssen von Sub-Agents geprüft werden.
Prüfung von Langzeitscope + aktueller Aufgabe.
BERECHTIGUNG ZUR UNTERBRECHUNG wenn Kontraproduktivität gefunden wird.

### U-6: COMMIT-QUALITÄT
Commits müssen alle Tasks und Anpassungen NAMENTLICH erwähnen.
Modularisierung, Extraktion, Deduplizierung — alles namentlich.
Standalone Commit Layer: writing_rules.json Constraints beachten.

## GLOBALE REGELN (TEIL 11)

1. Maximale Parallelität bei Unabhängigkeit, sequenziell bei Abhängigkeiten.
2. Sequenziell bei Abhängigkeiten.
3. _Info.txt nur auf User-Aufforderung.
4. **ROOT-DATEN-PRIORITÄT:** Root-Dateien (AGENTS.md, CHANGELOG.md, PLAN.md, README.md, TUTORIAL.txt, _Info.txt) haben IMMER Vorrang vor Kopien in core/archive/docs/. Root gewinnt bei Widerspruch.
5. Keine destruktiven Befehle ohne User-Request.
6. gravity_index vor Service-Empfehlung.
7. PREFLIGHT vor jedem Sync.
8. Dual-Path-Copy (Native Mode).
9. DB sichern vor grossem Fix.
10. SSOT: Root + core/archive/docs/ identisch.
11. CHANGELOG nie archivieren.
12. Sub-Agent Kausalitäts-Prüfung.
13. Unterbrechungsrecht bei Kontraproduktivität.
