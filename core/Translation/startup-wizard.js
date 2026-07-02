// =============================================================================
// MODULE: startup-wizard.js — Interactive CLI Startup Wizard
// Extracted from index.js (S-010 Modularisierung)
// Checks Argos + target-language model + Ollama status, prompts for missing.
// =============================================================================
'use strict';

const prompts = require('prompts');
const { createModelRegistry } = require('./model-registry');
const { persistSingleEnvVar } = require('./config/config-runtime');

function printHeader(text) {
  const line = '='.repeat(50);
  console.log(`\n${line}\n  ${text.toUpperCase()}\n${line}`);
}

/**
 * P2: Interactive startup wizard for CLI mode.
 * Checks Argos + target-language model + Ollama status, prompts for missing pieces.
 * Called once per CLI session from main() if not in --auto and not in --gui.
 *
 * @param {object} deps - { CONFIG, LANG_CODES, ensureArgos, startOllama }
 */
async function runStartupWizard(deps) {
  const { CONFIG, LANG_CODES, ensureArgos, startOllama } = deps;

  const registry = createModelRegistry({
    ollamaUrl: CONFIG.OLLAMA_URL,
    getTargetLang: () => CONFIG.TARGET_LANG
  });

  let status;
  try { status = await registry.getModelStatus(); }
  catch (e) {
    console.warn(`[WIZARD] Modell-Status konnte nicht abgerufen werden: ${e.message}`);
    return;
  }

  printHeader('Startup-Wizard (Modell-Check)');

  // 0) Sprachauswahl (P5)
  const { SUPPORTED_LANGS } = registry;
  const currentLang = status.targetLang && SUPPORTED_LANGS.includes(status.targetLang)
    ? status.targetLang
    : (SUPPORTED_LANGS.includes(CONFIG.TARGET_LANG) ? CONFIG.TARGET_LANG : SUPPORTED_LANGS[0]);
  const { targetLang: chosenLang } = await prompts({
    type: 'select',
    name: 'targetLang',
    message: 'Zielsprache für die Übersetzung wählen:',
    initial: SUPPORTED_LANGS.indexOf(currentLang),
    choices: SUPPORTED_LANGS.map(l => ({ title: `${l} (${LANG_CODES[l]})`, value: l }))
  });
  if (!chosenLang) return;
  if (chosenLang !== CONFIG.TARGET_LANG) {
    console.log(`  [INFO] Zielsprache: ${CONFIG.TARGET_LANG} → ${chosenLang}`);
    CONFIG.TARGET_LANG = chosenLang;
    process.env.TARGET_LANG = chosenLang;
    try {
      await persistSingleEnvVar('TARGET_LANG', chosenLang);
    } catch (e) {
      console.warn(`  [WARN] Konnte Zielsprache nicht in .env schreiben: ${e.message}`);
    }
    try { status = await registry.getModelStatus(); }
    catch (e) { /* alter Status reicht für die Folgeschritte */ }
  }
  console.log(`Zielsprache: ${status.targetLang} (${status.targetLangCode || '—'})`);

  const needsAnything =
    !status.argos.installed ||
    (status.argos.installed && !status.argos.targetLangInstalled) ||
    !status.ollama.running;
  if (!needsAnything) return;

  // 1) Argos
  console.log('\n[1/3] Argos Translate:');
  if (!status.argos.installed) {
    const { installArgos } = await prompts({
      type: 'confirm', name: 'installArgos', initial: true,
      message: 'Argos Translate ist nicht installiert. Jetzt installieren?'
    });
    if (installArgos) {
      const ok = await ensureArgos();
      console.log(ok ? '  [OK] Installiert' : '  [FAIL] Installation fehlgeschlagen');
    }
  } else {
    console.log('  [OK] Installiert');
  }

  // 2) Target language
  console.log(`\n[2/3] Sprachmodell (${status.targetLang} / ${status.targetLangCode}):`);
  const recheck = await registry.getModelStatus().catch(() => status);
  if (recheck.argos.installed && !recheck.argos.targetLangInstalled) {
    const { installLang } = await prompts({
      type: 'confirm', name: 'installLang', initial: true,
      message: `Sprachmodell "${status.targetLang}" jetzt installieren?`
    });
    if (installLang) {
      const result = await registry.installTargetLanguage();
      console.log(`  ${result.ok ? '[OK]' : '[FAIL]'} ${result.message}`);
    }
  } else if (recheck.argos.targetLangInstalled) {
    console.log('  [OK] Sprachmodell vorhanden');
  } else {
    console.log('  [SKIP] Argos nicht installiert');
  }

  // 3) Ollama (optional)
  console.log('\n[3/3] Ollama (optional, lokale KI):');
  const recheck2 = await registry.getModelStatus().catch(() => status);
  if (!recheck2.ollama.running) {
    const { setupOllama } = await prompts({
      type: 'confirm', name: 'setupOllama', initial: false,
      message: 'Ollama ist nicht erreichbar. Jetzt starten?'
    });
    if (setupOllama) {
      const ok = await startOllama();
      console.log(ok ? '  [OK] Ollama laeuft' : '  [WARN] Ollama konnte nicht gestartet werden');
    }
  } else {
    console.log(`  [OK] Ollama laeuft (${recheck2.ollama.models.length} Modelle lokal verfuegbar)`);
  }
  console.log('');
}

module.exports = { runStartupWizard };
