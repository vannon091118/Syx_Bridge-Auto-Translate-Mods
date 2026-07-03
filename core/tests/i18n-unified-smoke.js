'use strict';

/**
 * i18n Unified Smoke Test
 * ========================
 * Single test that validates ALL 15 GUI language files in one pass:
 *
 *   1. SYNTAX     — File loads without errors, exports a valid dict object
 *   2. COMPLETENESS — Same leaf keys as English reference (no missing/extra)
 *   3. LANGUAGE TOKENS — No cross-language contamination (words from wrong language)
 *   4. DUPLICATE DETECTION — No verbatim English strings in non-English files
 *
 * Run:  node core/tests/i18n-unified-smoke.js
 * Part of: npm run testline (via test:smoke)
 */

const fs = require('fs');
const path = require('path');

const LANG_DIR = path.join(__dirname, '..', 'GUI', 'public', 'modules', 'lang');

// ── Supported languages ──────────────────────────────────────────────────────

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

// ── Marker words per language (high-confidence, unambiguous) ─────────────────

const MARKER_WORDS = {
  German: [
    { word: 'Einstellungen', ctx: 'settings' },
    { word: 'Fehler', ctx: 'error' },
    { word: 'Übersetzung', ctx: 'translation' },
    { word: 'Datenbank', ctx: 'database' },
    { word: 'Konfiguration', ctx: 'configuration' },
    { word: 'Gespeichert', ctx: 'saved' },
    { word: 'Erfolgreich', ctx: 'successful' },
    { word: 'Fehlgeschlagen', ctx: 'failed' },
    { word: 'Wiederherstellen', ctx: 'restore' },
    { word: 'Beenden', ctx: 'terminate' },
    { word: 'Aktualisierung', ctx: 'update/refresh' },
    { word: 'Erfolgsrate', ctx: 'success rate' },
    { word: 'Gültig', ctx: 'valid' },
    { word: 'Schließen', ctx: 'close' },
    { word: 'speichern', ctx: 'save' },
    { word: 'Läuft', ctx: 'running' },
  ],
  Spanish: [
    { word: 'sesión', ctx: 'session' },
    { word: 'Configuración', ctx: 'configuration' },
    { word: 'guardada', ctx: 'saved (fem.)' },
    { word: 'correctamente', ctx: 'correctly' },
    { word: 'actualmente', ctx: 'currently' },
    { word: 'verificación', ctx: 'verification' },
    { word: 'sincronización', ctx: 'synchronization' },
    { word: 'reparación', ctx: 'repair' },
    { word: 'solución', ctx: 'solution' },
    { word: 'información', ctx: 'information' },
    { word: 'introducir', ctx: 'enter/introduce' },
    { word: 'proveedor', ctx: 'provider' },
    { word: 'actualizar', ctx: 'update' },
    { word: 'Guardar', ctx: 'save' },
    { word: 'Resultado', ctx: 'result' },
    { word: 'Probar', ctx: 'test' },
  ],
  French: [
    { word: 'enregistré', ctx: 'saved' },
    { word: 'réussi', ctx: 'successful' },
    { word: 'échoué', ctx: 'failed' },
    { word: 'Vérification', ctx: 'verification' },
    { word: 'Traduction', ctx: 'translation' },
    { word: 'Réparation', ctx: 'repair' },
    { word: 'Appliquer', ctx: 'apply' },
    { word: 'Enregistrer', ctx: 'save' },
    { word: 'Modifier', ctx: 'edit/modify' },
    { word: 'Paramètres', ctx: 'settings' },
    { word: 'Entrées', ctx: 'entries' },
    { word: 'Résultat', ctx: 'result' },
    { word: 'Synchronisation', ctx: 'synchronization' },
    { word: 'Restaurer', ctx: 'restore' },
  ],
  Italian: [
    { word: 'Configurazione', ctx: 'configuration' },
    { word: 'Salvato', ctx: 'saved' },
    { word: 'Ripristino', ctx: 'restore' },
    { word: 'Verifica', ctx: 'verification' },
    { word: 'Impostazioni', ctx: 'settings' },
    { word: 'Sincronizzazione', ctx: 'synchronization' },
    { word: 'Riparazione', ctx: 'repair' },
    { word: 'Caricamento', ctx: 'loading' },
    { word: 'Operazione', ctx: 'operation' },
    { word: 'Traduzione', ctx: 'translation' },
    { word: 'Applica', ctx: 'apply' },
    { word: 'Salva', ctx: 'save' },
    { word: 'Chiudi', ctx: 'close' },
    { word: 'Risultato', ctx: 'result' },
    { word: 'Attivo', ctx: 'active' },
  ],
  Portuguese: [
    { word: 'Configuração', ctx: 'configuration' },
    { word: 'guardada', ctx: 'saved (fem.)' },
    { word: 'Reparação', ctx: 'repair' },
    { word: 'Verificação', ctx: 'verification' },
    { word: 'Sincronização', ctx: 'synchronization' },
    { word: 'Guardar', ctx: 'save (European PT)' },
    { word: 'Pesquisar', ctx: 'search' },
    { word: 'Fornecedor', ctx: 'provider' },
    { word: 'Atualização', ctx: 'update' },
    { word: 'Alterações', ctx: 'changes' },
    { word: 'Aplicar', ctx: 'apply' },
  ],
  Polish: [
    { word: 'Konfiguracja', ctx: 'configuration' },
    { word: 'zapisana', ctx: 'saved (fem.)' },
    { word: 'Naprawa', ctx: 'repair' },
    { word: 'Weryfikacja', ctx: 'verification' },
    { word: 'Synchronizacja', ctx: 'synchronization' },
    { word: 'Tłumaczenie', ctx: 'translation' },
    { word: 'Wynik', ctx: 'result' },
    { word: 'Zastosuj', ctx: 'apply' },
    { word: 'Zapisz', ctx: 'save' },
    { word: 'Szukaj', ctx: 'search' },
    { word: 'Dostawca', ctx: 'provider' },
    { word: 'Ocena', ctx: 'assessment' },
    { word: 'Poprawka', ctx: 'patch/fix' },
    { word: 'Gotowy', ctx: 'ready' },
  ],
  Dutch: [
    { word: 'Configuratie', ctx: 'configuration' },
    { word: 'Opgeslagen', ctx: 'saved' },
    { word: 'Herstellen', ctx: 'restore' },
    { word: 'Reparatie', ctx: 'repair' },
    { word: 'Synchronisatie', ctx: 'synchronization' },
    { word: 'Vertaling', ctx: 'translation' },
    { word: 'Instellingen', ctx: 'settings' },
    { word: 'Zoeken', ctx: 'search' },
    { word: 'Leverancier', ctx: 'provider' },
    { word: 'Resultaat', ctx: 'result' },
    { word: 'Toepassen', ctx: 'apply' },
    { word: 'Opslaan', ctx: 'save' },
    { word: 'Sluiten', ctx: 'close' },
    { word: 'Wijzigingen', ctx: 'changes' },
  ],
  Swedish: [
    { word: 'Konfiguration', ctx: 'configuration' },
    { word: 'sparad', ctx: 'saved' },
    { word: 'Reparation', ctx: 'repair' },
    { word: 'Verifiering', ctx: 'verification' },
    { word: 'Synkronisering', ctx: 'synchronization' },
    { word: 'Översättning', ctx: 'translation' },
    { word: 'Inställningar', ctx: 'settings' },
    { word: 'Sök', ctx: 'search' },
    { word: 'Leverantör', ctx: 'provider' },
    { word: 'Resultat', ctx: 'result' },
    { word: 'Verkställ', ctx: 'apply' },
    { word: 'Spara', ctx: 'save' },
    { word: 'Stäng', ctx: 'close' },
    { word: 'Åtgärd', ctx: 'action' },
    { word: 'Redo', ctx: 'ready' },
  ],
  Turkish: [
    { word: 'Yapılandırma', ctx: 'configuration' },
    { word: 'kaydedildi', ctx: 'saved' },
    { word: 'Onarım', ctx: 'repair' },
    { word: 'Doğrulama', ctx: 'verification' },
    { word: 'Senkronizasyon', ctx: 'synchronization' },
    { word: 'Çeviri', ctx: 'translation' },
    { word: 'Ayarlar', ctx: 'settings' },
    { word: 'Sağlayıcı', ctx: 'provider' },
    { word: 'Sonuç', ctx: 'result' },
    { word: 'Uygula', ctx: 'apply' },
    { word: 'Kaydet', ctx: 'save' },
    { word: 'Kapat', ctx: 'close' },
    { word: 'Değişiklik', ctx: 'change' },
    { word: 'Hazır', ctx: 'ready' },
    { word: 'Başarı', ctx: 'success' },
  ],
  Russian: [
    { word: 'Конфигурация', ctx: 'configuration' },
    { word: 'сохранена', ctx: 'saved (fem.)' },
    { word: 'Ремонт', ctx: 'repair' },
    { word: 'Проверка', ctx: 'check/verification' },
    { word: 'Синхронизация', ctx: 'synchronization' },
    { word: 'Перевод', ctx: 'translation' },
    { word: 'Настройки', ctx: 'settings' },
    { word: 'Результат', ctx: 'result' },
    { word: 'Применить', ctx: 'apply' },
    { word: 'Сохранить', ctx: 'save' },
    { word: 'Закрыть', ctx: 'close' },
    { word: 'Ошибка', ctx: 'error' },
    { word: 'Провайдер', ctx: 'provider' },
    { word: 'Готов', ctx: 'ready' },
    { word: 'Успех', ctx: 'success' },
  ],
  Ukrainian: [
    { word: 'Конфігурація', ctx: 'configuration' },
    { word: 'збережено', ctx: 'saved' },
    { word: 'Ремонт', ctx: 'repair' },
    { word: 'Перевірка', ctx: 'check' },
    { word: 'Синхронізація', ctx: 'synchronization' },
    { word: 'Переклад', ctx: 'translation' },
    { word: 'Налаштування', ctx: 'settings' },
    { word: 'Результат', ctx: 'result' },
    { word: 'Застосувати', ctx: 'apply' },
    { word: 'Зберегти', ctx: 'save' },
    { word: 'Закрити', ctx: 'close' },
    { word: 'Помилка', ctx: 'error' },
    { word: 'Провайдер', ctx: 'provider' },
    { word: 'Готово', ctx: 'ready' },
  ],
  Japanese: [
    { word: '設定', ctx: 'settings/configuration' },
    { word: '保存', ctx: 'save' },
    { word: '修復', ctx: 'repair' },
    { word: '確認', ctx: 'confirm/check' },
    { word: '翻訳', ctx: 'translation' },
    { word: '同期', ctx: 'synchronization' },
    { word: '結果', ctx: 'result' },
    { word: '適用', ctx: 'apply' },
    { word: '閉じる', ctx: 'close' },
    { word: 'エラー', ctx: 'error' },
    { word: '準備完了', ctx: 'ready' },
    { word: '検索', ctx: 'search' },
  ],
  Korean: [
    { word: '구성', ctx: 'configuration' },
    { word: '저장', ctx: 'save' },
    { word: '복구', ctx: 'repair' },
    { word: '확인', ctx: 'confirm' },
    { word: '번역', ctx: 'translation' },
    { word: '동기화', ctx: 'synchronization' },
    { word: '결과', ctx: 'result' },
    { word: '적용', ctx: 'apply' },
    { word: '닫기', ctx: 'close' },
    { word: '오류', ctx: 'error' },
    { word: '준비', ctx: 'ready' },
    { word: '검색', ctx: 'search' },
    { word: '설정', ctx: 'settings' },
  ],
  Chinese: [
    { word: '配置', ctx: 'configuration' },
    { word: '已保存', ctx: 'saved' },
    { word: '修复', ctx: 'repair' },
    { word: '验证', ctx: 'verification' },
    { word: '翻译', ctx: 'translation' },
    { word: '同步', ctx: 'synchronization' },
    { word: '结果', ctx: 'result' },
    { word: '应用', ctx: 'apply' },
    { word: '关闭', ctx: 'close' },
    { word: '错误', ctx: 'error' },
    { word: '就绪', ctx: 'ready' },
    { word: '搜索', ctx: 'search' },
    { word: '设置', ctx: 'settings' },
  ],
};

// ── Keys intentionally identical across languages (brands, versions) ─────────

var UNTRANSLATED_WHITELIST = [
  'header.versionBtn',
  'footer.versionLabel',
  'header.brandTitle',
  'header.brandByline'
];

// ── Per-word cognate whitelist (NOT blanket family exclusion) ────────────────
// Only specific words known to be shared between specific language pairs.

function isSharedWord(word, lang1, lang2) {
  var shared = [
    // Germanic cognates
    ['Konfiguration', 'German', 'Swedish'],
    ['Reparation', 'German', 'Swedish'],
    ['Resultaat', 'Dutch', 'Swedish'],
    ['Resultat', 'Dutch', 'Swedish'],
    ['Resultat', 'German', 'Swedish'],
    // Romance cognates (word-specific)
    ['Resultado', 'Spanish', 'Portuguese'],
    ['Guardar', 'Spanish', 'Portuguese'],
    ['guardada', 'Spanish', 'Portuguese'],
    ['Aplicar', 'Spanish', 'Portuguese'],
    ['Configuração', 'Portuguese', 'Spanish'],
    ['Configuración', 'Spanish', 'Portuguese'],
    ['Reparação', 'Portuguese', 'Spanish'],
    ['Reparación', 'Spanish', 'Portuguese'],
    ['Verificação', 'Portuguese', 'Spanish'],
    ['Verifica', 'Italian', 'Portuguese'],
    ['Sincronizzazione', 'Italian', 'Spanish'],
    ['Sincronización', 'Spanish', 'Italian'],
    ['Sincronização', 'Portuguese', 'Italian'],
    ['Traduzione', 'Italian', 'French'],
    ['Traduction', 'French', 'Italian'],
    ['Configuration', 'French', 'Italian'],
    ['Configurazione', 'Italian', 'French'],
    ['Attivo', 'Italian', 'Spanish'],
    ['Resultado', 'Spanish', 'Italian'],
    ['Resultado', 'Portuguese', 'Italian'],
    // Slavic cognates
    ['Ремонт', 'Russian', 'Ukrainian'],
    ['Результат', 'Russian', 'Ukrainian'],
    ['Провайдер', 'Russian', 'Ukrainian'],
    // CJK shared characters
    ['保存', 'Japanese', 'Chinese'],
    ['配置', 'Japanese', 'Chinese'],
    ['結果', 'Japanese', 'Chinese'],
    ['確認', 'Japanese', 'Chinese'],
    ['同步', 'Japanese', 'Chinese'],
    ['修復', 'Japanese', 'Chinese'],
    ['錯誤', 'Japanese', 'Chinese'],
    ['搜索', 'Japanese', 'Chinese'],
    ['設置', 'Japanese', 'Chinese'],
    // Cross-family tech loanwords
    ['session', 'English', 'French'],
    ['Session', 'English', 'German'],
    ['cache', 'English', 'French'],
    ['Cache', 'English', 'German'],
    ['pipeline', 'English', 'French'],
    ['Pipeline', 'English', 'German'],
    ['provider', 'English', 'Dutch'],
    ['batch', 'English', 'Dutch'],
    ['Configuration', 'English', 'French'],
    ['Configuration', 'English', 'Italian'],
    ['Configuration', 'English', 'Swedish'],
    ['configuration', 'English', 'French'],
    ['configuration', 'English', 'Italian'],
  ];

  for (var i = 0; i < shared.length; i++) {
    var s = shared[i];
    if (s[0] === word &&
        ((s[1] === lang1 && s[2] === lang2) || (s[1] === lang2 && s[2] === lang1))) {
      return true;
    }
  }
  return false;
}

// ── Test harness ─────────────────────────────────────────────────────────────

var passed = 0;
var failed = 0;
var failures = [];

function check(label, condition) {
  if (condition) { console.log('  [PASS] ' + label); passed++; }
  else { console.log('  [FAIL] ' + label); failed++; failures.push(label); }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function getLeafKeys(obj, prefix) {
  prefix = prefix || '';
  var keys = [];
  var entries = Object.entries(obj);
  for (var i = 0; i < entries.length; i++) {
    var k = entries[i][0], v = entries[i][1];
    if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
      keys = keys.concat(getLeafKeys(v, prefix + k + '.'));
    } else {
      keys.push(prefix + k);
    }
  }
  return keys;
}

function getLeafValues(obj, prefix) {
  prefix = prefix || '';
  var results = [];
  var entries = Object.entries(obj);
  for (var i = 0; i < entries.length; i++) {
    var k = entries[i][0], v = entries[i][1];
    if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
      results = results.concat(getLeafValues(v, prefix + k + '.'));
    } else if (typeof v === 'string') {
      results.push({ path: prefix + k, value: v });
    }
  }
  return results;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findForeignMarkers(text, foreignLangName, ownLangName) {
  var markers = MARKER_WORDS[foreignLangName];
  if (!markers) return [];
  var hits = [];
  var isCJK = ['Japanese', 'Korean', 'Chinese'].includes(foreignLangName);
  for (var i = 0; i < markers.length; i++) {
    var marker = markers[i];
    if (isSharedWord(marker.word, foreignLangName, ownLangName)) continue;
    var found;
    if (isCJK) {
      found = text.includes(marker.word);
    } else {
      try {
        found = new RegExp('\\b' + escapeRegex(marker.word) + '\\b', 'i').test(text);
      } catch (e) {
        found = text.toLowerCase().includes(marker.word.toLowerCase());
      }
    }
    if (found) hits.push({ word: marker.word, ctx: marker.ctx });
  }
  return hits;
}

// ── Main ─────────────────────────────────────────────────────────────────────

function main() {
  console.log('');
  console.log('╔══════════════════════════════════════════════╗');
  console.log('║     i18n UNIFIED SMOKE TEST                  ║');
  console.log('║  Syntax + Completeness + Language Tokens     ║');
  console.log('╚══════════════════════════════════════════════╝');
  console.log('');

  var syntaxErrors = 0;
  var tokenViolations = 0;
  var langData = {};

  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 1: SYNTAX CHECK — Load all files, verify they export valid dicts
  // ═══════════════════════════════════════════════════════════════════════════
  console.log('─── Phase 1: Syntax Validation ───────────────');
  console.log('');

  for (var i = 0; i < SUPPORTED_LANGS.length; i++) {
    var lang = SUPPORTED_LANGS[i];
    var filePath = path.join(LANG_DIR, lang.code + '.js');
    var langLabel = lang.name + ' (' + lang.code + '.js)';

    // 1a. File exists?
    if (!fs.existsSync(filePath)) {
      check(langLabel + ' — file exists', false);
      syntaxErrors++;
      continue;
    }

    // 1b. File loads without syntax errors?
    var dict;
    try {
      delete require.cache[require.resolve(filePath)];
      dict = require(filePath);
    } catch (e) {
      check(langLabel + ' — loads without error: ' + e.message, false);
      syntaxErrors++;
      continue;
    }

    // 1c. Exports a valid object?
    if (typeof dict !== 'object' || dict === null || Array.isArray(dict)) {
      check(langLabel + ' — exports valid dict object', false);
      syntaxErrors++;
      continue;
    }

    // 1d. Has at least some expected top-level sections?
    var hasSections = Object.keys(dict).length >= 5;
    check(langLabel + ' — has top-level sections (' + Object.keys(dict).length + ')', hasSections);
    if (!hasSections) syntaxErrors++;

    var leafValues = getLeafValues(dict, '');
    var leafKeys = getLeafKeys(dict, '');

    langData[lang.code] = {
      name: lang.name,
      dict: dict,
      leaves: leafValues,
      keys: leafKeys
    };

    console.log('  [OK]   ' + langLabel + ' — ' + leafKeys.length + ' keys, ' + leafValues.length + ' strings');
  }

  console.log('');

  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 2: COMPLETENESS CHECK — Compare keys against English reference
  // ═══════════════════════════════════════════════════════════════════════════
  console.log('─── Phase 2: Key Completeness ────────────────');
  console.log('');

  var enData = langData['en'];
  if (!enData) {
    console.error('  FATAL: English (en.js) not loaded — cannot check completeness.');
    process.exit(1);
  }

  var enKeys = enData.keys.sort();
  console.log('  Reference: English — ' + enKeys.length + ' leaf keys');
  console.log('');

  var langCodes = Object.keys(langData);
  var totalMissing = 0;
  var totalExtra = 0;

  for (var li = 0; li < langCodes.length; li++) {
    var code = langCodes[li];
    if (code === 'en') continue;
    var entry = langData[code];
    var lbl = entry.name + ' (' + code + '.js)';

    var langKeys = entry.keys.sort();
    var missing = enKeys.filter(function(k) { return langKeys.indexOf(k) === -1; });
    var extra = langKeys.filter(function(k) { return enKeys.indexOf(k) === -1; });

    var keyCountOk = langKeys.length === enKeys.length;
    check(lbl + ' — key count matches English (' + enKeys.length + ')', keyCountOk);
    if (missing.length > 0) {
      check(lbl + ' — no missing keys (' + missing.length + ' missing)', false);
      for (var m = 0; m < missing.length; m++) {
        console.log('    Missing: ' + missing[m]);
      }
      totalMissing += missing.length;
    } else {
      check(lbl + ' — no missing keys', true);
    }

    if (extra.length > 0) {
      console.log('    [' + code + '] Extra (' + extra.length + '): ' + extra.slice(0, 5).join(', ') + (extra.length > 5 ? '...' : ''));
      totalExtra += extra.length;
    }
  }

  console.log('');

  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 3: LANGUAGE TOKEN CHECK — Detect cross-language contamination
  // ═══════════════════════════════════════════════════════════════════════════
  console.log('─── Phase 3: Language Token Detection ─────────');
  console.log('');

  var violationDetails = [];

  for (var li2 = 0; li2 < langCodes.length; li2++) {
    var code2 = langCodes[li2];
    var entry2 = langData[code2];
    var langViolations = [];

    for (var fi = 0; fi < langCodes.length; fi++) {
      var foreignCode = langCodes[fi];
      if (foreignCode === code2) continue;
      var foreignName = langData[foreignCode].name;
      if (!MARKER_WORDS[foreignName] || MARKER_WORDS[foreignName].length === 0) continue;

      for (var si = 0; si < entry2.leaves.length; si++) {
        var leaf = entry2.leaves[si];
        var hits = findForeignMarkers(leaf.value, foreignName, entry2.name);
        for (var hi = 0; hi < hits.length; hi++) {
          langViolations.push({
            key: leaf.path,
            foreignLang: foreignName,
            foreignCode: foreignCode,
            word: hits[hi].word,
            ctx: hits[hi].ctx,
            snippet: leaf.value.substring(0, 80) + (leaf.value.length > 80 ? '...' : '')
          });
        }
      }
    }

    var tokLabel = entry2.name + ' (' + code2 + '.js)';
    if (langViolations.length === 0) {
      check(tokLabel + ' — no foreign tokens', true);
    } else {
      check(tokLabel + ' — no foreign tokens (' + langViolations.length + ' found)', false);
      tokenViolations += langViolations.length;
      violationDetails.push({ lang: tokLabel, violations: langViolations });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 4: UNTRANSLATED ENGLISH DETECTION — Verbatim copies from en.js
  // ═══════════════════════════════════════════════════════════════════════════
  console.log('─── Phase 4: Untranslated Duplicate Detection ─');
  console.log('');

  var untranslatedViolations = 0;
  var untranslatedDetails = [];

  // Build English lookup map: { 'alerts.actionFailed': 'Action failed:', ... }
  var enKvMap = {};
  for (var ek = 0; ek < enData.leaves.length; ek++) {
    enKvMap[enData.leaves[ek].path] = enData.leaves[ek].value;
  }

  for (var li3 = 0; li3 < langCodes.length; li3++) {
    var code3 = langCodes[li3];
    if (code3 === 'en') continue;

    var entry3 = langData[code3];
    var dupes = [];

    for (var dk = 0; dk < entry3.leaves.length; dk++) {
      var dleaf = entry3.leaves[dk];
      var enValue = enKvMap[dleaf.path];

      // Exact match with English?
      if (enValue !== undefined && dleaf.value === enValue) {
        // Skip whitelisted keys (brands, versions)
        if (UNTRANSLATED_WHITELIST.indexOf(dleaf.path) !== -1) continue;
        // Skip short strings ("OK", "TEST", "+ Key", numbers)
        if (dleaf.value.length < 8) continue;
        // Must contain at least one space (multi-word phrase)
        if (dleaf.value.indexOf(' ') === -1) continue;

        dupes.push({ key: dleaf.path, value: dleaf.value });
      }
    }

    var dupLabel = entry3.name + ' (' + code3 + '.js)';
    if (dupes.length === 0) {
      check(dupLabel + ' — no untranslated duplicates', true);
    } else {
      check(dupLabel + ' — no untranslated duplicates (' + dupes.length + ' found)', false);
      untranslatedViolations += dupes.length;
      untranslatedDetails.push({ lang: dupLabel, dupes: dupes });
    }
  }

  console.log('');

  // ═══════════════════════════════════════════════════════════════════════════
  // SUMMARY
  // ═══════════════════════════════════════════════════════════════════════════
  console.log('');
  console.log('╔══════════════════════════════════════════════╗');
  console.log('║  RESULTS                                      ║');
  console.log('╚══════════════════════════════════════════════╝');
  console.log('');
  console.log('  Languages checked:    ' + langCodes.length);
  console.log('  Reference keys (EN): ' + enKeys.length);
  console.log('  Total missing keys:   ' + totalMissing);
  console.log('  Total extra keys:     ' + totalExtra);
  console.log('  Token violations:     ' + tokenViolations);
  console.log('  Untranslated dupes:   ' + untranslatedViolations);
  console.log('');

  // Phase summaries
  console.log('  ┌─────────────────┬─────────┐');
  console.log('  │ Phase           │ Status  │');
  console.log('  ├─────────────────┼─────────┤');
  console.log('  │ 1. Syntax       │ ' + (syntaxErrors === 0 ? '✅ PASS' : '❌ FAIL (' + syntaxErrors + ' errors)') + (syntaxErrors === 0 ? '       ' : '') + '│');
  console.log('  │ 2. Completeness │ ' + (totalMissing === 0 ? '✅ PASS' : '❌ FAIL (' + totalMissing + ' missing)') + (totalMissing === 0 ? '       ' : '') + '│');
  console.log('  │ 3. Token Check  │ ' + (tokenViolations === 0 ? '✅ PASS' : '❌ FAIL (' + tokenViolations + ' violations)') + (tokenViolations === 0 ? '       ' : '') + '│');
  console.log('  │ 4. Duplication  │ ' + (untranslatedViolations === 0 ? '✅ PASS' : '❌ FAIL (' + untranslatedViolations + ' dupes)') + (untranslatedViolations === 0 ? '       ' : '') + '│');
  console.log('  └─────────────────┴─────────┘');
  console.log('');

  // Violation details
  if (violationDetails.length > 0) {
    console.log('  TOKEN VIOLATIONS:');
    console.log('  ─────────────────');
    for (var v = 0; v < violationDetails.length; v++) {
      var d = violationDetails[v];
      console.log('');
      console.log('  ❌ ' + d.lang);
      for (var vi = 0; vi < d.violations.length; vi++) {
        var vl = d.violations[vi];
        console.log('     Key:   ' + vl.key);
        console.log('     Word:  "' + vl.word + '" (' + vl.ctx + ') ← ' + vl.foreignLang);
        console.log('     Text:  "' + vl.snippet + '"');
      }
    }
    console.log('');
  }

  if (untranslatedDetails.length > 0) {
    console.log('  UNTRANSLATED DUPLICATES:');
    console.log('  ────────────────────────');
    for (var u = 0; u < untranslatedDetails.length; u++) {
      var ud = untranslatedDetails[u];
      console.log('');
      console.log('  ❌ ' + ud.lang + ' — ' + ud.dupes.length + ' verbatim English string(s):');
      for (var ui = 0; ui < ud.dupes.length; ui++) {
        var dup = ud.dupes[ui];
        console.log('     Key:   ' + dup.key);
        console.log('     Text:  "' + dup.value.substring(0, 100) + (dup.value.length > 100 ? '...' : '') + '"');
      }
    }
    console.log('');
  }

  // Final result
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
    console.log('[i18n-UNIFIED] FAILED — ' + failed + ' check(s) did not pass.');
    process.exit(1);
  }

  console.log('[i18n-UNIFIED] PASS — All ' + passed + ' checks passed across all 3 phases.');
  process.exit(0);
}

main();
