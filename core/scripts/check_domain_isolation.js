#!/usr/bin/env node
/**
 * check_domain_isolation.js — SyxBridge Domain-Isolation Enforcer (v0.26+)
 *
 * Hardens the boundary between four core domains so the Architecture-Principle
 * "obligatorische Trennung zwischen commit-layer / Translation / DB / GUI" nicht
 * nur Verzeichnis-strukturell sondern auch REQUIRE-strukturell gilt.
 *
 * REGELN (gerichtet, source-domain → forbidden target-domains):
 *
 *   source: core/commit-layer/*  → forbidden: Translation, DB
 *   source: core/Translation/*    → forbidden: commit-layer
 *   source: core/DB/*             → forbidden: commit-layer
 *   source: core/GUI/*            → forbidden: (none — GUI darf alle kennen,
 *                                                      ist Presentation-Layer)
 *
 * IMMER erlaubt:
 *   - core/utils/* als geteilte Helper-Schicht (in beide Richtungen)
 *   - Node-Builtins (fs, path, child_process, ...)
 *   - Relative Imports innerhalb derselben Domain (./foo, ../foo bei X/foo.js)
 *   - Diese Audit-Scripts selbst (sie MUESSEN cross-domain inspizieren)
 *
 * USAGE:
 *   node core/scripts/check_domain_isolation.js
 *
 * EXIT 0 = sauber | EXIT 1 = mindestens eine Verletzung
 */

'use strict';

const fs = require('fs');
const path = require('path');

// ─── Repo-Root Resolution ────────────────────────────────────────────
function findRepoRoot() {
  let dir = __dirname;
  while (dir !== path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, '.git')) || fs.existsSync(path.join(dir, 'AGENTS.md'))) return dir;
    dir = path.dirname(dir);
  }
  return process.cwd();
}
const REPO_ROOT = findRepoRoot();

// ─── Domain & Boundary Policy ────────────────────────────────────────
const SHARED = 'utils';

// source-domain → set of target-domains that MUST NOT be required
const FORBIDDEN_EDGES = {
  'commit-layer': new Set(['Translation', 'DB']),
  'Translation':  new Set(['commit-layer']),
  'DB':           new Set(['commit-layer']),
  'GUI':          new Set([]),
};

// Audit-Scripts die cross-domain inspizieren MUESSEN (Self-Reference + Drift-Detection + Tests)
const AUDIT_OVERRIDE_FILES = new Set([
  path.join('core', 'scripts', 'check_domain_isolation.js'),
  path.join('core', 'scripts', 'check_verify_agents_drift.js'),
  path.join('core', 'scripts', 'check_consistency.js'),
  path.join('core', 'scripts', 'check_ssot_consistency.js'),
  path.join('core', 'tests', 'domain_isolation.test.js'),
]);

// ─── Helpers ─────────────────────────────────────────────────────────
function findDomain(absoluteOrRelativePath) {
  // Returns the top-level core/<domain>/... segment name, or null if not in core/
  const rel = path.isAbsolute(absoluteOrRelativePath)
    ? path.relative(REPO_ROOT, absoluteOrRelativePath)
    : absoluteOrRelativePath;
  // Cross-platform: split on both '/' und '\\' damit Test-Paths (Unix-Stil)
  // und Production-Paths (Windows: backslash separator) beide korrekt segmentiert werden.
  // path.sep allein wuerde auf Windows Unix-Test-Strings nicht splitten.
  const parts = rel.split(/[\\/]+/).filter(Boolean);
  if (parts[0] !== 'core') return null;
  if (FORBIDDEN_EDGES[parts[1]]) return parts[1];
  return null;
}

// Matches require('foo') and require("foo")
const REQUIRE_RE = /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

function extractRequires(content) {
  const out = [];
  let m;
  REQUIRE_RE.lastIndex = 0;
  while ((m = REQUIRE_RE.exec(content))) out.push(m[1]);
  return out;
}

function resolveModuleToDomain(sourceFilePath, moduleSpecifier) {
  // Returns target domain name if it resolves into another core domain
  // (or utils), else null. Only handles relative specs starting with './' or '../'.
  if (moduleSpecifier.startsWith('.')) {
    // relative path anchoring at sourceFilePath
    const sourceDir = path.dirname(sourceFilePath);
    const resolved = path.normalize(path.join(sourceDir, moduleSpecifier));
    const dom = findDomain(resolved);
    return { domain: dom, resolved };
  }
  return { domain: null, resolved: null };  // Builtin / npm package — out of scope
}

// ─── Recursive .js Walk (skipping node_modules, archive, logs, tests-shared) ───
const SKIP_DIRS = new Set(['node_modules', 'archive', 'logs', '.git']);

function walkJsFiles(rootDir) {
  const out = [];
  function walk(d) {
    if (!fs.existsSync(d)) return;
    const entries = fs.readdirSync(d, { withFileTypes: true });
    for (const e of entries) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (SKIP_DIRS.has(e.name) || e.name.startsWith('.')) continue;
        walk(p);
      } else if (e.isFile() && e.name.endsWith('.js')) {
        out.push(p);
      }
    }
  }
  walk(rootDir);
  return out;
}

// ─── Main Scan ───────────────────────────────────────────────────────
function scan() {
  const violations = [];
  const coreDir = path.join(REPO_ROOT, 'core');
  for (const filePath of walkJsFiles(coreDir)) {
    const rel = path.relative(REPO_ROOT, filePath);
    if (AUDIT_OVERRIDE_FILES.has(rel)) continue;  // these are allowed to cross-domain

    const sourceDomain = findDomain(rel);
    if (!sourceDomain) continue;  // not in a tracked domain (root, utils is shared, etc.)

    const forbidden = FORBIDDEN_EDGES[sourceDomain];
    if (forbidden.size === 0) continue;  // GUI is permissive

    const content = fs.readFileSync(filePath, 'utf8');
    for (const spec of extractRequires(content)) {
      const { domain: targetDomain, resolved } = resolveModuleToDomain(filePath, spec);
      if (!targetDomain) continue;
      if (targetDomain === SHARED) continue;  // Always allowed (shared utility layer)
      if (!forbidden.has(targetDomain)) continue;  // No rule against this edge

      violations.push({
        file: rel,
        source: sourceDomain,
        target: targetDomain,
        spec,
        resolved,
        rule: `${sourceDomain}/ darf nicht aus ${targetDomain}/ importieren`,
      });
    }
  }
  return violations;
}

function run() {
  const violations = scan();
  if (violations.length === 0) {
    console.log('\u2713 Domain-Isolation: 0 Verletzungen (commit-layer ↔ Translation ↔ DB ↔ GUI).');
    console.log('  Erlaubte Cross-Domain-Edges: keine restriktiven Regeln aktiv.');
    console.log('  Audit-Override-Files: ' + AUDIT_OVERRIDE_FILES.size + ' (check_domain_isolation, drift, consistency, ssot, test)');
    process.exit(0);
  }

  console.error('\u2717 Domain-Isolation: ' + violations.length + ' Verletzung(en):\n');
  for (const v of violations) {
    console.error('  ' + v.file);
    console.error('    Source-Domain: ' + v.source);
    console.error('    Verletzt:       ' + v.rule);
    console.error('    require():     ' + v.spec);
    console.error('    resolved:      ' + v.resolved.replace(REPO_ROOT, '<REPO_ROOT>'));
    console.error('');
  }
  console.error('Fix-Empfehlung:');
  console.error('  - Wenn die Cross-Domain-Logik wirklich benoetigt wird: verschieben nach core/utils/.');
  console.error('  - Wenn nicht: lokal in der Source-Domain implementieren (reine Logik, keine Imports).');
  console.error('  - Audit-Override nur fuer Scripts die EXPLIZIT cross-domain inspizieren.');
  process.exit(1);
}

if (require.main === module) run();

// Module export for jest testability
module.exports = { scan, walkJsFiles, findDomain, resolveModuleToDomain, FORBIDDEN_EDGES, AUDIT_OVERRIDE_FILES };
