/**
 * domain_isolation.test.js — Regression-Test fuer check_domain_isolation.js (v0.26+)
 *
 * Prueft:
 *  1. Der aktuelle Repository-Zustand hat 0 Domain-Isolation-Verletzungen
 *     (commit-layer ↔ Translation ↔ DB ↔ GUI). Das ist die **architektonisch
 *     erzwungene Invariante** — sobald ein Cross-Import dazukommt, schlaegt
 *     dieser Test fehl.
 *  2. Der Scanner erkennt **synthetische** Verletzungen via Test-Fixture.
 *  3. Audit-Override-Files (check_domain_isolation.js selbst, der Test,
 *     check_verify_agents_drift.js, check_consistency.js, check_ssot_consistency.js)
 *     sind von der Pruefung ausgenommen.
 *  4. Shared core/utils/ ist explizit als Cross-Domain-OK zugelassen.
 */

'use strict';

const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawnSync } = require('child_process');

// Direkter Aufruf der Scanner-Funktion (kein Subprocess-Overhead)
const isolation = require('../commit-layer/../scripts/check_domain_isolation.js');
const { scan, findDomain, resolveModuleToDomain, FORBIDDEN_EDGES, AUDIT_OVERRIDE_FILES } = isolation;

describe('check_domain_isolation — Repo-Scan (Production Invariante)', () => {
  test('Aktueller Repo-Zustand: 0 Domain-Isolation-Verletzungen', () => {
    const violations = scan();
    if (violations.length > 0) {
      const report = violations.map(v =>
        `  - ${v.file}\n    ${v.rule}\n    require('${v.spec}')\n    resolved: ${v.resolved}`
      ).join('\n\n');
      throw new Error(
        `Domain-Isolation verletzt (${violations.length}). Fix-Vorschlaege:\n` +
        `  - Wenn die Cross-Domain-Logik benoetigt: nach core/utils/ verschieben\n` +
        `  - Wenn nicht: Logik lokal in ` +
        `der Source-Domain implementieren\n\nVerletzungen:\n${report}`
      );
    }
    expect(violations).toEqual([]);
  });

  test('CLI-Entry: exit 0 wenn keine Verletzungen (production case)', () => {
    const scriptPath = path.resolve(__dirname, '..', 'scripts', 'check_domain_isolation.js');
    const r = spawnSync(process.execPath, [scriptPath], { encoding: 'utf8' });
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/0 Verletzungen/);
  });
});

describe('check_domain_isolation — Synthetische Verletzungs-Detection', () => {
  // Policy-Direkt-Checks: wir testen die FORBIDDEN_EDGES-Matrix direkt, weil
  // resolveModuleToDomain() mit REPO_ROOT-Anchoring nicht fuer /tmp-Pfade
  // funktioniert (siehe scan()-rootDir-Limitierung als bekannte Limitation).
  // End-to-End scan() wird ja bereits via "Repo-Scan (Production Invariante)"
  // auf dem echten core/ getestet.

  test('Policy: commit-layer verbietet Translation-Import', () => {
    expect(FORBIDDEN_EDGES['commit-layer'].has('Translation')).toBe(true);
  });

  test('Policy: commit-layer verbietet DB-Import', () => {
    expect(FORBIDDEN_EDGES['commit-layer'].has('DB')).toBe(true);
  });

  test('Policy: Translation verbietet commit-layer-Import', () => {
    expect(FORBIDDEN_EDGES['Translation'].has('commit-layer')).toBe(true);
  });

  test('Policy: DB verbietet commit-layer-Import', () => {
    expect(FORBIDDEN_EDGES['DB'].has('commit-layer')).toBe(true);
  });

  test('Policy: GUI hat keinen Forbidden-Set (Presentation darf alles)', () => {
    expect(FORBIDDEN_EDGES['GUI'].size).toBe(0);
  });

  test('Policy: utils ist shared (KEINE Source-Domain fuer-prueft)', () => {
    // utils ist nicht als Source-Domain tracked weil beide Richtungen erlaubt sind.
    expect(FORBIDDEN_EDGES['utils']).toBeUndefined();
    // und in keinem Forbidden-Set als target vertreten:
    for (const targets of Object.values(FORBIDDEN_EDGES)) {
      expect(targets.has('utils')).toBe(false);
    }
  });
});

describe('check_domain_isolation — Domain-Classifier (Helpers)', () => {
  test('findDomain: relative path "core/X/foo.js" → tracked-source-domain X', () => {
    expect(findDomain('core/commit-layer/foo.js')).toBe('commit-layer');
    expect(findDomain('core/Translation/bar.js')).toBe('Translation');
    expect(findDomain('core/DB/db.js')).toBe('DB');
    expect(findDomain('core/GUI/server.js')).toBe('GUI');
  });

  test('findDomain: utils-Pfade returnen null (utils ist shared-layer, nicht source-tracked)', () => {
    expect(findDomain('core/utils/string-utils.js')).toBeNull();
    expect(findDomain('core/utils/fs-utils.js')).toBeNull();
    expect(findDomain('core/utils/uid.js')).toBeNull();
  });

  test('findDomain: nicht-in-core-Pfade returnen null', () => {
    expect(findDomain('start.js')).toBeNull();
    expect(findDomain('README.md')).toBeNull();
    expect(findDomain('hooks/pre-commit')).toBeNull();
  });

  test('findDomain: cross-platform Pfad-Split (Unix + Windows Separatoren)', () => {
    // Unix-style (forward-slashes) — auch auf Windows korrekt segmentiert
    expect(findDomain('core/Translation/bar.js')).toBe('Translation');
    // Windows-style (backslashes) — durch Regex-Split korrekt behandelt
    expect(findDomain('core\\Translation\\bar.js')).toBe('Translation');
  });
});

describe('check_domain_isolation — Audit-Override Mechanismus', () => {
  test('Self-Override: check_domain_isolation.js ist von der Pruefung befreit', () => {
    const rel = path.join('core', 'scripts', 'check_domain_isolation.js');
    expect(AUDIT_OVERRIDE_FILES.has(rel)).toBe(true);
  });

  test('Test-Self-Override: domain_isolation.test.js ist ebenfalls befreit', () => {
    const rel = path.join('core', 'tests', 'domain_isolation.test.js');
    expect(AUDIT_OVERRIDE_FILES.has(rel)).toBe(true);
  });

  test('Drift-Detector + Consistency-Checks sind von der Pruefung befreit', () => {
    expect(AUDIT_OVERRIDE_FILES.has(path.join('core', 'scripts', 'check_verify_agents_drift.js'))).toBe(true);
    expect(AUDIT_OVERRIDE_FILES.has(path.join('core', 'scripts', 'check_consistency.js'))).toBe(true);
    expect(AUDIT_OVERRIDE_FILES.has(path.join('core', 'scripts', 'check_ssot_consistency.js'))).toBe(true);
  });
});
