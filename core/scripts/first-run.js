'use strict';
/**
 * first-run.js — Cross-platform Ersteinrichtungs-Assistent.
 *
 * Wird vom Launcher (start.js) automatisch aufgerufen, wenn beim ersten
 * Start keine core/.env existiert. Führt die beiden bestehenden Wizards
 * nacheinander aus — identischer First-Run-Flow auf Windows und Linux:
 *
 *   1. config-wizard.js  → Modus, Provider, API-Keys, Modell, Zielsprache, Native Mode
 *   2. startup-wizard.js → Argos-Installation, Zielsprachmodell, Ollama-Check
 *
 * Nach Abschluss persistiert der Config-Wizard die Konfiguration nach core/.env.
 * Exit-Code 0 = abgeschlossen, 1 = abgebrochen/fehlgeschlagen.
 */

const fs = require('fs');
const path = require('path');

const CORE = path.join(__dirname, '..');
const ENV_PATH = path.join(CORE, '.env');

async function main() {
  // Guard: nur Erststart — .env existiert bereits? Dann nichts zu tun.
  if (fs.existsSync(ENV_PATH)) {
    console.log('[FIRST-RUN] core/.env existiert bereits — Erststart-Assistent übersprungen.');
    process.exit(0);
  }

  // Lazy requires: nur laden wenn wirklich Erststart (keine Seiteneffekte sonst).
  const { buildConfig, LANG_CODES } = require('../Translation/config-builder');
  const { ConfigRuntime, persistConfigToEnv } = require('../Translation/config/config-runtime');
  const { runStartupWizard } = require('../Translation/startup-wizard');
  const { getActivePlugin } = require('../Translation/plugin-registry');
  const { ensureArgos } = require('./check_argos');
  const { startOllama } = require('./start_ollama');

  console.log('');
  console.log('===============================================');
  console.log('  SYXBRIDGE — ERSTSTART-ASSISTENT');
  console.log('  Einmalige Einrichtung (Windows / Linux)');
  console.log('===============================================');
  console.log('');

  const CONFIG = buildConfig(getActivePlugin());
  const configRuntime = new ConfigRuntime(CONFIG);

  // Schritt 1: Grundkonfiguration (Modus, Provider, Keys, Modell, Sprache)
  // configRuntime.configure() = configureWizard(this, persistConfigToEnv)
  await configRuntime.configure();

  // Schritt 2: Laufzeit-Checks (Argos, Zielsprachmodell, Ollama)
  await runStartupWizard({ CONFIG, LANG_CODES, ensureArgos, startOllama });

  // Safety: falls der Wizard abgebrochen wurde ohne zu persistieren,
  // lege eine Basis-.env an, damit der erste echte Start nicht scheitert.
  if (!fs.existsSync(ENV_PATH)) {
    console.warn('[FIRST-RUN] Konfiguration wurde nicht persistiert — lege Standard-.env an.');
    await persistConfigToEnv(CONFIG);
  }

  console.log('');
  console.log('[FIRST-RUN] Ersteinrichtung abgeschlossen.');
  process.exit(0);
}

main().catch((e) => {
  console.error(`[FIRST-RUN] Fehler: ${e.message}`);
  process.exit(1);
});
