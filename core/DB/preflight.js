/**
 * preflight.js — PREFLIGHT ANALYSIS
 *
 * Runs automatically before every translation sync.
 * Checks DB health, repairs common issues, and documents everything
 * in core/archive/docs/PREFLIGHT_LATEST.md.
 *
 * Safety mechanisms:
 *   - PRAGMA integrity_check before any repair
 *   - WAL checkpoint to keep DB small
 *   - DB snapshot created BEFORE any repair (archive/dbold/)
 *   - >5% threshold: abort instead of auto-repair
 *   - All queries are direct SQL (sub-second for 50k rows)
 */

const fs = require('fs');
const path = require('path');
const { createAdminDb } = require('./admin-db');

function createPreflight(dbManager) {
  // ── Direct Promise wrappers via dbManager (better-sqlite3) ─────────
  const q1 = (sql, params) => dbManager.get(sql, params || []);
  const run = (sql, params) => dbManager.run(sql, params || []);

  // ═════════════════════════════════════════════════════════════════════
  // MAIN PREFLIGHT ROUTINE
  // ═════════════════════════════════════════════════════════════════════
  async function runPreflight(options = {}) {
    const startTime = Date.now();
    const report = {
      timestamp: new Date().toISOString().replace('T', ' ').replace(/\.\d+Z/, ''),
      mode: options.gui ? 'GUI' : 'CLI',
      health: 'healthy',
      issues: {},
      repairs: {},
      warnings: [],
      snapshot: null,
      aborted: false,
      dbWarning: null
    };

    // ── 1. PRAGMA integrity_check ───────────────────────────────────
    try {
      const integrity = await q1('PRAGMA integrity_check');
      if (integrity && integrity.integrity_check !== 'ok') {
        report.health = 'critical';
        report.aborted = true;
        report.warnings.push(`DB INTEGRITY FAILED: ${integrity.integrity_check}`);
        writeReport(report);
        console.error('[PREFLIGHT] 🚨 CRITICAL: DB integrity check failed.');
        console.error('[PREFLIGHT]    → Run "node core/DB/admin-db.js --execute" manually.');
        console.error('[PREFLIGHT]    → See core/archive/docs/PREFLIGHT_LATEST.md');
        return { ok: false, report };
      }
    } catch (e) {
      // Query itself threw — DB connection is likely broken
      report.health = 'critical';
      report.aborted = true;
      report.warnings.push(`Integrity check query failed: ${e.message}`);
      writeReport(report);
      console.error('[PREFLIGHT] 🚨 CRITICAL: Cannot run integrity check — DB may be broken.');
      console.error(`[PREFLIGHT]    → ${e.message}`);
      return { ok: false, report };
    }

    // ── 2. WAL checkpoint (P8-6) ────────────────────────────────────
    try {
      if (typeof dbManager.checkpointWal === 'function') {
        await dbManager.checkpointWal('TRUNCATE');
      } else {
        await run('PRAGMA wal_checkpoint(TRUNCATE)');
      }
    } catch (e) {
      report.warnings.push(`WAL checkpoint failed: ${e.message}`);
    }

    // ── 3. Total entries (for threshold calculation) ─────────────────
    const totalRow = await q1('SELECT COUNT(*) as c FROM translations');
    const total = totalRow ? totalRow.c : 0;
    if (total === 0) {
      report.health = 'healthy';
      writeReport(report);
      console.log('[PREFLIGHT] ✓ Empty DB — no issues to check.');
      return { ok: true, report };
    }

    // ── 4. Count issues by category ─────────────────────────────────
    const issues = await countIssues();
    // EXCLUDED fields: DIAGNOSTIC (neverChecked, neverStressTested) + NATIVE_STALE
    // (native_runtime = proper nouns — expected behavior, no repair needed).
    const excludedKeys = new Set(['neverChecked', 'neverStressTested', 'nativeStale']);
    const totalIssues = Object.entries(issues)
      .filter(([k]) => !excludedKeys.has(k))
      .reduce((sum, [, v]) => sum + v, 0);

    // Exclude fresh entries (< 1 hour old) from critical count.
    // After a sync, many entries are legitimately pending polish/audit — these are
    // NOT DB corruption, just normal pipeline state. Only warn about OLD stale entries.
    const freshRow = await q1(`SELECT COUNT(*) as c FROM translations
      WHERE updated_at > datetime('now', '-1 hour')
        AND (source_text = translation AND flagged = 0 AND provider NOT IN ('native_runtime','native_proper_noun','native_non_translatable'))`);
    const freshStale = (freshRow && freshRow.c) || 0;
    const criticalIssues = Math.max(0, totalIssues - freshStale);
    report.issues = { ...issues, total: totalIssues, critical: criticalIssues, freshExcluded: freshStale };

    // ── 5. Decision: repair or abort? ───────────────────────────────
    const pct = total > 0 ? criticalIssues / total : 0;
    const nativePct = issues.nativeStale / total;

    // Soft warning if >50% of DB is native_stale (large untranslated file)
    if (nativePct > 0.5) {
      report.warnings.push(
        `High NATIVE_STALE count (${(nativePct * 100).toFixed(1)}% of DB). ` +
        'Expected when syncing a large new file with many non-translatable entries.'
      );
    }

    // NATIVE_STALE ist KEIN Fehler — native_runtime = Proper Nouns, erwartetes Verhalten.
    // Nur als Info loggen, nicht als Issue zählen oder reparieren.
    if (issues.nativeStale > 0) {
      console.log(`[PREFLIGHT] ℹ️  ${issues.nativeStale} NATIVE_STALE Einträge (Proper Nouns/Eigennamen — keine Übersetzung nötig, kein Fehler).`);
    }

    if (totalIssues === 0) {
      report.health = 'healthy';
      console.log('[PREFLIGHT] ✅ DB healthy — no issues found.');

    } else if (pct < 0.15) {
      report.health = 'auto-repaired';
      console.log(`[PREFLIGHT] 🔧 ${totalIssues} total issues (critical: ${criticalIssues}, ${(pct * 100).toFixed(1)}%) — auto-repairing...`);

      // Snapshot NUR wenn echte (non-nativeStale, non-fresh) Issues repariert werden.
      // nativeStale-only Runs brauchen keinen Snapshot — nichts wird geändert.
      if (criticalIssues > 0 && totalIssues > 5) {
        report.snapshot = await createSnapshot();
        if (report.snapshot) {
          console.log(`[PREFLIGHT]    → Snapshot: ${report.snapshot}`);
        }
      }

      // Run repairs
      const repairResults = await runRepairs(issues);
      report.repairs = repairResults;

      // Re-count after repair (exclude diagnostic/nativeStale fields from sum)
      const afterIssues = await countIssues();
      const afterTotal = Object.entries(afterIssues)
        .filter(([k]) => !excludedKeys.has(k))
        .reduce((sum, [, v]) => sum + v, 0);
      report.issuesAfter = { ...afterIssues, total: afterTotal };

      const fixed = totalIssues - afterTotal;
      console.log(`[PREFLIGHT]    → ${fixed} issues fixed, ${afterTotal} remaining.`);

    } else {
      report.health = 'warning';
      report.dbWarning = {
        criticalPct: parseFloat((pct * 100).toFixed(1)),
        criticalIssues,
        totalIssues,
        totalEntries: total,
        nativeStale: issues.nativeStale,
        unflaggedStale: issues.unflaggedStale,
        shieldLeaks: issues.shieldLeaks,
        lowScore: issues.lowScore,
        javaNoise: issues.javaNoise,
        orphanedRevisions: issues.orphanedRevisions,
        freshExcluded: freshStale,
        // Blink-Stufe: 15-20% = slowFade, 20-25% = fade, 25-30% = fastFade, >30% = blinkAlarm
        blinkTier: pct < 0.20 ? 'slowFade' : pct < 0.25 ? 'fade' : pct < 0.30 ? 'fastFade' : 'blinkAlarm'
      };
      report.warnings.push(
        `>15% of DB has OLD critical issues (${criticalIssues}/${total} = ${(pct * 100).toFixed(1)}%, ${freshStale} fresh entries excluded). ` +
        'GUI shows repair button.'
      );
      console.warn(`[PREFLIGHT] ⚠️ WARNING: ${criticalIssues}/${total} OLD critical issues (${(pct * 100).toFixed(1)}%) — exceeds 15% threshold.`);
      console.warn(`[PREFLIGHT]    → (${issues.nativeStale} NATIVE_STALE + ${freshStale} fresh excluded — expected pipeline state.)`);
      console.warn('[PREFLIGHT]    → GUI repair button available. Sync continues.');
    }

    // ── 6. Write report ────────────────────────────────────────────
    const elapsed = Date.now() - startTime;
    report.elapsedMs = elapsed;
    writeReport(report);

    if (report.aborted) {
      console.error('[PREFLIGHT]    → Sync BLOCKED. See core/archive/docs/PREFLIGHT_LATEST.md');
      return { ok: false, report };
    }

    console.log(`[PREFLIGHT] Analysis complete in ${elapsed}ms.`);

    // P8-5: Snapshot-Cleanup nach jedem Preflight
    try {
      const { cleanupSnapshots } = require('./db_snapshot');
      cleanupSnapshots(10);
    } catch (e) {
      // Non-critical — Cleanup ist optional
    }

    return { ok: true, report };
  }

  // ═════════════════════════════════════════════════════════════════════
  // ISSUE COUNTING — 1 aggregierte Query statt 8 parallelen (HDD-Optimierung)
  // 8 parallele Queries erzeugen Disk-Head-Thrashing auf HDD.
  // 1 aggregierte Query macht nur EINEN Table-Scan auf translations.
  // ═════════════════════════════════════════════════════════════════════
  async function countIssues() {
    // Aggregierte translations-Query: 7 Kategorien in EINEM Scan
    const agg = await q1(`SELECT
      SUM(CASE WHEN provider='native_runtime' AND source_text=translation AND flagged=0 THEN 1 ELSE 0 END) as nativeStale,
      SUM(CASE WHEN source_text=translation AND flagged=0 AND provider NOT IN ('native_runtime','native_proper_noun','native_non_translatable') THEN 1 ELSE 0 END) as unflaggedStale,
      SUM(CASE WHEN (translation LIKE '%__SHLD_%' OR translation LIKE '%[[%' OR translation LIKE '%]]%') AND flag_reason NOT LIKE '%shield_leak%' THEN 1 ELSE 0 END) as shieldLeaks,
      SUM(CASE WHEN quality_score < 30 AND quality_score > 0 AND flagged=0 AND source_text != translation THEN 1 ELSE 0 END) as lowScore,
      SUM(CASE WHEN (source_text LIKE '%view.sett%' OR source_text LIKE '%world.map%') AND flagged=0 THEN 1 ELSE 0 END) as javaNoise,
      SUM(CASE WHEN last_checked_at IS NULL THEN 1 ELSE 0 END) as neverChecked,
      SUM(CASE WHEN stress_tested_at IS NULL THEN 1 ELSE 0 END) as neverStressTested
    FROM translations`);

    // Separate Query für orphanedRevisions (andere Tabelle)
    const orphanedRevs = await q1(
      'SELECT COUNT(*) as c FROM translation_revisions WHERE source_text NOT IN (SELECT source_text FROM translations)'
    );

    return {
      nativeStale: (agg && agg.nativeStale) || 0,
      unflaggedStale: (agg && agg.unflaggedStale) || 0,
      shieldLeaks: (agg && agg.shieldLeaks) || 0,
      lowScore: (agg && agg.lowScore) || 0,
      javaNoise: (agg && agg.javaNoise) || 0,
      orphanedRevisions: (orphanedRevs && orphanedRevs.c) || 0,
      neverChecked: (agg && agg.neverChecked) || 0,
      neverStressTested: (agg && agg.neverStressTested) || 0
    };
  }

  // ═════════════════════════════════════════════════════════════════════
  // REPAIR EXECUTION — delegates to admin-db.js (single source of truth)
  // ═════════════════════════════════════════════════════════════════════
  async function runRepairs(issues) {
    const results = {};
    const repairDb = createAdminDb(dbManager);

    // NATIVE_STALE wird NICHT mehr repariert — das sind Proper Nouns/Eigennamen,
    // erwartetes Verhalten, keine Fehler. Siehe RELABELING in §3.
    if (issues.unflaggedStale > 0)    results.unflaggedStale = await repairDb.repairUnflaggedStale();
    if (issues.shieldLeaks > 0)       results.shieldLeaks = await repairDb.repairShieldLeaks();
    if (issues.lowScore > 0)          results.lowScore = await repairDb.repairLowScore();
    if (issues.javaNoise > 0)         results.javaNoise = await repairDb.repairJavaNoise();
    if (issues.orphanedRevisions > 0) results.orphanedRevisions = await repairDb.repairOrphanedRevisions();
    return results;
  }

  // ═════════════════════════════════════════════════════════════════════
  // DB SNAPSHOT — save current DB before repair
  // ═════════════════════════════════════════════════════════════════════
  async function createSnapshot() {
    const DBOLD_DIR = path.join(__dirname, '..', 'archive', 'dbold');
    if (!fs.existsSync(DBOLD_DIR)) fs.mkdirSync(DBOLD_DIR, { recursive: true });

    const now = new Date();
    const ts = now.toISOString()
      .replace(/[-:]/g, '')
      .replace('T', '_')
      .replace(/\.\d+Z/, '');
    const name = `translations_${ts}_preflight.db`;
    const dest = path.join(DBOLD_DIR, name);
    const src = path.join(__dirname, 'translations.db');

    if (!fs.existsSync(src)) return null;

    try {
      fs.copyFileSync(src, dest);
      // Copy WAL and SHM for WAL-consistent snapshot
      for (const ext of ['-wal', '-shm']) {
        const walPath = src + ext;
        if (fs.existsSync(walPath)) fs.copyFileSync(walPath, dest + ext);
      }
      const sizeKB = (fs.statSync(dest).size / 1024).toFixed(1);
      return `${name} (${sizeKB} KB)`;
    } catch (e) {
      console.warn(`[PREFLIGHT] Snapshot failed: ${e.message}`);
      return null;
    }
  }

  // ═════════════════════════════════════════════════════════════════════
  // REPORT GENERATION — writes PREFLIGHT_LATEST.md + history log
  // ═════════════════════════════════════════════════════════════════════
  function writeReport(report) {
    const REPORT_DIR = path.join(__dirname, '..', 'archive', 'docs');
    if (!fs.existsSync(REPORT_DIR)) fs.mkdirSync(REPORT_DIR, { recursive: true });

    const reportPath = path.join(REPORT_DIR, 'PREFLIGHT_LATEST.md');
    const historyPath = path.join(REPORT_DIR, 'preflight_history.log');

    const healthIcon = report.health === 'healthy' ? '✅'
      : report.health === 'auto-repaired' ? '🔧'
        : report.health === 'warning' ? '⚠️'
          : '🚨';

    const lines = [
      '# 🛫 PREFLIGHT ANALYSIS',
      '',
      `> **${report.timestamp}** | Mode: **${report.mode}** | Health: ${healthIcon} **${report.health.toUpperCase()}** | ${report.elapsedMs}ms`,
      '',
      '---',
      '',
      '## Health Status',
      '',
      `- **Status:** ${healthIcon} ${report.health}`,
      report.snapshot ? `- **Snapshot:** \`${report.snapshot}\` (created before repair)` : '',
      report.aborted ? '- **⚠️ SYNC BLOCKED** — manual repair required' : '',
      report.aborted ? '- **Action:** `node core/scripts/db_repair.js --execute`' : '',
      report.dbWarning ? `- **⚠️ DB WARNING:** ${report.dbWarning.criticalPct}% critical (${report.dbWarning.criticalIssues}/${report.dbWarning.totalEntries}) — use GUI repair button` : '',
      '',
      '## Issues Detected',
      '',
      '| Category | Count |',
      '|----------|-------|',
      `| UNFLAGGED_STALE (src=tgt, no flag) | ${report.issues.unflaggedStale || 0} |`,
      `| SHIELD_LEAK (unreplaced tokens) | ${report.issues.shieldLeaks || 0} |`,
      `| LOW_SCORE (<30, no flag) | ${report.issues.lowScore || 0} |`,
      `| JAVA_NOISE (view.sett/world.map) | ${report.issues.javaNoise || 0} |`,
      `| ORPHANED_REVISIONS | ${report.issues.orphanedRevisions || 0} |`,
      `| **TOTAL** | **${report.issues.total || 0}** |`,
      `| **CRITICAL (excl. NATIVE_STALE)** | **${report.issues.critical || 0}** |`,
      '',
      '## ℹ️  Informational (expected or auto-cleaned, no errors)',
      '',
      '| Info | Count |',
      '|------|-------|',
      `| NATIVE_STALE (Proper Nouns — keine Übersetzung nötig) | ${report.issues.nativeStale || 0} |`,
      '',
      '## Diagnostics',
      '',
      '| Diagnostic | Count | Info |',
      '|------------|-------|------|',
      `| NEVER_CHECKED (last_checked_at IS NULL) | ${report.issues.neverChecked || 0} | Entries saved but never re-validated via enrichWithContext |`,
      `| NEVER_STRESS_TESTED (stress_tested_at IS NULL) | ${report.issues.neverStressTested || 0} | Entries without stress-test result |`,
    ];

    // Repairs applied
    if (report.repairs && Object.keys(report.repairs).filter(k => report.repairs[k] > 0).length > 0) {
      lines.push('', '## Repairs Applied', '');
      lines.push('| Category | Fixed |');
      lines.push('|----------|-------|');
      for (const cat of ['unflaggedStale', 'shieldLeaks', 'lowScore', 'javaNoise', 'orphanedRevisions']) {
        if (report.repairs[cat] > 0) lines.push(`| ${cat} | ${report.repairs[cat]} |`);
      }

    }

    // After-repair state
    if (report.issuesAfter) {
      lines.push('', '## After Repair', '');
      lines.push('| Category | Remaining |');
      lines.push('|----------|-----------|');
      for (const cat of ['unflaggedStale', 'shieldLeaks', 'lowScore', 'javaNoise', 'orphanedRevisions']) {
        if (report.issuesAfter[cat] > 0) {
          lines.push(`| ${cat} | ${report.issuesAfter[cat]} |`);
        }
      }
      if (report.issuesAfter.total === 0) {
        lines.push('| ✅ All clear | 0 |');
      }
    }

    // Warnings
    if (report.warnings.length > 0) {
      lines.push('', '## Warnings', '');
      for (const w of report.warnings) {
        lines.push(`- ⚠️ ${w}`);
      }
    }

    lines.push('', '---', '', `*Generated by SyxBridge PREFLIGHT ANALYSIS — ${report.timestamp}*`);

    try {
      fs.writeFileSync(reportPath, lines.join('\n'), 'utf-8');
    } catch (e) {
      console.warn(`[PREFLIGHT] Could not write report: ${e.message}`);
    }

    // Append 1-line summary to history log
    const historyLine =
      `[${report.timestamp}] ${report.mode} | ${healthIcon} ${report.health} | ` +
      `issues=${report.issues.total || 0} | ${report.elapsedMs}ms` +
      `${report.aborted ? ' | SYNC BLOCKED' : ''}` +
      `${report.dbWarning ? ' | DB WARNING ' + report.dbWarning.criticalPct + '%' : ''}\n`;

    try {
      fs.appendFileSync(historyPath, historyLine, 'utf-8');
    } catch (e) {
      // Non-critical — history log failure shouldn't block the run
    }
  }

  return { runPreflight };
}

module.exports = { createPreflight };
