# 📖 INDEX — core/Translation/plugins/ (3 Dateien, ~911 LOC)

> **Generiert:** 2026-06-23 | **Aktualisiert:** 2026-07-05 | **Version:** v0.25.0
> **Zweck:** Referenzbuch für die Plugin-Schicht (GameAdapter → GamePlugin → SongsOfSyxPlugin / RimWorldPlugin)
> **CL-Refs:** Kanonische Quelle ist `../INDEX.md`. Lokale CL-Refs sind Kurzform. Bei Konflikt gilt `../INDEX.md`.

---

## GamePlugin.js (219 LOC)
*Klasse: `GamePlugin extends GameAdapter` — Basis-Plugin mit Default-Implementierungen*

| Zeile | Funktion | Beschreibung |
|-------|----------|--------------|
| 18 | `class GamePlugin extends GameAdapter` | Basis-Klasse |
| 34 | `serializeTranslation(translated, entry)` | Default: quoted + backslash-escaped |
| 49 | `extractTextValue(rawValue)` | Default: unescape |
| 68 | `validateTranslation(source, target)` | Default: immer ok |
| 80 | `validateFileSyntax(sourceContent, targetContent)` | **[R-VAL]** Default: `{ valid: true }` — Plugin delegiert Format-Check |
| 96 | `getPlaceholderRegex()` | **[R-SHIELD]** Default: SoS-Regex — Plugin liefert format-spezifische Regex |
| 108 | `getPromptContext()` | Default: Unknown Game |
| 124 | `getLoreTerms()` | Default: `[]` |
| 134 | `getGameTerms()` | Default: `[]` |
| 149 | `getPathRules()` | Default: `{}` |
| 165 | `getFileHeader(filePath, version)` | Default: `''` |
| 175 | `getTranslationCredit()` | Default: `'Translation by Vannon with SyxBridge'` |
| 185 | `getProperNounDenylist()` | Default: `[]` — Plugin-spezifische Denylist |
| 195 | `getProperNounAllowlist()` | Default: `[]` — Plugin-spezifische Allowlist |

---

## SongsOfSyxPlugin.js (598 LOC, 38 Methoden)
*Klasse: `SongsOfSyxPlugin extends GamePlugin` — Vollständige SoS-Implementierung*

| Zeile | Funktion | Beschreibung |
|-------|----------|--------------|
| 109 | `class SongsOfSyxPlugin extends GamePlugin` | SoS-Plugin |
| 111 | `getLauncherSettingsPath()` | `%APPDATA%/songsofsyx (Win)` bzw. `~/.local/share/songsofsyx (Linux)` |
| 117 | `getMetadataFileName()` | → `'_Info.txt'` |
| 121 | `parseMetadata(content)` | KEY:"value" Parsing |
| 137 | `formatMetadata(infoObj)` | _Info.txt generieren |
| 158 | `getCoreModFolderName()` | → `'BridgeCore'` |
| 162 | `getCoreModMetadata(sosMajorVersion)` | BridgeCore-Metadata |
| 175 | `applyPatchModifications(infoObj, targetLanguage)` | Patch-Name+DESC+Language-Tag |
| 194 | `getBackupDirectoryName(originalName)` | → `.backup_NAME_ORIGINAL` |
| 198 | `isBackupDirectory(dirName)` | `.backup_` Check |
| 202 | `isVersionDirectory(dirName)` | `/^V\d+$/i` Check |
| 206 | `getOverrideHeader(versionDir)` | V71 → `''` (kein __OVERWRITE!) |
| 214 | `formatPatchNotice(targetLanguage)` | Patch-Notice Text |
| 221 | `getBridgeVersion()` | Liest `package.json` → `releaseVersion \|\| version` |
| 235 | `getTranslationCredit()` | SoS-Override: `'Translation by Vannon with SyxBridge'` |
| 239 | `getParserFormat(filePath)` | → `'sos'`/`'json'`/`'raw'` |
| 247 | `classifyFile(relativePath)` | INFO_FILE/TEXT_FILE/WIKI/TECH/ASSET/... |
| 287 | `isTranslatableFile(relativePath, fileType)` | Translatable-Set (TEXT/WIKI/TECH/INIT/ROOM/NAMES) |
| 302 | `getDefaultModRoot()` | SoS-Mods-Pfad (Defaults für index.js/export_stage2.js/live1_dryrun.js) |
| 312 | `getWorkshopContentPath()` | Steam Workshop `content/1162750` (AppID SoS) |
| 319 | `async scanMod(modDir)` | _Info.txt-basierte Mod-Detection |
| 346 | `serializeTranslation(translated, entry)` | SoS: `"escaped_value"` |
| 353 | `extractTextValue(rawValue)` | SoS: unescape |
| 362 | `validateFileSyntax(sourceContent, targetContent)` | **[R-VAL]** SoS: KEY:-Count + Quote-Balance + Line-Count |
| 400 | `getPlaceholderRegex()` | **[R-SHIELD]** SoS: `<tag>`, `__VAR_N__`, `{N}`, `$VAR`, `%s` |
| 408 | `validateTranslation(source, target)` | SoS: Quote-Balancing |
| 420 | `getPromptContext()` | Medieval, gritty Tone + Rules |
| 436 | `getLoreTerms()` | 12 Begriffe (kingdom, empire, ...) |
| 448 | `getGameTerms()` | 9 Begriffe (battle, room, ...) |
| 459 | `getPathRules()` | bio/specific→proper_noun, room/→ui_string, ... |
| 476 | `getTranslationMetadataPattern()` | Groq-Metadata-Stripping: `^\[[^\]]*\] \| Quelle: "([^"]*)` |
| 483 | `getFileHeader(filePath, version)` | V71 → `''` (kein __OVERWRITE!) |
| 499 | `getProperNounDenylist()` | 200+ englische Common-Nouns (Temple/Calm/Construct/...) |
| 512 | `getDefTypeContext(parentPath)` | **[v0.26 Phase 4 — L2b-Stub]** returnt `null`, semantischer No-Op. Der Hook ist nur am XML-Walker von `parser.js` verdrahtet (den SoS nicht benutzt); die Stub-Methode existiert für die `plugin-boundary-contract.js`-L2b-`hasOwnProperty`-Erwartung. |
| 522 | `isTranslatableEntry(entry)` | **[v0.26 Phase 4 — L2b-Stub]** returnt `true`, semantischer No-Op (selbe Begründung wie `getDefTypeContext`). |
| 531 | `parseSoSConfig(content)` | **[P4 SOS-RUNTIME]** LauncherSettings.txt `MODS: [...]` Parser |
| 543 | `stringifySoSConfig(originalContent, mods)` | **[P4 SOS-RUNTIME]** LauncherSettings.txt MODS-Array-Writer |
| 551 | `async getActiveMods(settingsPath)` | **[P4 SOS-RUNTIME]** Liest LauncherSettings.txt → Mod-Liste |
| 568 | `async syncLauncherSettings(options)` | **[P4 SOS-RUNTIME]** BridgeCore-Aktivierung in LauncherSettings.txt togglen |

**Boundary-Tests:**
- `core/tests/plugin-boundary-smoke.js` — 100/100 PASS
- `core/tests/plugin-boundary-contract.js` — 86/86 PASS

---## RimWorldPlugin.js (~340 LOC, 34 Methoden) — ✅ KOMPLETT

*Klasse: `RimWorldPlugin extends GamePlugin` — RimWorld vollständig (Adapter-Hooks RW-1..RW-13 + Format-Hooks + RW-14/15 Parser/Scanner + v0.26 Phase-4 Hierarchical Hooks)*

| Zeile | Funktion | Beschreibung |
|-------|----------|--------------|
| 15 | `class RimWorldPlugin extends GamePlugin` | RimWorld Plugin |
| 25 | `serializeTranslation(translated, entry)` | XML: Entity-Escaping + Tag-Wrapping |
| 40 | `extractTextValue(rawValue)` | XML: Entity-Unescaping |
| 55 | `validateFileSyntax(sourceContent, targetContent)` | **[R-VAL]** XML: Tag-Count + Closing-Tag + Line-Count |
| 84 | `getPlaceholderRegex()` | **[R-SHIELD]** XML: `{N}`, `$VAR`, `%d/s/f` (keine Tag-Shielding) |
| 93 | `validateTranslation(source, target)` | XML: Tag-Balancing |
| 105 | `getPromptContext()` | Sci-fi, survival Tone |
| 120 | `getPathRules()` | Defs/, Languages/, Patches/ |
| 130 | `getFileHeader(filePath, version)` | XML: `<?xml version="1.0"?>` |
| 137 | `getParserFormat(filePath)` | → `'xml'`/`'raw'` |
| ~150 | `classifyFile(relativePath)` | Defs/ → XML_FILE, Languages/ → XML_FILE, About/ → INFO_FILE |
| ~155 | `isTranslatableFile(relativePath, fileType)` | XML_FILE → true |
| ~160 | `getTranslationCredit()` | SyxBridge Credit |
| 170+ | RW-1..RW-13 Adapter-Hooks | `scanMod`, `parseMetadata`, `formatMetadata`, `applyPatchModifications`, etc. |
| ~290 | `getDefTypeContext(parentPath)` | **[v0.26 Phase 4]** Mappt parentPath auf DefType-spezifische LLM-Hints (ThingDef, BackstoryDef, PawnKindDef, IncidentDef, TraitDef, HediffDef, JobDef, ResearchProjectDef). null bei unbekanntem Pfad. |
| ~325 | `isTranslatableEntry(entry)` | **[v0.26 Phase 4]** Filtert strukturierte Leaf-Einträge (defName, MarketValue, Mass, PatchOperation*, <li> in supportedVersions, reine Zahlen) aus dem Translate-Stream. Plugin-Verantwortung — siehe Plugin vs. Parser-Trennung. |

**Status:** ✅ KOMPLETT — Format-Hooks (11/11) + Adapter-Hooks (13/13) + RW-14/15 Parser/Scanner + v0.26 Phase-4 Hierarchical Hooks (Eltern-Kontext + DefType-Prompt + Struktur-Filter). Per-Tag-Balance-Check im `validateFileSyntax` ersetzt globale Tag-Count-Heuristik.
**Tests:** `core/tests/parser-xml.test.js` (Walker, parentPath, defType-Inferenz, Plugin-Filter, Self-Close, CDATA) + `core/tests/rimworld-plugin.test.js` (DefType-Mapping, isTranslatableEntry, per-tag Balance, Denylist-Coverage).
**Detailplan:** `core/docs/plans/PLAN_RIMWORLD.md` — Phase 1+2+4 erledigt.

---

> **2026-07-05:** RimWorldPlugin vollständig implementiert: 13 Adapter-Hooks (RW-1..RW-13), Format-Hooks (11/11), Scanner/Parser (RW-14..RW-16), v0.26 Phase-4 Hierarchical Hooks (getDefTypeContext, isTranslatableEntry, Per-DefType-Hints). Siehe PLAN.md Phase 3 + POST-V0.25 FOLGEARBEITEN.

*📖 Plugin-INDEX v0.25.0 — 3 Dateien, ~911 LOC, 35+ Methoden über 3 Ebenen*

