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

## REGEL 15 — PHASE-5-REIHENFOLGE (User-Feature-Plan, post-v0.30)

> **Ziel:** Verbindliche Implementierungs-Reihenfolge der 4 Phase-5-Features nach v0.30-Polish-Pass.
> **Status:** Verbindlich. Abweichung nur via User-Opt-in-Change-Request.
> **GATE:** Keines der 4 Phase-5-Features wird vor v0.30-DONE angefasst (ROADMAP.md CP-5 = grün).
> **Quelle:** Handshake 2026-07-06 in PLAN.md §"🔐 Handshake-Protokoll (verbindlich)".

### 15.1 Reihenfolge (F2 → F4 → F1 → F3)

| Slot | Feature | Aufwand | Prio | Begründung |
|:--:|:---|:--:|:--:|:---|
| 1 | **F2** — .env-Persistenz Bug-Fix | 1.5h | 🔴 P0 | Kleinster Aufwand + sofortiger UX-Win (User behält API-Keys über Updates hinweg) |
| 2 | **F4** — 1-Klick Email-Export | 2.5h | 🟢 P2 | Reines Frontend, mailto-Standard, kein SMTP, keine 3rd-Party-Services |
| 3 | **F1** — Provider Uplink GUI | 4h | 🟡 P1 | Backend-Aggregation (1 SQL-Query) + Modal-DOM-Update, Read-only-UI |
| 4 | **F3** — GitHub-Auto-Update | 6h | 🟡 P1 | Höchstes Risk (Versions-Drift, Brick-Potential) → staged-rollout A→B→C mit 2 Wochen Beobachtung pro Phase |

### 15.2 GATE & Abweichungs-Regel

- **GATE:** Phase 5 wird NUR nach v0.30-Polish-Pass aktiviert (ROADMAP.md CP-5 = ✅ DONE).
- **Abweichung:** Nur via expliziten User-Opt-in-Change-Request erlaubt. Begründung dokumentieren in PLAN.md §"🔐 Handshake-Protokoll".
- **F3 Sonderfall:** Staged-Rollout A (read-only Check) → 2 Wochen Beobachtung → B (opt-in via Settings-Toggle) → 2 Wochen Beobachtung → C (auto-apply mit User-Accept). Phase A ist Pflicht-Bestandteil von CP-5.4.

### 15.3 Handshake-Protokoll (verbindlich)

Verbindlich dokumentiert in [PLAN.md](PLAN.md) §"🔐 Handshake-Protokoll (verbindlich)":
- **Reviewer-Pflicht:** Jedes Phase-5-Feature MUSS vor Commit die Runde `code-reviewer-minimax-m3` durchlaufen (Defense-in-Depth gegen v0.23 Drama-Recurrence).
- **Commit-Layer:** 4 separate Commits via `author_system.js`, jeweils mit `--category=FEAT` und eigenem `[IMPULSE]`-String (per AGENTS.md §COMMIT-LAYER).
- **Status-Update pro Feature:** PLAN.md Status ⚪ → 🔵 (in-progress) → ✅ bei Abschluss, mit Commit-Hash in DONE-INDEX.
- **PLAN.md ist aktive Phasen-SSOT** für Phase 5 (analog zu RimWorld-Sub-Plan `core/docs/plans/PLAN_RIMWORLD.md`).

### 15.4 Versions-Zuordnung (ROADMAP.md CP-5.1..5.4)

| Feature | Version | DoD (Definition of Done) |
|:---|:---|:---|
| **F2** | v0.30.1 | `persistConfigToEnv()` filter-empty-strings + 1 Jest-Test "partial-config-merge-preserves-existing-env-keys" PASS |
| **F4** | v0.30.2 | `POST /api/export/email` + mailto-URL + 3 Jest-Tests (SOLL/IST, Subject, Body) PASS |
| **F1** | v0.30.3 | `GET /api/providers/stats` + Dashboard-Modal "Provider Uplink" + 3 Jest-Tests PASS |
| **F3** | v0.30.4 | Phase A (read-only) + B (opt-in) + C (auto-apply) mit User-Accept, semver-Pin, SHA256-Signatur, Dry-Run-Diff + 3 Jest-Tests PASS |

### 15.5 Versions-Bump-Pfad

- Bump-Script: `npm run sync 0.30.<n>` (analog zum etablierten v0.26.0-Pfad).
- Tag-Erstellung: `git tag v0.30.<n>` nach Push.
- CHANGELOG.md bekommt pro Feature eine eigene Sektion (Format: `## [v0.30.<n>] - YYYY-MM-DD`).
- ROADMAP.md CP-5.<n> wird ⚪ → ✅ mit Datum + Commit-Hash.

### 15.6 Konsistenz-Prüfung

Vor jedem Phase-5-Commit prüfen:
- [ ] GATE eingehalten (CP-5 in ROADMAP.md = ✅)?
- [ ] Implementierungs-Reihenfolge F2→F4→F1→F3 eingehalten (kein Sprung)?
- [ ] Feature-Commit nutzt `--category=FEAT`?
- [ ] code-reviewer-minimax-m3 hat Issues geprüft + keine Blocking-Issues?
- [ ] PLAN.md Status aktualisiert (⚪ → 🔵 vor Arbeit, 🔵 → ✅ nach Commit)?
- [ ] Commit-Hash in PLAN.md DONE-INDEX eingetragen?
- [ ] ROADMAP.md CP-5.<n> Status + Datum + Commit-Hash synchron?
