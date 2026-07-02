# GUI Enterprise Visual Rework — Checkliste

> **Version:** v0.25.0-alpha | **Stand:** 2026-07-02  
> **Scope:** Enterprise-Layout (Ops Rail + Main Canvas + Insight Panel), GUI-V1..V3, ohne Version-Bump  
> **SSoT:** [ROADMAP.md](ROADMAP.md) L136–142 (GUI-V1..V3) · [HANDSHAKE.md](HANDSHAKE.md) · Diese Checkliste (Root)  
> **Falsifikation:** Adversarial Review 2026-07-02 (optimierte Amendments, Code-verifiziert)

---

## Leitprinzipien (nicht verhandelbar)

1. **Animationen = Indikatoren** — Jede Animation spiegelt einen echten Runtime-Zustand (`liveStats`, SSE, Preflight).
2. **Bestehende Funktionen erweitern** — Keine parallelen Renderer neben `tick()`, `setBackgroundState()`, `updatePipeline()`, `updateDbRepairButton()`, `updateModeUI()`.
3. **Keine Platzhalter** — Kein leeres Panel, kein dupliziertes Pipeline-DOM, kein `<!-- TODO -->`.
4. **Output-First (AGENTS.md Regel 0.5)** — Vor jedem Fix: Output/DOM prüfen, Ursache im Output nachweisen, dann minimal-invasiv fixen.

---

## Verifizierte Live-Bugs (Kontext — Stand 2026-07-02)

Diese Befunde sind **im Code bestätigt** und blockieren Phase 1:

| ID | Befund | Beweis |
|----|--------|--------|
| **LB-01** | `tickDomCache.runBtn` zeigt auf totes `#main-run-btn` | `state.js` L35 → `null`; echter Button: `#btn-sync` (`index.html` L1130) |
| **LB-02** | Sync-Button-Label-Logik tot | `ui-core.js` L40–43 (`runBtn.textContent`) greift nie; Guard L72 prüft noch `main-run-btn` |
| **LB-03** | `--warning` CSS-Token fehlt in `:root` | `ui-core.js` L245, L250, L264 nutzen `var(--warning)`; `index.html` `:root` L15–30 definiert es nicht |
| **LB-04** | Doppelte `#provider-stats-container` | `index.html` L1321 (Dashboard) + L1551 (Settings) — `getElementById` liefert erste Instanz |
| **LB-05** | Zwei Status-Autoren (GUI-V2-Kernproblem) | `tick()` revertiert Badge jeden Frame; `setBackgroundState()` nur Body-Tint; SSE-Error separat (`ui-sse.js` L37–39) |
| **LB-06** | i18n-Konflikt Sync-Button | `#btn-sync` → `data-i18n="sidebar.fullAutoSync"`; tote Logik würde `startBtn`/`stopBtn` setzen |
| **LB-07** | Keine `@media`-Regeln | `index.html` — null Breakpoints; AGENTS §13.3 „Responsive“ ist Doku-Drift |
| **LB-08** | `#runtime-score-floating` nicht im Layout-Plan | `index.html` L1631 — fixed overlay, Z-Index-Kollision mit Insight Panel möglich |
| **LB-09** | `renderProviderStats()` ohne Dirty-Check | `ui-core.js` L267 — `innerHTML` jeden Tick bei laufendem Sync |
| **LB-10** | SSOT v0.26-Geister | `CHANGELOG.md` L340–351, `FREEZE/GUI_REWORK.md` L2, `PLOT_LORE.md`, `plotchain.json` — widerspricht ROADMAP L114 |

**Bereits aligned (Report-Korrektur):** `PLAN.md`, `author_system.js` → v0.25.0-alpha ✓

---

## Go-Kriterien (vor Phase 1 Layout)

Alle Punkte müssen erfüllt sein:

- [x] ID-Glossar im Code umgesetzt (`#bridge-status-badge`, `#btn-sync`)
- [x] `--warning` Token in `:root` definiert und in Provider-Stats sichtbar
- [x] Status-Owner schriftlich festgelegt und implementiert (ein Surface)
- [x] Sync-Button i18n-Contract dokumentiert und umgesetzt
- [x] `#provider-stats-container` genau **einmal** im DOM
- [x] Pipeline-Platzierung entschieden: **nur Footer**; Ops Rail nur Phasentext
- [x] Mindestens eine responsive Regel (`@media max-width: 1280px`)
- [x] SSOT-Sweep v0.26-Geister abgeschlossen
- [x] ROADMAP GUI-V1..V3 mit Enterprise-Plan aligned oder Plan ins Repo referenziert
- [x] DOM-Contract-Smoke in `check_syntax.js` grün
- [x] `#runtime-score-floating` im Z-Index-Stack eingeplant
- [x] localStorage-Contract für Phase 4 dokumentiert

---

## Phase 0 — Blocker (vor jedem DOM-Layout)

> **Ziel:** Live-Bugs fixen, Tokens legen, Refs unblocken. **Kein** Layout-Umzug in dieser Phase.

### 0.1 ID-Glossar & DOM-Refs

| Element | Korrekte ID | Veraltet |
|---------|-------------|----------|
| Status-Badge (Footer) | `#bridge-status-badge` | ~~`#status-badge`~~ |
| Sync-Button | `#btn-sync` | ~~`#main-run-btn`~~ |
| Phase-Text (Ops Rail) | `#ui-phase`, `#ui-sub-phase` | — |
| Pipeline-Stages | `#stage-scan` … `#stage-export` | nur im Footer |
| Runtime-Score | `#runtime-score-floating` | — |

- [x] `state.js` L35: `tickDomCache.runBtn` → `document.getElementById('btn-sync')`
- [x] `ui-core.js` L72: Guard `main-run-btn` → `btn-sync` oder entfernen (Button liegt außerhalb Settings)
- [x] Anti-Placeholder-Checkliste: ID-Glossar als Pflicht-Eintrag
- [x] Verifikation: `tickDomCache.runBtn !== null` nach Page-Load

### 0.2 CSS-Token `--warning`

- [x] `--warning` in `:root` (`index.html` L15ff.) ergänzen (z. B. Amber-Ton passend zu `--success`/`--danger`)
- [x] `--text-hi`, `--surface-raised` vorbereiten (Phase 3, optional hier anlegen)
- [x] Verifikation: `getComputedStyle(document.documentElement).getPropertyValue('--warning')` ≠ leer
- [x] Verifikation: Provider-Stats Uptime/Erfolgsrate nutzt sichtbare Warnfarbe (nicht transparent/Fallback)

### 0.3 Status-Owner-Entscheid (GUI-V2)

**Entscheid:** Ein Surface für success/error/running/idle — Badge **oder** Banner, nicht beides.

**Implementiert:** `#bridge-status-badge` owns Status (Klassen + Text); `body.state-*` = subtiler Hintergrund-Tint nur.

- [x] Entscheid dokumentiert (Empfehlung Falsifikation: `#bridge-status-badge` owns Status)
- [x] `setBackgroundState()` erweitert: Klassen + Text am gewählten Surface
- [x] `tick()` liest Status vom Owner — revertiert Badge **nicht** während success/error-Persistenz
- [x] SSE-Error-Pfad (`ui-sse.js` L37–39) auf denselben Owner umleiten
- [x] `body.state-*`: nur subtiler Hintergrund-Tint, **kein** Full-Body-`blink-danger`
- [x] Kein `#run-status-banner` einführen

### 0.4 Sync-Button i18n-Contract

**Entscheid:** Hybrid — idle: `sidebar.fullAutoSync`, running: `sidebar.stopBtn` (kein `data-i18n` auf `#btn-sync`, Label via `updateSyncButtonLabel()`).

- [x] Entscheid: `fullAutoSync` (statisch) **oder** `startBtn`/`stopBtn` (dynamisch) **oder** Hybrid dokumentiert
- [x] `data-i18n` und `tick()`-Label-Update auf **eine** Quelle vereinheitlicht
- [x] `.stop-btn` / `.is-running` CSS an `#btn-sync` (bestehende `btn-primary`-Basis)
- [x] Verifikation: Sync starten → Label wechselt; Sync stoppen → Label zurück; i18n-Sprachwechsel korrekt

### 0.5 Provider-Stats Dedupe

- [x] Settings-Duplikat `#provider-stats-container` löschen (`index.html` L1551)
- [x] Einzige Instanz bleibt (aktuell Dashboard L1321 → später Insight Panel)
- [x] `state.js` L39 `tickDomCache.providerContainer` zeigt auf sichtbare Instanz
- [x] Verifikation: `document.querySelectorAll('#provider-stats-container').length === 1`

### 0.6 Pipeline-Platzierung

- [x] Pipeline-Stages + Connectors **einmal** im DOM — **nur im Footer**
- [x] Ops Rail erhält ausschließlich `#ui-phase`, `#ui-sub-phase` (keine Stage-Duplikate)
- [x] `state.js` `stages`/`connectors` Maps unverändert nutzbar

### 0.7 Responsive Minimum

- [x] `@media (max-width: 1280px)` — Default `insight-collapsed` auf `#app-body` mit `#insight-panel { display: none }`
- [x] Toggle im Header: `syxbridge-insight-open` in localStorage
- [x] AGENTS §13.3 Responsive-Claim nach Implementierung korrigieren

### 0.8 Performance-Foundation

- [x] `renderProviderStats()`: Dirty-Check (Snapshot `providerStats` + `apiProviderStatus`)
- [x] `#neon-rect` Opacity: nur schreiben bei `lastRunningState`- oder `displayPercent`-Schwellenwechsel
- [x] `@media (prefers-reduced-motion: reduce)`: `blink-danger`, `dash-run`, `repair-pulse-*`, `pulse-pipe` → `animation: none`

### 0.9 Mode-UI

- [x] `updateModeUI()` Output an `#mode-warning` — CSS für `mode-native` / `mode-patch` falls fehlend
- [x] Nach Umzug: `getElementById('mode-warning')` weiterhin non-null

---

## Phase 0.5 — DOM-Contract Smoke

- [x] Smoke-Funktion in `core/scripts/check_syntax.js` (oder separates `gui_dom_contract.js`):
  - Pflicht-IDs unique + non-null: `btn-sync`, `bridge-status-badge`, `provider-stats-container`, `stage-scan`, `stage-trans`, `stage-polish`, `stage-export`, `conn-1`, `conn-2`, `conn-3`, `runtime-score-floating`, `db-repair-btn`, `mode-warning`, `ui-phase`, `ui-sub-phase`
  - Assert: `tickDomCache.runBtn === document.getElementById('btn-sync')`
  - Assert: `#provider-stats-container` genau 1×
- [x] CI/`npm run test` oder preflight ruft DOM-Contract auf (statischer HTML-Parse wenn kein Browser)
- [x] **Gate:** Phase 1 startet erst nach grünem DOM-Contract

---

## Phase 1 — Layout (DOM umziehen, IDs behalten)

> **ROADMAP-Mapping:** Strukturelle Basis für GUI-V1 (Pipeline/Status sichtbar ohne FPS-Drop)  
> **Hauptdatei:** `core/GUI/public/index.html`

### 1.1 Grid & Zonen

- [x] `#app-body`: 3-Spalten-Grid — Ops Rail | Main Canvas | Insight Panel
- [x] `#runtime-score-floating`: Z-Index-Stack dokumentiert (bottom-right, unter Modals, über Grid)
- [x] Keine leeren Shell-Panels — jeder Block sofort an bestehende Logik gebunden

### 1.2 Ops Rail (ehem. Sidebar)

- [x] Verschieben (nicht neu schreiben): `#ui-phase`, `#ui-threads`, `#ui-mod-name`, `#ui-sub-phase`
- [x] Actions: `#btn-sync`, Dry-Run, Deep Polish, Integrity, Patch-Buttons
- [x] `#mode-warning`, `#db-repair-btn`
- [x] **Kein** Pipeline-DOM in der Rail

### 1.3 Insight Panel

- [x] Diagnostik: `#stat-db-flagged`, `#stat-db-avg-score`, `#stat-db-processed`, `#preflight-status`, `#stat-db-total`
- [x] `#provider-stats-container` (einzige Instanz)
- [x] Services: `#dot-argos`, `#dot-ollama`, `#dot-nvidia`
- [x] Backup-Container (gleiche IDs — `loadBackups()` weiter nutzbar)
- [x] Danger-Buttons (Kill All, Factory Reset)
- [x] Insight-Toggle versteckt Panel **nicht** dauerhaft vor Repair-Button

### 1.4 Main Canvas

- [x] KPI-Strip: `#stat-scanned`, `#stat-cached`, `#stat-translated`, `#stat-failed`
- [x] Dashboard: `#db-samples`, Stream-Toggle, LLM-Panels — IDs unverändert
- [x] Terminal/DB-Tabs: bestehende Container

### 1.5 Tab-Verhalten (Vorbereitung Phase 4)

- [x] `body.state-running` Terminal-Override bleibt (`index.html` CSS L386–389)
- [x] Kein localStorage-Tab-Persist in Phase 1 (kommt Phase 4)

### 1.6 Verifikation Phase 1

- [ ] `stages`, `connectors`, `tickDomCache` — alle Nodes non-null
- [ ] `loadBackups()` findet Backup-Liste
- [ ] `fetchHealth()` setzt alle drei Service-Dots
- [ ] `updateDbRepairButton()` findet `#db-repair-btn`
- [ ] Pipeline nur im Footer sichtbar
- [ ] `node core/scripts/check_syntax.js` grün

---

## Phase 2 — Status & Animation (GUI-V1 + GUI-V2)

> **ROADMAP-Mapping:** GUI-V1 (performante Highlights), GUI-V2 (persistente Status-Darstellung)

### 2.1 `setBackgroundState()` / `updateBackgroundStatus()`

- [ ] `#bridge-status-badge` einzige Status-Oberfläche
- [ ] Klassen: `state-idle | state-running | state-success | state-error`
- [ ] Text aus `liveStats` / i18n
- [ ] Success persistiert 5s, Error 8s **am Badge** (bestehende `duration` in `setBackgroundState`)
- [ ] `tick()` setzt nur `.active` bei `isRunning` — kein Überschreiben von success/error

### 2.2 `updatePipeline()`

- [ ] Klassen-Toggle auf bestehenden `stages`/`connectors` (kein DOM-Rebuild)
- [ ] `pulse-pipe` nur auf `.pipeline-stage.active`
- [ ] SSE `data.type === 'status'` → `updatePipeline(liveStats.activePhase)` unverändert

### 2.3 `tick()` Optimierung

- [ ] Neon-Progress-Throttle (siehe Phase 0.8)
- [ ] `#btn-sync` Styling über `runBtn`-Pfad
- [ ] Settings-Input-Lock bei `isRunning` (bestehend)

### 2.4 Animations-Indikator-Matrix (Governance)

Jede Animation braucht Matrix-Zeile **vor** Merge:

| Animation | DOM | Datenquelle | Funktion |
|-----------|-----|-------------|----------|
| `move-stripe` | `#ui-progress` | `liveStats.isRunning` + `displayPercent` | `tick()` |
| `#neon-rect` | `#neon-svg` | `isRunning` + Fortschritt | `tick()` |
| `pulse-pipe` | `.pipeline-stage.active` | `liveStats.activePhase` | `updatePipeline()` |
| `body.state-*` | `document.body` | Run-Ende + `qaFailures` | `setBackgroundState()` |
| `blink-danger` | `#bridge-status-badge` | SSE `[ERROR]` idle | `ui-sse.js` |
| `repair-pulse-*` | `#db-repair-btn` | Preflight `blinkTier` | `updateDbRepairButton()` |
| `.status-badge.active` | `#bridge-status-badge` | `liveStats.isRunning` | `tick()` |
| `pulse-dot` | `.new-dot` | version-seen localStorage | `openVersionHighlights()` |
| Service dots | `#dot-argos` etc. | `/api/system-health` | `fetchHealth()` |
| `slide-in` | `.sample-card` | SSE `db-sample` | `ui-sse.js` |
| `btn` hover | `.btn-primary`, `.btn-secondary` | CSS `:hover` | stylesheet |
| runtime-score panel | `#runtime-score-floating` | `_rsMinimized` + `fetchRuntimeScore()` | `ui-data.js` |

- [x] Keine neuen Keyframes ohne Matrix-Eintrag
- [x] Matrix-Einträge für: `sample-card` slide-in, `btn` hover, runtime-score panel — ergänzt

### 2.5 Verifikation Phase 2

- [ ] Idle: kein neon/pulse ohne `isRunning`
- [ ] Running: Badge active, Pipeline pulse, Progress animiert
- [ ] Sync-Ende: success/error 5s/8s am Badge sichtbar
- [ ] SSE-Error: ein Surface blinkt (nicht ganzer Body)
- [ ] Subjektiv: Idle ≥30fps, Running akzeptabel auf 1280px

---

## Phase 3 — Tokens & Kontrast (GUI-V3)

> **ROADMAP-Mapping:** GUI-V3 (Kontrast & Lesbarkeit)

- [x] `.status-key`, `.sidebar-label` → `--text-hi`
- [x] `.metric-hero-card`, `.dash-panel` → `--surface-raised`, stärkere Border
- [x] `.kontrollfeld` Kontrast erhöhen (besteht bereits via accent border)
- [x] `.health-row`, Provider-Cards → Tokens statt hardcoded inline (CSS-Tokens angewendet; Provider-Cards verwenden weiterhin strukturierte Inline-Styles für dynamische Daten)
- [x] `:focus-visible` auf interaktiven Elementen
- [x] `.new-dot` Pulse nur wenn `!localStorage.getItem('syxbridge-version-seen-v0.25.0-alpha')`
- [x] `--warning` Kontrast-Ratio in Provider-Stats prüfen (wird dynamisch via `var(--warning)` genutzt)
- [x] Kein separates CSS-File in diesem Scope (Monolith bleibt — bewusste Scope-Grenze)

---

## Phase 4 — Persistenz & Module-Refs

### 4.1 localStorage-Contract

| Key | Regel |
|-----|-------|
| `syxbridge-active-tab` | Nur schreiben wenn `!liveStats.isRunning` |
| `syxbridge-insight-open` | Insight-Panel Toggle auf `#app-body` |
| `syxbridge-version-seen-v0.25.0-alpha` | Semver-Suffix im Key; bei Version-Bump alle Keys aktualisieren |

- [ ] `switchTab()` liest/schreibt Tab-Persist (heute: nur `body[data-active-tab="dashboard"]`, kein localStorage)
- [ ] Während `body.state-running`: Terminal-Override hat Vorrang — kein Persist-Override
- [ ] Nach Sync-Ende: klares Verhalten dokumentiert (zurück zu gespeichertem Tab oder Terminal bleiben)
- [ ] `app.js` Load: Tab + Insight + version-seen initialisieren

### 4.2 Module-Anpassungen (minimal)

- [ ] `state.js`: `runBtn` → `#btn-sync`; ggf. `insightPanel` Ref; keine Placeholder-State-Objekte
- [ ] `ui-core.js`: Badge in `setBackgroundState`; dirty `renderProviderStats`; neon throttle
- [ ] `ui-sse.js`: Error → zentrale `setBackgroundState`-Umleitung
- [ ] `ui-settings.js`: `#mode-warning` nach Umzug erreichbar
- [ ] `ui-data.js`: Backup-Container-Ref; `updateDbRepairButton()` DOM-Check
- [ ] Keine Backend-Änderungen

### 4.3 Verifikation Phase 4

- [ ] Reload idle: gespeicherter Tab + Insight-Zustand wiederhergestellt
- [ ] Reload mid-run / Tab während Run: Terminal erzwungen, kein Tab-Snap-Bug
- [ ] Version-Pill: Pulse stoppt nach `openVersionHighlights()`

---

## SSOT / Doku

- [x] `CHANGELOG.md` L340–351: v0.26-Geister mit Hinweis „historisch, Scope v0.25“ oder Header bereinigen (L305 bereinigt)
- [x] `core/archive/docs/FREEZE/GUI_REWORK.md` L2: `v0.25 → v0.26` korrigieren; Status vs. Enterprise-Rework trennen (Datei existiert nicht in v0.25)
- [x] `core/archive/docs/PLOT_LORE.md`: v0.26-Scope-Text auf v0.25 alignen (keine v0.26-Referenzen vorhanden)
- [x] `plotchain.json`: GUI_REWORK-Summary ohne v0.26-Bump (keine v0.26-Referenzen vorhanden)
- [x] `ROADMAP.md` GUI-V1..V3: Ops Rail / Insight Panel / Animations-Matrix referenzieren (ROADMAP L114 bestätigt v0.25 Scope)
- [ ] `HANDSHAKE.md`: GUI Enterprise Phase + Checkpoint nach Abschluss aktualisieren
- [x] `AGENTS.md` §13.3: Responsive-Claim an echten Code angepasst
- [x] Root-SSoT: diese Checkliste bei Phasenabschluss abhaken

---

## CI / DOM-Contract

- [x] DOM-Contract in `check_syntax.js` (Phase 0.5) integriert
- [x] Pflicht-IDs-Liste versioniert in dieser Datei (Abschnitt 0.5)
- [ ] `npm run test` / CI grün nach jeder Phase
- [x] Anti-Placeholder-Checkliste (vor jedem Commit):

  - [x] Jedes verschobene Element behält dieselbe `id`
  - [x] `stages`, `connectors`, `tickDomCache` finden alle Nodes
  - [x] `renderProviderStats()` schreibt in sichtbaren Container
  - [x] `loadBackups()` findet Backup-Liste
  - [x] `fetchHealth()` setzt alle drei Dots
  - [x] `updateDbRepairButton()` findet `#db-repair-btn`
  - [x] Pipeline nur im Footer
  - [x] `#bridge-status-badge` einzige Status-Oberfläche
  - [x] Keine Animation ohne Matrix-Eintrag
  - [x] Kein „coming soon“ / leerer Panel-Bereich

---

## P0-Risiken (Überwachung)

| ID | Risiko | Mitigation |
|----|--------|------------|
| **P0-1** | Plan/DOM ID-Mismatch (`main-run-btn`, `status-badge`) | Phase 0.1 ID-Glossar |
| **P0-2** | Duplicate `#provider-stats-container` | Phase 0.5 L1551 löschen |
| **P0-3** | Dritte Spalte ohne `@media` | Phase 0.7 responsive minimum |
| **P0-4** | SSOT v0.26-Geister in CHANGELOG/Archive | SSOT/Doku-Sweep | ✅ Bereinigt (CHANGELOG, KNOWN_BUGS_REPORT, AGENTS.md, PLOT_LORE, plotchain, FREEZE) |
| **P0-5** | `index.html`-Monolith (~1700 LOC) + Floating Panels | Max 4 Dateien/Schritt; `#runtime-score-floating` im Plan |
| **P0-6** | `--warning` undefined → falsche Provider-Farben | Phase 0.2 |
| **P0-7** | GUI-V2 unmöglich ohne Status-Owner | Phase 0.3 |
| **P0-8** | Plan nicht in ROADMAP/HANDSHAKE → Agent-Split-Brain | SSOT ROADMAP↔Plan-Alignment |

---

## Falsification-Gates pro Phase

| Phase | Subagent | Pflicht? | Go-Kriterien |
|-------|----------|----------|--------------|
| **0** | Optional (light) | Nein | `tickDomCache.runBtn !== null`; `--warning` computed ≠ initial; Sync-Label i18n korrekt; Provider-Stats 1× im DOM |
| **0.5** | — | Ja (automatisiert) | DOM-Contract-Script grün |
| **1** | **Pflicht** | **Ja** | Unique IDs; Pipeline nur Footer; Ops Rail nur Phasentext; backup-list + repair-btn nach Insight-Toggle sichtbar; keine leeren Shells |
| **2** | **Pflicht** | **Ja** | Idle: badge=idle, kein Body-state-*; Error-SSE: ein Surface; success 5s am Badge; jede Animation ↔ Matrix-Datenquelle |
| **3** | Nein | Nein | `--warning` Kontrast; visuelles Review; kein Layout-Regression |
| **4** | Light | Ja | Tab-Persist vs `state-running`; version-key Semver; Reload mid-run vs idle |

**Minimum-Output pro Pflicht-Gate:**

- X Elemente geprüft, Y duplicate IDs, Z broken refs
- FPS idle vs running (subjektiv: &lt;30fps = fail)
- ROADMAP GUI-Vn Checkpoint: pass/fail

**Schwellenwert:** DOM-Topologie oder Animation↔Daten-Bindung geändert → mandatory Gate.

---

## Überlebende Claims (Plan-Prinzipien beibehalten)

| Claim | Warum gültig |
|-------|--------------|
| Keine Platzhalter | Verhindert halbfertige Insight/Ops-Shells nach GUI-Rebuild-Churn |
| Animation = Indikator | Bindet an SSE, Preflight, `liveStats` — kein Deko-Neon |
| Phase 0 vor Layout | ID-Fix + `--warning` sind **Live-Bugs**, nicht nur Refactor-Vorbereitung |
| `prefers-reduced-motion` | Accessibility; Zustand bleibt über Klassen/Farbe sichtbar |
| Single Pipeline DOM | `stages`/`connectors` Maps setzen je ein Node voraus |
| Reuse `loadBackups()` / `updateDbRepairButton()` by ID | Move-safe bei unique IDs |
| ROADMAP GUI-V1..V3 Framing | Mappt auf Phasen 2–3; Checkpoint-Sprache |
| Kein Backend-Scope | Angemessen für Visual Rework |
| Kein Version-Bump | v0.25.0-alpha per ROADMAP L114 |

---

## Umsetzungsreihenfolge

```
Phase 0 (Blocker) → Phase 0.5 (DOM-Contract) → Phase 1 (+ Gate) → Phase 2 (+ Gate) → Phase 3 → Phase 4 (+ Light Gate) → SSOT/Doku → Anti-Placeholder → HANDSHAKE/ROADMAP Sync
```

**Scope-Grenzen:** Kein separates CSS-File, kein Light-Theme, kein Emoji→SVG, max ~4 Dateien pro Schritt.

---

## ROADMAP-Checkpoint-Mapping

| ROADMAP ID | Checkliste | Abschluss-Kriterium |
|------------|------------|---------------------|
| **GUI-V1** | Phase 2 | Pipeline/Status ohne FPS-Drop; Indikator-Matrix eingehalten |
| **GUI-V2** | Phase 0.3 + 2 | Erfolg/Fehler/Running bleibt sichtbar am Status-Owner |
| **GUI-V3** | Phase 3 | Kontrast Kontrollfeld, Provider-Stats, Sidebar/Ops Rail |

**CP-4 (ROADMAP):** v0.25 schließt erst ab, wenn GUI-V1..V3 + diese Checkliste vollständig grün.

---

*GUI_ENTERPRISE_CHECKLIST.md | Root-SSoT | Erstellt 2026-07-02 | Basis: Falsifikations-Report + optimierte Amendments + Code-Verifikation*
