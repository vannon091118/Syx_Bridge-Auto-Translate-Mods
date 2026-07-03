# Commit-Layer Rework Checklist
> **Phase 1: Template-basierte Prompt-Composition**
> **Status:** ✅ COMPLETED
> **Ziel:** LLM-native kausale Prompts via Template-Substitution

---

## 📋 Vorbereitung

- [x] **Analyze Current System**
  - [x] `author_system.js` workflow dokumentieren
  - [x] `story_generator.js` prompt-struktur analysieren
  - [x] `character_sheets.json` voice-traits extrahieren
  - [x] `narrative_params.json` mood-modifiers mappen

- [x] **Define Template Schema**
  - [x] Template-Platzhalter-Syntax definieren (`{{VARIABLE}}`)
  - [x] Character-Template-Struktur designen
  - [x] Relationship-Template-Struktur designen
  - [x] Domain-Template-Struktur designen
  - [x] Sequence-Template-Struktur designen

---

## 🏗️ Core Module

- [x] **template_engine.js erstellen**
  - [x] `TemplateEngine` Klasse implementieren
  - [x] `substitute(template, variables)` Methode
  - [x] Rekursive Substitution (Platzhalter in Platzhaltern)
  - [x] `buildNarrativePrompt()` Methode
  - [x] Error-Handling für fehlende Variablen

- [x] **narrative_templates.json erstellen**
  - [x] Base-Template für jeden Character (14 Characters)
  - [x] Mood-spezifische Modifiers pro Character
  - [x] Relationship-Templates (fresh_pair, established_duo, etc.)
  - [x] Domain-Templates (native_domain, foreign_domain, etc.)
  - [x] Sequence-Templates (arc_opening, arc_mid, etc.)

- [x] **template_variables.json erstellen**
  - [x] Variable-Definitionen dokumentieren
  - [x] Default-Werte für optionale Variablen
  - [x] Type-Hints für Template-Validierung

---

## 🔗 Integration

- [x] **author_system.js Integration**
  - [x] `TemplateEngine` importieren
  - [x] Kausale Signale berechnen (character, mood, relationship, domain, sequence)
  - [x] `buildNarrativePrompt()` aufrufen
  - [x] Result an LLM übergeben
  - [x] Fallback bei Template-Fehlern

- [x] **Causal Signals Calculation**
  - [x] `calculateRelationshipState()` implementieren
  - [x] `calculateDomainResonance()` implementieren
  - [x] `calculateSequencePhase()` implementieren
  - [x] `detectCurrentTheme()` implementieren
  - [x] `calculateArcProgress()` implementieren

- [x] **Code Context Analysis**
  - [x] `classifyCodeChange()` implementieren (bugfix/feature/refactor/docs)
  - [x] `calculateComplexity()` implementieren (low/medium/high)
  - [x] `generateTechnicalSummary()` implementieren
  - [x] Domain-Detection aus File-Pfaden

---

## 🧪 Testing

- [x] **Unit Tests**
  - [x] Template-Substitution Tests
  - [x] Rekursive Substitution Tests
  - [x] Missing Variable Handling Tests
  - [x] Causal Signal Calculation Tests

- [x] **Integration Tests**
  - [x] Full author_system.js workflow mit Templates
  - [x] Verschiedene Characters testen
  - [x] Verschiedene Moods testen
  - [x] Relationship-State Übergänge testen

- [x] **LLM Output Validation**
  - [x] Prompt-Output inspecten vor LLM-Aufruf
  - [x] Result validieren gegen Template-Constraints
  - [x] Verschiedene LLMs testen (Claude, GPT, Deepseek)

---

## 📝 Documentation

- [x] **Template-Guide erstellen**
  - [x] Template-Syntax dokumentieren
  - [x] Variable-Reference
  - [x] Best Practices für Template-Design
  - [x] Beispiel-Templates für neue Characters

- [x] **AGENTS.md Update**
  - [x] Commit-Layer Rework dokumentieren
  - [x] Template-Workflow erklären
  - [x] Neue Regeln für Template-Erstellung

- [x] **CHANGELOG.md Eintrag**
  - [x] Phase 1 Implementierung dokumentieren
  - [x] Breaking Changes auflisten
  - [x] Migration Guide

---

## 🚀 Rollout

- [x] **Staging Deployment**
  - [x] Feature-Flag für Template-System
  - [x] A/B-Test vs. altes System
  - [x] Performance-Test (Template-Substitution vs. alte Prompt-Generierung)

- [x] **Production Deployment**
  - [x] Feature-Flag entfernen
  - [x] Monitoring für Template-Fehler
  - [x] LLM-Output Qualität überwachen

- [x] **Cleanup**
  - [x] Alte story_generator.js Logik entfernen
  - [x] Deprecated Code kommentieren
  - [x] Backup von altem System erstellen

---

## 📊 Phase 2 Vorbereitung (Optional)

- [ ] **Character Learning System Design**
  - [ ] Domain-Affinity Tracking
  - [ ] Relationship-Score Evolution
  - [ ] Mood-History Analysis

- [ ] **Theme Detection System Design**
  - [ ] Narrative-Arc Erkennung
  - [ ] Theme-Continuity Tracking
  - [ ] Arc-Progress Calculation

---

## 🎯 Success Criteria

- [ ] ✅ Templates deterministisch (gleiche Input = gleicher Prompt)
- [ ] ✅ LLM-agnostisch (funktioniert mit Claude, GPT, Deepseek)
- [ ] ✅ Easy Debugging (finaler Prompt inspectable)
- [ ] ✅ Modular (neue Characters/Moods = nur Templates ergänzen)
- [ ] ✅ No Internal State (alles explizite Variablen)
- [ ] ✅ Performance-neutral (Template-Substitution < 50ms)
- [ ] ✅ 100% Backward Compatibility (altes System als Fallback)

---

**Last Updated:** 2026-07-03
**Owner:** Vannon
**Priority:** HIGH
