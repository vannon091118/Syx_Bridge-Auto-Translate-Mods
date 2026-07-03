#!/usr/bin/env node
'use strict';
/**
 * fix_i18n_german_leak.js — One-shot fix for German strings leaked into 13 non-DE language files.
 * Root cause: commit bcf3400 copied de.js content verbatim into all lang files.
 *
 * Run:  node core/scripts/fix_i18n_german_leak.js
 * After: node core/tests/i18n-unified-smoke.js  (should show 0 Phase-3 violations)
 */

const fs = require('fs');
const path = require('path');

const LANG_DIR = path.join(__dirname, '..', 'GUI', 'public', 'modules', 'lang');

// German source strings → target language translations
// Format: { germanString: { langCode: replacement, ... } }
const REPLACEMENTS = {
  // dbRepair.confirmTitle
  '🔧 DATENBANK-REPARATUR': {
    es: '🔧 REPARACIÓN DE BASE DE DATOS',
    fr: '🔧 RÉPARATION DE LA BASE DE DONNÉES',
    it: '🔧 RIPARAZIONE DATABASE',
    ja: '🔧 データベース修復',
    ko: '🔧 데이터베이스 복구',
    nl: '🔧 DATABASE HERSTEL',
    pl: '🔧 NAPRAWA BAZY DANYCH',
    pt: '🔧 REPARO DO BANCO DE DADOS',
    ru: '🔧 РЕМОНТ БАЗЫ ДАННЫХ',
    sv: '🔧 DATABASREPARATION',
    tr: '🔧 VERİTABANI ONARIMI',
    uk: '🔧 РЕМОНТ БАЗИ ДАНИХ',
    zh: '🔧 数据库修复',
  },
  // dbRepair.networkError
  '❌ Reparatur fehlgeschlagen: Netzwerkfehler': {
    es: '❌ Error de reparación: error de red',
    fr: '❌ Réparation échouée : erreur réseau',
    it: '❌ Riparazione fallita: errore di rete',
    ja: '❌ 修復失敗: ネットワークエラー',
    ko: '❌ 복구 실패: 네트워크 오류',
    nl: '❌ Herstel mislukt: netwerkfout',
    pl: '❌ Naprawa nie powiodła się: błąd sieci',
    pt: '❌ Reparo falhou: erro de rede',
    ru: '❌ Ремонт не удался: ошибка сети',
    sv: '❌ Reparation misslyckades: nätverksfel',
    tr: '❌ Onarım başarısız: ağ hatası',
    uk: '❌ Ремонт невдалий: помилка мережі',
    zh: '❌ 修复失败: 网络错误',
  },
  // dbRepair.successTitle
  '✅ Reparatur erfolgreich!': {
    es: '¡✅ Reparación exitosa!',
    fr: '✅ Réparation réussie !',
    it: '✅ Riparazione riuscita!',
    ja: '✅ 修復成功！',
    ko: '✅ 복구 성공!',
    nl: '✅ Herstel geslaagd!',
    pl: '✅ Naprawa zakończona sukcesem!',
    pt: '✅ Reparo bem-sucedido!',
    ru: '✅ Ремонт выполнен успешно!',
    sv: '✅ Reparation lyckades!',
    tr: '✅ Onarım başarılı!',
    uk: '✅ Ремонт успішний!',
    zh: '✅ 修复成功！',
  },
  // dbRepair.errorTitle
  '❌ Reparatur fehlgeschlagen: {error}': {
    es: '❌ Error de reparación: {error}',
    fr: '❌ Réparation échouée : {error}',
    it: '❌ Riparazione fallita: {error}',
    ja: '❌ 修復失敗: {error}',
    ko: '❌ 복구 실패: {error}',
    nl: '❌ Herstel mislukt: {error}',
    pl: '❌ Naprawa nie powiodła się: {error}',
    pt: '❌ Reparo falhou: {error}',
    ru: '❌ Ремонт не удался: {error}',
    sv: '❌ Reparation misslyckades: {error}',
    tr: '❌ Onarım başarısız: {error}',
    uk: '❌ Ремонт невдалий: {error}',
    zh: '❌ 修复失败: {error}',
  },
  // dbRepair.unknownError
  'Unbekannter Fehler': {
    es: 'Error desconocido',
    fr: 'Erreur inconnue',
    it: 'Errore sconosciuto',
    ja: '不明なエラー',
    ko: '알 수 없는 오류',
    nl: 'Onbekende fout',
    pl: 'Nieznany błąd',
    pt: 'Erro desconhecido',
    ru: 'Неизвестная ошибка',
    sv: 'Okänt fel',
    tr: 'Bilinmeyen hata',
    uk: 'Невідома помилка',
    zh: '未知错误',
  },
  // keys.result
  'Ergebnis: {passed}/{total} Keys gültig': {
    es: 'Resultado: {passed}/{total} claves válidas',
    fr: 'Résultat : {passed}/{total} clés valides',
    it: 'Risultato: {passed}/{total} chiavi valide',
    ja: '結果: {passed}/{total} 個のキーが有効',
    ko: '결과: {passed}/{total} 키 유효',
    nl: 'Resultaat: {passed}/{total} sleutels geldig',
    pl: 'Wynik: {passed}/{total} kluczy prawidłowych',
    pt: 'Resultado: {passed}/{total} chaves válidas',
    ru: 'Результат: {passed}/{total} ключей действительны',
    sv: 'Resultat: {passed}/{total} nycklar giltiga',
    tr: 'Sonuç: {passed}/{total} anahtar geçerli',
    uk: 'Результат: {passed}/{total} ключів дійсні',
    zh: '结果: {passed}/{total} 个密钥有效',
  },
  // modelStatus.errorPrefix
  'Fehler: ': {
    es: 'Error: ',
    fr: 'Erreur : ',
    it: 'Errore: ',
    ja: 'エラー: ',
    ko: '오류: ',
    nl: 'Fout: ',
    pl: 'Błąd: ',
    pt: 'Erro: ',
    ru: 'Ошибка: ',
    sv: 'Fel: ',
    tr: 'Hata: ',
    uk: 'Помилка: ',
    zh: '错误: ',
  },
  // settings.loadModelsError
  'Fehler beim Laden': {
    es: 'Error al cargar',
    fr: 'Erreur de chargement',
    it: 'Errore di caricamento',
    ja: '読み込みエラー',
    ko: '로드 오류',
    nl: 'Laadfout',
    pl: 'Błąd ładowania',
    pt: 'Erro ao carregar',
    ru: 'Ошибка загрузки',
    sv: 'Laddningsfel',
    tr: 'Yükleme hatası',
    uk: 'Помилка завантаження',
    zh: '加载错误',
  },
  // dbRepair.confirmBody (also German in all files)
  '{criticalIssues} Einträge werden für Re-Translation markiert.\\nKeine Übersetzungen gehen verloren!\\n\\n• {unflaggedStale} ungeflaggte Stale\\n• {lowScore} Low-Score\\n• {nativeStale} Native Stale\\n\\nFortfahren?': {
    es: '{criticalIssues} entradas serán marcadas para re-traducción.\\n¡No se perderán traducciones!\\n\\n• {unflaggedStale} obsoletas sin marcar\\n• {lowScore} puntuación baja\\n• {nativeStale} nativas obsoletas\\n\\n¿Continuar?',
    fr: '{criticalIssues} entrées seront marquées pour re-traduction.\\nAucune traduction ne sera perdue !\\n\\n• {unflaggedStale} périmées non signalées\\n• {lowScore} score faible\\n• {nativeStale} natives périmées\\n\\nContinuer ?',
    it: '{criticalIssues} voci saranno contrassegnate per la ri-traduzione.\\nNessuna traduzione andrà persa!\\n\\n• {unflaggedStale} obsolete non segnalate\\n• {lowScore} punteggio basso\\n• {nativeStale} native obsolete\\n\\nProcedere?',
    ja: '{criticalIssues} 件のエントリが再翻訳対象としてマークされます。\\n翻訳は失われません！\\n\\n• {unflaggedStale} 未フラグの陳腐化\\n• {lowScore} 低スコア\\n• {nativeStale} ネイティブ陳腐化\\n\\n続行しますか？',
    ko: '{criticalIssues}개 항목이 재번역 대상으로 표시됩니다.\\n번역은 손실되지 않습니다!\\n\\n• {unflaggedStale} 미플래그 스테일\\n• {lowScore} 저점수\\n• {nativeStale} 네이티브 스테일\\n\\n계속하시겠습니까?',
    nl: '{criticalIssues} items worden gemarkeerd voor hervertaling.\\nEr gaan geen vertalingen verloren!\\n\\n• {unflaggedStale} ongemarkeerd verouderd\\n• {lowScore} lage score\\n• {nativeStale} native verouderd\\n\\nDoorgaan?',
    pl: '{criticalIssues} wpisów zostanie oznaczonych do ponownego tłumaczenia.\\nŻadne tłumaczenia nie zostaną utracone!\\n\\n• {unflaggedStale} nieoznaczonych przestarzałych\\n• {lowScore} niski wynik\\n• {nativeStale} natywnych przestarzałych\\n\\nKontynuować?',
    pt: '{criticalIssues} entradas serão marcadas para retradução.\\nNenhuma tradução será perdida!\\n\\n• {unflaggedStale} desatualizadas não sinalizadas\\n• {lowScore} pontuação baixa\\n• {nativeStale} nativas desatualizadas\\n\\nContinuar?',
    ru: '{criticalIssues} записей будут помечены для повторного перевода.\\nПереводы не будут потеряны!\\n\\n• {unflaggedStale} непомеченных устаревших\\n• {lowScore} низкий балл\\n• {nativeStale} нативных устаревших\\n\\nПродолжить?',
    sv: '{criticalIssues} poster kommer att markeras för omöversättning.\\nInga översättningar går förlorade!\\n\\n• {unflaggedStale} omärkta föråldrade\\n• {lowScore} låg poäng\\n• {nativeStale} infödda föråldrade\\n\\nFortsätta?',
    tr: '{criticalIssues} girdi yeniden çeviri için işaretlenecek.\\nÇeviriler kaybolmayacak!\\n\\n• {unflaggedStale} işaretsiz eski\\n• {lowScore} düşük puan\\n• {nativeStale} yerel eski\\n\\nDevam edilsin mi?',
    uk: '{criticalIssues} записів будуть позначені для повторного перекладу.\\nПереклади не будуть втрачені!\\n\\n• {unflaggedStale} непозначених застарілих\\n• {lowScore} низький бал\\n• {nativeStale} нативних застарілих\\n\\nПродовжити?',
    zh: '{criticalIssues} 个条目将被标记为重新翻译。\\n翻译不会丢失！\\n\\n• {unflaggedStale} 未标记的过期条目\\n• {lowScore} 低分\\n• {nativeStale} 原生过期条目\\n\\n继续？',
  },
};

const TARGET_LANGS = ['es', 'fr', 'it', 'ja', 'ko', 'nl', 'pl', 'pt', 'ru', 'sv', 'tr', 'uk', 'zh'];

let totalReplacements = 0;
let totalFiles = 0;

for (const langCode of TARGET_LANGS) {
  const filePath = path.join(LANG_DIR, langCode + '.js');
  if (!fs.existsSync(filePath)) {
    console.error(`  SKIP: ${langCode}.js not found`);
    continue;
  }

  let content = fs.readFileSync(filePath, 'utf8');
  let fileReplacements = 0;

  for (const [germanStr, translations] of Object.entries(REPLACEMENTS)) {
    const replacement = translations[langCode];
    if (!replacement) continue;

    // Count occurrences before replace
    const count = content.split(germanStr).length - 1;
    if (count > 0) {
      content = content.split(germanStr).join(replacement);
      fileReplacements += count;
    }
  }

  if (fileReplacements > 0) {
    fs.writeFileSync(filePath, content, 'utf8');
    totalFiles++;
    totalReplacements += fileReplacements;
    console.log(`  ✅ ${langCode}.js — ${fileReplacements} replacement(s)`);
  } else {
    console.log(`  ⏭️  ${langCode}.js — no German strings found (already clean?)`);
  }
}

console.log('');
console.log(`Done: ${totalReplacements} replacements across ${totalFiles} files.`);
