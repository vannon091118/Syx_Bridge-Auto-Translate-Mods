const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

/**
 * checkSyntax(dir) — Syntax-Check aller JS-Dateien in einem Verzeichnis.
 * BU-030: Aus CLI-Body in wiederverwendbare Funktion extrahiert.
 * @param {string} coreDir — Pfad zum core/-Verzeichnis
 * @returns {{ pass: boolean, fileCount: number, failures: number, failedFiles: string[] }}
 *
 * WICHTIG: scannedDirs hier MUSS mit check_ssot_consistency.js scannedDirs übereinstimmen.
 * Aktuell: DB, Translation, GUI, commit-layer (domainDirs) + scripts + core/index.js.
 * NICHT: core/utils/, core/tests/, core/data/.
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
    'conn-1', 'conn-2', 'conn-3', 'insight-runtime-score',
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
  // CSS tokens now live in styles.css (extracted from index.html inline <style>)
  const cssPath = path.join(coreDir, 'GUI', 'public', 'styles.css');
  const requiredTokens = ['--warning:', '--bg:', '--text:', '--accent:', '--success:', '--danger:'];
  if (fs.existsSync(cssPath)) {
    const css = fs.readFileSync(cssPath, 'utf8');
    requiredTokens.forEach(function(token) {
      if (!css.includes(token)) failures.push('styles.css :root missing ' + token.replace(':', '') + ' CSS token');
    });
  } else {
    failures.push('Missing GUI/public/styles.css');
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
  const cssPath = path.join(coreDir, 'GUI', 'public', 'styles.css');
  const uiCorePath = path.join(coreDir, 'GUI', 'public', 'modules', 'ui-core.js');
  const failures = [];

  if (!fs.existsSync(htmlPath)) {
    return { pass: false, failures: ['Missing GUI/public/index.html'] };
  }
  if (!fs.existsSync(uiCorePath)) {
    return { pass: false, failures: ['Missing GUI/public/modules/ui-core.js'] };
  }

  const html = fs.readFileSync(htmlPath, 'utf8');
  const css = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf8') : '';
  const uiCore = fs.readFileSync(uiCorePath, 'utf8');

  // Animation matrix: keyframes + wiring now live in styles.css (extracted from index.html)
  const combined = html + css;
  const animationChecks = [
    { key: 'move-stripe', css: css.includes('@keyframes move-stripe'), dom: combined.includes('animation: move-stripe') || combined.includes('animation:move-stripe') },
    { key: 'pulse-pipe', css: css.includes('@keyframes pulse-pipe'), dom: combined.includes('pulse-pipe') },
    { key: 'blink-danger-badge', css: css.includes('@keyframes blink-danger-badge'), dom: combined.includes('blink-danger') },
    { key: 'repair-pulse-slow', css: css.includes('@keyframes repair-pulse-slow'), dom: combined.includes('repair-pulse-slow') },
    { key: 'slide-in', css: css.includes('@keyframes slide-in'), dom: combined.includes('slide-in') },
    { key: 'pulse-dot', css: css.includes('@keyframes pulse-dot'), dom: combined.includes('pulse-dot') },
    { key: 'dash-run', css: css.includes('@keyframes dash-run'), dom: combined.includes('dash-run') }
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

  // Phase 4: localStorage keys in index.html + JS modules
  const localStorageKeys = [
    'syxbridge-active-tab',
    'syxbridge-insight-open',
    'syxbridge-version-seen-v0.25.0'
  ];
  localStorageKeys.forEach(function(key) {
    const inHtml = html.includes(key);
    const inApp = fs.readFileSync(path.join(coreDir, 'GUI', 'public', 'app.js'), 'utf8').includes(key);
    const pagesPath = path.join(coreDir, 'GUI', 'public', 'modules', 'ui-pages.js');
    const inPages = fs.existsSync(pagesPath) && fs.readFileSync(pagesPath, 'utf8').includes(key);
    if (!inHtml && !inApp && !inPages) {
      failures.push('Missing localStorage key usage: ' + key);
    }
  });

  // Phase 4: terminal override CSS — now in styles.css
  if (!css.includes('body.state-running')) {
    failures.push('Missing terminal override CSS: body.state-running');
  }

  // Phase 2: neon throttle pattern
  if (!uiCore.includes('_lastNeonOpacity') || !uiCore.includes('_lastNeonRunning')) {
    failures.push('ui-core.js missing neon throttle pattern');
  }

  return { pass: failures.length === 0, failures };
}

/**
 * checkRootDocCount(repoRoot) — SSOT-Lock: PRÜFT dass der Root GENAU 12 spezifische .md Files enthält.
 * Verhindert Drift bei Doku-Konsolidierungen.
 * @param {string} repoRoot — Pfad zum Repo-Root
 * @returns {{ pass: boolean, failures: string[] }}
 */
function checkRootDocCount(repoRoot) {
  const ROOT_DOC_FILES = [
    'AGENTS.md', 'ARCHITECTURE.md', 'CHANGELOG.md', 'INDEX.md',
    'PLAN.md', 'README.md', 'ROADMAP.md', 'ROUTING.md',
    'RULES.md', 'SECURITY.md', 'VISION.md', 'WORKFLOWS.md'
  ];
  const failures = [];

  const allRootFiles = fs.readdirSync(repoRoot);
  const rootMdFiles = allRootFiles
    .filter(f => f.endsWith('.md'))
    .filter(f => {
      try { return fs.statSync(path.join(repoRoot, f)).isFile(); } catch (_) { return false; }
    });

  if (rootMdFiles.length !== 12) {
    failures.push(`Root SSOT-Lock violated: expected exactly 12 .md files in root, found ${rootMdFiles.length}. Found: ${rootMdFiles.sort().join(', ') || '(none)'}`);
  }

  const unexpected = rootMdFiles.filter(f => !ROOT_DOC_FILES.includes(f));
  if (unexpected.length > 0) {
    failures.push(`Unexpected .md files in root (will be blocked): ${unexpected.sort().join(', ')}. Expected set: ${ROOT_DOC_FILES.join(', ')}.`);
  }

  const missing = ROOT_DOC_FILES.filter(f => !rootMdFiles.includes(f));
  if (missing.length > 0) {
    failures.push(`Missing required .md files in root: ${missing.sort().join(', ')}. The 12-file root contract is broken.`);
  }

  return { pass: failures.length === 0, failures };
}

/**
 * checkRootDocDevPrints(repoRoot) — DETECTS debug/dev-prints that leak Root .md counts.
 * Alerts when code contains patterns like "console.log(... 12 ... .md ...)" or
 * shell patterns like 'ls *.md | wc -l' that hard-code the old (pre-consolidation) count of 15.
 * @param {string} repoRoot — Pfad zum Repo-Root
 * @returns {{ pass: boolean, failures: string[] }}
 */
function checkRootDocDevPrints(repoRoot) {
  const extensions = /\.(js|mjs|ts|cjs)$/;
  const SKIP_DIRS = ['node_modules', 'release', 'archive', 'backups', '.DB backups', 'data', '.git'];
  const failures = [];

  function walk(dir) {
    const out = [];
    let list;
    try { list = fs.readdirSync(dir); } catch (_) { return out; }
    list.forEach(name => {
      const full = path.join(dir, name);
      let stat;
      try { stat = fs.statSync(full); } catch (_) { return; }
      if (stat.isDirectory()) {
        if (!SKIP_DIRS.includes(name)) out.push(...walk(full));
      } else if (extensions.test(name)) {
        out.push(full);
      }
    });
    return out;
  }

  // Konservative Patterns. Nicht flaggen: legitime 'core/data' Logs oder rein zufällige Treffer.
  const PATTERNS = [
    { name: 'root-md-console-count',
      regex: /console\.(log|warn|error|info|debug)\s*\(.*\b(?:root[\\/.\s-]*)?\.md\b.*\b(?:count|files|locked|expected)\b/i },
    { name: 'root-md-numeric-count',
      regex: /console\.(log|warn|error|info|debug)\s*\(.*\\b(?:12|15|14)\\b\s*(?:\.md|root.*\.md|markdown)/i },
    { name: 'wildcard-md-wc',
      regex: /['"`]\s*\*\.md\s*\|\s*wc\s+-l\s*['"`]/i },
    { name: 'wildcard-md-ls',
      regex: /['"`]\s*ls\s+\*\.md\b/i },
    { name: 'stale-15-comment',
      regex: /\b15\b\s+(?:root[\\/.\s-]*)?\.md\s+(?:files|von\s+15|war\s+15)/i },
    { name: 'stale-15-de-comment',
      regex: /(vorher|war|waren|früher|ehemals)\s+15\b/i }
  ];

  const allFiles = walk(repoRoot).concat(walk(path.join(repoRoot, 'core')));

  allFiles.forEach(file => {
    // Skip this check_syntax.js itself (its own patterns would false-positive)
    if (file.endsWith('check_syntax.js')) return;
    // Legacy test file with hard-coded 15 — ignore but warn in CI logs
    const content = fs.readFileSync(file, 'utf8');
    PATTERNS.forEach(p => {
      const m = content.match(p.regex);
      if (m) {
        // Filter common false positives
        if (p.name === 'stale-15-de-comment' && /vorher 15|wurde von 15|war 15/.test(m[0]) === false) return;
        failures.push(`Dev-Print pattern "${p.name}" in ${path.relative(repoRoot, file)}: matched "${m[0].substring(0, 80)}"`);
      }
    });
  });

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

  // SSOT-Lock: Root muss genau 12 spezifische .md Files enthalten.
  const repoRoot = path.join(__dirname, '..', '..');
  console.log('🔒 Checking root document SSOT-lock (exactly 12 .md files)...');
  const rootDocResult = checkRootDocCount(repoRoot);
  if (!rootDocResult.pass) {
    rootDocResult.failures.forEach(f => console.error(`❌ Root Doc Lock: ${f}`));
    process.exit(1);
  }
  console.log('✅ Root doc SSOT-lock passed (12 expected .md files).');

  console.log('🔍 Checking for dev-print artifacts (root .md count leaks)...');
  const devPrintResult = checkRootDocDevPrints(repoRoot);
  if (!devPrintResult.pass) {
    devPrintResult.failures.forEach(f => console.error(`❌ Dev-Print: ${f}`));
    process.exit(1);
  }
  console.log('✅ No dev-print artifacts found.');

  process.exit(0);
}

module.exports = { checkSyntax, checkGuiDomContract, checkGuiUXContract, checkRootDocCount, checkRootDocDevPrints };

