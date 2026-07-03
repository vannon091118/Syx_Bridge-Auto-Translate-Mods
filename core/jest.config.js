/**
 * jest.config.js — SyxBridge Test Framework (BU-026)
 *
 * Status: Migration im Gange. testMatch erfasst e2e-, contract- und
 * test-Dateien. Alte *smoke*.js-Dateien ausgeschlossen — sie nutzen
 * process.exit() was Jest-Worker crasht. Migrierte Tests laufen als
 * *.test.js (parser, validator, translation-runtime, runtime_score).
 *
 * Konfiguration:
 *   - CommonJS (kein Transform noetig)
 *   - Node-Umgebung
 *   - Test-Muster: tests dir, .test.js, .spec.js, *e2e*, *contract*
 *   - *smoke*.js AUSGESCHLOSSEN (alt, process.exit statt expect)
 *   - 30s Timeout (LLM-Tests koennen laenger dauern)
 *   - Verbose fuer detaillierte Test-Namen
 */

module.exports = {
  testEnvironment: 'node',
  testMatch: [
    '**/tests/**/*.test.js',
    '**/tests/**/*_test.js',
    '**/tests/**/*.spec.js',
    '**/tests/**/*e2e*.js',
    '**/tests/**/*contract*.js'
  ],
  testPathIgnorePatterns: [
    '/node_modules/',
    '/archive/'
  ],
  transform: {},
  verbose: true,
  testTimeout: 30000,
  bail: false,
  clearMocks: true,
  restoreMocks: true
};
