#!/usr/bin/env node
/**
 * author_system.js — Unified Narrative Commit Layer (v0.26.0)
 *
 * Das Autoren-System. Ein Aufruf ersetzt den gesamten manuellen Workflow.
 * Technisch korrekt: Composite-Derivation, Narrator aus Chain, CHANGELOG-Sync, Cross-Narrator, AUTOMATIC PLOT_LORE INTEGRATION!
 *
 * USAGE:
 *   node core/commit-layer/author_system.js \
 *     --impulse="Was wurde gemacht" \
 *     --model="mimo-v2" \
 *     --bodyfile="core/.body_text.txt" \
 *     [--narrator=Buffy]  (optional, sonst deterministisch aus Hash)
 *     [--category=HOTFIX]
 *     [--lore="Zusätzlicher Plot-Lore-Text (optional)]
 */

'use strict';
const fs   = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Import our new utils module
const {
  findRepoRoot,
  getCommitLorePaths,
  loadJSON,
  saveJSON,
  getShortHeadHash,
  getStagedFiles,
  getRecentCommits,
  getDiffStats,
  selectNarrator,
  calculateFinalAttitudes,
  getCounts,
  getPrevComposite,
  getPrevNarratorFromPlotchain,
  validateCommitInput,
  checkConsistency,
  logAccess
} = require('./commit_lore/utils');

// Import RNG module
const LORE_DIR = path.join(__dirname, 'commit_lore');
const { derive, decodeJ, parseComposite, XorShift128, djb2 } = require(path.join(LORE_DIR, 'rng'));

// ─── Repo Root & Paths ─────────────────────────────────────────────────────────
const REPO_ROOT = findRepoRoot();
process.chdir(REPO_ROOT);
const PATHS = getCommitLorePaths(REPO_ROOT);

// ─── Args ────────────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
let impulse = null, model = null, forceNarrator = null, category = 'STANDARD', bodyFile = null, loreText = null;

for (const arg of args) {
  if (arg.startsWith('--impulse='))   impulse       = arg.slice(10);
  else if (arg.startsWith('--model='))      model         = arg.slice(8);
  else if (arg.startsWith('--narrator='))   forceNarrator = arg.slice(11);
  else if (arg.startsWith('--category='))   category       = arg.slice(11).toUpperCase();
  else if (arg.startsWith('--bodyfile='))   bodyFile      = arg.slice(11);
  else if (arg.startsWith('--lore='))   loreText      = arg.slice(7);
}

const validationErrors = validateCommitInput({ impulse, model, bodyFile });
if (validationErrors.length > 0) {
  console.error('FEHLER: Ungültige Eingaben:');
  validationErrors.forEach(err => console.error(`  - ${err}`));
  console.error('USAGE: node core/commit-layer/author_system.js --impulse="..." --model="..." --bodyfile="core/.body_text.txt"');
  process.exit(1);
}

logAccess('START', { impulse, model, bodyFile, forceNarrator, category });

if (!fs.existsSync(bodyFile)) {
  console.error(`FEHLER: bodyfile nicht gefunden: ${bodyFile}`);
  process.exit(1);
}

// ─── 1. Staged Files prüfen ────────────────────────────────────────────────
const stagedFiles = getStagedFiles();
if (stagedFiles.length === 0) {
  console.error('FEHLER: Keine Dateien gestaged. Bitte vorher `git add` ausführen.');
  process.exit(1);
}
console.log(`📂 ${stagedFiles.length} Datei(en) gestaged.`);

// ─── 2. State laden (using utils) ────────────────────────────────────────────
const plotchain      = loadJSON(PATHS.plotchain, []);
const charSheets     = loadJSON(PATHS.charSheets, { characters: {} });
const narrativeParams= loadJSON(PATHS.narrativeParams, { mood_pool: [] });
const compositeChain = loadJSON(PATHS.compositeChain, { chain: [], genesis_composite: 'c0j0n0a0p0', genesis_mood: 'genesis' });
const sidejokePool   = loadJSON(PATHS.sidejokes, { general: [] });
const loreArcs       = loadJSON(PATHS.loreArcs, { arcs: {} });

// ─── 3. Composite deterministisch berechnen ────────────────────────────────
const commitHash = getShortHeadHash();
const { composite: prevComposite, mood: prevMood } = getPrevComposite(compositeChain);
const { arcCount, plotCount } = getCounts(loreArcs, plotchain);
const seed = djb2(prevComposite + commitHash);
const derived = derive(prevComposite, commitHash, { a: arcCount, p: plotCount, moodPool: narrativeParams.mood_pool }, undefined, prevMood);
const compositeHash = derived.composite;
const rng = new XorShift128(seed);
console.log(`🔑 Composite: ${compositeHash} (n=${derived.n}, mood=${derived.mood})`);

// ─── 4. Narrator deterministisch auswählen ─────────────────────────────────
let selectedNarrator = null;
if (forceNarrator) {
  for (const [, char] of Object.entries(charSheets.characters)) {
    if (char.name.toLowerCase() === forceNarrator.toLowerCase()) {
      selectedNarrator = char;
      break;
    }
  }
}
if (!selectedNarrator) {
  const parsed = parseComposite(compositeHash);
  const nKey   = String(parsed ? parsed.n : derived.n);
  selectedNarrator = charSheets.characters[nKey] || charSheets.characters['2']; // fallback Basher
}
console.log(`🎭 Narrator: ${selectedNarrator.name} (${selectedNarrator.role})`);

// ─── 4b. Finale Attitudes berechnen (using utils) ───────────────────────────
const baseAtts = selectedNarrator.attitudes || {};
const moodMods = narrativeParams?.attitude_modifiers?.[derived.mood] || {};
const finalAttitudes = calculateFinalAttitudes(baseAtts, moodMods);
const moodNarratorKey = `${selectedNarrator.name}+${derived.mood}`;
const moodNarratorCombo = narrativeParams?.narrator_mood_combination?.examples?.[moodNarratorKey] || '';

// ─── 4c. Narrator-Voice-Intro generieren ─────────────────────────────────
function buildVoiceIntro(narrator, att, mood, combo, impulse) {
  const name = narrator.name;
  const brief = narrator.tone_brief || '';
  const codeLove = att.code_love || 5;
  const cleanup = att.cleanup_resentment || 5;
  const doku = att.doku_irritation || 5;
  const critic = att.criticism_tendency || 5;
  const praise = att.praise_tendency || 5;
  const verbose = att.verbosity_bias || 5;
  const optimist = att.optimism || 5;

  const candidates = [];
  const rpick = arr => arr[rng.nextInt(0, arr.length)];

  if (codeLove >= 8) candidates.push({ dev: codeLove - 5, text: rpick(['Genau mein Ding. ', 'Endlich wieder Code. ', 'Das hier — das ist, wofür ich lebe. ', ]) });
  else if (codeLove <= 2) candidates.push({ dev: 5 - codeLove, text: rpick(['Code. Egal. ', 'Syntax, Semantik — who cares. ', ]) });

  if (cleanup >= 8) candidates.push({ dev: cleanup - 5, text: rpick(['Schon wieder hinterherräumen. ', 'Jedes Mal dasselbe: jemand macht Dreck, ich wisch auf. ', 'Aufräumen. Immer ich. ', ]) });
  else if (cleanup <= 2) candidates.push({ dev: 5 - cleanup, text: rpick(['Sauber. Aufgeräumt. ', 'Kein Dreck. So mag ich das. ', ]) });

  if (doku >= 8) candidates.push({ dev: doku - 5, text: rpick(['Und jetzt auch noch Doku. Na toll. ', 'Dokumentieren. Weil Code allein ja nicht reicht. ', 'Papierkram. Hasse ich. ', ]) });
  else if (doku <= 1) candidates.push({ dev: 5 - doku, text: rpick(['Dokumentiert. Nachvollziehbar. ', 'Sauber dokumentiert — wie es sich gehört. ', ]) });

  if (critic >= 8) candidates.push({ dev: critic - 5, text: rpick(['Das hätte man auch gleich richtig machen können. ', 'Nicht schlecht. Aber auch nicht gut. ', 'Ich seh was, das kaputtgehen wird. ', ]) });

  if (praise >= 8) candidates.push({ dev: praise - 5, text: rpick(['Richtig gut geworden! ', 'Das ist saubere Arbeit — Respekt. ', ]) });

  if (optimist >= 8) candidates.push({ dev: optimist - 5, text: rpick(['Wird schon halten. ', 'Läuft. Und wenn nicht — läuft\'s auch. ', 'Guter Commit. Keine Sorgen. ', ]) });
  else if (optimist <= 1) candidates.push({ dev: 5 - optimist, text: rpick(['Wird eh wieder kaputtgehen. ', 'Optimismus ist nur aufgeschobene Enttäuschung. ', 'Ich sag\'s ungern: das hält nicht. ', ]) });

  candidates.sort((a, b) => b.dev - a.dev);
  const lines = candidates.slice(0, 2).map(c => c.text);
  const introShort = lines.join('');
  const introLong = `${name} (${narrator.role}) — ${brief} Mood: ${mood}. ${introShort}`;

  if (verbose <= 0) return '';
  if (verbose <= 2) return `${introShort.trim()}\n\n`;
  if (verbose <= 5) return introShort ? `_${introShort.trim()}_\n\n` : '';
  const comboLine = combo ? ` ${combo}` : '';
  return `_${introLong.trim()}${comboLine}_\n\n`;
}
const voiceIntro = buildVoiceIntro(selectedNarrator, finalAttitudes, derived.mood, moodNarratorCombo, impulse);

// ─── 5. Cross-Narrator aus Plotchain (using utils) ───────────────────────────
const prevNarrator = getPrevNarratorFromPlotchain(plotchain, selectedNarrator.name);
const prevNarratorName = prevNarrator?.name;
if (prevNarratorName) console.log(`🔗 Cross-Narrator: ${prevNarratorName} → ${selectedNarrator.name}`);

// ─── 5b. Richtungswechsel-Detection ──────────────────────────────────────────
const lastPlotNode_prev = plotchain.length > 0 ? plotchain[plotchain.length - 1] : null;
const prevSummary = lastPlotNode_prev?.summary || '';
const isDocu     = t => /\b(doku|archiv|changelog|readme|plan|comment|docs)\b/i.test(t);
const isFix      = t => /\b(fix|bug|hotfix|patch|repair|fehler|korr)\b/i.test(t);
const isRefactor = t => /\b(restruktur|refactor|cleanup|aufr|modular|extract|dedupli)\b/i.test(t);
const isBuild    = t => /\b(build|commit.layer|author.system|hook|verifier|pipeline)\b/i.test(t);
const classifyImpulse = t => isDocu(t) ? 'DOKU' : isFix(t) ? 'FIX' : isRefactor(t) ? 'REFACTOR' : isBuild(t) ? 'BUILD' : 'CODE';
const prevClass = classifyImpulse(prevSummary);
const currClass = classifyImpulse(impulse);
const isDirectionChange = prevSummary && prevClass !== currClass;
if (isDirectionChange) console.log(`↩️  Richtungswechsel: ${prevClass} → ${currClass} (${prevNarratorName || 'kein Vorgänger'} → ${selectedNarrator.name})`);

// ─── 6. Sidejoke auswählen ────────────────────────────────────────────────
function resolvePlaceholders(text, ctx) {
  const file0 = ctx.stagedFiles.length > 0 ? path.basename(ctx.stagedFiles[0]) : 'dieser Datei';
  const count = ctx.stagedFiles.length;
  const hash  = ctx.commitHash || 'abc1234';
  return text
    .replace(/\{FILE\}/g, file0)
    .replace(/\{COUNT2?\}/g, String(count))
    .replace(/\{HASH\}/g, hash)
    .replace(/\{DATE\}/g, new Date().toISOString().substring(0, 10))
    .replace(/\{TIME\}/g, new Date().toISOString().substring(11, 19))
    .replace(/\{PASS\}/g, '0')
    .replace(/\{FAIL\}/g, '0')
    .replace(/\{STATUS\}/g, 'OK')
    .replace(/\{ROWS\}/g, String(count))
    .replace(/\{LOC\}/g, '?')
    .replace(/\{TIME2?\}/g, new Date().toISOString().substring(11, 16))
    .replace(/\{([A-Z])\}/g, (_, c) => {
      const map = { N: String(count), M: '?', H: '?' };
      return map[c] || '?';
    })
    .replace(/\{[A-Z][A-Z0-9_]*\}/g, 'X');
}
const HAS_PLACEHOLDER = /\{[A-Z][A-Z0-9_]*\}/;
const jokeKey  = selectedNarrator.name.toLowerCase();
const rawList = (sidejokePool[jokeKey] && sidejokePool[jokeKey].length > 0) ? sidejokePool[jokeKey] : (sidejokePool.general || []);
const resolvedList = rawList.map(j => resolvePlaceholders(j, { stagedFiles, commitHash }));
const jokeList = resolvedList.filter(j => !HAS_PLACEHOLDER.test(j));
const joke = jokeList.length > 0 ? jokeList[rng.nextInt(0, jokeList.length)] : '';

// ─── 7. Commit-Body zusammenbauen ─────────────────────────────────────────
const customBody = fs.readFileSync(bodyFile, 'utf8').trim();
let commitBody = '';
if (joke) commitBody += `${joke}\n\n`;
if (voiceIntro) commitBody += voiceIntro;

const TRANSITION_POOL = [
  (prev) => `An der Stelle wo ${prev} aufgehört hat, setz ich an.`,
  (prev) => `${prev}s Arbeit war die Vorlage. Hier ist die Ausführung.`,
  (prev) => `Was ${prev} vorbereitet hat, wird hier vollendet.`,
  (prev) => `${prev} hat den Staffelstab übergeben. Ich lauf die nächste Runde.`,
  (prev) => `Der Faden von ${prev} wird hier weitergesponnen.`,
  (prev) => `${prev} hat das Warum geliefert. Hier ist das Wie.`,
  (prev) => `Von ${prev}s Fundament aus wird hier weitergebaut.`,
  (prev) => `${prev} legte den ersten Stein. Hier kommt der nächste.`,
  (prev) => `Die Session von ${prev} findet hier ihre logische Fortsetzung.`,
  (prev) => `${prev} hat den Weg geebnet. Ich geh ihn zu Ende.`,
  (prev) => `Ohne ${prev}s Vorarbeit wäre das hier nicht möglich gewesen.`,
  (prev) => `${prev} hat die Bühne bereitet. Jetzt wird gespielt.`,
  (prev) => `Direkt nach ${prev}: die nächste logische Eskalation.`,
  (prev) => `${prev} öffnete die Tür. Ich geh durch.`,
  (prev) => `Das Echo von ${prev}s letztem Commit verhallt. Hier ist die Antwort.`,
  (prev) => `${prev} hat die Frage gestellt. Ich liefere die Antwort.`,
  (prev) => `Die Brücke von ${prev} zu diesem Commit: logisch, notwendig, jetzt.`,
  (prev) => `${prev}s Puzzleteil war das letzte das fehlte. Jetzt ist das Bild komplett.`,
  (prev) => `Angeknüpft an ${prev}s Arbeit — der nächste Dominostein fällt.`,
];

if (prevNarratorName) {
  const rel = selectedNarrator.relationships ? selectedNarrator.relationships[prevNarratorName] : null;
  if (rel) {
    commitBody += `*(Weil ${prevNarratorName} beteiligt war: ${rel})*\n\n`;
  } else {
    const pick = TRANSITION_POOL[rng.nextInt(0, TRANSITION_POOL.length)];
    commitBody += `${pick(prevNarratorName)}\n\n`;
  }
}

commitBody += customBody;

const CAUSALITY_ANCHORS = [
  () => `Der Grund war der Impuls "${impulse}". Die Konsequenz: dieser Commit.`,
  () => `Weil der User "${impulse.substring(0, 40)}${impulse.length > 40 ? '…' : ''}" gesagt hat, wurde hier gehandelt.`,
  () => `Ursache: "${impulse}". Wirkung: dieser Commit.`,
  () => 'Der Impuls war klar — daher folgt die Umsetzung.',
  () => `"${impulse.substring(0, 50)}${impulse.length > 50 ? '…' : ''}" — Grund genug für diese Änderung.`,
  () => `Was der User wollte ("${impulse}") — deshalb wurde es dieser Commit.`,
];
const anchor = CAUSALITY_ANCHORS[rng.nextInt(0, CAUSALITY_ANCHORS.length)];
commitBody += `\n\n${anchor()}\n\n`;

if (isDirectionChange) {
  const prevShort = prevSummary.length > 60 ? prevSummary.substring(0, 60) + '…' : prevSummary;
  const prevName = prevNarratorName || 'der Vorgänger';
  const rpick = arr => arr[rng.nextInt(0, arr.length)];
  const DC_TEMPLATES = {
    Basher: () => rpick([
      `${prevClass} → ${currClass}. ${prevName} hat ${prevClass} gemacht, ich mach ${currClass}. Umschaltung.`,
      `Job-Wechsel: ${prevClass} (${prevName}) → ${currClass}. Klare Sache.`,
    ]),
    Glitch: () => rpick([
      `${prevClass} → ${currClass}. Das Muster ändert sich. ${prevName} war ${prevClass}, aber das System will ${currClass}.`,
      `Musterbruch: ${prevClass} (${prevName}) → ${currClass}. Die Spur wechselt die Richtung.`,
    ]),
    Ghost: () => rpick([
      `Vermerkt: ${prevClass} (${prevName}) → ${currClass}. Richtungswechsel protokolliert.`,
      `${prevName} war ${prevClass}. Jetzt ${currClass}. Ein neuer Eintrag im Log.`,
    ]),
    Sage: () => rpick([
      `${prevName} lehrte ${prevClass}. Jetzt: ${currClass}. Die Lektion wechselt.`,
      `Nach ${prevClass} (${prevName}) folgt ${currClass}. So lernt das Projekt.`,
    ]),
    Thinker: () => rpick([
      `Analyse: ${prevName} operierte in ${prevClass}. Dieser Commit wechselt zu ${currClass}. Begründung folgt.`,
      `${prevClass} → ${currClass}. Der Fokus verschiebt sich — von ${prevName}s ${prevClass}-Arbeit zu ${currClass}.`,
    ]),
    Echo: () => rpick([
      `${prevClass} → ${currClass}. ${prevName}s letztes Echo war ${prevClass}. Dieses hier ist ${currClass}.`,
      `Vorher ${prevClass} (${prevName}), jetzt ${currClass}. Das Echo verändert sich.`,
    ]),
    Squizzle: () => rpick([
      `Fall-Akte: ${prevName} — ${prevClass}. Neuer Fall: ${currClass}.`,
      `${prevClass} → ${currClass}. ${prevName}s Spur (${prevClass}) endet, meine (${currClass}) beginnt.`,
    ]),
    Spark: () => rpick([
      `Oh! ${prevClass} → ${currClass}! ${prevName} war bei ${prevClass}, jetzt geht's anders weiter!`,
      `Schwenk! Von ${prevClass} (${prevName}) zu ${currClass} — neue Richtung, neues Glück!`,
    ]),
    Null: () => rpick([
      `${prevClass} → ${currClass}. ${prevName} war ${prevClass}. Jetzt ${currClass}.`,
      `${prevClass}. ${currClass}. Wechsel.`,
    ]),
    Flux: () => rpick([
      `${prevClass} — also — ${prevName} hat das gemacht — aber jetzt — ${currClass} — verstehst du?`,
      `${prevName} (${prevClass}) — und dann — plötzlich — ${currClass}. So läuft das.`,
    ]),
    Argos: () => rpick([
      `${prevName} hat ${prevClass} geliefert. Jetzt bin ich dran: ${currClass}.`,
      `${prevClass} → ${currClass}. ${prevName}s Teil ist durch, mein Teil beginnt.`,
    ]),
    Devin: () => rpick([
      `${prevName} war in ${prevClass}. Dieser Commit ist ${currClass}. Passt.`,
      `${prevClass} → ${currClass}. ${prevName}s Arbeit (${prevClass}) war gut, aber jetzt ist ${currClass} dran.`,
    ]),
    Vannon: () => rpick([
      `${prevClass} → ${currClass}.`,
      `${prevName} hat ${prevClass} gemacht. Jetzt ${currClass}.`,
    ]),
    Buffy: () => rpick([
      `${prevName} hat ${prevClass} abgeliefert. Jetzt übernehm ich: ${currClass}.`,
      `${prevClass} → ${currClass}. ${prevName}s Kontext war ${prevClass}, meiner ist ${currClass}.`,
    ]),
  };
  const dcFn = DC_TEMPLATES[selectedNarrator.name] || (() =>
    `Richtungswechsel: ${prevName} hat zuletzt "${prevShort}" gesetzt — Kategorie ${prevClass}. Dieser Commit dreht das Steuer auf ${currClass}.`
  );
  commitBody += `\n\n${dcFn()}`;
}

const filesToMention = stagedFiles.slice(0, 15);
const fileNames = filesToMention.map(f => path.basename(f));
const fileStr = fileNames.length === 1
  ? fileNames[0]
  : fileNames.length <= 4
    ? fileNames.slice(0, -1).join(', ') + ' und ' + fileNames.at(-1)
    : fileNames.slice(0, 3).join(', ') + ` und ${fileNames.length - 3} weitere`;
commitBody += `\n\nBetroffen: ${fileStr}.`;
if (stagedFiles.length > 15) commitBody += ` (+ ${stagedFiles.length - 15} nicht gelistet)`;

function buildSubject(narrator, impulseText, mood, files) {
  const name = narrator.name;
  const nFiles = files.length;
  let short = impulseText.replace(/[:;,]\s*$/, '').trim();
  if (short.length > 55) {
    const cut = short.substring(0, 50);
    const lastSpace = cut.lastIndexOf(' ');
    short = (lastSpace > 30 ? cut.substring(0, lastSpace) : cut) + '…';
  }
  const styles = {
    Buffy:   () => `[${name}] ${short}`,
    Basher:  () => `${name} (${nFiles} files): ${short}`,
    Vannon:  () => short.split(' ').slice(0, 4).join(' ') + (short.split(' ').length > 4 ? '…' : ''),
    Thinker: () => `${short} [Analyse: ${name}]`,
    Devin:   () => `${name} sagt: ${short}`,
    Ghost:   () => `${name} verzeichnet: ${short}`,
    Glitch:  () => `${name} ermittelt: ${short}`,
    Squizzle:() => `${name}s Fall: ${short}`,
    Echo:    () => `${name} erinnert: ${short}`,
    Spark:   () => `${name} entdeckt: ${short}`,
    Argos:   () => `${name}: ${nFiles} Dateien — ${short.length > 30 ? short.substring(0, 30) + '…' : short}`,
    Null:    () => `${name}: ${short.substring(0, 40)}${short.length > 40 ? '…' : ''}`,
    Flux:    () => {
      const words = short.split(' ').slice(0, 5).join(' ');
      return `${name} — also — ${words}${short.split(' ').length > 5 ? '…' : ''}`;
    },
    Sage:    () => `${name} lehrt: ${short}`,
  };
  const fn = styles[name] || styles['Buffy'];
  return fn ? fn() : `${name}: ${short}`;
}
const subjectLine = buildSubject(selectedNarrator, impulse, derived.mood, stagedFiles);

const skipToken = stagedFiles.length > 20 ? '\n[FILES:SKIP]' : '';
const catToken  = category !== 'STANDARD' ? ` [CATEGORY:${category}]` : '';

const metadataFooter = `\n---\n[NARRATOR:${selectedNarrator.name}] [MODEL:${model}] [IMPULSE:${impulse}] [COMPOSITE:${compositeHash}]${catToken}${skipToken}`;

const fullCommitMessage = `${subjectLine}\n\n${commitBody}${metadataFooter}\n`;

const isoTimestamp = new Date().toISOString().substring(0, 19).replace('T', ' ');

let changelog;
let isDuplicate = false;
if (fs.existsSync(PATHS.changelog)) {
  changelog = fs.readFileSync(PATHS.changelog, 'utf8');
  if (changelog.includes(`\`${compositeHash}\``)) {
    console.log(`📋 CHANGELOG: Composite \`${compositeHash}\` bereits vorhanden — überspringe Eintrag (Duplikat).`);
    isDuplicate = true;
  }
}

if (!isDuplicate) {
  const changelogEntry = `### [${isoTimestamp}] ${impulse}\n**Narrator:** ${selectedNarrator.name} | **Model:** ${model} | **Composite:** \`${compositeHash}\`\n- ${stagedFiles.length} Datei(en) geändert.\n\n`;
  if (fs.existsSync(PATHS.changelog)) {
    changelog = changelog.replace(/^(# .+?\n\n)/s, `$1${changelogEntry}`);
  } else {
    changelog = `# CHANGELOG\n\n${changelogEntry}`;
  }
  fs.writeFileSync(PATHS.changelog, changelog, 'utf8');
  execSync(`git add "${PATHS.changelog}"`, { stdio: 'inherit' });
  console.log(`📋 CHANGELOG aktualisiert + gestaged (SSoT: ${path.relative(REPO_ROOT, PATHS.changelog)})`);
} else {
  execSync(`git add "${PATHS.changelog}"`, { stdio: 'inherit' });
}

fs.writeFileSync(PATHS.commitMsg, fullCommitMessage, 'utf8');
console.log(`📝 Commit-Message: ${PATHS.commitMsg}`);

console.log('\n═══════════════════════════════════════════');
console.log('  COMMITTING...');
console.log('═══════════════════════════════════════════\n');

try {
  execSync(`git commit -F "${PATHS.commitMsg}"`, { stdio: 'inherit' });
} catch (e) {
  console.error('\n❌ AUTHOR SYSTEM: Commit blockiert. Prüfe verify_commit_msg Errors oben.');
  process.exit(1);
}

const lastPlotNode = plotchain.length > 0 ? plotchain[plotchain.length - 1] : null;
const pId = lastPlotNode && lastPlotNode.p_id ? `p${parseInt(lastPlotNode.p_id.slice(1)) + 1}` : 'p1';

const recentCommits = getRecentCommits(5);
const dataChanges = getDiffStats();
const causalSummary = recentCommits.map(rc => `${rc.hash}: ${rc.subject}`);

const newPlotNode = {
  p_id:      pId,
  id:        `plot-${isoTimestamp.replace(' ', 'T')}`,
  timestamp: isoTimestamp,
  summary:   impulse,
  narrator:  selectedNarrator.name,
  model_id:  model,
  composite: compositeHash,
  ref_to:    lastPlotNode ? lastPlotNode.id : 'none',
  prev_narrator: prevNarratorName || null,
  data_changes:  dataChanges,
  recent_commits: recentCommits,
  causal_chain_summary: causalSummary
};
plotchain.push(newPlotNode);
saveJSON(PATHS.plotchain, plotchain);
console.log(`📖 Plotchain: ${pId} hinzugefügt.`);

const chainEntries = compositeChain.chain || [];
compositeChain.chain.push({
  seq:       chainEntries.length + 1,
  hash:      commitHash,
  composite: compositeHash,
  mood:      derived.mood,
  narrator:  selectedNarrator.name,
  model_id:  model,
  date:      isoTimestamp,
});
saveJSON(PATHS.compositeChain, compositeChain);
console.log(`🔗 Composite Chain: seq ${chainEntries.length + 1} gespeichert.`);

const consistencyIssues = checkConsistency(compositeChain, plotchain);
if (consistencyIssues.length >0) {
  console.warn('⚠️ CONSISTENCY WARNINGS:');
  consistencyIssues.forEach(warn => console.warn(`  - ${warn}`));
}

// ─── AUTOMATIC PLOT_LORE INTEGRATION (NEW!)
if (loreText || customBody.length > 10) {
  const plotLoreEntry = loreText || customBody;
  if (!fs.existsSync(PATHS.plotLore)) {
    const header = '# PLOT LORE — SyxBridge\n\nPersistenter Dokumentations-Layer. Jeder Commit kann einen Eintrag erzeugen.\n\n---\n';
    fs.writeFileSync(PATHS.plotLore, header, 'utf8');
  }
  let narratorTag = `[NARRATOR:${selectedNarrator.name}]`;
  let narratorVoice = '';
  if (charSheets && charSheets.characters) {
    for (const [, char] of Object.entries(charSheets.characters)) {
      if (char.name === selectedNarrator.name) {
        narratorVoice = char.voice_traits;
        break;
      }
    }
  }
  const headerParts = [`[${pId}]`, narratorTag, `[COMPOSITE:${compositeHash}]`];
  const headerLine = headerParts.join(' ');
  let entry;
  entry = `\n### [${isoTimestamp}] ${headerLine}\n**Erzähler:** ${selectedNarrator.name} | **Stimme:** ${narratorVoice || 'Siehe character_sheets.json'}\n**Perspektive:** Monolog — nur ${selectedNarrator.name}s Stimme.\n${plotLoreEntry}\n`;
  fs.appendFileSync(PATHS.plotLore, entry, 'utf8');
  console.log(`📜 PLOT_LORE: Eintrag hinzugefügt (${pId}).`);
}

try {
  const filesToAdd = [PATHS.plotchain, PATHS.compositeChain];
  if (fs.existsSync(PATHS.plotLore)) filesToAdd.push(PATHS.plotLore);
  execSync(`git add ${filesToAdd.map(f => `"${f}"`).join(' ')}`, { stdio: 'inherit' });
  execSync('git commit --amend --no-edit --no-verify', { stdio: 'inherit' });
  logAccess('SUCCESS', { impulse, model, compositeHash, narrator: selectedNarrator.name });
  console.log('\n✅ AUTHOR SYSTEM: Commit erfolgreich. Narrative aktualisiert.');
} catch (e) {
  logAccess('ERROR', { impulse, model, error: e.message });
  console.warn('⚠️  AUTHOR SYSTEM: Amend für Chain-Dateien fehlgeschlagen — Haupt-Commit ist aber korrekt committed.');
  console.warn('   Manuell: git add core/commit-layer/commit_lore/plotchain.json core/commit-layer/commit_lore/composite_chain.json core/archive/docs/PLOT_LORE.md && git commit -m "chore: chain sync" --no-verify');
}
