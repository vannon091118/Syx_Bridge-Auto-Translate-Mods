/**
 * jest.config.js — SyxBridge Test Framework (BU-026)
 *
 * Status: Migration im Gange. testMatch erfasst jetzt smoke-, e2e-,
 * contract- und test-Dateien (14/14 Testdateien). Nicht alle sind
 * Jest-kompatibel (process.exit statt expect), aber das Pattern
 * erfasst sie korrekt für schrittweise Migration.
 *
 * Konfiguration:
 *   - CommonJS (kein Transform noetig)
 *   - Node-Umgebung
 *   - Test-Muster: tests dir, .test.js, .spec.js, *smoke*, *e2e*, *contract*
 *   - 30s Timeout (LLM-Tests koennen laenger dauern)
 *   - Verbose fuer detaillierte Test-Namen
 */

module.exports = {
  testEnvironment: 'node',
  testMatch: [
    '**/tests/**/*.test.js',
    '**/tests/**/*_test.js',
    '**/tests/**/*.spec.js',
    '**/tests/**/*smoke*.js',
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
