#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const dir = path.resolve(__dirname, '..', 'GUI', 'public', 'modules', 'lang');

// [oldSubstring, newSubstring] — must be unique enough to match exactly one occurrence
const MAP = {
  de: [
    ['\'testAllBtn\': \'TEST ALL\'', '\'testAllBtn\': \'ALLE TESTEN\''],
    ['\'networkError\': \'Network error\'', '\'networkError\': \'Netzwerkfehler\''],
    ['\'hallOfFame\': \'\u{1F3C6} Hall of Fame\'', '\'hallOfFame\': \'\u{1F3C6} Ruhmeshalle\''],
    ['\'geminiHint\': \'Gemini API Key\'', '\'geminiHint\': \'Gemini API-Schl\u00fcssel\''],
    ['\'openaiHint\': \'platform.openai.com', '\'openaiHint\': \'platform.openai.com \u2014 GPT-4o, GPT-4o-mini, usw.\''],
    ['\'installArgosBtn\': \'INSTALL ARGOS\'', '\'installArgosBtn\': \'ARGOS INSTALLIEREN\''],
    ['\'rateLimited\': \'[429 LIMIT]\'', '\'rateLimited\': \'[429 LIMIT ERREICHT]\''],
    ['\'bridgeMode\': \'Bridge Mode\'', '\'bridgeMode\': \'Bridge-Modus\''],
    ['\'liveConfig\': \'Live Config\'', '\'liveConfig\': \'Live-Konfiguration\''],
    ['\'patchModeInfoTitle\': \'Patch Mode', '\'patchModeInfoTitle\': \'Patch-Modus \u2014 User Opt-in\''],
    ['\'providerStats\': \'Provider Stats\'', '\'providerStats\': \'Provider-Statistiken\''],
    ['\'deepPolish\': \'DEEP POLISH\'', '\'deepPolish\': \'TIEFENSCHLIFF (DEEP POLISH)\''],
    ['\'mergeCore\': \'MERGE CORE\'', '\'mergeCore\': \'CORE ZUSAMMENF\u00dcHREN\''],
    ['\'simulation\': \'SIMULATION (DRY RUN)\'', '\'simulation\': \'SIMULATION (TROCKENLAUF)\''],
    ['\'steamUpload\': \'STEAM UPLOAD\'', '\'steamUpload\': \'STEAM-UPLOAD\''],
    ['\'dbStream\': \'DB Translation Stream\'', '\'dbStream\': \'DB-\u00dcbersetzungsstream\''],
    ['\'diagnostics\': \'Bridge Diagnostics\'', '\'diagnostics\': \'Bridge-Diagnose\''],
    ['\'llmRequest\': \'LLM REQUEST\'', '\'llmRequest\': \'LLM-ANFRAGE\''],
    ['\'llmResponse\': \'LLM RESPONSE\'', '\'llmResponse\': \'LLM-ANTWORT\''],
    ['\'modCount\': \'{count} Mods\'', '\'modCount\': \'{count} Mod(s)\''],
  ],
  es: [
    ['\'testAllBtn\': \'TEST ALL\'', '\'testAllBtn\': \'PROBAR TODO\''],
    ['\'noModsLoaded\': \'No mods loaded for {game}\'', '\'noModsLoaded\': \'No hay mods cargados para {game}\''],
    ['\'startSyncHint\': \'Start a SYNC to scan mods and register them in the DB.\'', '\'startSyncHint\': \'Inicia una SINCRONIZACI\u00d3N para escanear mods y registrarlos en la BD.\''],
    ['\'unknownMod\': \'Unknown Mod\'', '\'unknownMod\': \'Mod desconocido\''],
    ['\'modCount\': \'{count} Mods\'', '\'modCount\': \'{count} mod(s)\''],
    ['\'accuracy\': \'{n}% ACCURACY\'', '\'accuracy\': \'{n}% PRECISI\u00d3N\''],
    ['\'finalScore\': \'FINAL SCORE\'', '\'finalScore\': \'PUNTUACI\u00d3N FINAL\''],
    ['\'networkError\': \'Network error\'', '\'networkError\': \'Error de red\''],
    ['\'hallOfFame\': \'\u{1F3C6} Hall of Fame\'', '\'hallOfFame\': \'\u{1F3C6} Sal\u00f3n de la Fama\''],
  ],
  fr: [
    ['\'testAllBtn\': \'TEST ALL\'', '\'testAllBtn\': \'TOUT TESTER\''],
    ['\'noModsLoaded\': \'No mods loaded for {game}\'', '\'noModsLoaded\': \'Aucun mod charg\u00e9 pour {game}\''],
    ['\'startSyncHint\': \'Start a SYNC to scan mods and register them in the DB.\'', '\'startSyncHint\': \'Lancez une SYNCHRONISATION pour scanner les mods et les enregistrer dans la base.\''],
    ['\'unknownMod\': \'Unknown Mod\'', '\'unknownMod\': \'Mod inconnu\''],
    ['\'modCount\': \'{count} Mods\'', '\'modCount\': \'{count} mod(s)\''],
    ['\'accuracy\': \'{n}% ACCURACY\'', '\'accuracy\': \'{n}% PR\u00c9CISION\''],
    ['\'finalScore\': \'FINAL SCORE\'', '\'finalScore\': \'SCORE FINAL\''],
    ['\'networkError\': \'Network error\'', '\'networkError\': \'Erreur r\u00e9seau\''],
    ['\'hallOfFame\': \'\u{1F3C6} Hall of Fame\'', '\'hallOfFame\': \'\u{1F3C6} Panth\u00e9on\''],
    ['\'deepPolish\': \'DEEP POLISH\'', '\'deepPolish\': \'FINITION POUSS\u00c9E\''],
    ['\'mergeCore\': \'MERGE CORE\'', '\'mergeCore\': \'FUSIONNER NOYAU\''],
    ['\'simulation\': \'SIMULATION (DRY RUN)\'', '\'simulation\': \'SIMULATION (EX\u00c9CUTION \u00c0 BLANC)\''],
    ['\'steamUpload\': \'STEAM UPLOAD\'', '\'steamUpload\': \'T\u00c9L\u00c9VERSEMENT STEAM\''],
  ],
  it: [
    ['\'testAllBtn\': \'TEST ALL\'', '\'testAllBtn\': \'TESTA TUTTO\''],
    ['\'noModsLoaded\': \'No mods loaded for {game}\'', '\'noModsLoaded\': \'Nessuna mod caricata per {game}\''],
    ['\'startSyncHint\': \'Start a SYNC to scan mods and register them in the DB.\'', '\'startSyncHint\': \'Avvia una SINCRONIZZAZIONE per scansionare le mod e registrarle nel DB.\''],
    ['\'unknownMod\': \'Unknown Mod\'', '\'unknownMod\': \'Mod sconosciuta\''],
    ['\'modCount\': \'{count} Mods\'', '\'modCount\': \'{count} Mod\''],
    ['\'accuracy\': \'{n}% ACCURACY\'', '\'accuracy\': \'{n}% DI PRECISIONE\''],
    ['\'finalScore\': \'FINAL SCORE\'', '\'finalScore\': \'PUNTEGGIO FINALE\''],
    ['\'networkError\': \'Network error\'', '\'networkError\': \'Errore di rete\''],
    ['\'hallOfFame\': \'\u{1F3C6} Hall of Fame\'', '\'hallOfFame\': \'\u{1F3C6} Sala degli Eroi\''],
  ],
  ja: [
    ['\'testAllBtn\': \'TEST ALL\'', '\'testAllBtn\': \'\u3059\u3079\u3066\u30c6\u30b9\u30c8\''],
    ['\'noModsLoaded\': \'No mods loaded for {game}\'', '\'noModsLoaded\': \'{game} \u306e Mod \u306f\u8aad\u307f\u8fbc\u307e\u308c\u3066\u3044\u307e\u305b\u3093\''],
    ['\'startSyncHint\': \'Start a SYNC to scan mods and register them in the DB.\'', '\'startSyncHint\': \'\u540c\u671f\uff08SYNC\uff09\u3092\u958b\u59cb\u3057\u3066 Mod \u3092\u30b9\u30ad\u30e3\u30f3\u3057\u3001DB \u306b\u767b\u9332\u3057\u3066\u304f\u3060\u3055\u3044\u3002\''],
    ['\'unknownMod\': \'Unknown Mod\'', '\'unknownMod\': \'\u4e0d\u660e\u306a Mod\''],
    ['\'modCount\': \'{count} Mods\'', '\'modCount\': \'{count} \u500b\u306e Mod\''],
    ['\'accuracy\': \'{n}% ACCURACY\'', '\'accuracy\': \'\u7cbe\u5ea6 {n}%\''],
    ['\'finalScore\': \'FINAL SCORE\'', '\'finalScore\': \'\u6700\u7d42\u30b9\u30b3\u30a2\''],
    ['\'networkError\': \'Network error\'', '\'networkError\': \'\u30cd\u30c3\u30c8\u30ef\u30fc\u30af\u30a8\u30e9\u30fc\''],
    ['\'hallOfFame\': \'\u{1F3C6} Hall of Fame\'', '\'hallOfFame\': \'\u{1F3C6} \u6bbf\u5802\u5165\u308a\''],
    ['\'rateLimited\': \'[429 LIMIT]\'', '\'rateLimited\': \'[429 \u30ec\u30fc\u30c8\u5236\u9650]\''],
  ],
  ko: [
    ['\'testAllBtn\': \'TEST ALL\'', '\'testAllBtn\': \'\ubaa8\ub450 \ud14c\uc2a4\ud2b8\''],
    ['\'noModsLoaded\': \'No mods loaded for {game}\'', '\'noModsLoaded\': \'{game}\uc744(\ub97c) \uc704\ud55c \ubaa8\ub4dc\uac00 \ub85c\ub4dc\ub418\uc9c0 \uc54a\uc558\uc2b5\ub2c8\ub2e4\''],
    ['\'startSyncHint\': \'Start a SYNC to scan mods and register them in the DB.\'', '\'startSyncHint\': \'\ub3d9\uae30\ud654(SYNC)\ub97c \uc2dc\uc791\ud558\uc5ec \ubaa8\ub4dc\ub97c \uc2a4\uce94\ud558\uace0 DB\uc5d0 \ub4f1\ub85d\ud558\uc138\uc694.\''],
    ['\'unknownMod\': \'Unknown Mod\'', '\'unknownMod\': \'\uc54c \uc218 \uc5c6\ub294 \ubaa8\ub4dc\''],
    ['\'modCount\': \'{count} Mods\'', '\'modCount\': \'{count}\uac1c\uc758 \ubaa8\ub4dc\''],
    ['\'accuracy\': \'{n}% ACCURACY\'', '\'accuracy\': \'\uc815\ud655\ub3c4 {n}%\''],
    ['\'finalScore\': \'FINAL SCORE\'', '\'finalScore\': \'\ucd5c\uc885 \uc810\uc218\''],
    ['\'networkError\': \'Network error\'', '\'networkError\': \'\ub124\ud2b8\uc6cc\ud06c \uc624\ub958\''],
    ['\'hallOfFame\': \'\u{1F3C6} Hall of Fame\'', '\'hallOfFame\': \'\u{1F3C6} \uba85\uc608\uc758 \uc804\ub2f9\''],
    ['\'rateLimited\': \'[429 LIMIT]\'', '\'rateLimited\': \'[429 \ud55c\ub3c4 \ucd08\uacfc]\''],
  ],
  nl: [
    ['\'testAllBtn\': \'TEST ALL\'', '\'testAllBtn\': \'ALLES TESTEN\''],
    ['\'noModsLoaded\': \'No mods loaded for {game}\'', '\'noModsLoaded\': \'Geen mods geladen voor {game}\''],
    ['\'startSyncHint\': \'Start a SYNC to scan mods and register them in the DB.\'', '\'startSyncHint\': \'Start een SYNC om mods te scannen en in de DB te registreren.\''],
    ['\'unknownMod\': \'Unknown Mod\'', '\'unknownMod\': \'Onbekende Mod\''],
    ['\'modCount\': \'{count} Mods\'', '\'modCount\': \'{count} mod(s)\''],
    ['\'accuracy\': \'{n}% ACCURACY\'', '\'accuracy\': \'{n}% NAUWKEURIGHEID\''],
    ['\'finalScore\': \'FINAL SCORE\'', '\'finalScore\': \'EINDSCORE\''],
    ['\'networkError\': \'Network error\'', '\'networkError\': \'Netwerkfout\''],
    ['\'hallOfFame\': \'\u{1F3C6} Hall of Fame\'', '\'hallOfFame\': \'\u{1F3C6} Eregalerij\''],
    ['\'title\': \'Database Browser\'', '\'title\': \'Databank Verkenner\''],
    ['\'title\': \'Runtime Score\'', '\'title\': \'Runtimescore\''],
    ['\'steamUpload\': \'STEAM UPLOAD\'', '\'steamUpload\': \'STEAM UPLOAD\''],
  ],
  pl: [
    ['\'testAllBtn\': \'TEST ALL\'', '\'testAllBtn\': \'TESTUJ WSZYSTKO\''],
    ['\'noModsLoaded\': \'No mods loaded for {game}\'', '\'noModsLoaded\': \'Brak za\u0142adowanych mod\u00f3w dla {game}\''],
    ['\'startSyncHint\': \'Start a SYNC to scan mods and register them in the DB.\'', '\'startSyncHint\': \'Uruchom SYNCHRONIZACJ\u0118, aby przeskanowa\u0107 mody i zarejestrowa\u0107 je w bazie.\''],
    ['\'unknownMod\': \'Unknown Mod\'', '\'unknownMod\': \'Nieznany Mod\''],
    ['\'modCount\': \'{count} Mods\'', '\'modCount\': \'{count} Mod\u00f3w\''],
    ['\'accuracy\': \'{n}% ACCURACY\'', '\'accuracy\': \'{n}% DOK\u0141ADNO\u015a\u0106\''],
    ['\'finalScore\': \'FINAL SCORE\'', '\'finalScore\': \'WYNIK KO\u0143COWY\''],
    ['\'networkError\': \'Network error\'', '\'networkError\': \'B\u0142\u0105d sieci\''],
    ['\'hallOfFame\': \'\u{1F3C6} Hall of Fame\'', '\'hallOfFame\': \'\u{1F3C6} Galeria S\u0142aw\''],
    ['\'steamUpload\': \'STEAM UPLOAD\'', '\'steamUpload\': \'PRZESY\u0141ANIE NA STEAM\''],
  ],
  pt: [
    ['\'testAllBtn\': \'TEST ALL\'', '\'testAllBtn\': \'TESTAR TUDO\''],
    ['\'noModsLoaded\': \'No mods loaded for {game}\'', '\'noModsLoaded\': \'Nenhum mod carregado para {game}\''],
    ['\'startSyncHint\': \'Start a SYNC to scan mods and register them in the DB.\'', '\'startSyncHint\': \'Inicie uma SINCRONIZA\u00c7\u00c3O para analisar mods e regist\u00e1-los na BD.\''],
    ['\'unknownMod\': \'Unknown Mod\'', '\'unknownMod\': \'Mod Desconhecido\''],
    ['\'modCount\': \'{count} Mods\'', '\'modCount\': \'{count} mod(s)\''],
    ['\'accuracy\': \'{n}% ACCURACY\'', '\'accuracy\': \'{n}% PRECIS\u00c3O\''],
    ['\'finalScore\': \'FINAL SCORE\'', '\'finalScore\': \'PONTUA\u00c7\u00c3O FINAL\''],
    ['\'networkError\': \'Network error\'', '\'networkError\': \'Erro de rede\''],
    ['\'hallOfFame\': \'\u{1F3C6} Hall of Fame\'', '\'hallOfFame\': \'\u{1F3C6} Corredor da Fama\''],
  ],
  ru: [
    ['\'testAllBtn\': \'TEST ALL\'', '\'testAllBtn\': \'\u041f\u0420\u041e\u0422\u0415\u0421\u0422\u0418\u0420\u041e\u0412\u0410\u0422\u042c \u0412\u0421\u0415\''],
    ['\'noModsLoaded\': \'No mods loaded for {game}\'', '\'noModsLoaded\': \'\u041d\u0435\u0442 \u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043d\u043d\u044b\u0445 \u043c\u043e\u0434\u043e\u0432 \u0434\u043b\u044f {game}\''],
    ['\'startSyncHint\': \'Start a SYNC to scan mods and register them in the DB.\'', '\'startSyncHint\': \'\u041d\u0430\u0447\u043d\u0438\u0442\u0435 \u0421\u0418\u041d\u0425\u0420\u041e\u041d\u0418\u0417\u0410\u0426\u0418\u042e \u0434\u043b\u044f \u0441\u043a\u0430\u043d\u0438\u0440\u043e\u0432\u0430\u043d\u0438\u044f \u043c\u043e\u0434\u043e\u0432 \u0438 \u0440\u0435\u0433\u0438\u0441\u0442\u0440\u0430\u0446\u0438\u0438 \u0432 \u0411\u0414.\''],
    ['\'unknownMod\': \'Unknown Mod\'', '\'unknownMod\': \'\u041d\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043d\u044b\u0439 \u043c\u043e\u0434\''],
    ['\'modCount\': \'{count} Mods\'', '\'modCount\': \'{count} \u041c\u043e\u0434\u043e\u0432\''],
    ['\'accuracy\': \'{n}% ACCURACY\'', '\'accuracy\': \'{n}% \u0422\u041e\u0427\u041d\u041e\u0421\u0422\u042c\''],
    ['\'finalScore\': \'FINAL SCORE\'', '\'finalScore\': \'\u0418\u0422\u041e\u0413\u041e\u0412\u042b\u0419 \u0421\u0427\u0415\u0422\''],
    ['\'networkError\': \'Network error\'', '\'networkError\': \'\u041e\u0448\u0438\u0431\u043a\u0430 \u0441\u0435\u0442\u0438\''],
    ['\'hallOfFame\': \'\u{1F3C6} Hall of Fame\'', '\'hallOfFame\': \'\u{1F3C6} \u0417\u0430\u043b \u0421\u043b\u0430\u0432\u044b\''],
    ['\'steamUpload\': \'STEAM UPLOAD\'', '\'steamUpload\': \'\u0417\u0410\u0413\u0420\u0423\u0417\u041a\u0410 \u0412 STEAM\''],
  ],
  sv: [
    ['\'testAllBtn\': \'TEST ALL\'', '\'testAllBtn\': \'TESTA ALLA\''],
    ['\'noModsLoaded\': \'No mods loaded for {game}\'', '\'noModsLoaded\': \'Inga moddar laddade f\u00f6r {game}\''],
    ['\'startSyncHint\': \'Start a SYNC to scan mods and register them in the DB.\'', '\'startSyncHint\': \'Starta en SYNKRONISERING f\u00f6r att skanna och registrera moddar i databasen.\''],
    ['\'unknownMod\': \'Unknown Mod\'', '\'unknownMod\': \'Ok\u00e4nd mod\''],
    ['\'modCount\': \'{count} Mods\'', '\'modCount\': \'{count} moddar\''],
    ['\'accuracy\': \'{n}% ACCURACY\'', '\'accuracy\': \'{n}% TR\u00c4FFS\u00c4KERHET\''],
    ['\'finalScore\': \'FINAL SCORE\'', '\'finalScore\': \'SLUTPO\u00c4NG\''],
    ['\'networkError\': \'Network error\'', '\'networkError\': \'N\u00e4tverksfel\''],
    ['\'hallOfFame\': \'\u{1F3C6} Hall of Fame\'', '\'hallOfFame\': \'\u{1F3C6} Hall of Fame\''],
    ['\'rateLimited\': \'[429 LIMIT]\'', '\'rateLimited\': \'[429 GR\u00c4NS]\''],
    ['\'bridgeMode\': \'Bridge Mode\'', '\'bridgeMode\': \'Bryggl\u00e4ge\''],
    ['\'ollamaCloudMode\': \'\u2601\ufe0f Ollama Cloud Mode\'', '\'ollamaCloudMode\': \'\u2601\ufe0f Ollama Molnl\u00e4ge\''],
    ['\'title\': \'Runtime Score\'', '\'title\': \'K\u00f6rningspo\u00e4ng\''],
  ],
  tr: [
    ['\'testAllBtn\': \'TEST ALL\'', '\'testAllBtn\': \'T\u00dcM\u00dcN\u00dc TEST ET\''],
    ['\'noModsLoaded\': \'No mods loaded for {game}\'', '\'noModsLoaded\': \'{game} i\u00e7in y\u00fcklenen mod yok\''],
    ['\'startSyncHint\': \'Start a SYNC to scan mods and register them in the DB.\'', '\'startSyncHint\': \'Modlar\u0131 taramak ve veritaban\u0131na kaydetmek i\u00e7in SENKRON\u0130ZASYON ba\u015flat\u0131n.\''],
    ['\'unknownMod\': \'Unknown Mod\'', '\'unknownMod\': \'Bilinmeyen Mod\''],
    ['\'modCount\': \'{count} Mods\'', '\'modCount\': \'{count} Mod\''],
    ['\'accuracy\': \'{n}% ACCURACY\'', '\'accuracy\': \'%{n} DO\u011eRULUK\''],
    ['\'finalScore\': \'FINAL SCORE\'', '\'finalScore\': \'N\u0130HA\u0130 SKOR\''],
    ['\'networkError\': \'Network error\'', '\'networkError\': \'A\u011f hatas\u0131\''],
    ['\'hallOfFame\': \'\u{1F3C6} Hall of Fame\'', '\'hallOfFame\': \'\u{1F3C6} \u015e\u00f6hretler Ge\u00e7idi\''],
  ],
  uk: [
    ['\'testAllBtn\': \'TEST ALL\'', '\'testAllBtn\': \'\u0422\u0415\u0421\u0422\u0423\u0412\u0410\u0422\u0418 \u0412\u0421\u0406\''],
    ['\'noModsLoaded\': \'No mods loaded for {game}\'', '\'noModsLoaded\': \'\u041d\u0435\u043c\u0430\u0454 \u0432\u0441\u0442\u0430\u043d\u043e\u0432\u043b\u0435\u043d\u0438\u0445 \u043c\u043e\u0434\u0456\u0432 \u0434\u043b\u044f {game}\''],
    ['\'startSyncHint\': \'Start a SYNC to scan mods and register them in the DB.\'', '\'startSyncHint\': \'\u0417\u0430\u043f\u0443\u0441\u0442\u0456\u0442\u044c \u0421\u0418\u041d\u0425\u0420\u041e\u041d\u0406\u0417\u0410\u0426\u0406\u042e \u0434\u043b\u044f \u0441\u043a\u0430\u043d\u0443\u0432\u0430\u043d\u043d\u044f \u0442\u0430 \u0440\u0435\u0454\u0441\u0442\u0440\u0430\u0446\u0456\u0457 \u043c\u043e\u0434\u0456\u0432 \u0432 \u0411\u0414.\''],
    ['\'unknownMod\': \'Unknown Mod\'', '\'unknownMod\': \'\u041d\u0435\u0432\u0456\u0434\u043e\u043c\u0438\u0439 \u041c\u043e\u0434\''],
    ['\'modCount\': \'{count} Mods\'', '\'modCount\': \'{count} \u041c\u043e\u0434\u0456\u0432\''],
    ['\'accuracy\': \'{n}% ACCURACY\'', '\'accuracy\': \'{n}% \u0422\u041e\u0427\u041d\u0406\u0421\u0422\u042c\''],
    ['\'finalScore\': \'FINAL SCORE\'', '\'finalScore\': \'\u0424\u0406\u041d\u0410\u041b\u042c\u041d\u0418\u0419 \u0420\u0410\u0425\u0423\u041d\u041e\u041a\''],
    ['\'networkError\': \'Network error\'', '\'networkError\': \'\u041f\u043e\u043c\u0438\u043b\u043a\u0430 \u043c\u0435\u0440\u0435\u0436\u0456\''],
    ['\'hallOfFame\': \'\u{1F3C6} Hall of Fame\'', '\'hallOfFame\': \'\u{1F3C6} \u0417\u0430\u043b\u0430 \u0441\u043b\u0430\u0432\u0438\''],
    ['\'steamUpload\': \'STEAM UPLOAD\'', '\'steamUpload\': \'\u0417\u0410\u0412\u0410\u041d\u0422\u0410\u0416\u0415\u041d\u041d\u042f \u0414\u041e STEAM\''],
  ],
  zh: [
    ['\'testAllBtn\': \'TEST ALL\'', '\'testAllBtn\': \'\u6d4b\u8bd5\u6240\u6709\''],
    ['\'noModsLoaded\': \'No mods loaded for {game}\'', '\'noModsLoaded\': \'\u672a\u52a0\u8f7d\u9488\u5bf9 {game} \u7684 Mod\''],
    ['\'startSyncHint\': \'Start a SYNC to scan mods and register them in the DB.\'', '\'startSyncHint\': \'\u5f00\u59cb\u540c\u6b65\uff0c\u4ee5\u626b\u63cf Mod \u5e76\u5c06\u5176\u6ce8\u518c\u81f3\u6570\u636e\u5e93\u4e2d\u3002\''],
    ['\'unknownMod\': \'Unknown Mod\'', '\'unknownMod\': \'\u672a\u77e5 Mod\''],
    ['\'modCount\': \'{count} Mods\'', '\'modCount\': \'{count} \u4e2a Mod\''],
    ['\'accuracy\': \'{n}% ACCURACY\'', '\'accuracy\': \'{n}% \u51c6\u786e\u7387\''],
    ['\'finalScore\': \'FINAL SCORE\'', '\'finalScore\': \'\u6700\u7ec8\u5f97\u5206\''],
    ['\'networkError\': \'Network error\'', '\'networkError\': \'\u7f51\u7edc\u9519\u8bef\''],
    ['\'hallOfFame\': \'\u{1F3C6} Hall of Fame\'', '\'hallOfFame\': \'\u{1F3C6} \u540d\u4eba\u5802\''],
  ],
};

// German leftovers to fix in all non-EN, non-DE files
const DE_LEFTOVERS = [
  ['\'busyLabel\': \'\u23f3 REPARIERE...\'', (lang) => ({
    es: '\'busyLabel\': \'\u23f3 REPARANDO...\'', fr: '\'busyLabel\': \'\u23f3 R\u00c9PARATION EN COURS...\'',
    it: '\'busyLabel\': \'\u23f3 RIPARAZIONE...\'', ja: '\'busyLabel\': \'\u23f3 \u4fee\u5fa9\u4e2d...\'',
    ko: '\'busyLabel\': \'\u23f3 \ubcf5\uad6c \uc911...\'', nl: '\'busyLabel\': \'\u23f3 REPAREREN...\'',
    pl: '\'busyLabel\': \'\u23f3 NAPRAWIANIE...\'', pt: '\'busyLabel\': \'\u23f3 A REPARAR...\'',
    ru: '\'busyLabel\': \'\u23f3 \u0420\u0415\u041c\u041e\u041d\u0422...\'', sv: '\'busyLabel\': \'\u23f3 REPARERAR...\'',
    tr: '\'busyLabel\': \'\u23f3 ONARILIYOR...\'', uk: '\'busyLabel\': \'\u23f3 \u0420\u0415\u041c\u041e\u041d\u0422...\'',
    zh: '\'busyLabel\': \'\u23f3 \u6b63\u5728\u4fee\u590d...\'',
  })[lang]],
  ['\'btnLabel\': \'\ud83d\udd27 DB-REPARATUR\'', (lang) => ({
    es: '\'btnLabel\': \'\ud83d\udd27 REPARAR BD\'', fr: '\'btnLabel\': \'\ud83d\udd27 R\u00c9PARER LA BD\'',
    it: '\'btnLabel\': \'\ud83d\udd27 RIPARA DB\'', ja: '\'btnLabel\': \'\ud83d\udd27 DB \u4fee\u5fa9\'',
    ko: '\'btnLabel\': \'\ud83d\udd27 DB \ubcf5\uad6c\'', nl: '\'btnLabel\': \'\ud83d\udd27 DB REPARATIE\'',
    pl: '\'btnLabel\': \'\ud83d\udd27 NAPRAWA BAZY DANYCH\'', pt: '\'btnLabel\': \'\ud83d\udd27 REPARA\u00c7\u00c3O BD\'',
    ru: '\'btnLabel\': \'\ud83d\udd27 \u0420\u0415\u041c\u041e\u041d\u0422 \u0411\u0414\'', sv: '\'btnLabel\': \'\ud83d\udd27 DB REPARATION\'',
    tr: '\'btnLabel\': \'\ud83d\udd27 DB ONARIMI\'', uk: '\'btnLabel\': \'\ud83d\udd27 \u0420\u0415\u041c\u041e\u041d\u0422 \u0411\u0414\'',
    zh: '\'btnLabel\': \'\ud83d\udd27 \u6570\u636e\u5e93\u4fee\u590d\'',
  })[lang]],
  ['\'Warte auf Antwort...\'', (lang) => ({
    es: '\'Esperando respuesta...\'', fr: '\'En attente de r\u00e9ponse...\'',
    it: '\'In attesa di risposta...\'', ja: '\'\u5fdc\u7b54\u3092\u5f85\u6a5f\u4e2d...\'',
    ko: '\'\uc751\ub2f5 \ub300\uae30 \uc911...\'', nl: '\'Wachten op antwoord...\'',
    pl: '\'Oczekiwanie na odpowied\u017a...\'', pt: '\'A aguardar resposta...\'',
    ru: '\'\u041e\u0436\u0438\u0434\u0430\u043d\u0438\u0435 \u043e\u0442\u0432\u0435\u0442\u0430...\'', sv: '\'V\u00e4ntar p\u00e5 svar...\'',
    tr: '\'Yan\u0131t bekleniyor...\'', uk: '\'\u041e\u0447\u0456\u043a\u0443\u0432\u0430\u043d\u043d\u044f \u043d\u0430 \u0432\u0456\u0434\u043f\u043e\u0432\u0456\u0434\u044c...\'',
    zh: '\'\u6b63\u5728\u7b49\u5f85\u54cd\u5e94...\'',
  })[lang]],
  ['\'Keine Keys eingetragen.\'', (lang) => ({
    es: '\'No se introdujeron claves.\'', fr: '\'Aucune cl\u00e9 d\u00e9finie.\'',
    it: '\'Nessuna chiave inserita.\'', ja: '\'\u30ad\u30fc\u304c\u5165\u529b\u3055\u308c\u3066\u3044\u307e\u305b\u3093\u3002\'',
    ko: '\'\uc785\ub825\ub41c \ud0a4\uac00 \uc5c6\uc2b5\ub2c8\ub2e4.\'', nl: '\'Geen sleutels ingevoerd.\'',
    pl: '\u017badne klucze nie zosta\u0142y wprowadzone.', pt: '\'Nenhuma chave inserida.\'',
    ru: '\'\u041a\u043b\u044e\u0447\u0438 \u043d\u0435 \u0434\u043e\u0431\u0430\u0432\u043b\u0435\u043d\u044b.\'', sv: '\'Inga nycklar angivna.\'',
    tr: '\'Anahtar girilmedi.\'', uk: '\'\u041a\u043b\u044e\u0447\u0456 \u043d\u0435 \u0434\u043e\u0434\u0430\u043d\u043e.\'',
    zh: '\'\u672a\u8f93\u5165\u4efb\u4f55\u5bc6\u94a5\u3002\'',
  })[lang]],
  ['\'Pr\u00fcfe alle Keys...\'', (lang) => ({
    es: '\'Comprobando todas las claves...\'', fr: '\'V\u00e9rification de toutes les cl\u00e9s...\'',
    it: '\'Verifica di tutte le chiavi...\'', ja: '\'\u3059\u3079\u3066\u306e\u30ad\u30fc\u3092\u30c1\u30a7\u30c3\u30af\u4e2d...\'',
    ko: '\'\ubaa8\ub450 \ud0a4 \ud655\uc778 \uc911...\'', nl: '\'Alle sleutels controleren...\'',
    pl: '\'Sprawdzanie wszystkich kluczy...\'', pt: '\'A verificar todas as chaves...\'',
    ru: '\'\u0418\u0434\u0435\u0442 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u043a\u043b\u044e\u0447\u0435\u0439...\'', sv: '\'Kontrollerar alla nycklar...\'',
    tr: '\'T\u00fcm anahtarlar kontrol ediliyor...\'', uk: '\'\u041f\u0435\u0440\u0435\u0432\u0456\u0440\u043a\u0430 \u0432\u0441\u0456\u0445 \u043a\u043b\u044e\u0447\u0456\u0432...\'',
    zh: '\'\u6b63\u5728\u68c0\u67e5\u6240\u6709\u5bc6\u94a5...\'',
  })[lang]],
  ['\'Bezeichnung\'', (lang) => ({
    es: '\'Etiqueta\'', fr: '\'Nom\'', it: '\'Nome\'', ja: '\'\u540d\u79f0\'',
    ko: '\'\uc774\ub984\'', nl: '\'Naam\'', pl: '\'Nazwa\'', pt: '\'Nome\'',
    ru: '\'\u041d\u0430\u0437\u0432\u0430\u043d\u0438\u0435\'', sv: '\'Beteckning\'',
    tr: '\'\u0130sim\'', uk: '\'\u041d\u0430\u0437\u0432\u0430\'', zh: '\'\u540d\u79f0\'',
  })[lang]],
  ['\'API Key \u2014 z.B. sk-or-v1-...\'', (lang) => ({
    es: '\'Clave API \u2014 p.ej. sk-or-v1-...\'', fr: '\'Cl\u00e9 API \u2014 ex. sk-or-v1-...\'',
    it: '\'Chiave API \u2014 es. sk-or-v1-...\'', ja: '\'API \u30ad\u30fc \u2014 \u4f8b: sk-or-v1-...\'',
    ko: '\'API \ud0a4 \u2014 \uc608: sk-or-v1-...\'', nl: '\'API Key \u2014 bijv. sk-or-v1-...\'',
    pl: '\'Klucz API \u2014 np. sk-or-v1-...\'', pt: '\'Chave API \u2014 ex. sk-or-v1-...\'',
    ru: '\'\u041a\u043b\u044e\u0447 API \u2014 \u043d\u0430\u043f\u0440. sk-or-v1-...\'', sv: '\'API-nyckel \u2014 t.ex. sk-or-v1-...\'',
    tr: '\'API Anahtar\u0131 \u2014 \u00f6rn. sk-or-v1-...\'', uk: '\'\u041a\u043b\u044e\u0447 API \u2014 \u043d\u0430\u043f\u0440. sk-or-v1-...\'',
    zh: '\'API \u5bc6\u94a5 \u2014 \u4f8b\u5982 sk-or-v1-...\'',
  })[lang]],
  ['\'Modell-Status nicht abrufbar.\'', (lang) => ({
    es: '\'Estado del modelo no disponible.\'', fr: '\'Statut du mod\u00e8le non disponible.\'',
    it: '\'Stato del modello non disponibile.\'', ja: '\'\u30e2\u30c7\u30eb\u30b9\u30c6\u30fc\u30bf\u30b9\u3092\u53d6\u5f97\u3067\u304d\u307e\u305b\u3093\u3002\'',
    ko: '\'\ubaa8\ub358 \uc0c1\ud0dc\ub97c \ud655\uc778\ud560 \uc218 \uc5c6\uc2b5\ub2c8\ub2e4.\'', nl: '\'Modelstatus niet beschikbaar.\'',
    pl: '\'Status modelu jest niedost\u0119pny.\'', pt: '\'Status do modelo n\u00e3o dispon\u00edvel.\'',
    ru: '\'\u0421\u0442\u0430\u0442\u0443\u0441 \u043c\u043e\u0434\u0435\u043b\u0438 \u043d\u0435\u0434\u043e\u0441\u0442\u0443\u043f\u0435\u043d.\'', sv: '\'Modellstatus ej tillg\u00e4nglig.\'',
    tr: '\'Model durumuna ula\u015f\u0131lam\u0131yor.\'', uk: '\'\u0421\u0442\u0430\u0442\u0443\u0441 \u043c\u043e\u0434\u0435\u043b\u0456 \u043d\u0435\u0434\u043e\u0441\u0442\u0443\u043f\u043d\u0438\u0439.\'',
    zh: '\'\u65e0\u6cd5\u8bbf\u95ee\u6a21\u578b\u72b6\u6001\u3002\'',
  })[lang]],
  ['\'Keine Provider-Daten\'', (lang) => ({
    es: '\'Sin datos del proveedor\'', fr: '\'Aucune donn\u00e9e fournisseur\'',
    it: '\'Nessun dato del fornitore\'', ja: '\'\u30d7\u30ed\u30d0\u30a4\u30c0\u30c7\u30fc\u30bf\u306a\u3057\'',
    ko: '\'\uc81c\uacf5\uc790 \ub370\uc774\ud130 \uc5c6\uc74c\'', nl: '\'Geen provider gegevens\'',
    pl: '\'Brak danych od dostawcy\'', pt: '\'Sem dados do fornecedor\'',
    ru: '\'\u041d\u0435\u0442 \u0434\u0430\u043d\u043d\u044b\u0445 \u043f\u0440\u043e\u0432\u0430\u0439\u0434\u0435\u0440\u0430\'', sv: '\'Ingen leverant\u00f6rsdata\'',
    tr: '\'Sa\u011flay\u0131c\u0131 verisi yok\'', uk: '\'\u0414\u0430\u043d\u0456 \u043f\u0440\u043e\u0432\u0430\u0439\u0434\u0435\u0440\u0430 \u0432\u0456\u0434\u0441\u0443\u0442\u043d\u0456\'',
    zh: '\'\u6ca1\u6709\u63d0\u4f9b\u8005\u6570\u636e\'',
  })[lang]],
  ['\'Noch keine Eintr\u00e4ge. Starte einen Run!\'', (lang) => ({
    es: '\'A\u00fan no hay entradas. \u00a1Inicia una ejecuci\u00f3n!\'', fr: '\'Aucune entr\u00e9e pour l\\\'instant. Lancez une partie !\'',
    it: '\'Ancora nessuna voce. Inizia una sfida!\'', ja: '\'\u307e\u3060\u30a8\u30f3\u30c8\u30ea\u304c\u3042\u308a\u307e\u305b\u3093\u3002\u5b9f\u884c\u3092\u958b\u59cb\u3057\u3066\u304f\u3060\u3055\u3044\uff01\'',
    ko: '\'\uc544\uc9c1 \uae30\ub85d\uc774 \uc5c6\uc2b5\ub2c8\ub2e4. \uc2e4\ud589\uc744 \uc2dc\uc791\ud558\uc138\uc694!\'', nl: '\'Nog geen invoeren. Start een sessie!\'',
    pl: '\'Brak wpis\u00f3w. Rozpocznij pr\u00f3b\u0119!\'', pt: '\'Sem registos ainda. Inicia uma sess\u00e3o!\'',
    ru: '\'\u041f\u043e\u043a\u0430 \u043d\u0435\u0442 \u0437\u0430\u043f\u0438\u0441\u0435\u0439. \u0421\u0434\u0435\u043b\u0430\u0439\u0442\u0435 \u043f\u043e\u043f\u044b\u0442\u043a\u0443!\'', sv: '\'Inga poster \u00e4n. K\u00f6r ig\u00e5ng!\'',
    tr: '\'Hen\u00fcz giri\u015f yok. Bir oturum ba\u015flat!\'', uk: '\'\u041f\u043e\u043a\u0438 \u043d\u0435\u043c\u0430\u0454 \u0437\u0430\u043f\u0438\u0441\u0456\u0432. \u0417\u0440\u043e\u0431\u0456\u0442\u044c \u0441\u043f\u0440\u043e\u0431\u0443!\'',
    zh: '\'\u6682\u65e0\u8bb0\u5f55\u3002\u9a6c\u4e0a\u5f00\u59cb\u4e00\u6b21\u8fd0\u884c\u5427\uff01\'',
  })[lang]],
  ['\'Lade Modelle...\'', (lang) => ({
    es: '\'Cargando modelos...\'', fr: '\'Chargement des mod\u00e8les...\'',
    it: '\'Caricamento modelli...\'', ja: '\'\u30e2\u30c7\u30eb\u3092\u8aad\u307f\u8fbc\u307f\u4e2d...\'',
    ko: '\'\ubaa8\ub358 \ub85c\ub529 \uc911...\'', nl: '\'Modellen laden...\'',
    pl: '\'\u0141adowanie modeli...\'', pt: '\'A carregar modelos...\'',
    ru: '\'\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u043c\u043e\u0434\u0435\u043b\u0435\u0439...\'', sv: '\'Laddar modeller...\'',
    tr: '\'Modeller y\u00fckleniyor...\'', uk: '\'\u0417\u0430\u0432\u0430\u043d\u0442\u0430\u0436\u0435\u043d\u043d\u044f \u043c\u043e\u0434\u0435\u043b\u0435\u0439...\'',
    zh: '\'\u6b63\u5728\u52a0\u8f7d\u6a21\u578b...\'',
  })[lang]],
];

// German leaderboard leftovers (shared across all non-EN, non-DE)
const DE_LB_LEFTOVERS = {
  es: { hits: 'Aciertos', accuracy: 'Precisi\u00f3n', duration: 'Duraci\u00f3n', submitScore: 'Enviar puntuaci\u00f3n', cancel: 'Cancelar', submitAnon: 'Enviar puntuaci\u00f3n (m\u00e9tricas an\u00f3nimas)' },
  fr: { hits: 'Coups', accuracy: 'Pr\u00e9cision', duration: 'Dur\u00e9e', submitScore: 'Soumettre le score', cancel: 'Annuler', submitAnon: 'Soumettre le score (statistiques anonymes)' },
  it: { hits: 'Centrati', accuracy: 'Precisione', duration: 'Durata', submitScore: 'Invia il punteggio', cancel: 'Annulla', submitAnon: 'Invia il punteggio (metriche anonime)' },
  ja: { hits: '\u30d2\u30c3\u30c8', accuracy: '\u7cbe\u5ea6', duration: '\u7d4c\u904e\u6642\u9593', submitScore: '\u30b9\u30b3\u30a2\u3092\u9001\u4fe1', cancel: '\u30ad\u30e3\u30f3\u30bb\u30eb', submitAnon: '\u30b9\u30b3\u30a2\u3092\u9001\u4fe1\uff08\u533f\u540d\u5316\u3055\u308c\u305f\u6307\u6a19\uff09' },
  ko: { hits: '\uc801\uc911', accuracy: '\uc815\ud655\ub3c4', duration: '\uc9c4\ud589 \uc2dc\uac04', submitScore: '\uc810\uc218 \uc81c\ucd9c', cancel: '\ucde8\uc18c', submitAnon: '\uc810\uc218 \uc81c\ucd9c (\uc74d\uba85\ud654\ub41c \uba54\ud2b8\ub9ad)' },
  nl: { hits: 'Treffers', accuracy: 'Nauwkeurigheid', duration: 'Duur', submitScore: 'Score indienen', cancel: 'Annuleren', submitAnon: 'Score indienen (geanonimiseerde meetgegevens)' },
  pl: { hits: 'Trafienia', accuracy: 'Dok\u0142adno\u015b\u0107', duration: 'Czas trwania', submitScore: 'Wy\u015blij wynik', cancel: 'Anuluj', submitAnon: 'Wy\u015blij wynik (anonimowe statystyki)' },
  pt: { hits: 'Acertos', accuracy: 'Precis\u00e3o', duration: 'Dura\u00e7\u00e3o', submitScore: 'Enviar pontua\u00e7\u00e3o', cancel: 'Cancelar', submitAnon: 'Enviar pontua\u00e7\u00e3o (m\u00e9tricas an\u00f3nimas)' },
  ru: { hits: '\u041f\u043e\u043f\u0430\u0434\u0430\u043d\u0438\u0439', accuracy: '\u0422\u043e\u0447\u043d\u043e\u0441\u0442\u044c', duration: '\u0414\u043b\u0438\u0442\u0435\u043b\u044c\u043d\u043e\u0441\u0442\u044c', submitScore: '\u041e\u0442\u043f\u0440\u0430\u0432\u0438\u0442\u044c \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442', cancel: '\u041e\u0442\u043c\u0435\u043d\u0430', submitAnon: '\u041e\u0442\u043f\u0440\u0430\u0432\u0438\u0442\u044c \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442 (\u0430\u043d\u043e\u043d\u0438\u043c\u043d\u0430\u044f \u0442\u0435\u043b\u0435\u043c\u0435\u0442\u0440\u0438\u044f)' },
  sv: { hits: 'Tr\u00e4ffar', accuracy: 'Noggrannhet', duration: 'Varaktighet', submitScore: 'Skicka in po\u00e4ng', cancel: 'Avbryt', submitAnon: 'Skicka po\u00e4ng (anonym m\u00e4tdata)' },
  tr: { hits: '\u0130sabetler', accuracy: 'Do\u011fruluk', duration: 'S\u00fcre', submitScore: 'Skoru g\u00f6nder', cancel: '\u0130ptal', submitAnon: 'Skoru g\u00f6nder (anonimle\u015ftirilmi\u015f \u00f6l\u00e7\u00fcmler)' },
  uk: { hits: '\u0412\u043b\u0443\u0447\u0430\u043d\u043d\u044f', accuracy: '\u0422\u043e\u0447\u043d\u0456\u0441\u0442\u044c', duration: '\u0422\u0440\u0438\u0432\u0430\u043b\u0456\u0441\u0442\u044c', submitScore: '\u0412\u0456\u0434\u043f\u0440\u0430\u0432\u0438\u0442\u0438 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442', cancel: '\u0421\u043a\u0430\u0441\u0443\u0432\u0430\u0442\u0438', submitAnon: '\u0412\u0456\u0434\u043f\u0440\u0430\u0432\u0438\u0442\u0438 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442 (\u0430\u043d\u043e\u043d\u0456\u043c\u043d\u0430 \u0442\u0435\u043b\u0435\u043c\u0435\u0442\u0440\u0456\u044f)' },
  zh: { hits: '\u547d\u4e2d', accuracy: '\u51c6\u786e\u7387', duration: '\u65f6\u957f', submitScore: '\u63d0\u4ea4\u5206\u6570', cancel: '\u53d6\u6d88', submitAnon: '\u63d0\u4ea4\u5206\u6570 (\u533f\u540d\u7edf\u8ba1)' },
};

// ── Apply ─────────────────────────────────────────────────────────────
let totalFixed = 0;
const languages = ['de','es','fr','it','ja','ko','nl','pl','pt','ru','sv','tr','uk','zh'];

for (const lang of languages) {
  const filePath = path.join(dir, lang + '.js');
  let content = fs.readFileSync(filePath, 'utf-8');
  let count = 0;

  // 1. Apply English duplicate replacements
  const replacements = MAP[lang] || [];
  for (const [old, rep] of replacements) {
    // Use first occurrence only (some keys appear in multiple sections)
    const idx = content.indexOf(old);
    if (idx !== -1) {
      content = content.substring(0, idx) + rep + content.substring(idx + old.length);
      count++;
    } else {
      // Try partial match for keys with varying suffixes
      console.log('  [SKIP] ' + lang + ': "' + old.substring(0, 60) + '..." not found');
    }
  }

  // 2. Apply German leftover replacements (skip de.js)
  if (lang !== 'de') {
    for (const entry of DE_LEFTOVERS) {
      const [oldStr, getNew] = entry;
      const newStr = typeof getNew === 'function' ? getNew(lang) : getNew;
      if (!newStr) continue;
      const idx = content.indexOf(oldStr);
      if (idx !== -1) {
        content = content.substring(0, idx) + newStr + content.substring(idx + oldStr.length);
        count++;
      }
    }

    // 3. Leaderboard German leftovers
    const lb = DE_LB_LEFTOVERS[lang];
    if (lb) {
      const lbReplacements = [
        ['\'hits\': \'Treffer\'', '\'hits\': \'' + lb.hits + '\''],
        ['\'accuracy\': \'Genauigkeit\'', '\'accuracy\': \'' + lb.accuracy + '\''],
        ['\'duration\': \'Dauer\'', '\'duration\': \'' + lb.duration + '\''],
        ['\'submitScore\': \'Score einsenden\'', '\'submitScore\': \'' + lb.submitScore + '\''],
        ['\'cancel\': \'Abbrechen\'', '\'cancel\': \'' + lb.cancel + '\''],
        ['\'submitAnon\': \'Score einsenden (anonymisierte Metriken)\'', '\'submitAnon\': \'' + lb.submitAnon + '\''],
      ];
      for (const [old, rep] of lbReplacements) {
        const idx = content.indexOf(old);
        if (idx !== -1) {
          content = content.substring(0, idx) + rep + content.substring(idx + old.length);
          count++;
        }
      }
    }
  }

  fs.writeFileSync(filePath, content, 'utf-8');
  console.log('[FIX] ' + lang + '.js \u2014 ' + count + ' replacements applied');
  totalFixed += count;
}

console.log('\n[DONE] Total: ' + totalFixed + ' replacements across ' + languages.length + ' files');
