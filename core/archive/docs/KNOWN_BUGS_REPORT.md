# 🐛 KNOWN BUGS REPORT — SyxBridge v0.25.0-alpha

> **Stand:** 2026-07-02 | **Aktive Bugs:** 2
> **SSOT für offene Bugs.** Behobene Bugs → CHANGELOG.md + FREEZE_INDEX_2.md §16.

---

## 🟡 BU-019 — consecutiveGrammarFailures als instance-scoped Mutable (STATE-001)
- **Symptom:** Theoretische State-Korruption bei asynchronen Interleaves.
- **Betroffene Dateien:** `translation-runtime.js:64`.
- **Status:** 🟡 TEILWEISE BEHOBEN — Ref-Objekt-Fix done, per-Call-Scoping fehlt (P3).
- **Aufwand:** ~0.5h

## 🟡 BU-025 — Vendor-Sync Drift bidirektional
- **Symptom:** Live-Core vs Release-Ordner divergieren. Forward-Sync existiert, Reverse fehlt.
- **Betroffene Dateien:** `vendor-sync.js`, `vendor-utils.js`, `release.js`.
- **Status:** 🟡 OFFEN (P2).
- **Aufwand:** ~3h

---

*Persistenter KNOWN_BUGS_REPORT — 29 behobene Bugs in FREEZE_INDEX_2.md §16 archiviert.*
