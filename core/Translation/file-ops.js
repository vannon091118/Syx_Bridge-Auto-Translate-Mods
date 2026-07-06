// =============================================================================
// MODULE: file-ops.js — File Scanning, Reading, Writing, Skip-Logic
// Extracted from index.js (S-010 Modularisierung)
// =============================================================================
'use strict';

const fs = require('fs');
const fsp = require('fs').promises;
const path = require('path');
const parser = require('./parser');
const { shouldTranslate } = require('./text-core');
const { getHash } = require('./extractor');

/**
 * Factory — receives all dependencies via DI.
 * @param {object} deps - { config, dbGet, dbRun, exporter, plugin }
 * @returns {object} { collectTextFiles, readFileJob, mapLimit, shouldSkipFile, markProcessed, writeTranslatedFile }
 */
function createFileOps(deps) {
  const { config, dbGet, dbRun, exporter, plugin } = deps;

  async function collectTextFiles(dir, baseDir) {
    if (!fs.existsSync(dir)) return [];
    const entries = await fsp.readdir(dir, { withFileTypes: true });
    const results = await Promise.all(entries.map(async (entry) => {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) return collectTextFiles(fullPath, baseDir);
      if (entry.isFile() && entry.name.endsWith('.txt')) {
        return [{ filePath: fullPath, relativePath: path.relative(baseDir, fullPath) }];
      }
      return [];
    }));
    return results.flat();
  }

  async function readFileJob(job) {
    let content;
    try {
      // BUG B FIX: Buffer-Read mit Encoding-Fallback.
      // SoS Mod-Dateien aus dem Steam Workshop sind oft Windows-1252/ISO-8859-1.
      // Node's UTF-8-Decode produziert bei CP1252-Bytes \uFFFD oder Mojibake.
      // Erkennung: \uFFFD (Replacement Character) → latin1-Fallback.
      const buf = await fsp.readFile(job.filePath);
      content = buf.toString('utf-8');
      if (content.includes('\uFFFD')) {
        content = buf.toString('latin1');
      }
    } catch (e) {
      if (e.code === 'ENOENT') {
        console.warn(`[SKIP] Datei zwischen Scan und Read verschwunden: ${job.relativePath}`);
        return null;
      }
      throw e;
    }
    const adapter = job.adapter || null;
    const format = adapter ? adapter.getParserFormat(job.filePath) : undefined;
    const entries = parser.parse(content, { filePath: job.relativePath, format, adapter });
    const filtered = entries.filter(e => shouldTranslate(e.source));
    const replacements = filtered.map(e => ({
      full: e.full || e.fullMatch,
      value: e.source,
      source: e.source,
      type: e.type,
      hash: e.hash,
      relativePath: e.relativePath || job.relativePath,
      index: e.index,
      key: e.key || ''
    }));
    return { ...job, content, replacements };
  }

  async function mapLimit(items, limit, mapper) {
    const results = [];
    for (let i = 0; i < items.length; i += limit) {
      const chunk = items.slice(i, i + limit);
      results.push(...await Promise.all(chunk.map(mapper)));
    }
    return results;
  }

  async function shouldSkipFile(filePath, outPath, options = {}) {
    if (process.argv.includes('--force') || options.mode === 'force') return false;
    if (options.mode === 'polish' || options.forcePolish || config.GRAMMAR_CHECK) return false;
    if (!fs.existsSync(outPath)) return false;
    await fsp.stat(filePath);
    const content = await fsp.readFile(filePath, 'utf-8');
    const currentHash = getHash(content);
    const row = await dbGet('SELECT mtime_ms, hash, processed_at FROM processed_files WHERE source_path = ? AND target_lang = ?', [filePath, config.TARGET_LANG]);
    if (row && row.hash === currentHash) return true;
    return false;
  }

  async function markProcessed(filePath, outPath) {
    const stat = await fsp.stat(filePath);
    const content = await fsp.readFile(filePath, 'utf-8');
    const hash = getHash(content);
    await dbRun(`INSERT INTO processed_files (source_path, target_lang, mtime_ms, hash, output_path, processed_at)
        VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(source_path, target_lang)
        DO UPDATE SET mtime_ms = excluded.mtime_ms, hash = excluded.hash, output_path = excluded.output_path, processed_at = CURRENT_TIMESTAMP`,
    [filePath, config.TARGET_LANG, Math.floor(stat.mtimeMs), hash, outPath]);
  }

  async function writeTranslatedFile(job, modOutputPath, translations, options = {}) {
    const outPath = path.join(modOutputPath, job.relativePath);
    if (await shouldSkipFile(job.filePath, outPath, options)) return { skipped: true };
    console.log(`[ECHO] Schreibe: ${job.relativePath}`);
    // v0.27 Hot-Swap: plugin may be a getter-function (live) OR instance (legacy).
    // Normalize so exporter always receives a live plugin instance.
    const livePlugin = typeof plugin === 'function' ? plugin() : plugin;
    const writeResult = await exporter.writeTranslatedFile(job.filePath, job.content, job.replacements, translations, outPath, livePlugin);
    if (writeResult && writeResult.skipped) {
      console.warn(`[WARN] ${job.relativePath} nicht geschrieben (kritischer Syntax-Fehler).`);
      return { skipped: true, reason: writeResult.reason };
    }
    await markProcessed(job.filePath, outPath);
    return { skipped: false };
  }

  return { collectTextFiles, readFileJob, mapLimit, shouldSkipFile, markProcessed, writeTranslatedFile };
}

module.exports = { createFileOps };
