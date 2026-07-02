'use strict';

/**
 * i18n Completeness Smoke Test
 * =============================
 * Validates that all 15 language files in GUI/public/modules/lang/
 * have the same leaf keys as the English reference file.
 *
 * Missing keys → UI will show [[key.path]] placeholder.
 * Extra keys   → harmless but indicates drift from the reference.
 *
 * Run: node tests/i18n-completeness-smoke.js
 * Part of: npm run testline (via test:smoke)
 */

const fs = require('fs');
const path = require('path');

const LANG_DIR = path.join(__dirname, '..', 'GUI', 'public', 'modules', 'lang');

const SUPPORTED_LANGS = [
  { code: 'de', name: 'German' },
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'it', name: 'Italian' },
  { code: 'ja', name: 'Japanese' },
  { code: 'ko', name: 'Korean' },
  { code: 'nl', name: 'Dutch' },
  { code: 'pl', name: 'Polish' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'ru', name: 'Russian' },
  { code: 'sv', name: 'Swedish' },
  { code: 'tr', name: 'Turkish' },
  { code: 'uk', name: 'Ukrainian' },
  { code: 'zh', name: 'Chinese' },
];

let passed = 0;
let failed = 0;
const failures = [];

function check(label, condition) {
  if (condition) { console.log('  [PASS] ' + label); passed++; }
  else { console.log('  [FAIL] ' + label); failed++; failures.push(label); }
}

/**
 * Recursively extract all leaf key paths from a nested object.
 * e.g. { alerts: { actionFailed: '...' } } → ['alerts.actionFailed']
 */
function getLeafKeys(obj, prefix) {
  prefix = prefix || '';
  var keys = [];
  var entries = Object.entries(obj);
  for (var i = 0; i < entries.length; i++) {
    var k = entries[i][0];
    var v = entries[i][1];
    if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
      keys = keys.concat(getLeafKeys(v, prefix + k + '.'));
    } else {
      keys.push(prefix + k);
    }
  }
  return keys;
}

/**
 * Load a language file as a CommonJS module (the IIFE exports via module.exports).
 */
function loadLang(code) {
  var filePath = path.join(LANG_DIR, code + '.js');
  if (!fs.existsSync(filePath)) return null;
  try {
    return require(filePath);
  } catch (e) {
    return null;
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────

function main() {
  console.log('');
  console.log('=== i18n Completeness Smoke Test ===');
  console.log('');

  // 1. Load English reference
  var enDict = loadLang('en');
  check('English (en.js) loads successfully', enDict !== null);
  if (!enDict) {
    console.error('  FATAL: Cannot load English reference — aborting.');
    process.exit(1);
  }

  var enKeys = getLeafKeys(enDict, '').sort();
  console.log('  Reference: English — ' + enKeys.length + ' leaf keys');
  console.log('');

  // 2. Validate each language file
  var totalMissing = 0;
  var totalExtra = 0;
  var langResults = [];

  for (var i = 0; i < SUPPORTED_LANGS.length; i++) {
    var lang = SUPPORTED_LANGS[i];
    if (lang.code === 'en') continue; // skip self

    var dict = loadLang(lang.code);
    var langLabel = lang.name + ' (' + lang.code + '.js)';

    if (!dict) {
      console.log('  --- ' + langLabel + ' ---');
      check(langLabel + ' loads successfully', false);
      langResults.push({ lang: langLabel, status: 'MISSING', missing: enKeys.length, extra: 0 });
      totalMissing += enKeys.length;
      continue;
    }

    var langKeys = getLeafKeys(dict, '').sort();

    // Find missing keys (in English but not in this language)
    var missing = enKeys.filter(function(k) { return langKeys.indexOf(k) === -1; });
    // Find extra keys (in this language but not in English)
    var extra = langKeys.filter(function(k) { return enKeys.indexOf(k) === -1; });

    var status = missing.length === 0 ? 'OK' : 'INCOMPLETE';

    console.log('  --- ' + langLabel + ' (' + langKeys.length + ' keys) ---');
    check(langLabel + ' has same key count as English (' + enKeys.length + ')', langKeys.length === enKeys.length);

    if (missing.length > 0) {
      console.log('    Missing (' + missing.length + '):');
      for (var m = 0; m < missing.length; m++) {
        console.log('      - ' + missing[m]);
      }
      totalMissing += missing.length;
    }

    if (extra.length > 0) {
      console.log('    Extra (' + extra.length + '):');
      for (var e = 0; e < extra.length; e++) {
        console.log('      + ' + extra[e]);
      }
      totalExtra += extra.length;
    }

    if (missing.length === 0) {
      check(langLabel + ' has no missing keys', true);
    } else {
      check(langLabel + ' has no missing keys (' + missing.length + ' missing)', false);
    }

    langResults.push({ lang: langLabel, status: status, missing: missing.length, extra: extra.length });
  }

  // 3. Summary
  console.log('');
  console.log('========================================');
  console.log('  i18n COMPLETENESS RESULTS');
  console.log('========================================');
  console.log('  Languages checked: ' + langResults.length);
  console.log('  Reference keys:    ' + enKeys.length);
  console.log('  Total missing:     ' + totalMissing);
  console.log('  Total extra:       ' + totalExtra);
  console.log('');

  for (var s = 0; s < langResults.length; s++) {
    var r = langResults[s];
    var icon = r.status === 'OK' ? '✅' : '❌';
    console.log('  ' + icon + ' ' + r.lang + ': ' + r.status +
      (r.missing > 0 ? ' (' + r.missing + ' missing)' : '') +
      (r.extra > 0 ? ' (' + r.extra + ' extra)' : ''));
  }

  console.log('');
  console.log('  PASS: ' + passed + ' | FAIL: ' + failed);

  if (failures.length > 0) {
    console.log('');
    console.log('  Failures:');
    for (var f = 0; f < failures.length; f++) {
      console.log('    ' + (f + 1) + '. ' + failures[f]);
    }
  }

  console.log('');
  if (failed > 0) {
    console.log('[i18n-SMOKE] FAILED — ' + failed + ' check(s) did not pass.');
    process.exit(1);
  }

  console.log('[i18n-SMOKE] PASS — All ' + passed + ' checks passed.');
  process.exit(0);
}

main();
