# Freebuff Today — Projektmemorys 2026‑07‑05

> One-Pager‐Report über die heutigen **Freebuff**‐Sitzungen am Projekt `SyxBridge_Live`.
> Storage: `%USERPROFILE%\.config\manicode\` (Windows‑equivalent: `AppData/Roaming/manicode/`).
> Quellen: `chat-meta.json`, `chat-messages.json`, `log.jsonl`, `recent-projects.json`,
> `freebuff-instance-owner.json`, `freebuff-metadata.json`, `core/commit-layer/commit_lore/arcs/a5/frozen_plotchain.json`.

---

## 1. Instanz & Build

| Feld | Wert |
|---|---|
| Freebuff-CLI Version | `0.0.118` |
| Target | `win32-x64-baseline` |
| Settings | `mode=DEFAULT`, `adsEnabled=true`, `freebuffModel=minimax/minimax-m3`, `hasSubmittedFirstPrompt=true` |
| Instance-ID | `22402dc0-3c02-4e3e-b120-4961c30f3afe` |
| PID (laufend) | `11268` |
| Binaries | `freebuff.exe`, `freebuff.exe.old.1783133537250` (Backup), `bun.exe`, `rg.exe` |
| Auxiliary | `tree-sitter.wasm` |

---

## 2. Storage-Layout

```
~/.config/manicode/
├── freebuff-instance-owner.json     ← aktive PID/Instance
├── freebuff-metadata.json           ← Version + Target
├── settings.json                    ← mode/adsEnabled/model
├── recent-projects.json             ← zuletzt geöffnetes Projekt
├── message-history.json             ← globale Chat-History (Today modified)
├── credentials.json, analytics-id.json
├── freebuff.exe / freebuff.exe.old / bun.exe / rg.exe / tree-sitter.wasm
└── projects/
    ├── SyxBridge_Live/chats/
    │   ├── 2026-07-05T15-16-59.312Z/   ← Session 1
    │   ├── 2026-07-05T18-10-10.431Z/   ← Session 2
    │   └── 2026-07-05T21-45-10.153Z/   ← Session 3 (current)
    └── Vannon/                        ← zweites, älteres Projekt
```

`recent-projects.json` listet zuletzt geöffnet: `C:\Users\Vannon\Desktop\SyxBridge_Live`
(`lastOpenedAt` = 2026-07-05 ~21:55).

---

## 3. Heutige Sessions im Überblick

| # | Start (UTC) | Lines | Prompts | Modell(e) | Fingerprint | Erste User-Prompt-Essenz |
|---|---|---|---|---|---|---|
| 1 | 15:16:59 | 31 957 | 41 | `base2-free-deepseek` ×36, `base2-free-mimo-pro` ×5 | `enhanced_cli/enhanced-ghdGGY46n8N…` | „Prüf Die repo Systematisch ab und Prüfe Agents.md sowie routing…" |
| 2 | 18:10:10 | 41 036 | 28 | `base2-free-mimo-pro` ×28 | gleicher Fingerprint | „PRÜFE die memorys des kompletten tages… gib mir eine Übersicht" |
| 3 | 21:45:10 | 842 | 7 | `base2-free-minimax-m3` ×7 | gleicher Fingerprint | „prüfe ob syxbbridge gre läuf beenee lezten tsk us memoryy" |

**Gesamt:** **3 Sessions · 73 835 Log-Zeilen · 76 Prompts · 1 gemeinsamer Fingerprint**.

---

## 4. Model-Routing-Trend

```
S1  ──>  deepseek-x36, mimo-pro-x5       (Explorations-/Refactor-Phase)
S2  ──>  mimo-pro-x28                    (Diagnose-/Übersicht-Phase)
S3  ──>  minimax-m3-x7                   (Inspection-Only-Phase)
```

→ Tag-Verlauf: **Deepseek → Mimo → M3**. Tendenz zu **konsistenterer Modellwahl** über den Tag,
kein Mimo↔Deepseek-Hopping mehr in S2/S3.
Diskrepanz zum frozen_plotchain: p255 hat `model_id: deepseek-v4`,
die heutigen S1-Spawns laufen aber über `base2-free-deepseek` (= Chat-Router-Alias),
nicht über eine direkte `deepseek-v4`-Auflösung.

---

## 5. Prompt-Themen pro Session

### Session 1 – Repo/Audit/Refactor (15:16)
- 6× ultrakurze Prompts (<50 Zeichen) — schnelle Status-Checks
- 29× kurze (50–200) — überwiegend interaktive Anweisungen
- 1× **Ausreißer 16 080 Zeichen** — Audit-/Datenstrom-Megaprompt
- `[processStrReplace]` mehrfach → Datei-Bearbeitungen im Hauptloop
- Fehler: `spawn_agents` Parameter-Parsing — Agent-Chaining hatte Friction
- Aktivitätsbild: **Heavy-Data-Refactor**

### Session 2 – Diagnose/Memory/Bugs (18:10)
- Konsistente Modellwahl (`mimo-pro` durchgängig)
- **8 Prompts ≥ 1000 Zeichen** → mehrere Übersichts-/Memory-Anfragen
- **Bug-Cluster erkennbar**:
  - `chrome-devtools` MCP-Server nicht erreichbar
  - `Web API docs returned error` (Fingerprint `…ghdGGY46n8N…`)
  - `localhost:3000 lädt nicht` (in T1 der Session-Messages)
- `[fileNameTruncation]`-Warnungen → UI/Web mit langen Namen überfordert
- Reconnects mehrfach in Folge
- Aktivitätsbild: **Diagnose-/Übersicht-Modus**

### Session 3 – Inspection-only (21:45)
- Alle 7 Prompts **< 200 Zeichen** → keine umfangreichen Tasks
- Reine Reporting-Anfragen (Plot-Vergleich, Memory-Sicht)
- Aktivitätsbild: **Reines Auditing, keine Code-Mutation**

---

## 6. Plotchain Today (`arcs/a5/frozen_plotchain.json`)

### Heutiger Beat (nur 1)

| p_id | ts | Narrator | Model | Summary |
|---|---|---|---|---|
| p255 | 2026‑07‑05 15:51:29 | Echo | `deepseek-v4` | Datenstrom-Cleanup (parseJsonBody, apiClient, Bootscreen 2200 ms, defer Scripts, inline_2.js gelöscht) |

### Gestern (07‑04) – Bezugswindow

`p245–p254` (08:58–09:42): Repo-Konsolidierung → Init-Junk-Cleanup → Gitignore-Redundancy
→ Plotchain-Schema-Doku → Auto-Managed `arcs/frozen_plotchain.json` → **Session-Handoff-Marker K‑6**
→ Routine-Baseline-Checker (3×) → K‑6 Marker-Bump vor v0.25.0-final Tag-Lock.

→ **Planmäßiger Morning-Sequence** mit Stand „HEAD @ 496f31f für Tag-Lock".

### Drifts Plot ↔ Chats

| # | Drift | Auswirkung |
|---|---|---|
| A | Session-1-User-Wunsch = Repo/Routing-Audit · p255 = Datenstrom-Cleanup | **Intent vs. Done verschoben** |
| B | 3 Sessions heute, nur **1 Plot-Beat** (p255) | Plotchain deckt nur 33 % der Chats ab |
| C | Git-Commit `7de8585` (RimWorld RW‑17..RW‑19) existiert, **kein Plot-Eintrag** | Git ↔ Plot nicht synchron |
| D | p245–p254 = `minimax-m3`, p255 = `deepseek-v4` | **Modell-Wechsel** beim Übergang |
| E | Plot-Gap 09:41:56 → 15:51:29 ≈ **6 h** | Stille Zone im Plot-Layer |

---

## 7. Offene Items / Beobachtungen

- ⚠ **Coverage Gaps Plot↔Chat**: jede reine Inspection/Diagnose-Session erzeugt keinen Plot-Beat.
  → Empfehlung: Hook am Session-Ende, der einen minimalen Plot-Eintrag ins `live_plotchain.json` schreibt.
- ⚠ **`spawn_agents`-Parsing-Fehler** in S1, in S2/S3 nicht mehr aufgetreten → vermutlich behoben oder Pfad-spezifisch.
- ⚠ **`chrome-devtools` MCP** in S2 nicht erreichbar → wirkt auf `localhost:3000` Bug-Report zurück.
- ⚠ **`fileNameTruncation`-Warnungen** in S2/S3 — UI/Web kann lange Dateinamen nicht korrekt kürzen.
- ℹ Frozen-Status p255 vs. Working-Tree `core/.body_text.txt` → p255 ist **offener Commit-Kandidat**, noch nicht committet.
- ℹ Stand `514a301 Doku-Drift-Drilling` ist letzter committed Stand vor heute — Snapshot passt zur Morning-Sequence.

---

## 8. Helper-Skripte (logs/)

- `logs/grab_firstprompts.mjs` — Extrahiert `firstPrompt` und User-/Tail-Messages aller Sessions.
- `logs/extract_log_themes.mjs` — Pino-Stream-Parser mit Event-Buckets, Agent-Verteilung,
  Prompt-Länge-Buckets, Fingerprint-Events.

Beide Skripte rein analytisch; **keine Source-Code-Änderung** am Repo.

---

*Report generated: 2026-07-05 · Session 3 (current) · minimax-m3 · contextTokenCount ≈ 99 000.*
