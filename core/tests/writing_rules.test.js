/**
 * writing_rules.test.js — Regression-Tests for the Overblocking-Fix (2026-07-06)
 *
 * Hintergrund: verify_commit_msg.js nutzte cMin = Math.max(narratorMin, catMinWords).
 * Fuer STANDARD + Puffer-y-Narrator (z.B. Buffy n=1, narratorMin=136) gewann narratorMin,
 * was praxisnahe 120-130 Wort-Commits blockte. Fix: writing_rules.json commit_diary.min_words.STANDARD
 * wurde auf 120 angehoben und der Verifier akzeptiert diesen expliziten Wert als Override-Down.
 *
 * Diese Tests betaetigen den SSOT-Stand und verhindern Regressions an den unveraenderten Kategorien.
 */

'use strict';

const wr = require('../commit-layer/commit_lore/writing_rules.json');

describe('writing_rules.json — Overblocking-Fix (2026-07-06)', () => {
  describe('commit_diary.min_words (single source of truth)', () => {
    test('STANDARD = 120 (Overblocking-Aufhebungs-Anker)', () => {
      expect(wr.rules.commit_diary.min_words.STANDARD).toBe(120);
    });

    test('TEST-ASSET = 20 (unveraendert)', () => {
      expect(wr.rules.commit_diary.min_words['TEST-ASSET']).toBe(20);
    });

    test('TRIVIAL = 10 (unveraendert)', () => {
      expect(wr.rules.commit_diary.min_words.TRIVIAL).toBe(10);
    });

    test('LORE-ONLY = 20 (unveraendert)', () => {
      expect(wr.rules.commit_diary.min_words['LORE-ONLY']).toBe(20);
    });

    test('RESTRUCTURE = 100 (unveraendert)', () => {
      expect(wr.rules.commit_diary.min_words.RESTRUCTURE).toBe(100);
    });

    test('HOTFIX = 20 (unveraendert)', () => {
      expect(wr.rules.commit_diary.min_words.HOTFIX).toBe(20);
    });

    test('Alle 6 Kategorien haben explizite min_words (kein Fallback noetig)', () => {
      const keys = Object.keys(wr.rules.commit_diary.min_words);
      expect(keys.sort()).toEqual(['HOTFIX', 'LORE-ONLY', 'RESTRUCTURE', 'STANDARD', 'TEST-ASSET', 'TRIVIAL']);
    });

    test('STANDARD >= 20 (Sanity-Floor in verify_commit_msg.js)', () => {
      // Wenn jemand den Wert spaeter senkt, wuerde der sanity-floor (`>= 20` im Verifier) zuschlagen.
      // Der Test sichert die Intention: keine katastrophal kleinen Werte.
      expect(wr.rules.commit_diary.min_words.STANDARD).toBeGreaterThanOrEqual(20);
    });
  });

  describe('cMin_override-note (Kontext fuer spaetere Leser)', () => {
    test('Override-Note existiert mit Datum 2026-07-06', () => {
      expect(wr.rules.commit_diary._cMin_override_2026_07_06_note).toBeDefined();
      expect(wr.rules.commit_diary._cMin_override_2026_07_06_note).toMatch(/2026-07-06/);
    });

    test('Note erwaehnt Overblocking-Befund + Buffy-Beispiel', () => {
      const note = wr.rules.commit_diary._cMin_override_2026_07_06_note;
      expect(note).toMatch(/Overblocking/i);
      expect(note).toMatch(/Buffy|n1|narratorMin/);
    });

    test('Note dokumentiert Sanity-Floor (>= 20)', () => {
      const note = wr.rules.commit_diary._cMin_override_2026_07_06_note;
      expect(note).toMatch(/20/);
      expect(note).toMatch(/Sanity|Floor|Schutz|Verhindert/i);
    });

    test('Beispiel-Klausel mit Standard=15 vorhanden (Reviewer Insight #1)', () => {
      // Pinnt das Rechenbeispiel fest — ohne diesen Assert koennte die Klausel still verschwinden.
      expect(wr.rules.commit_diary._cMin_override_2026_07_06_note).toMatch(/Beispiel.*15.*Math\.max.*136.*= 136/i);
    });

    test('"Analog" statt "Symmetrisch" (Reviewer Insight #2)', () => {
      // Pinnt die Wortwahl-Verfeinerung fest — "Analog" ist ehrlicher weil cMin Sanity-Floor hat, cMax nicht.
      const note = wr.rules.commit_diary._cMin_override_2026_07_06_note;
      expect(note).toMatch(/Analog/);
      expect(note).not.toMatch(/Symmetrisch/);
    });

    test('Kein positionaler Hint "direkt darunter" (Reviewer Insight #3)', () => {
      // Drop des bruchigen Lageschutz-Hints — robuster gegen Refactor.
      expect(wr.rules.commit_diary._cMin_override_2026_07_06_note).not.toMatch(/direkt darunter/i);
    });
  });

  describe('Konsistenz mit auto_detect_info', () => {
    test('STANDARD ist nicht in auto_detect-Ausnahmen gelistet', () => {
      const info = wr.rules.commit_diary.auto_detect_info;
      expect(info.STANDARD).toBeUndefined();
    });

    test('RESTRUCTURE-Auto-Detect nutzt staged_files > 15', () => {
      const info = wr.rules.commit_diary.auto_detect_info;
      expect(info.RESTRUCTURE).toMatch(/staged_files.*15/);
    });

    test('HOTFIX-Auto-Detect nutzt word_count < 60 + fix-keyword', () => {
      const info = wr.rules.commit_diary.auto_detect_info;
      expect(info.HOTFIX).toMatch(/word_count.*60/);
      expect(info.HOTFIX).toMatch(/fix|hotfix|bugfix|patch/);
    });

    test('TRIVIAL-Auto-Detect nutzt word_count < 30 + staged_files <= 3', () => {
      const info = wr.rules.commit_diary.auto_detect_info;
      expect(info.TRIVIAL).toMatch(/word_count.*30/);
      expect(info.TRIVIAL).toMatch(/staged_files.*3/);
    });
  });
});
