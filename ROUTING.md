# ROUTING.md — LLM Routing Tabelle

> Für jeden Task-Typ steht hier die MINIMALE Kontext-Menge.
> Nach dem Laden aller Dateien MUSS der Canary-Output ausgegeben werden.

## CANARY-OUTPUT (Pflicht nach jedem Routing)

Format: `🐤 [ROUTING] Domain: <DOMAIN> | <WITZ> ^.^`

Beispiel: `🐤 [ROUTING] Domain: Translation | Ich bin ein Übersetzungs-Grummbär, der nur Deutsch versteht ^.^`

**Zweck:** Selbst-Bestätigung, dass Routing korrekt funktioniert hat.
**Pflicht:** Jeder Task startet mit diesem Canary. Ohne Canary = Task nicht valide.

---

## Task-Typen → Dateien + Canary-Domain

| Task-Typ | Router-Dateien | Domain-Dateien | Canary-Domain | Witz-Vorlage |
|----------|---------------|----------------|---------------|--------------|
| **CODE-FIX** | RULES.md (U-1..U-4) + WORKFLOWS.md §CODE-FIX | INDEX.md + Domain-INDEX + Quelldatei | Translation / GUI / DB / Scripts / Tests / Providers / Plugins / Adapters | project-specific joke about the domain |
| **SYSTEM-BUILD** | RULES.md + WORKFLOWS.md §SYSTEM-BUILD | INDEX.md + Domain-INDEX + ARCHITECTURE.md | Translation / GUI / DB / Scripts / Plugins | project-specific joke about building systems |
| **HARDENING** | RULES.md + WORKFLOWS.md §HARDENING | INDEX.md + Domain-INDEX + KNOWN_BUGS_REPORT.md | Translation / GUI / DB | project-specific joke about hardening/quality |
| **DOKU-CLEAN** | RULES.md (U-4) + WORKFLOWS.md §DOKU-CLEAN | INDEX.md + Domain-INDEX | Translation / GUI / DB / Scripts | project-specific joke about cleaning docs |
| **DOKU-AUDIT** | RULES.md + WORKFLOWS.md §DOKU-AUDIT | INDEX.md + alle Domain-INDEX | Master / Translation / GUI / DB / Scripts / Tests / Plugins / Adapters / Providers | project-specific joke about auditing |
| **PRIOLISTE** | RULES.md + WORKFLOWS.md §PRIOLISTE | INDEX.md + ROADMAP.md | Master | project-specific joke about prioritization |
| **COMMIT** | RULES.md (U-1, U-2, U-6) + WORKFLOWS.md §COMMIT | CHANGELOG.md + HANDSHAKE.md | Commit-Layer | project-specific joke about commits/narration |
| **SESSION** | RULES.md + WORKFLOWS.md §SESSION | INDEX.md + HANDSHAKE.md + PREFLIGHT.md | Session | project-specific joke about sessions |

## Agent-Zuordnung (Task → Agent)

| Agent | Wenn zu verwenden |
|-------|------------------|
| code-searcher | Ripgrep-Suche, Referenz-Finding, wenn Zieldatei unbekannt |
| file-picker | Fuzzy File-Search, wenn Dateiname unklar |
| thinker-with-files-gemini | Architektur-Entscheidungen, Root-Cause (filePaths REQUIRED) |
| thinker-gpt | Komplexe Probleme (nur wenn erlaubt) |
| code-reviewer-mimo-pro | Pflicht nach >10 Zeilen Änderung (U-3) |
| basher | Shell, Git, Tests, DB (RULE 3: alle git-Befehle) |
| researcher-web | Web-Recherche |
| researcher-docs | API-Doku |
| tmux-cli | CLI-Test |
| browser-use | GUI-Test |