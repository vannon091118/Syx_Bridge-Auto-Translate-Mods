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

## REGEL 14 — PROMPT-SPRACHEN-STRATEGIE (v0.25 PROMPT-007)

> **Ziel:** Konsistente Sprachwahl in allen LLM-Prompt-Pfaden.
> **Status:** SSOT — alle Prompt-Änderungen müssen dieser Regel folgen.
> **Umsetzung:** PROMPT-002 bis PROMPT-008 (v0.25 Prompt-Konsolidierung).

### 14.1 Drei-Ebenen-Modell

| Prompt-Ebene | Sprache | Begründung |
|-------------|---------|-----------|
| **System-Prompt** (Rollen-Definition) | **Zielsprache** | Die SYSTEM_MESSAGE aus der grammar_context-Datei definiert die Rolle in der Zielsprache (z.B. Französisch: "Tu es un expert en localisation..."). Fällt zurück auf Deutsch wenn kein Grammar-Context verfügbar. |
| **Format-Anweisungen** (JSON-Output, Struktur) | **Englisch** | LLMs verstehen englische Format-Anweisungen universell. Explizite CRITICAL-Syntax mit konkreten Beispielen. Verbietet Markdown, Code-Fences, Erklärungen. |
| **Plugin-Regeln** (Game-spezifische Regeln) | **Englisch** | Kommen vom Plugin (`getPromptContext().rules`) und sind game-spezifisch. Englisch garantiert konsistente Interpretation unabhängig von der Zielsprache. |

### 14.2 Betroffene Dateien

| Datei | Prompt-Teil | Sprache |
|-------|------------|---------|
| `grammar_context_*.txt` | SYSTEM_MESSAGE | Zielsprache ✅ |
| `grammar_context_*.txt` | PROMPT_BATCH / PROMPT_PROOFREAD | Zielsprache ✅ |
| `text-prompts.js` | Fallback-RULES (Englisch) | Englisch ✅ |
| `text-prompts.js` | Plugin-Regeln (ctx.rules) | Englisch ✅ |
| `client-factory.js` | System-Prompt (via getGrammarContext) | Zielsprache ✅ |
| `client-factory.js` | Fallback-System-Prompt | Englisch ✅ |
| `SongsOfSyxPlugin.js` | getPromptContext().rules | Englisch ✅ |
| `RimWorldPlugin.js` | getPromptContext().rules | Englisch ✅ |

### 14.3 JSON-Output-Standard

Alle Prompt-Pfade nutzen denselben strikten JSON-Output-Standard:

```
CRITICAL: Respond ONLY with a raw JSON array of strings.
NO markdown, NO code fences, NO explanation.
Just: ["result 1", "result 2"]
```

Begründung:
- `CRITICAL:` — hebt die Wichtigkeit hervor (funktioniert in allen LLMs)
- Explizites Verbot von Markdown/Code-Fences — verhindert ```json``` Wrapper
- Konkretes Beispiel — zeigt dem LLM exakt das erwartete Format

### 14.4 Fallback-Kette

```
1. Grammar-Context SYSTEM_MESSAGE (Zielsprache) → System-Prompt
2. Grammar-Context PROMPT_BATCH/PROOFREAD (Zielsprache) → User-Prompt
3. Plugin-Regeln (Englisch) → User-Prompt (an Template angehängt)
4. Fallback-RULES (Englisch) → User-Prompt (wenn kein Template existiert)
5. CRITICAL JSON-Format (Englisch) → Teil der Fallback-RULES
```

### 14.5 Konsistenz-Prüfung

Vor jeder Prompt-Änderung prüfen:
- [ ] System-Prompt ist in der Zielsprache (oder Englisch als Fallback)
- [ ] JSON-Format-Anweisung nutzt den CRITICAL-Standard
- [ ] Plugin-Regeln sind auf Englisch
- [ ] Keine deutsche Hartcodierung ausserhalb des Fallbacks
- [ ] Keine doppelte System-Message (nur im system-role, nicht im user-prompt)
