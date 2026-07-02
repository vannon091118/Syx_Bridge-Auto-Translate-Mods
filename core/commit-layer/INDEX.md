# 📖 INDEX — core/commit-layer/ (16 Dateien)

> **Version:** v0.25.0-alpha | **Stand:** 2026-07-02
> **Zweck:** Referenzbuch für den Narrative Commit Layer (deterministisch via XorShift128)
> **CL-Refs:** Kanonische Quelle ist `../../CHANGELOG.md`.

---

## Root-Dateien

| Datei | LOC | Beschreibung |
|-------|-----|--------------|
| author_system.js | 400 | Unified Narrative Commit Layer — Composite-Derivation, Narrator-Selection, CHANGELOG-Sync |
| verify_commit_msg.js | 431 | Commit-Message Enforcer — 5 Checks (Tokens, Impulse, Storytelling, Composite, Charakter) |
| commit_lore/ | — | Unterverzeichnis mit 14 Dateien (JS + JSON) |

## commit_lore/ Dateien

| Datei | LOC | Beschreibung |
|-------|-----|--------------|
| rng.js | 232 | Deterministischer PRNG — XorShift128+, djb2-Hash, derive() für Composite-Kette |
| utils.js | 233 | Shared Utilities — findRepoRoot, getCommitLorePaths, loadJSON, selectNarrator, validateCommitInput |
| story_generator.js | 170 | LLM Narrative Integration — collectStoryContext(), baut Plot-Kontext für Commit-Narration |
| annotate_plot_lore.js | 131 | PLOT_LORE.md Composite-Annotation — annotiert [pN]-Tags mit [COMPOSITE:...] |
| build_pool.js | 156 | sidejoke_pool.json Builder — dynamisch aus Git-History + PLOT_LORE.md Buffy-Dialoge |

## commit_lore/ JSON-Datenquellen

| Datei | Beschreibung |
|-------|--------------|
| character_sheets.json | 14 Charaktere mit Voice-Templates, Mood, Attitude |
| plotchain.json | Plot-Chain mit p_id, impulse, narrator, composite |
| composite_chain.json | Composite-Hash-Kette für deterministische Selektion |
| narrative_params.json | Narrative Parameter (mood_pool, etc.) |
| sidejoke_pool.json | Side-Joke-Pool (max 40, dedup) |
| lore_arcs.json | Lore-Arcs für跨-Commit-Konsistenz |
| cross_references.json | Cross-Referenzen zwischen Commits |
| writing_rules.json | Schreibregeln für Commit-Narration |

## Verwendung

```bash
# Commit ausführen
node core/commit-layer/author_system.js --impulse="..." --model="..."

# Verifier prüfen
node core/commit-layer/verify_commit_msg.js <commit-msg-file>
```

*📖 Commit-Layer INDEX v0.25.0-alpha — 16 Dateien, ~1.723 LOC.*
