#!/usr/bin/env node
/**
 * diagnose_db_mods.js — Empty-DB Diagnostic for SyxBridge
 *
 * Zweck: Wenn der User auf SYNC klickt und "nichts passiert", ist die häufigste
 * Ursache: 0 Mods im MOD_PATH oder _Info.txt fehlt pro Mod-Ordner. Dieses Script
 * listet alle relevanten Pfade auf, prüft _Info.txt-Präsenz, und gibt einen
 * klaren Next-Step-Hinweis wenn nichts gefunden wurde.
 *
 * Usage:   node core/scripts/diagnose_db_mods.js
 *          node core/scripts/diagnose_db_mods.js --show-info
 *
 * Exit-Codes:
 *   0 = OK + ≥1 Mod registrierbar in MOD_PATH
 *   1 = 0 Mods gefunden oder _Info.txt fehlt überall (HYGIENE/FIX nötig)
 *   2 = kritischer Fehler (.envf fehlt unparsbar, oder Pfade nicht lesbar)
 */

const fs = require('fs');
const path = require('path');

// ─── Konsole-Helper (ANSI + Windows-Fallback) ───────────────────────
const COLORS = {
  reset:  '\x1b[0m',
  bold:   '\x1b[1m',
  dim:    '\x1b[2m',
  red:    '\x1b[31m',
  green:  '\x1b[32m',
  yellow: '\x1b[33m',
  cyan:   '\x1b[36m',
  blue:   '\x1b[34m',
  magenta:'\x1b[35m',
};
const ANSI = process.stdout.isTTY && process.platform !== 'win32'
  || process.env.FORCE_COLOR === '1';
const c = (color, text) => ANSI ? `${COLORS[color]}${text}${COLORS.reset}` : text;
const icon = {
  ok:    c('green', '✓'),
  fail:  c('red',   '✗'),
  warn:  c('yellow','⚠'),
  info:  c('cyan',  'ℹ'),
  bold:  c('bold',  '●'),
  arrow: c('cyan',  '→'),
};

// ─── Pfade ─────────────────────────────────────────────────────────
const SCRIPT_DIR = __dirname;
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, '..', '..');
const ENVF_PATH = path.join(SCRIPT_DIR, '..', '.envf');
const DB_PATH = path.join(SCRIPT_DIR, '..', 'DB', 'translations.db');

// ─── 1. .envf-Parser (manuell, kein dotenv noetig) ─────────────────
function loadEnvf(envfPath) {
  if (!fs.existsSync(envfPath)) return null;
  try {
    // BOM-Strip: Windows-Editoren speichern haeufig UTF-8-BOM. Ohne Strip
    // matcht die erste KEY-RegEx nicht (\uFEFFNAME=...) und das erste Setting
    // geht stillschweigend verloren.
    let content = fs.readFileSync(envfPath, 'utf8');
    if (content.charCodeAt(0) === 0xFEFF) content = content.slice(1);
    const result = {};
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#') || line.startsWith(';')) continue;
      const m = line.match(/^([A-Z0-9_]+)\s*=\s*("([^"]*)"|'([^']*)'|(.*))$/);
      if (!m) continue;
      const key = m[1];
      const val = m[3] ?? m[4] ?? m[5] ?? '';
      result[key] = val.trim();
    }
    return result;
  } catch (e) {
    return null;
  }
}

// ─── 1b. Path-Accessibility-Check ─────────────────────────────────
// existsSync liefert false sowohl fuer ENOENT (nicht da) als auch fuer
// EACCES (Permissions blockiert). Wir differenzieren das weil dem User
// sonst ein falscher Hint gegeben wird ("Pfad existiert nicht" statt
// "Permissions prüfen").
function checkPathReadable(dirPath) {
  if (fs.existsSync(dirPath)) {
    try {
      fs.accessSync(dirPath, fs.constants.R_OK);
      return { exists: true, readable: true };
    } catch (e) {
      return { exists: true, readable: false, errorCode: e.code };
    }
  }
  return { exists: false, readable: false };
}

// ─── 2. Mod-Path-Check ─────────────────────────────────────────────
// SongsOfSyxPlugin.scanMod: liest _Info.txt, akzeptiert V\d+ sub-dirs oder 'root'.
// Wir simulieren das Verhalten um PRE-CHECK zu machen ob ein Ordner "scan-fähig" ist.
function checkModDir(dirPath) {
  const access = checkPathReadable(dirPath);
  if (!access.readable) {
    return { exists: access.exists, readable: false, errorCode: access.errorCode, mods: [], backupSkipped: [] };
  }
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    const mods = [];
    const backupSkipped = [];
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      if (e.name.startsWith('.backup_')) {
        backupSkipped.push(e.name);
        continue;
      }
      const subPath = path.join(dirPath, e.name);
      const infoPath = path.join(subPath, '_Info.txt');
      const hasInfo = fs.existsSync(infoPath);
      // Detect versions: V\d+ subdirs
      let versions = ['root'];
      try {
        const sub = fs.readdirSync(subPath, { withFileTypes: true });
        const vs = sub.filter(x => x.isDirectory() && /^V\d+$/i.test(x.name)).map(x => x.name);
        if (vs.length > 0) versions = vs;
      } catch (_) { /* ignore */ }
      let modName = e.name;
      let modVersion = '';
      let modAuthor = '';
      if (hasInfo) {
        try {
          const infoContent = fs.readFileSync(infoPath, 'utf8');
          const nameM = infoContent.match(/^\s*NAME:\s*"?([^",\n]+)"?/im);
          if (nameM) modName = nameM[1].trim();
          const verM = infoContent.match(/^\s*VERSION:\s*"?([^",\n]+)"?/im);
          if (verM) modVersion = verM[1].trim();
          const authM = infoContent.match(/^\s*AUTHOR:\s*"?([^",\n]+)"?/im);
          if (authM) modAuthor = authM[1].trim();
        } catch (_) { /* ignore */ }
      }
      mods.push({
        folder: e.name,
        path: subPath,
        hasInfo,
        versions,
        name: modName,
        version: modVersion,
        author: modAuthor,
      });
    }
    return { exists: true, readable: true, entries: entries.map(e => e.name), mods, backupSkipped };
  } catch (e) {
    return { exists: true, readable: true, error: e.message, mods: [] };
  }
}

// ─── 3. DB-Existenz-Check (read-only-safe, kein fork-lock risk) ────
// SQLite header kann 'SQLite format 3' sein waehrend DB durch WAL-Inkonsistenz
// oder partial-write korrupt ist. Wir checken darum: (a) Header-Bytes,
// (b) WAL/SHM-Präsenz, (c) DB-mtime vs WAL-mtime (DB muss neuer als WAL sein).
function checkDatabase(dbPath) {
  const result = {
    exists: false, sizeBytes: 0, sqliteMagicOk: false,
    wal: { exists: false, stale: false }, shm: { exists: false },
  };
  const access = checkPathReadable(dbPath);
  if (!access.exists) {
    return { ...result, hint: 'DB noch nicht initialisiert (normal bei Erstinstallation)' };
  }
  if (!access.readable) {
    return { ...result, exists: true, error: `nicht lesbar: ${access.errorCode}` };
  }
  result.exists = true;
  result.sizeBytes = fs.statSync(dbPath).size;
  // (a) Header-Magic-Check: erste 16 Bytes === 'SQLite format 3'
  try {
    const fd = fs.openSync(dbPath, 'r');
    const buf = Buffer.alloc(16);
    fs.readSync(fd, buf, 0, 16, 0);
    fs.closeSync(fd);
    result.sqliteMagicOk = buf.toString('utf8', 0, 15) === 'SQLite format 3';
  } catch (e) {
    result.sqliteMagicOk = false;
    result.error = e.message;
  }
  // (b) WAL/SHM Präsenz + (c) mtime-Vergleich: WAL stale wenn aelter als DB → corruption
  const walPath = dbPath + '-wal';
  const shmPath = dbPath + '-shm';
  if (fs.existsSync(walPath)) {
    result.wal.exists = true;
    const dbMtime = fs.statSync(dbPath).mtimeMs;
    const walMtime = fs.statSync(walPath).mtimeMs;
    result.wal.stale = dbMtime > walMtime + 1000; // 1s toleranz
  }
  result.shm.exists = fs.existsSync(shmPath);
  return result;
}

// ─── 4. Mods-Listing-Render ────────────────────────────────────────
function renderModsTable(modCheck, maxRows = 20) {
  if (modCheck.exists === false) return [];
  if (modCheck.readable === false) {
    return [{ kind: 'error', text: `Pfad nicht lesbar: ${modCheck.errorCode || 'permission denied'} — chmod/chown pruefen` }];
  }
  if (modCheck.error) {
    return [{ kind: 'error', text: `Fehler beim Lesen: ${modCheck.error}` }];
  }
  const lines = [];
  const shown = modCheck.mods.slice(0, maxRows);
  for (const m of shown) {
    const status = m.hasInfo
      ? icon.ok + ' ' + c('green', 'scan-faehig')
      : icon.warn + ' ' + c('yellow', '_Info.txt fehlt — wird NICHT gescannt!');
    const versionTxt = m.version ? ` v${m.version}` : '';
    const authorTxt = m.author ? ` · ${c('dim', m.author)}` : '';
    const versionsTxt = m.versions.length > 1 ? ` [${m.versions.join(', ')}]` : '';
    // Sanity-Warning: NAME-Feld fehlt oder entspricht dem Ordnernamen.
    // applyPatchModifications (SongsOfSyxPlugin) nutzt NAME zwingend als Sprach-Tag.
    const nameMissing = m.hasInfo && (!m.name || m.name === m.folder);
    const nameWarn = nameMissing ? ' ' + icon.warn + c('yellow', ' [NAME fehlt]') : '';
    // Sanity-Warning: kein V\d+ Subdir. runtime-ops erwartet V70/V71-Struktur.
    const noVerWarn = (m.versions.length === 1 && m.versions[0] === 'root')
      ? ' ' + icon.warn + c('yellow', ' [kein V70/V71-Subdir]') : '';
    const name = m.name !== m.folder ? `${m.folder}  ${c('dim', '→')}  ${m.name}` : m.folder;
    lines.push({ kind: 'mod', text: `  ${name}${versionTxt}${versionsTxt}${authorTxt}${nameWarn}${noVerWarn}` });
    lines.push({ kind: 'status', text: `    ${status}` });
  }
  if (modCheck.mods.length > maxRows) {
    lines.push({ kind: 'info', text: `  ${c('dim', `... und ${modCheck.mods.length - maxRows} weitere (mit --show-all vollstaendig anzeigen)`)}` });
  }
  return lines;
}

// ─── MAIN ──────────────────────────────────────────────────────────
function diagnose() {
  console.log('');
  console.log(c('bold', '═══════════════════════════════════════════════════════════'));
  console.log(c('bold', '  SyxBridge DB-Diagnose — Empty-DB Detection'));
  console.log(c('bold', '═══════════════════════════════════════════════════════════'));
  console.log(`  ${c('dim', 'Stand:')} ${new Date().toISOString()}`);
  console.log(`  ${c('dim', 'Project Root:')} ${PROJECT_ROOT}`);
  console.log('');

  const findings = [];
  let exitCode = 0;

  // ────────────────── 1. .envf ─────────────────────────────────────
  console.log(c('bold', '[1/4] .envf-Konfiguration'));
  const env = loadEnvf(ENVF_PATH);
  if (!env) {
    console.log(`  ${icon.fail} ${c('red', '.envf fehlt oder ist nicht parsebar')}`);
    console.log(`         Pfad erwartet: ${c('dim', ENVF_PATH)}`);
    findings.push({
      level: 'CRITICAL',
      msg: '.envf fehlt',
      nextStep: `Erstelle ${path.relative(PROJECT_ROOT, ENVF_PATH)} mit mindestens MOD_PATH=<Pfad-zur-Mods-Sammlung>.`,
    });
    console.log('');
    printFindings(findings);
    process.exit(2);
  }
  console.log(`  ${icon.ok} .envf geladen (${Object.keys(env).length} Keys)`);
  // Wichtige Keys hervorheben
  const interestingKeys = ['MOD_PATH', 'MOD_SOURCE', 'OUTPUT_PATH', 'GAME', 'SYXBRIDGE_GAME'];
  const haveInteresting = interestingKeys.filter(k => env[k]);
  if (haveInteresting.length > 0) {
    for (const k of haveInteresting) {
      console.log(`     ${c('dim', k + '=')} ${env[k]}`);
    }
  }
  console.log('');

  // MOD_PATH-Varianten akzeptieren (Legacy + aktuell)
  const modPath = env.MOD_PATH || env.MOD_SOURCE || env.MOD_ROOT;
  const outputPath = env.OUTPUT_PATH;
  const game = env.GAME || env.SYXBRIDGE_GAME || 'songs_of_syx';

  // ────────────────── 2. MOD_PATH (Source) ──────────────────────────
  console.log(c('bold', `[2/4] MOD_PATH — Source (Spiel: ${c('cyan', game)})`));
  if (!modPath) {
    console.log(`  ${icon.fail} ${c('red', 'Kein MOD_PATH / MOD_SOURCE / MOD_ROOT in .envf gesetzt')}`);
    findings.push({
      level: 'CRITICAL',
      msg: 'MOD_PATH fehlt',
      nextStep: `Fuege MOD_PATH="<Pfad>" in ${path.relative(PROJECT_ROOT, ENVF_PATH)} hinzu. Beispiel: MOD_PATH="C:\\\\Steam\\\\steamapps\\\\workshop\\\\content\\\\1162750" fuer Songs of Syx.`,
    });
  } else {
    const access = checkPathReadable(modPath);
    if (!access.exists) {
      console.log(`  ${icon.fail} ${c('red', 'Pfad existiert nicht:')} ${c('dim', modPath)}`);
      findings.push({
        level: 'ERROR',
        msg: 'MOD_PATH zeigt auf nicht-existenten Pfad',
        nextStep: 'Pruefe: (a) Ist Songs-of-Syx ueber Steam installiert? (b) Pfad korrekt geschrieben? (c) Teste lokal mit MOD_PATH="./test_mods" und erstelle ein Test-Mod mit _Info.txt.',
      });
    } else if (!access.readable) {
      console.log(`  ${icon.fail} ${c('red', `Pfad nicht lesbar (${access.errorCode}):`)} ${c('dim', modPath)}`);
      findings.push({
        level: 'ERROR',
        msg: `MOD_PATH nicht lesbar (${access.errorCode})`,
        nextStep: 'Permissions pruefen — chmod/chown erforderlich. Auf Windows: Rechtsklick → Eigenschaften → Sicherheit.',
      });
    } else {
      console.log(`  ${icon.ok} Pfad existiert und lesbar: ${c('dim', modPath)}`);
      const modCheck = checkModDir(modPath);
      const scanReady = modCheck.mods.filter(m => m.hasInfo);
      const noInfo = modCheck.mods.filter(m => !m.hasInfo);
      console.log(`     ${icon.bold} Mod-Ordner insgesamt:  ${modCheck.mods.length}`);
      console.log(`     ${icon.ok}  scan-faehig (mit _Info.txt): ${c('green', scanReady.length)}`);
      if (noInfo.length > 0) {
        console.log(`     ${icon.warn} ohne _Info.txt ( ${c('yellow', noInfo.length)} ):`);
        for (const m of noInfo.slice(0, 5)) {
          console.log(`         ${c('dim', '•')} ${m.folder}`);
        }
        if (noInfo.length > 5) {
          console.log(`         ${c('dim', `... und ${noInfo.length - 5} weitere`)}`);
        }
        findings.push({
          level: 'WARN',
          msg: `${noInfo.length} Mod-Ordner ohne _Info.txt`,
          nextStep: 'SYNC ueberspringt Ordner ohne _Info.txt. Steam Workshop Mods sollten die Datei automatisch enthalten — manuelle Mods brauchen sie selbst.',
        });
      }
      if (modCheck.backupSkipped && modCheck.backupSkipped.length > 0) {
        console.log(`     ${c('dim', 'Backup-Verzeichnisse ignoriert:')} ${modCheck.backupSkipped.length} (.backup_*)`);
      }
      const showAllFlag = process.argv.includes('--show-all');
      const showInfoFlag = process.argv.includes('--show-info');
      if (showInfoFlag || showAllFlag || scanReady.length <= 10) {
        console.log('');
        console.log(`  ${c('dim', 'Mod-Details:')}`);
        const rows = renderModsTable(modCheck, showAllFlag ? 1000 : 20);
        for (const r of rows) console.log(r.text);
      }
      if (scanReady.length === 0) {
        findings.push({
          level: 'ERROR',
          msg: '0 scan-faehige Mods in MOD_PATH',
          nextStep: 'Mindestens 1 Mod mit gueltiger _Info.txt im Source-Pfad platzieren. Steam-Workshop-Download starten oder ein Test-Mod manuell erstellen.',
        });
        exitCode = 1;
      }
    }
  }
  console.log('');

  // ────────────────── 3. OUTPUT_PATH (optional aber hilfreich) ──────
  console.log(c('bold', '[3/4] OUTPUT_PATH — Translations-Output'));
  if (!outputPath) {
    console.log(`  ${icon.info} ${c('dim', 'Nicht konfiguriert (optional — SyxBridge leitet AppData-Default ab)')}`);
  } else if (!fs.existsSync(outputPath)) {
    console.log(`  ${icon.warn} Pfad existiert nicht: ${c('dim', outputPath)}`);
    console.log(`         ${c('dim', '(wird bei SYNC automatisch erstellt wenn Patch-Mode aktiv)')}`);
  } else {
    const out = checkModDir(outputPath);
    console.log(`  ${icon.ok} Pfad existiert: ${c('dim', outputPath)}`);
    console.log(`     ${c('dim', `${out.mods.length} Unterverzeichnisse (alte BridgeCores / Patch-Mods)`)}`);
  }
  console.log('');

  // ────────────────── 4. DB ─────────────────────────────────────────
  console.log(c('bold', '[4/4] Datenbank (translations.db)'));
  const dbCheck = checkDatabase(DB_PATH);
  if (!dbCheck.exists) {
    console.log(`  ${icon.info} DB noch nicht erstellt: ${c('dim', DB_PATH)}`);
    console.log(`         ${c('dim', '(normal bei Erstinstallation — wird beim ersten SYNC angelegt)')}`);
  } else {
    const sizeStr = dbCheck.sizeBytes > 1024 * 1024
      ? `${(dbCheck.sizeBytes / (1024*1024)).toFixed(2)} MB`
      : `${(dbCheck.sizeBytes / 1024).toFixed(1)} KB`;
    if (dbCheck.sqliteMagicOk) {
      console.log(`  ${icon.ok} DB gefunden: ${c('dim', `${sizeStr}, header OK`)}`);
    } else {
      console.log(`  ${icon.fail} DB-Datei hat kein gueltiges SQLite-Format: ${c('dim', DB_PATH)}`);
      findings.push({
        level: 'CRITICAL',
        msg: 'translations.db korrupt oder ungueltig',
        nextStep: `Sichern und neu initialisieren: mv "${DB_PATH}" "${DB_PATH}.broken.bak" && node core/scripts/start_ollama.js nicht noetig — DB wird beim naechsten SYNC neu angelegt.`,
      });
      exitCode = 2;
    }
  }
  console.log('');

  // ────────────────── Summary + Findings ────────────────────────────
  console.log(c('bold', '═══════════════════════════════════════════════════════════'));
  console.log(c('bold', '  SUMMARY'));
  console.log(c('bold', '═══════════════════════════════════════════════════════════'));
  if (findings.length === 0) {
    console.log(`  ${icon.ok} ${c('green', 'Alles OK — SYNC sollte funktionieren.')}`);
  } else {
    printFindings(findings);
    if (exitCode === 0) exitCode = 1; // Findings vorhanden → mindestens exit 1
  }
  console.log('');

  // ────────────────── Naechster Schritt ─────────────────────────────
  console.log(c('bold', '  NAECHSTER SCHRITT:'));
  const critical = findings.filter(f => f.level === 'CRITICAL');
  const errors = findings.filter(f => f.level === 'ERROR');
  if (critical.length > 0) {
    console.log(`  ${icon.fail} ${c('red', 'Critical Issue erkannt —')} folge oben gelistete Schritte.`);
    console.log(`         Nach jedem Fix: ${c('cyan', 'node core/scripts/diagnose_db_mods.js')} erneut ausfuehren.`);
  } else if (errors.length > 0 || exitCode === 1) {
    console.log(`  ${icon.arrow} Starte SYNC: ${c('cyan', 'node start.js --cli sync')}`);
    console.log('         Oder GUI: Header-SYNC-Button druecken.');
    console.log(`         Logs: ${c('dim', 'tail -200 logs/server_log.txt')} nach SYNC-Klick fuer Diagnose.`);
  } else {
    console.log(`  ${icon.arrow} Alles bereit. Starte SYNC ueber GUI oder CLI.`);
  }
  console.log('');

  return exitCode;
}

function printFindings(findings) {
  // Sort: CRITICAL > ERROR > WARN
  const order = { CRITICAL: 0, ERROR: 1, WARN: 2 };
  findings.sort((a, b) => order[a.level] - order[b.level]);
  for (const f of findings) {
    const color = f.level === 'CRITICAL' ? 'red' : f.level === 'ERROR' ? 'red' : 'yellow';
    const iconStr = f.level === 'CRITICAL' ? icon.fail : f.level === 'ERROR' ? icon.fail : icon.warn;
    console.log(`  ${iconStr} ${c(color, f.level + ':')} ${f.msg}`);
    console.log(`         ${icon.arrow} ${c('cyan', f.nextStep)}`);
  }
}

process.exit(diagnose());
