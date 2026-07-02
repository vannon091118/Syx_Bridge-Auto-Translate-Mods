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
      execSync(`node --check "${file}"`, { stdio: 'ignore', ...(process.platform === 'win32' ? { windowsHide: true, creationFlags: 0x08000000 } : {}) });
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

/**
 * checkGuiUXContract(coreDir) — Extended UX/UI falsification checks (Phase 2+4).
 * Verifies animation wiring, persist pattern, localStorage keys, terminal override.
 * @param {string} coreDir
 * @returns {{ pass: boolean, failures: string[] }}
 */
function checkGuiUXContract(coreDir) {
  const htmlPath = path.join(coreDir, 'GUI', 'public', 'index.html');
  const uiCorePath = path.join(coreDir, 'GUI', 'public', 'modules', 'ui-core.js');
  const failures = [];

  if (!fs.existsSync(htmlPath)) {
    return { pass: false, failures: ['Missing GUI/public/index.html'] };
  }
  if (!fs.existsSync(uiCorePath)) {
    return { pass: false, failures: ['Missing GUI/public/modules/ui-core.js'] };
  }

  const html = fs.readFileSync(htmlPath, 'utf8');
  const uiCore = fs.readFileSync(uiCorePath, 'utf8');

  // Animation matrix: each animation must exist in CSS and be referenced from JS/HTML
  const animationChecks = [
    { key: 'move-stripe', css: html.includes('@keyframes move-stripe'), dom: html.includes('animation: move-stripe') || html.includes('animation:move-stripe') },
    { key: 'pulse-pipe', css: html.includes('@keyframes pulse-pipe'), dom: html.includes('pulse-pipe') },
    { key: 'blink-danger-badge', css: html.includes('@keyframes blink-danger-badge'), dom: html.includes('blink-danger') },
    { key: 'repair-pulse-slow', css: html.includes('@keyframes repair-pulse-slow'), dom: html.includes('repair-pulse-slow') },
    { key: 'slide-in', css: html.includes('@keyframes slide-in'), dom: html.includes('slide-in') },
    { key: 'pulse-dot', css: html.includes('@keyframes pulse-dot'), dom: html.includes('pulse-dot') },
    { key: 'dash-run', css: html.includes('@keyframes dash-run'), dom: html.includes('dash-run') }
  ];

  animationChecks.forEach(function(check) {
    if (!check.css) failures.push('Missing CSS keyframes: ' + check.key);
    if (!check.dom) failures.push('Animation not wired in DOM: ' + check.key);
  });

  // Phase 2: persist state pattern in ui-core.js
  if (!uiCore.includes('_badgePersistState')) {
    failures.push('ui-core.js missing _badgePersistState persist pattern');
  }
  if (!uiCore.includes('setBackgroundState')) {
    failures.push('ui-core.js missing setBackgroundState');
  }
  if (!uiCore.includes('updatePipeline')) {
    failures.push('ui-core.js missing updatePipeline');
  }

  // Phase 4: localStorage keys in index.html/app.js
  const localStorageKeys = [
    'syxbridge-active-tab',
    'syxbridge-insight-open',
    'syxbridge-version-seen-v0.25.0-alpha'
  ];
  localStorageKeys.forEach(function(key) {
    if (!html.includes(key) && !fs.readFileSync(path.join(coreDir, 'GUI', 'public', 'app.js'), 'utf8').includes(key)) {
      failures.push('Missing localStorage key usage: ' + key);
    }
  });

  // Phase 4: terminal override via body.state-running
  if (!html.includes('body.state-running')) {
    failures.push('Missing terminal override CSS: body.state-running');
  }

  // Phase 2: neon throttle pattern
  if (!uiCore.includes('_lastNeonOpacity') || !uiCore.includes('_lastNeonRunning')) {
    failures.push('ui-core.js missing neon throttle pattern');
  }

  return { pass: failures.length === 0, failures };
}

// ── CLI (BU-030: require.main guard) ──────────────────────────────────
if (require.main === module) {
  const coreDir = path.join(__dirname, '..');
  const result = checkSyntax(coreDir);
  const domResult = checkGuiDomContract(coreDir);
  const uxResult = checkGuiUXContract(coreDir);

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

  console.log('🔍 Checking GUI UX contract...');
  if (!uxResult.pass) {
    uxResult.failures.forEach(f => console.error(`❌ UX contract: ${f}`));
    process.exit(1);
  }
  console.log('✅ GUI UX contract passed.');
  process.exit(0);
}

module.exports = { checkSyntax, checkGuiDomContract };
