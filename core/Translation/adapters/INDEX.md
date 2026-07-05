# 📖 INDEX — core/Translation/adapters/ (1 Datei, 141 LOC)

> **Generiert:** 2026-06-19 | **Aktualisiert:** 2026-07-05 | **Version:** v0.25.0
> **Zweck:** Referenzbuch für die Adapter-Schicht (abstrakte Interface-Definition)
> **CL-Refs:** Kanonische Quelle ist `../INDEX.md`. Lokale CL-Refs sind Kurzform. Bei Konflikt gilt `../INDEX.md`.

---

## GameAdapter.js (141 LOC)
*Klasse: `GameAdapter` — Abstract Base Class für spiel-spezifische Adapter*

| Zeile | Funktion | Beschreibung |
|-------|----------|--------------|
| 11 | `class GameAdapter` | Abstract Base |
| 15 | `getMetadataFileName()` | throws 'Not implemented' |
| 22 | `parseMetadata(content)` | throws 'Not implemented' |
| 29 | `formatMetadata(infoObj)` | throws 'Not implemented' |
| 34 | `getCoreModFolderName()` | throws 'Not implemented' |
| 41 | `getCoreModMetadata(bridgeVersion)` | throws 'Not implemented' |
| 50 | `applyPatchModifications(infoObj, targetLanguage, patchNotice)` | throws 'Not implemented' |
| 58 | `getBackupDirectoryName(originalName)` | throws 'Not implemented' |
| 61 | `isBackupDirectory(dirName)` | throws 'Not implemented' |
| 64 | `isVersionDirectory(dirName)` | throws 'Not implemented' |
| 73 | `getOverrideHeader(versionDir)` | throws 'Not implemented' |
| 76 | `formatPatchNotice(targetLanguage)` | throws 'Not implemented' |
| 90 | `getParserFormat(filePath)` | throws 'Not implemented' |
| 100 | `classifyFile(relativePath)` | throws 'Not implemented' |
| 110 | `isTranslatableFile(relativePath, fileType)` | throws 'Not implemented' |
| 120 | `async scanMod(modDir)` | throws 'Not implemented' |
| 126 | `getLauncherSettingsPath()` | Game-specific Default: Pfad zur Launcher-Konfiguration |
| 131 | `getDefaultModRoot()` | Game-specific Default: Standard-Mod-Verzeichnis |
| 136 | `getWorkshopContentPath()` | Game-specific Default: Steam-Workshop-Pfad |

**Implementiert von:** `SongsOfSyxPlugin` (via `GamePlugin`), `RimWorldPlugin` (vollständig)

---

*📖 Adapter-INDEX v0.25.0 — 1 Datei, 141 LOC, 18 Methoden (15 abstract + 3 game-specific defaults)*

