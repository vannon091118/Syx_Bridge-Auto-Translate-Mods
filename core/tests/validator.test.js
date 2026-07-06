/**
 * validator.test.js — Jest Unit Tests for validator.js (validateFileMarkers)
 *
 * CI-2: Migriert von validator-smoke.js (manuelle pass/fail-Zähler).
 * Beschrieben: marker-level integrity checks — tags, placeholders, variables,
 * unexpected marker types, shield restoration results, edge cases.
 */

const { validateFileMarkers } = require('../Translation/validator');

describe('validator — Edge Cases (empty/null)', () => {
  test('empty source + empty target → valid, no issues', () => {
    const r = validateFileMarkers('', '');
    expect(r.valid).toBe(true);
    expect(r.issues).toHaveLength(0);
  });

  test('null source + null target → valid, no issues', () => {
    const r = validateFileMarkers(null, null);
    expect(r.valid).toBe(true);
    expect(r.issues).toHaveLength(0);
  });

  test('non-empty source + empty target → valid', () => {
    const r = validateFileMarkers('Hello', '');
    expect(r.valid).toBe(true);
    expect(r.issues).toHaveLength(0);
  });
});

describe('validator — No Markers (plain text)', () => {
  test('plain text without markers → valid', () => {
    const r = validateFileMarkers(
      'Simple plain text without markers',
      'Einfacher Text ohne Markierungen'
    );
    expect(r.valid).toBe(true);
    expect(r.issues).toHaveLength(0);
  });
});

describe('validator — Tags', () => {
  test('tags preserved → valid', () => {
    const r = validateFileMarkers(
      '<c:FF0000>Red text</c> normal text',
      '<c:FF0000>Roter Text</c> normaler Text'
    );
    expect(r.valid).toBe(true);
    expect(r.summary.source.tag).toBe(2);
    expect(r.summary.target.tag).toBe(2);
  });

  test('tags lost → MARKER_COUNT_MISMATCH: tag', () => {
    const r = validateFileMarkers(
      '<c:FF0000>Red text</c> normal text',
      'Roter Text normaler Text'
    );
    expect(r.valid).toBe(false);
    expect(r.issues.some(i => i.startsWith('MARKER_COUNT_MISMATCH: tag'))).toBe(true);
  });

  test('extra tag in target → invalid', () => {
    const r = validateFileMarkers(
      'Plain text',
      '<c:FF0000>Colored</c> text'
    );
    expect(r.valid).toBe(false);
  });
});

describe('validator — Placeholders', () => {
  test('placeholders preserved → valid', () => {
    const r = validateFileMarkers(
      'You have {0} gold and {1} silver',
      'Du hast {0} Gold und {1} Silber'
    );
    expect(r.valid).toBe(true);
    expect(r.summary.source.placeholder).toBe(2);
    expect(r.summary.target.placeholder).toBe(2);
  });

  test('placeholders lost → MARKER_COUNT_MISMATCH: placeholder', () => {
    const r = validateFileMarkers(
      'You have {0} gold and {1} silver',
      'Du hast Gold und Silber'
    );
    expect(r.valid).toBe(false);
    expect(r.issues.some(i => i.startsWith('MARKER_COUNT_MISMATCH: placeholder'))).toBe(true);
  });
});

describe('validator — Variables', () => {
  test('variables preserved → valid', () => {
    const r = validateFileMarkers(
      '$Vannon loves __VAR0__ at %rate%',
      '$Vannon liebt __VAR0__ um %rate%'
    );
    expect(r.valid).toBe(true);
    expect(r.summary.source.variable).toBe(3);
    expect(r.summary.target.variable).toBe(3);
  });

  test('variables lost → MARKER_COUNT_MISMATCH: variable', () => {
    const r = validateFileMarkers(
      '$Vannon loves __VAR0__ at %rate%',
      'Vannon liebt Variable um rate'
    );
    expect(r.valid).toBe(false);
    expect(r.issues.some(i => i.startsWith('MARKER_COUNT_MISMATCH: variable'))).toBe(true);
  });
});

describe('validator — Mixed Markers', () => {
  test('all marker types preserved → valid', () => {
    const r = validateFileMarkers(
      '<c:FF0000>{0}</c> has $GOLD at %percentage%',
      '<c:FF0000>{0}</c> hat $GOLD um %percentage%'
    );
    expect(r.valid).toBe(true);
    expect(r.summary.source.tag).toBe(2);
    expect(r.summary.source.placeholder).toBe(1);
    expect(r.summary.source.variable).toBe(2);
  });
});

describe('validator — Unexpected Marker Type', () => {
  test('target introduces marker not in source → invalid', () => {
    const r = validateFileMarkers(
      'Simple text without placeholders',
      'Text mit {0} halluziniertem Platzhalter'
    );
    expect(r.valid).toBe(false);
    expect(r.issues.some(i => i.startsWith('UNEXPECTED_MARKER_TYPE: placeholder'))).toBe(true);
  });
});

describe('validator — Shield Restore', () => {
  test('all shield tokens restored → valid', () => {
    const shieldResults = new Map();
    shieldResults.set('source1', { replacedCount: 3, totalTokens: 3 });
    shieldResults.set('source2', { replacedCount: 1, totalTokens: 1 });
    const r = validateFileMarkers(
      'source content with markers',
      'target content with markers',
      shieldResults
    );
    expect(r.valid).toBe(true);
    expect(r.issues).toHaveLength(0);
  });

  test('shield restore fail → invalid with SHIELD_RESTORE_FAIL', () => {
    const shieldResults = new Map();
    shieldResults.set('good', { replacedCount: 2, totalTokens: 2 });
    shieldResults.set('bad', { replacedCount: 1, totalTokens: 3 });
    shieldResults.set('partial', { replacedCount: 0, totalTokens: 2 });
    const r = validateFileMarkers(
      'source content with markers',
      'target content with markers',
      shieldResults
    );
    expect(r.valid).toBe(false);
    expect(r.issues.some(i => i.startsWith('SHIELD_RESTORE_FAIL'))).toBe(true);
    expect(r.issues[0]).toMatch(/SHIELD_RESTORE_FAIL: 2 Eintraege mit 4 unrestored Tokens/);
  });

  test('empty shield map → valid, no effect', () => {
    const r = validateFileMarkers(
      'source content',
      'target content',
      new Map()
    );
    expect(r.valid).toBe(true);
    expect(r.issues).toHaveLength(0);
  });

  test('null shield results → valid (backward compat)', () => {
    const r = validateFileMarkers('source content', 'target content', null);
    expect(r.valid).toBe(true);
  });

  test('undefined shield results → valid (backward compat)', () => {
    const r = validateFileMarkers('source content', 'target content', undefined);
    expect(r.valid).toBe(true);
  });

  test('no shield results param → valid', () => {
    const r = validateFileMarkers('source content', 'target content');
    expect(r.valid).toBe(true);
  });
});

describe('validator — Combined: Tags + Shield Restore', () => {
  test('tags ok but shield fail → invalid', () => {
    const shieldResults = new Map();
    shieldResults.set('entry', { replacedCount: 0, totalTokens: 1 });
    const r = validateFileMarkers(
      '<c:FF0000>Red text</c> with <tag>markers</tag>',
      '<c:FF0000>Roter Text</c> mit <tag>Markern</tag>',
      shieldResults
    );
    expect(r.valid).toBe(false);
    expect(r.issues.some(i => i.startsWith('SHIELD_RESTORE_FAIL'))).toBe(true);
    expect(r.issues.every(i => !i.startsWith('MARKER_COUNT_MISMATCH'))).toBe(true);
  });
});

describe('validator — Summary Structure', () => {
  test('summary has correct source/target counts', () => {
    const r = validateFileMarkers(
      '<c:FF0000>{0}</c> text $VAR',
      '<c:FF0000>{0}</c> Text $VAR'
    );
    expect(typeof r.summary.source).toBe('object');
    expect(typeof r.summary.target).toBe('object');
    expect(r.summary.source.total).toBe(4);
    expect(r.summary.target.total).toBe(4);
    expect(r.summary.source.tag).toBe(2);
    expect(r.summary.source.placeholder).toBe(1);
    expect(r.summary.source.variable).toBe(1);
  });
});

describe('validator — Edge Cases', () => {
  test('identical source and target → valid', () => {
    const text = '<c:FF0000>{0}</c> text $VAR';
    const r = validateFileMarkers(text, text);
    expect(r.valid).toBe(true);
    expect(r.issues).toHaveLength(0);
  });

  test('many markers (stress test)', () => {
    let source = '';
    let target = '';
    for (let i = 0; i < 20; i++) {
      source += `<c:${i}>text${i}</c> `;
      target += `<c:${i}>text${i}</c> `;
    }
    const r = validateFileMarkers(source, target);
    expect(r.valid).toBe(true);
    expect(r.summary.source.tag).toBe(40); // 20 open + 20 close
  });

  test('unicode in source/target with markers', () => {
    const r = validateFileMarkers(
      '<c:FF0000>こんにちは</c>',
      '<c:FF0000>你好</c>'
    );
    expect(r.valid).toBe(true);
    expect(r.summary.source.tag).toBe(2);
  });

  test('nested pseudo-tags (not real markers)', () => {
    const r = validateFileMarkers(
      'Text with <b>bold</b> and <i>italic</i>',
      'Text mit <b>fett</b> und <i>kursiv</i>'
    );
    expect(r.valid).toBe(true);
    expect(r.summary.source.tag).toBe(4);
    expect(r.summary.target.tag).toBe(4);
  });

  test('shield with all tokens unrestored → invalid', () => {
    const shieldResults = new Map();
    shieldResults.set('x', { replacedCount: 0, totalTokens: 5 });
    const r = validateFileMarkers('src', 'tgt', shieldResults);
    expect(r.valid).toBe(false);
    expect(r.issues[0]).toMatch(/5 unrestored Tokens/);
  });
});
