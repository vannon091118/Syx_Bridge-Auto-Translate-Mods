# 🪝 `hooks/` — SyxBridge Git Hooks

> **Version:** v0.26+ · **Stand:** 2026-07-05
> **Pfad-Konvention:** `git config core.hooksPath hooks` überschreibt den default `.git/hooks/`-Pfad und nimmt stattdessen dieses Verzeichnis.
> **Single Source of Truth:** `core/commit-layer/verify_commit_msg.js`. Die Hooks sind **Defense-in-Depth**, nicht der Authoritative Enforcer (siehe `AGENTS.md` RULE 9).
> **Plattform:** POSIX-sh → Linux, macOS, Git-for-Windows (GitBash), WSL. Kein Bashism (`[[ ]]`, `local`, Arrays) — alle Skripte sind auch in dash und busybox-sh lauffähig.

---

## 📦 Inhalt

| Datei | LOC (≈) | Hook-Stufe | Node-Pflicht | Zweck |
|-------|---------|------------|--------------|-------|
| `pre-commit` | ~95 | `pre-commit` | ❌ keine | Validiert **gestaged Files** (C2 + C6) + **Body-Pre-Validation (B0)** wenn gestaged |
| `commit-msg`  | ~80 | `commit-msg`  | ✅ v18+ | Validiert **Commit-Message** via `verify_commit_msg.js` |

Beide sind `chmod +x` markiert. Beide sind bypass-bar via `git commit --no-verify` (Header dokumentiert das explizit).

---

## ⚡ Quick Install

```bash
# Einmalig pro Clone (idempotent):
git config core.hooksPath hooks
```

Ab sofort feuern **beide** Hooks automatisch bei jedem Commit. Kein weiterer Schritt nötig — die Hooks nehmen sich selbständig den absoluten Pfad zum Repo-Root via `git rev-parse --show-toplevel`.

**Verifikation nach Install:**

```bash
git config core.hooksPath      # →  erwartet: hooks (ohne Pfad-Prefix)
ls -la hooks/                  # →  beide Skripte -rwxr-xr-x
```

**Per-Clone-Variante (lokal, nicht in `~/.gitconfig` global):**

```bash
git config --local core.hooksPath hooks
```

> **⚠ Niemals `--global` benutzen!** Ein `git config --global core.hooksPath hooks` lenkt **alle** Git-Repos dieses Users auf diesen Hook-Pfad um. Sobald du weitere Repos klonst, die `core/commit-layer/verify_commit_msg.js` nicht haben, schlagen Commits mit `[commit-msg] FAIL: verify_commit_msg.js nicht gefunden` fehl. Wenn doch irrtümlich gesetzt: `git config --global --unset core.hooksPath`.

---

## 🗑 Uninstall / Deaktivieren

### Variante A — komplett rückgängig (empfohlen)

```bash
# Hooks-Pfad wieder auf den Default (.git/hooks/) zurück setzen:
git config --unset core.hooksPath
```

Danach feuern wieder nur die Default-Hooks aus `.git/hooks/` (üblicherweise leer oder Sample-Skripte → kein Enforcement).

### Variante B — kurzzeitig deaktivieren, Setting behalten

```bash
# Einen einzelnen Commit bypass'en (RULE 9 erlaubt das für Notfälle):
git commit --no-verify -m "..."
```

Das Setting bleibt aktiv; ab dem nächsten Commit ohne `--no-verify` enforced die Hooks wieder.

### Variante C — Skripte behalten, gar nicht ausführen

```bash
# core.hooksPath auf einen leeren Pfad umlenken:
mkdir -p /tmp/empty && git config core.hooksPath /tmp/empty
```

Nützlich für Debug-Sessions, in denen man Commits ohne Hook-Overhead machen will.

### Cleanup zur gänzlichen Entfernung

**Schritt 1 — Hooks-Pfad deaktivieren (immer):**

```bash
git config --unset core.hooksPath
```

**Schritt 2 — Hooks-Verzeichnis entfernen, abhängig vom Repo-Status:**

```bash
# Prüfe zuerst ob `hooks/` im Git-Index ist:
if git ls-files --error-unmatch hooks/ >/dev/null 2>&1; then
  # Variante A: im Git-Index → entfernt Index + Working-Tree atomar
  git rm -r hooks/
  # Anschließend committen: git commit -m "Hook-Verzeichnis entfernt"
else
  # Variante B: nur lokal (nicht committed) → rm reicht
  rm -rf hooks/
fi
```

> **Warum diese Reihenfolge:** `git rm -r --cached hooks/` ohne vorherige Index-Prüfung wirft einen „pathspec not found"-Fehler, wenn `hooks/` lokal generiert und nie committed war. Erst nach `git config --unset core.hooksPath` ist die Hook-Funktion aus, dann sind die File-Operationen sicher.

---

## 🤔 Why two hooks? — Architektur-Rationale

Git kennt **mehrere** Hook-Stufen, die zu unterschiedlichen Zeitpunkten im Commit-Lifecycle feuern. SyxBridge nutzt **zwei** davon — bewusst getrennt, nicht aus historischer Bequemlichkeit. Die Gründe:

### 1. Pre-Commit ≠ Commit-Msg (technisch)

| Hook | Feuert **wann** | Sieht **was** |
|------|------------------|---------------|
| `pre-commit` | **Vor** dem Editor | `git diff --cached --name-only` (gestaged Files) · `COMMIT_EDITMSG` existiert noch nicht |
| `commit-msg`  | **Nach** dem Editor, **vor** dem eigentlichen Commit | `$1` = Pfad zur fertig geschriebenen Message-Datei · Staged-Files unverändert verfügbar |

**Konsequenz für v0.25 und aelter:** `verify_commit_msg.js` braucht eine **fertige** Message — konnte bisher im `pre-commit` NICHT laufen, weil der Editor noch nicht offen war. Ein pre-commit, der die Message prüft, würde immer eine leere Datei sehen.

**Aktualisierung ab v0.26 (2026-07-06):** `pre-commit` validiert jetzt den **PRE-EDITOR Body-Buffer** (`core/.body_text.txt` wenn gestaged) als **Body-ONLY Subset-Check (B0)** — nicht-leer + Mindest-Zeilen (~30) + keine unaufgeloesten Placeholders. Dies ist KEIN vollwertiger `verify_run` (Tokens/Composite/Narrator fehlen im Buffer noch), sondern ein Editor-Wasted-Work-Guard. Der vollwertige Message-Check bleibt bei `commit-msg` via `verify_commit_msg.js`. Beide Hooks koexistieren strikt — `pre-commit` blockiert frueh (vor Editor), `commit-msg` blockiert spaet (nach Editor). Siehe `B0 Body-Pre-Validation` unten.

### 2. Failure-Semantik unterschiedlich

| Hook-Stufe | Failure-Modus | UX |
|------------|---------------|-----|
| `pre-commit` (zeitlich früh) | **Hard-Fail** bei C2 (FILES:SKIP misuse) erlaubt schnelles Fix-vor-Editor-Workflow. C6 Bundle-Sanity ist **Soft-Warn** (kein Block). Der Commit bricht ab **ohne** dass der Editor überhaupt geöffnet wurde. | User korrigiert Staging-Zustand in <1 sec. |
| `commit-msg` (zeitlich spät) | Wenn `verify_commit_msg.js` Exit ≠ 0 → Commit bricht ab **nachdem** die Message geschrieben wurde. Davor stehen oft 5 Minuten Editier-Arbeit. | User muss Message nachbessern statt erneut zu tippen. |

### 3. Single Responsibility pro Hook

- **`pre-commit`** ist **FILELIST-only**. Prüft Dinge, die unabhängig von der Message existieren: gestaged-file-count, Datei-Pfade, Bundle-Zusammensetzung. Kein Node-Pflicht, keine externen Tool-Abhängigkeiten → **maximal schnell** (wenige ms).
- **`commit-msg`** ist **MESSAGE-only**. Delegiert die schwere Regel-Validierung an `verify_commit_msg.js`, das vollständigen Zugriff auf `character_sheets.json`, `plotchain.json`, `CHANGELOG.md` braucht → **darf langsam sein**, weil die harte Edit-Arbeit schon passiert ist.

### 4. Bypass-Pattern bleibt atomar

`git commit --no-verify` umgeht **beide** Hooks in einem Schritt. Das ist intentional — Maintainer-Ausnahmen (z. B. `git commit --amend` älterer Commits, Re-Edit ohne Re-Stage, Merge-Resolutions) brauchen einen **single bypass**, nicht zwei separate `--no-edit-on-pre` + `--no-msg-check`-Flags.

### 5. Kompatibilität mit bestehendem Author-System

`core/commit-layer/author_system.js` ist **SSoT** für Narrative-Commit-Generierung (RULE 9). Die Hooks **konkurrieren nicht** — sie sind das post-Edit-Sicherheitsnetz, das schief gehende `author_system`-Outputs (oder handgeschriebene Notfall-Commits) abfängt.

> **Faustregel:** Wenn eine neue Prüfung **die gestaged Files** betrifft → `pre-commit`. Wenn sie **die Message** betrifft → `commit-msg` (bzw. Erweiterung in `verify_commit_msg.js`).

---

## 🔍 Was genau wird geprüft?

### `pre-commit` — 3 Checks (C2 + C6 + B0)

| Label | Beschreibung (Pflicht) | Severity | Mechanik |
|-------|-------------------------|----------|----------|
| **C2** | `[FILES:SKIP]` misuse — nur erlaubt bei >20 gestaged Dateien | 🔴 Hard-Fail | `git diff --cached --name-only \| wc -l` → bei ≤20 Files und `[FILES:SKIP]` in `COMMIT_EDITMSG` → Exit 1 |
| **C6** | Bundle-Sanity — mindestens eine Code/Test/Doku-Datei gestaged | 🟡 Soft-Warn | `grep -qE '(core/src\|core/GUI\|…\|\.test\.\|README\|INDEX\|…)'` — kein Block, nur Hinweis |
| **B0** | Body-Pre-Validation — wenn `core/.body_text.txt` gestaged ist: Anti-Empty + Mindest-30-Zeilen + keine {PLACEHOLDER}-Tokens | 🔴 Hard-Fail | `git show :core/.body_text.txt \| git stripspace > tmp` + `awk 'END{print NR}'` fuer Zeilen-Count + `grep -qE '\{[A-Z][A-Z0-9_]+\}'` fuer Placeholder-Check. Body-ONLY-Subset, NOT vollstaendiger verify_run (Tokens/Composite/Narrator werden erst durch author_system.js beim finalen Commit gesetzt). |

> **Wichtig:** Die Spalte „Label" benutzt interne **Plot-Lore-Bug-Tracker-Codes** (`C2`, `C6`, …) aus `core/commit-layer/PLOT_LORE.md`. Diese sind **KEINE** AGENTS.md-Regelnummern (AGENTS.md listet RULE 1–13 als unveränderliche User-Vorgaben + Globale Regeln). Die eigentlichen Verify-Regeln sind in `verify_commit_msg.js` v0.30 dokumentiert (`CHECKS 1–8`).

### `commit-msg` — 5+1 Checks (delegiert an `verify_commit_msg.js`)

> **Aufruf-Contract:** `node "$verifier" "$msg_file"`. Der Verifier liest den Message-Pfad aus `process.argv[2]` (Zeile 44 in `verify_commit_msg.js`) und blockt mit Exit 1, wenn der Pfad nicht lesbar oder leer ist. Wenn der Verifier künftig auf stdin umgestellt wird, MUSS diese Hook-Zeile nachgezogen werden.

| Label | Beschreibung (Pflicht) | Severity | Mechanik |
|-------|-------------------------|----------|----------|
| **C2**  | `[FILES:SKIP]` consistency mit gestaged-count | 🔴 Hard-Fail | `verify_commit_msg.js` CHECK 6 (FILES) |
| **C3**  | Jede gestaged-Datei explizit im Body erwähnt | 🔴 Hard-Fail | `verify_commit_msg.js` CHECK 6 (FILES-Block) |
| **C4**  | `[COMPOSITE:cXjXnXaXpX]` Anker in `CHANGELOG.md` | 🔴 Hard-Fail | `verify_commit_msg.js` CHECK 5 (COMPOSITE) |
| **C6**  | Bundle-Pflicht Code+Test+Doku (Soft-Notice) | 🟡 Soft-Warn | `verify_commit_msg.js` CHECK 8 (BUG-CONSIST) |
| **C10** | `verify_commit_msg.js` v0.30 sync mit AGENTS.md | 🟢 OK-Notice | `core/scripts/check_verify_agents_drift.js` (separater CI-Lauf) |
| **SKIP**| Auto-Squash Messages (`Merge `/`Revert `/`fixup! `/`squash! `) — Hook skippt, kein Verifier-Run | 🟢 Skip | `case "$first_line" in 'Merge…'\|'Revert…'\|…)  ok …` |

> **Wichtig:** Die Spalte „Label" benutzt interne **Plot-Lore-Bug-Tracker-Codes** (`C2`, `C3`, `C4`, `C6`, `C10`) aus `core/commit-layer/PLOT_LORE.md`. Diese sind **KEINE** AGENTS.md-Regelnummern. Die eigentlichen Verify-Regeln sind in `verify_commit_msg.js` v0.30 (`CHECKS 1–8`).

**C10 wird nicht im Hook erzwungen** — der Hook ruft `verify_commit_msg.js` selbst auf (das setzt die Verifier-Sync-Bedingung implizit voraus). Der separate Drift-Check ist CI-only. Bei Drift: `node core/scripts/check_verify_agents_drift.js` (exit 1).

**SKIP ist KEIN Bypass für handgeschriebene Commits** — der Skip greift NUR für Git-eigene Auto-Messages (Merge, Revert, fixup!, squash!). Eine handgeschriebene Zeile wie `Revert: …` wird geprüft weil `\b` implizit die exakte Prefix-Form matcht.

---

## 🛠 Maintenance

### Update der Pflicht-Checks

1. **Neue Pre-Commit-Regel hinzufügen:**
   - Edit `hooks/pre-commit` direkt. POSIX-sh-Stil beibehalten (kein `[[ ]]`, kein `local`, kein `bash`).
   - Validierung: `sh -n hooks/pre-commit` muss exiten 0.
   - Regressionstest im Test-Repo (s. u.).

2. **Neue Commit-Msg-Regel hinzufügen:**
   - Edit `core/commit-layer/verify_commit_msg.js` (NICHT `hooks/commit-msg`). Der Hook delegiert und soll Rule-Logik nicht duplizieren.
   - `VERIFY_COMMIT_MSG_VERSION` in der Source hochzählen.
   - `AGENTS.md` Pflichtlese-Liste mit der neuen Regel updaten.
   - Drift-Sync checken: `node core/scripts/check_verify_agents_drift.js` → muss Exit 0 liefern.

3. **HEADER-Version bump:**
   - Wenn `verify_commit_msg.js` von v0.23a → v0.30 wandert, dokumentiert das in `commit-msg` Hook-Header (Sektion "Pflichten") damit Maintainer sehen, welcher Stand enforced wird.

### Regressionstest mit isoliertem Test-Repo

```bash
# 1) Test-Repo isoliert anlegen
TEST=$(mktemp -d)
git init -q "$TEST"
cd "$TEST"
git config user.email "hook-test@local" && git config user.name "Test"

# 2) Hooks + Verifier + nötige JSON-Daten kopieren
mkdir -p hooks core/commit-layer/commit_lore
cp /PATH/TO/SyxBridge/hooks/* hooks/ && chmod +x hooks/*
cp /PATH/TO/SyxBridge/core/commit-layer/verify_commit_msg.js core/commit-layer/
# character_sheets.json + lore_arcs.json + plotchain.json (Verifier braucht sie)
for f in character_sheets.json lore_arcs.json plotchain.json composite_chain.json writing_rules.json; do
  cp /PATH/TO/SyxBridge/core/commit-layer/commit_lore/$f core/commit-layer/commit_lore/
done
echo '- Anchor: Composite `c99j1n1a1p1`' > CHANGELOG.md

# 3) Hook-Pfad aktivieren
git config core.hooksPath hooks

# 4) Drei Test-Commits durchprobieren:
#    - GOOD Commit (alle 4 Token + ≥80 Wörter + Kausalität + Datei-Referenz)
#    - FILES:SKIP misuse (1 Datei gestaged, aber [FILES:SKIP] in Message)
#    - C4 violation ([COMPOSITE] nicht in CHANGELOG.md)
# Erwartung: 2 von 3 werden geblockt, 1 PAss-t (oder korrigierter Body).
```

Das Pattern ist im CLI-Tool-Output dokumentiert: Hooks funktionieren end-to-end, der einzige falsche Block kommt vom Wortzahl-Minimum in `verify_commit_msg.js` (zu kurze valide Messages werden geblockt — bekannte Overblocking-Erkenntnis).

---

## ⚠ Troubleshooting

| Symptom | Ursache | Fix |
|---------|---------|-----|
| `Hooks feuren überhaupt nicht` | `core.hooksPath` nicht oder falsch gesetzt | `git config core.hooksPath hooks` (im Repo-Root). Sicherstellen dass **kein** `--global` versehentlich aktiv ist. |
| `[commit-msg] FAIL: verify_commit_msg.js nicht gefunden` | Verifier-Pfad falsch (z. B. Submodule-Setup) | `git rev-parse --show-toplevel` muss das Repo mit `core/commit-layer/verify_commit_msg.js` zeigen. Bei Worktrees: `git config worktree.guessRemote` und Hook im **Main-Worktree** aktivieren. |
| `[commit-msg] FAIL: node nicht im PATH` | Node fehlt / Git-Bash findet es nicht | `which node` in der Shell; ggf. `~/.bashrc` oder Windows-PATH um Node-v18+ ergänzen. |
| `[commit-msg] FAIL: node v18+ erforderlich` | Zu alte Node-Version | `node --version` → muss ≥ v18 sein. Update oder `nvm install 18 && nvm use 18`. |
| `[pre-commit] FAIL: FILES:SKIP ist nur bei >20...` | C2 blockiert legitimen Commit | Check `git diff --cached --name-only \| wc -l` — wenn ≤20 und Message hat `[FILES:SKIP]`, dann ist es wirklich falsch. Entweder Tag entfernen oder Files konsolidieren. |
| `[pre-commit] WARN: C6 Bundle-Sanity: keine Code-, Test- oder Doku-Datei erkannt` | Reine asset/payload/data-Änderung | ⚠ Kein Block, nur Warnung. Wenn der Commit legitim ist: bestätigen mit `--no-verify` oder zusätzlich eine Doku-Zeile mit-tagen. |
| Hook-Output ist unsichtbar | Git schluckt stderr? | In **Git-Bash / Powershell**: `git commit` zeigt Hook-Output direkt. In IDEs (VS Code, IntelliJ): meist nur in dediziertem Output-Panel. |
| Hook blockiert, Message war aber gut | Wortzahl-Schwellwert `verify_commit_msg.js` zu streng | Body ausführlicher schreiben (≥80 Wörter), Kausalitäts-Wort einbauen (`weil`/`deshalb`/`Grund`/…) |

---

## 🔗 Cross-References

| Dokument | Beziehung |
|----------|-----------|
| `AGENTS.md` RULE 9 | `author_system.js` ist SSoT; Hooks sind Defense-in-Depth, nicht Authoritative |
| `core/commit-layer/verify_commit_msg.js` | Das eigentliche Enforcer-Script. Wird vom `commit-msg`-Hook aufgerufen |
| `core/commit-layer/INDEX.md` | Schema-Doku (COMMITS-Lifecycle, Auto-Freeze, Plotchain) |
| `core/commit-layer/MIGRATIONS.md` | Verwandt: `migrate_to_arcs.js` vs `freeze_plotchain.js` Tool-Trennung |
| `core/scripts/check_verify_agents_drift.js` | CI-Gate: prüft AGENTS.md ↔ `verify_commit_msg.js` Sync (C10) |
| `RULES.md` | Globale Regeln (1–13) · U-1 bis U-6 User-Vorgaben |

---

**Code-Änderungen am Project-Source:** keine — diese Datei ist neu unter `hooks/`, kein bestehender Code wurde modifiziert.
