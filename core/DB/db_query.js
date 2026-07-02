#!/usr/bin/env node
/**
 * db_query.js — SQLite CLI Query-Runner & Report-Generator
 *
 * Eliminiert die node -e / Temp-File-Schleife für DB-Analysen.
 * Nutzt better-sqlite3 (synchron, keine Migration nötig).
 *
 * USAGE:
 *   node scripts/db_query.js "SELECT COUNT(*) FROM translations"
 *   node scripts/db_query.js --report              → full metrics dump
 *   node scripts/db_query.js --report live         → quick live-run metrics
 *   node scripts/db_query.js --report post-run     → post-run comparison
 *   node scripts/db_query.js --report providers    → provider breakdown only
 *   node scripts/db_query.js --json "SELECT ..."   → JSON output
 *   node scripts/db_query.js --table "SELECT ..."  → console.table output
 *   node scripts/db_query.js --help
 */

const path = require('path');
const { getDbStats } = require('./db_stats');
const dbPath = path.join(__dirname, '..', 'translations.db');

// ── CLI Argument Parsing ────────────────────────────────────────────────────
const args = process.argv.slice(2);
const isHelp    = args.includes('--help') || args.includes('-h');
const isReport  = args.includes('--report');
const isJson    = args.includes('--json');
const isTable   = args.includes('--table');

if (isHelp) {
  console.log(`
📊 db_query.js — SyxBridge DB Query-Runner

USAGE:
  node scripts/db_query.js [FLAGS] [SQL]

FLAGS:
  --report [mode]    Pre-built reports: full, live, post-run, providers
  --json             Output as JSON (default for raw SQL)
  --table            Output as console.table
  --help, -h         This help

EXAMPLES:
  node scripts/db_query.js "SELECT COUNT(*) FROM translations"
  node scripts/db_query.js --report
  node scripts/db_query.js --report live
  node scripts/db_query.js --json "SELECT provider, COUNT(*) FROM translations GROUP BY provider"
`);
  process.exit(0);
}

// ── DB Connection ───────────────────────────────────────────────────────────
let db;
try {
  db = require('better-sqlite3')(dbPath, { readonly: true });
} catch (e) {
  console.error(`❌ DB nicht lesbar: ${dbPath}`);
  console.error(`   ${e.message}`);
  process.exit(1);
}

// ── Output Helpers ──────────────────────────────────────────────────────────
function output(data) {
  if (isTable) {
    console.table(data);
  } else {
    console.log(JSON.stringify(data, null, 2));
  }
}

function runQuery(sql, params = []) {
  try {
    if (/^\s*SELECT/i.test(sql)) {
      return db.prepare(sql).all(...params);
    }
    return db.prepare(sql).run(...params);
  } catch (e) {
    console.error(`❌ SQL-Fehler: ${e.message}`);
    done(1);
  }
}

// ── Built-in Reports (delegated to db_stats.js — P8-7) ─────────────────────

function reportFull() {
  output(getDbStats('full'));
}

function reportLive() {
  output(getDbStats('live'));
}

function reportPostRun() {
  console.log('📊 Post-Run Report (aktueller DB-Stand)');
  console.log('   (Für Vorher/Nachher-Vergleich: --baseline <snapshot.db> in künftiger Version)');
  console.log('');
  reportFull();
}

function reportProviders() {
  output(getDbStats('providers'));
}

// ── db.close() on all exit paths ────────────────────────────────────────────
function done(code = 0) {
  try { db.close(); } catch (_) { /* already closed */ }
  process.exit(code);
}
process.on('exit', () => { try { db.close(); } catch (_) {} });

// ── Main ─────────────────────────────────────────────────────────────────────
if (isReport) {
  const reportIdx = args.indexOf('--report');
  const mode = args[reportIdx + 1] && !args[reportIdx + 1].startsWith('--')
    ? args[reportIdx + 1]
    : 'full';

  switch (mode) {
  case 'live':      reportLive(); break;
  case 'post-run':  reportPostRun(); break;
  case 'providers': reportProviders(); break;
  case 'full':      reportFull(); break;
  default:
    console.warn(`⚠️  Unbekannter Report-Modus "${mode}" — nutze "full".`);
    reportFull(); break;
  }
} else {
  // Raw SQL mode
  const sql = args.find(a => !a.startsWith('--') && a.trim());
  if (!sql) {
    console.error('❌ Kein SQL angegeben. Nutze --report für Standard-Reports oder --help.');
    done(1);
  }
  const result = runQuery(sql);
  output(result);
}

done(0);
