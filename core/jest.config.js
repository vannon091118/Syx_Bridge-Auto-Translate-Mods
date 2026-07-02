/**
 * jest.config.js — SyxBridge Test Framework (BU-026)
 *
 * Status: Migration zu 6.6% vollzogen (1/14 Testdateien).
 * testMatch erfasst nur runtime_score.test.js — die restlichen 13 Tests
 * laufen weiterhin über direkte node-Aufrufe in test:smoke/test:e2e.
 *
 * Konfiguration:
 *   - CommonJS (kein Transform noetig)
 *   - Node-Umgebung
 *   - Test-Muster: tests dir, .test.js and .spec.js
 *   - 30s Timeout (LLM-Tests koennen laenger dauern)
 *   - Verbose fuer detaillierte Test-Namen
 */

module.exports = {
  testEnvironment: 'node',
  testMatch: [
    '**/tests/**/*.test.js',
    '**/tests/**/*.spec.js'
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
