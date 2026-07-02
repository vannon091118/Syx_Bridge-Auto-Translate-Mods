/**
 * db_stats.js — Shared DB statistics for CLI (db_query.js) and GUI API.
 * P8-7: Extracted from db_query.js for reuse without spawning a child process.
 */

const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'translations.db');

function openReadonlyDb() {
  return require('better-sqlite3')(DB_PATH, { readonly: true });
}

function getWalSizeBytes() {
  try {
    const walPath = DB_PATH + '-wal';
    if (fs.existsSync(walPath)) return fs.statSync(walPath).size;
  } catch (_) { /* ignore */ }
  return 0;
}

function reportFull(db) {
  const meta = db.prepare(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN source_text=translation THEN 1 ELSE 0 END) as stale,
      SUM(CASE WHEN flagged=1 THEN 1 ELSE 0 END) as flagged,
      ROUND(AVG(CAST(quality_score AS FLOAT)),1) as avg_score,
      ROUND(AVG(CASE WHEN source_text!=translation THEN CAST(quality_score AS FLOAT) END),1) as avg_translated_only,
      COUNT(DISTINCT source_hash) as distinct_sources,
      SUM(CASE WHEN audit_stage=0 THEN 1 ELSE 0 END) as stage0,
      SUM(CASE WHEN audit_stage=1 THEN 1 ELSE 0 END) as stage1,
      SUM(CASE WHEN audit_stage=2 THEN 1 ELSE 0 END) as stage2
    FROM translations
  `).get();

  const providers = db.prepare(`
    SELECT provider, COUNT(*) as cnt,
      ROUND(100.0*COUNT(*)/(SELECT COUNT(*) FROM translations),1) as pct,
      SUM(CASE WHEN audit_stage=0 THEN 1 ELSE 0 END) as s0,
      SUM(CASE WHEN audit_stage=1 THEN 1 ELSE 0 END) as s1,
      SUM(CASE WHEN audit_stage=2 THEN 1 ELSE 0 END) as s2,
      SUM(CASE WHEN source_text=translation THEN 1 ELSE 0 END) as stale,
      ROUND(100.0*SUM(CASE WHEN source_text=translation THEN 1 ELSE 0 END)/COUNT(*),1) as stale_pct,
      ROUND(AVG(CAST(quality_score AS FLOAT)),1) as avg_score
    FROM translations GROUP BY provider ORDER BY cnt DESC
  `).all();

  const flags = db.prepare(`
    SELECT flag_reason, COUNT(*) as cnt
    FROM translations WHERE flagged=1 AND flag_reason IS NOT NULL AND flag_reason != ''
    GROUP BY flag_reason ORDER BY cnt DESC
  `).all();

  const scores = db.prepare(`
    SELECT
      CASE
        WHEN CAST(quality_score AS INTEGER)<30 THEN '0-29 (kritisch)'
        WHEN CAST(quality_score AS INTEGER)<60 THEN '30-59 (schwach)'
        WHEN CAST(quality_score AS INTEGER)<80 THEN '60-79 (ok)'
        WHEN CAST(quality_score AS INTEGER)<90 THEN '80-89 (gut)'
        ELSE '90+ (exzellent)'
      END as bucket,
      COUNT(*) as cnt,
      ROUND(100.0*COUNT(*)/(SELECT COUNT(*) FROM translations),1) as pct
    FROM translations GROUP BY bucket ORDER BY MIN(CAST(quality_score AS INTEGER))
  `).all();

  const work = db.prepare(`
    SELECT
      SUM(CASE WHEN source_text=translation AND (flag_reason IS NULL OR flag_reason='') THEN 1 ELSE 0 END) as stale_unflagged,
      SUM(CASE WHEN source_text=translation AND flag_reason='stale_retranslate' THEN 1 ELSE 0 END) as stale_flagged_for_retranslate,
      SUM(CASE WHEN source_text!=translation AND audit_stage<2 THEN 1 ELSE 0 END) as translated_not_verified,
      SUM(CASE WHEN audit_stage=2 AND source_text!=translation THEN 1 ELSE 0 END) as verified_ready_for_export
    FROM translations
  `).get();

  const processedFiles = db.prepare('SELECT COUNT(*) as cnt FROM processed_files').get();

  return {
    meta,
    providers,
    flags,
    scores,
    work,
    processed_files: processedFiles ? processedFiles.cnt : 0,
    wal_bytes: getWalSizeBytes(),
  };
}

function reportLive(db) {
  const meta = db.prepare(`
    SELECT COUNT(*) as total,
      SUM(CASE WHEN source_text=translation THEN 1 ELSE 0 END) as stale,
      SUM(CASE WHEN flagged=1 THEN 1 ELSE 0 END) as flagged,
      ROUND(AVG(CAST(quality_score AS FLOAT)),1) as avg_score
    FROM translations
  `).get();

  const providers = db.prepare(`
    SELECT provider, COUNT(*) as cnt,
      ROUND(100.0*COUNT(*)/(SELECT COUNT(*) FROM translations),1) as pct,
      SUM(CASE WHEN audit_stage=2 THEN 1 ELSE 0 END) as verified
    FROM translations GROUP BY provider ORDER BY cnt DESC
  `).all();

  const stages = db.prepare(`
    SELECT audit_stage, COUNT(*) as cnt,
      ROUND(100.0*COUNT(*)/(SELECT COUNT(*) FROM translations),1) as pct
    FROM translations GROUP BY audit_stage ORDER BY audit_stage
  `).all();

  const processedFiles = db.prepare('SELECT COUNT(*) as cnt FROM processed_files').get();

  return {
    meta,
    providers,
    stages,
    processed_files: processedFiles ? processedFiles.cnt : 0,
    wal_bytes: getWalSizeBytes(),
  };
}

function reportProviders(db) {
  return db.prepare(`
    SELECT provider, COUNT(*) as cnt,
      ROUND(100.0*COUNT(*)/(SELECT COUNT(*) FROM translations),1) as pct,
      SUM(CASE WHEN audit_stage=0 THEN 1 ELSE 0 END) as stage0,
      SUM(CASE WHEN audit_stage=1 THEN 1 ELSE 0 END) as stage1,
      SUM(CASE WHEN audit_stage=2 THEN 1 ELSE 0 END) as stage2,
      SUM(CASE WHEN source_text=translation THEN 1 ELSE 0 END) as stale,
      ROUND(100.0*SUM(CASE WHEN source_text=translation THEN 1 ELSE 0 END)/COUNT(*),1) as stale_pct,
      ROUND(AVG(CAST(quality_score AS FLOAT)),1) as avg_score,
      SUM(CASE WHEN flagged=1 THEN 1 ELSE 0 END) as flagged
    FROM translations GROUP BY provider ORDER BY cnt DESC
  `).all();
}

/**
 * @param {'full'|'live'|'providers'} mode
 */
function getDbStats(mode = 'live') {
  const db = openReadonlyDb();
  try {
    switch (mode) {
    case 'full': return reportFull(db);
    case 'providers': return { providers: reportProviders(db), wal_bytes: getWalSizeBytes() };
    case 'live':
    default: return reportLive(db);
    }
  } finally {
    try { db.close(); } catch (_) { /* already closed */ }
  }
}

module.exports = {
  getDbStats,
  reportFull,
  reportLive,
  reportProviders,
  getWalSizeBytes,
};
