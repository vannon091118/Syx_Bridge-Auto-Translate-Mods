# Commit-Layer Rework Checklist
> **Phase 1: Template-basierte Prompt-Composition**
> **Status:** 🟡 Planning
> **Ziel:** LLM-native kausale Prompts via Template-Substitution

---

## 📋 Vorbereitung

- [ ] **Analyze Current System**
  - [ ] `author_system.js` workflow dokumentieren
  - [ ] `story_generator.js` prompt-struktur analysieren
  - [ ] `character_sheets.json` voice-traits extrahieren
  - [ ] `narrative_params.json` mood-modifiers mappen

- [ ] **Define Template Schema**
  - [ ] Template-Platzhalter-Syntax definieren (`{{VARIABLE}}`)
  - [ ] Character-Template-Struktur designen
  - [ ] Relationship-Template-Struktur designen
  - [ ] Domain-Template-Struktur designen
  - [ ] Sequence-Template-Struktur designen

---

## 🏗️ Core Module

- [ ] **template_engine.js erstellen**
  - [ ] `TemplateEngine` Klasse implementieren
  - [ ] `substitute(template, variables)` Methode
  - [ ] Rekursive Substitution (Platzhalter in Platzhaltern)
  - [ ] `buildNarrativePrompt()` Methode
  - [ ] Error-Handling für fehlende Variablen

- [ ] **narrative_templates.json erstellen**
  - [ ] Base-Template für jeden Character (14 Characters)
  - [ ] Mood-spezifische Modifiers pro Character
  - [ ] Relationship-Templates (fresh_pair, established_duo, etc.)
  - [ ] Domain-Templates (native_domain, foreign_domain, etc.)
  - [ ] Sequence-Templates (arc_opening, arc_mid, etc.)

- [ ] **template_variables.json erstellen**
  - [ ] Variable-Definitionen dokumentieren
  - [ ] Default-Werte für optionale Variablen
  - [ ] Type-Hints für Template-Validierung

---

## 🔗 Integration

- [ ] **author_system.js Integration**
  - [ ] `TemplateEngine` importieren
  - [ ] Kausale Signale berechnen (character, mood, relationship, domain, sequence)
  - [ ] `buildNarrativePrompt()` aufrufen
  - [ ] Result an LLM übergeben
  - [ ] Fallback bei Template-Fehlern

- [ ] **Causal Signals Calculation**
  - [ ] `calculateRelationshipState()` implementieren
  - [ ] `calculateDomainResonance()` implementieren
  - [ ] `calculateSequencePhase()` implementieren
  - [ ] `detectCurrentTheme()` implementieren
  - [ ] `calculateArcProgress()` implementieren

- [ ] **Code Context Analysis**
  - [ ] `classifyCodeChange()` implementieren (bugfix/feature/refactor/docs)
  - [ ] `calculateComplexity()` implementieren (low/medium/high)
  - [ ] `generateTechnicalSummary()` implementieren
  - [ ] Domain-Detection aus File-Pfaden

---

## 🧪 Testing

- [ ] **Unit Tests**
  - [ ] Template-Substitution Tests
  - [ ] Rekursive Substitution Tests
  - [ ] Missing Variable Handling Tests
  - [ ] Causal Signal Calculation Tests

- [ ] **Integration Tests**
  - [ ] Full author_system.js workflow mit Templates
  - [ ] Verschiedene Characters testen
  - [ ] Verschiedene Moods testen
  - [ ] Relationship-State Übergänge testen

- [ ] **LLM Output Validation**
  - [ ] Prompt-Output inspecten vor LLM-Aufruf
  - [ ] Result validieren gegen Template-Constraints
  - [ ] Verschiedene LLMs testen (Claude, GPT, Deepseek)

---

## 📝 Documentation

- [ ] **Template-Guide erstellen**
  - [ ] Template-Syntax dokumentieren
  - [ ] Variable-Reference
  - [ ] Best Practices für Template-Design
  - [ ] Beispiel-Templates für neue Characters

- [ ] **AGENTS.md Update**
  - [ ] Commit-Layer Rework dokumentieren
  - [ ] Template-Workflow erklären
  - [ ] Neue Regeln für Template-Erstellung

- [ ] **CHANGELOG.md Eintrag**
  - [ ] Phase 1 Implementierung dokumentieren
  - [ ] Breaking Changes auflisten
  - [ ] Migration Guide

---

## 🚀 Rollout

- [ ] **Staging Deployment**
  - [ ] Feature-Flag für Template-System
  - [ ] A/B-Test vs. altes System
  - [ ] Performance-Test (Template-Substitution vs. alte Prompt-Generierung)

- [ ] **Production Deployment**
  - [ ] Feature-Flag entfernen
  - [ ] Monitoring für Template-Fehler
  - [ ] LLM-Output Qualität überwachen

- [ ] **Cleanup**
  - [ ] Alte story_generator.js Logik entfernen
  - [ ] Deprecated Code kommentieren
  - [ ] Backup von altem System erstellen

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
