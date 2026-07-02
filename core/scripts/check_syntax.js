const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

/**
 * checkSyntax(dir) — Syntax-Check aller JS-Dateien in einem Verzeichnis.
 * BU-030: Aus CLI-Body in wiederverwendbare Funktion extrahiert.
 * @param {string} coreDir — Pfad zum core/-Verzeichnis
 * @returns {{ pass: boolean, fileCount: number, failures: number, failedFiles: string[] }}
 */
function checkSyntax(coreDir) {
  function getFiles(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(file => {
      file = path.join(dir, file);
      const stat = fs.statSync(file);
      if (stat && stat.isDirectory()) {
        if (!file.includes('node_modules') && !file.includes('release') && !file.includes('.DB backups') && !file.includes('backups') && path.basename(file) !== 'tests') {
          results = results.concat(getFiles(file));
        }
      } else if (file.endsWith('.js') || file.endsWith('.mjs')) {
        results.push(file);
      }
    });
    return results;
  }

  const domainDirs = ['DB', 'Translation', 'GUI', 'commit-layer'];
  const domainFiles = domainDirs.flatMap(d => {
    const p = path.join(coreDir, d);
    return fs.existsSync(p) ? getFiles(p) : [];
  });
  const files = [path.join(coreDir, 'index.js'), ...domainFiles, ...getFiles(path.join(coreDir, 'scripts'))];

  const failedFiles = [];
  files.forEach(file => {
    try {
      execSync(`node --check "${file}"`, { stdio: 'ignore' });
    } catch (e) {
      failedFiles.push(file);
    }
  });

  return {
    pass: failedFiles.length === 0,
    fileCount: files.length,
    failures: failedFiles.length,
    failedFiles
  };
}

/**
 * checkGuiDomContract(coreDir) — Static HTML/JS DOM contract smoke (GUI Phase 0.5).
 * Parses index.html + state.js without a browser.
 * @param {string} coreDir — Pfad zum core/-Verzeichnis
 * @returns {{ pass: boolean, failures: string[] }}
 */
function checkGuiDomContract(coreDir) {
  const htmlPath = path.join(coreDir, 'GUI', 'public', 'index.html');
  const statePath = path.join(coreDir, 'GUI', 'public', 'modules', 'state.js');
  const failures = [];

  if (!fs.existsSync(htmlPath)) {
    return { pass: false, failures: ['Missing GUI/public/index.html'] };
  }
  if (!fs.existsSync(statePath)) {
    return { pass: false, failures: ['Missing GUI/public/modules/state.js'] };
  }

  const html = fs.readFileSync(htmlPath, 'utf8');
  const stateJs = fs.readFileSync(statePath, 'utf8');

  const requiredIds = [
    'btn-sync', 'bridge-status-badge', 'provider-stats-container',
    'stage-scan', 'stage-trans', 'stage-polish', 'stage-export',
    'conn-1', 'conn-2', 'conn-3', 'runtime-score-floating',
    'db-repair-btn', 'mode-warning', 'ui-phase', 'ui-sub-phase'
  ];

  requiredIds.forEach(function(id) {
    const regex = new RegExp('id=["\']' + id + '["\']', 'g');
    const matches = html.match(regex) || [];
    if (matches.length === 0) failures.push('Missing required ID: #' + id);
    if (matches.length > 1) failures.push('Duplicate ID: #' + id + ' (' + matches.length + 'x)');
  });

  if (!stateJs.includes('getElementById(\'btn-sync\')')) {
    failures.push('state.js tickDomCache.runBtn must reference \'btn-sync\'');
  }
  if (stateJs.includes('getElementById(\'main-run-btn\')')) {
    failures.push('state.js still references obsolete \'main-run-btn\'');
  }
  if (!html.includes('--warning:')) {
    failures.push('index.html :root missing --warning CSS token');
  }

  return { pass: failures.length === 0, failures };
}

// ── CLI (BU-030: require.main guard) ──────────────────────────────────
if (require.main === module) {
  const coreDir = process.cwd();
  const result = checkSyntax(coreDir);
  const domResult = checkGuiDomContract(coreDir);

  console.log(`🔍 Checking syntax for ${result.fileCount} files...`);
  if (!result.pass) {
    result.failedFiles.forEach(f => console.error(`❌ Syntax error in ${f}`));
    process.exit(1);
  }
  console.log('✅ All files passed syntax check.');

  console.log('🔍 Checking GUI DOM contract...');
  if (!domResult.pass) {
    domResult.failures.forEach(f => console.error(`❌ DOM contract: ${f}`));
    process.exit(1);
  }
  console.log('✅ GUI DOM contract passed.');
  process.exit(0);
}

module.exports = { checkSyntax, checkGuiDomContract };
