
const fs = require('fs');
const path = require('path');
const {
  findRepoRoot,
  getCommitLorePaths,
  loadJSON,
  getStagedFiles,
  getRecentCommits,
  getPrevComposite,
  getPrevNarratorFromPlotchain
} = require('./utils');

async function collectStoryContext(options) {
  const repoRoot = findRepoRoot();
  const lorePaths = getCommitLorePaths(repoRoot);
  
  const stagedFiles = getStagedFiles();
  const plotchain = loadJSON(lorePaths.plotchain, []);
  const compositeChain = loadJSON(lorePaths.compositeChain, { chain: [] });
  const characterSheets = loadJSON(lorePaths.charSheets, { characters: {} });
  const loreArcs = loadJSON(lorePaths.loreArcs, { arcs: {} });
  const recentCommits = getRecentCommits(5);
  const prevNarrator = getPrevNarratorFromPlotchain(plotchain, options.selectedNarrator?.name);
  const sidejokePool = loadJSON(lorePaths.sidejokes, { general: [] });
  const crossReferences = loadJSON(lorePaths.crossRefs, {});
  const narrativeParams = loadJSON(lorePaths.narrativeParams, { mood_pool: [] });
  
  let plotLoreContent = '';
  if (fs.existsSync(lorePaths.plotLore)) {
    plotLoreContent = fs.readFileSync(lorePaths.plotLore, 'utf8');
  }
  
  const prevComposite = getPrevComposite(compositeChain);
  
  return {
    impulse: options.impulse,
    customBody: options.customBody,
    selectedNarrator: options.selectedNarrator,
    finalAttitudes: options.finalAttitudes,
    mood: options.mood,
    stagedFiles,
    recentCommits,
    prevNarrator,
    plotchain,
    prevComposite,
    plotLoreContent: plotLoreContent.substring(0, 5000),
    loreArcs,
    sidejokePool,
    crossReferences,
    narrativeParams
  };
}

function buildStoryPrompt(context) {
  let narratorPrompt = '';
  if (context.selectedNarrator?.voice_traits) {
    narratorPrompt = `Sprich im Stil von ${context.selectedNarrator.name}: ${context.selectedNarrator.voice_traits}`;
  }
  if (context.finalAttitudes) {
    narratorPrompt += ` Aktuelle Laune: ${context.mood}. Einstellungen: ${JSON.stringify(context.finalAttitudes)}`;
  }

  const filesStr = context.stagedFiles.length > 0 
    ? context.stagedFiles.map(f => `- ${f}`).join('\n') 
    : '(keine Dateien gestaged)';

  const prevCommitsStr = context.recentCommits.length > 0 
    ? context.recentCommits.map(c => `- ${c.hash}: ${c.subject}`).join('\n') 
    : '(keine vorherigen Commits)';
  
  let loreArcsStr = '(keine Lore-Arcs verfügbar)';
  if (context.loreArcs?.arcs && Object.keys(context.loreArcs.arcs).length > 0) {
    loreArcsStr = Object.entries(context.loreArcs.arcs).map(([key, arc]) => `- ${key}: ${arc.description || 'Keine Beschreibung'}`).join('\n');
  }

  return `
Du bist ein narrativer Commit-Autor für das Projekt SyxBridge.

${narratorPrompt}

Schreibe eine **ORGANISCHE, DEUTSCHE GESCHICHTE** als Commit-Text! KEINE BULLET-POINTS, KEINE AUFLISTUNGEN!

Wichtige Regeln:
- SCHREIBE DEUTSCH!
- KEINE BULLET-POINTS!
- KEINE AUFLISTUNGEN!
- Nutze nur fließenden Prosa-Text!
- Baue ALLE gestagten Dateien NATÜRLICH in die Geschichte ein!
- Mache kausale Bezüge zu vorherigen Commits oder dem Plot-Lore!
- Erwähne den vorherigen Erzähler (${context.prevNarrator?.name || 'keiner'})!
- Behalte die Charakter-Stimme bei!
- Nutze Lore-Arcs als kontextuelle Hintergrundinformationen!
- Du kannst Sidejokes aus dem Sidejoke-Pool als Einstieg verwenden, falls passend!

Kontext:
USER-IMPULS (der Auftrag, der den Commit ausgelöst hat): "${context.impulse}"

GESTAGTE DATEIEN (müssen alle in die Geschichte eingebaut werden):
${filesStr}

ZUSÄTZLICHER KONTEXT (aus .body_text.txt):
${context.customBody || '(kein zusätzlicher Kontext)'}

LETZTE COMMITS (für kausale Bezüge):
${prevCommitsStr}

LORE-ARCS (als Hintergrundkontext):
${loreArcsStr}

NARRATOR-KONTEXT:
- Aktueller Erzähler: ${context.selectedNarrator?.name}
- Vorheriger Erzähler: ${context.prevNarrator?.name || 'keiner'}
- Laune: ${context.mood}

Erzeuge NUR den narrativen Commit-Text (keine Metadaten, keine Token)!
  `.trim();
}

async function generateStory(options) {
  const context = await collectStoryContext(options);
  const prompt = buildStoryPrompt(context);
  
  console.log('📜 Generiere narrative Commit-Geschichte...');
  console.log('   (Prompt-Vorschau):\n', prompt.substring(0, 500), '...');

  // TODO: Wir müssen hier den LLM-Client einbinden!
  // Zuerst geben wir einen Fallback-Text zurück, falls wir noch kein LLM haben
  return generateFallbackStory(context);
}

function generateFallbackStory(context) {
  let story = '';
  
  const narratorName = context.selectedNarrator?.name || 'Unbekannter Erzähler';
  
  if (context.prevNarrator?.name) {
    story += `Wo ${context.prevNarrator.name} aufgehört hat, fange ich an. `;
  }
  
  story += `Der User hat den Impuls gegeben: "${context.impulse}". `;
  story += 'Deshalb haben wir mehrere Änderungen vorgenommen. ';
  
  if (context.stagedFiles.length > 0) {
    if (context.stagedFiles.length === 1) {
      story += `Wir haben die Datei ${context.stagedFiles[0]} angefasst. `;
    } else if (context.stagedFiles.length <= 5) {
      story += 'Wir haben mehrere Dateien bearbeitet: ';
      story += context.stagedFiles.slice(0, -1).join(', ') + ' und ' + context.stagedFiles.at(-1);
      story += '. ';
    } else {
      story += 'Wir haben mehrere Dateien bearbeitet. ';
    }
  }
  
  if (context.customBody) {
    story += context.customBody + ' ';
  }
  
  story += 'Dies ist der nächste logische Schritt in der Geschichte von SyxBridge. ';
  story += `Erzählt von ${narratorName}, in der Laune ${context.mood}.`;
  
  return story;
}

module.exports = {
  collectStoryContext,
  buildStoryPrompt,
  generateStory
};
