/**
 * jest.config.js — SyxBridge Test Framework (BU-026)
 *
 * Status (2026-07-04): testMatch beschränkt auf echte Jest-Tests
 * (*.test.js / *_test.js / *.spec.js). Alte e2e/contract-Smoke-Dateien
 * sind AUS dem testMatch entfernt — sie nutzen process.exit() und
 * check()/assert() statt describe/it/test, was Jest-Worker crasht
 * ("Test suite must contain at least one test" / "Cannot log after
 * tests are done"). Diese smoke-Suites laufen weiterhin separat via
 * npm run test:smoke und npm run test:e2e.
 *
 * Konfiguration:
 *   - CommonJS (kein Transform noetig)
 *   - Node-Umgebung
 *   - Test-Muster: tests dir, .test.js, .spec.js, *_test.js
 *   - 30s Timeout (LLM-Tests koennen laenger dauern)
 *   - Verbose fuer detaillierte Test-Namen
 */

module.exports = {
  testEnvironment: 'node',
  testMatch: [
    '**/tests/**/*.test.js',
    '**/tests/**/*_test.js',
    '**/tests/**/*.spec.js'
  ],
  testPathIgnorePatterns: [
    '/node_modules/',
    '/archive/',
    'tests/item0a_auto_freeze_test.js'
  ],
  transform: {},
  verbose: true,
  testTimeout: 30000,
  bail: false,
  clearMocks: true,
  restoreMocks: true
};
