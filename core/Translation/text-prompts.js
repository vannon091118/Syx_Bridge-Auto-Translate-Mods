/**
 * text-prompts.js — LLM Prompt-Building für Translation und Proofread
 *
 * S-009: Extrahiert aus text-core.js (~530 → ~350 LOC Ziel).
 * Enthält: normalizePromptItem, summarizeGrammarContext, buildBatchPrompt,
 *          buildProofreadPrompt.
 *
 * Alle Funktionen sind standalone — keine Closure-Abhängigkeiten.
 * buildBatchPrompt._plugin und buildProofreadPrompt._plugin werden
 * von index.js gesetzt (Function-Property-Pattern, unverändert).
 */

const { shieldPlaceholders } = require('./extractor');

/**
 * Normalize a prompt item to a consistent shape.
 * Accepts either a plain string or an object with source/key/type/etc.
 */
function normalizePromptItem(item) {
  if (typeof item === 'string') {
    return {
      source: item,
      key: '',
      type: '',
      relativePath: '',
      contextPacket: ''
    };
  }

  return {
    source: String(item && item.source ? item.source : ''),
    key: String(item && item.key ? item.key : ''),
    type: String(item && item.type ? item.type : ''),
    relativePath: String(item && item.relativePath ? item.relativePath : ''),
    contextPacket: String(item && item.contextPacket ? item.contextPacket : '')
  };
}

/**
 * Internal helper: protect placeholders in text via shieldPlaceholders.
 * Same logic as text-core.js protectPlaceholders() but self-contained
 * to avoid circular dependency.
 */
function _protectPlaceholders(text) {
  const source = String(text || '');
  const { shieldedText, map } = shieldPlaceholders(source);
  return {
    source,
    protectedText: shieldedText,
    placeholders: map
  };
}

/**
 * Parse a grammar_context file into structured sections.
 * Supports both legacy format (LANGUAGE & STYLE, TERMS, GRAMMAR, etc.)
 * and new prompt template sections (SYSTEM_MESSAGE, PROMPT_BATCH, PROMPT_PROOFREAD).
 *
 * Returns: { styleGuide: string, promptTemplates: { system, batch, proofread } }
 */
function parseGrammarContext(grammarContext) {
  const text = String(grammarContext || '').trim();
  if (!text) return { styleGuide: '', promptTemplates: {} };

  const lines = text
    .replace(/BEGIN_INPUT[\s\S]*$/i, '')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  // All recognized section headers (legacy + new prompt templates)
  const styleSections = new Set([
    'SPRACHE UND STIL:', 'LANGUAGE & STYLE:',
    'BEGRIFFE:', 'TERMS:', 'TERMINOLOGY:',
    'GRAMMATIK:', 'GRAMMAR:',
    'PLATZHALTER-SCHUTZ:', 'PLACEHOLDER PROTECTION:',
    'TAGS UND MARKUP:', 'TAGS & MARKUP:'
  ]);
  const templateSections = new Set([
    'SYSTEM_MESSAGE:', 'PROMPT_BATCH:', 'PROMPT_PROOFREAD:'
  ]);

  const result = { styleGuide: '', promptTemplates: {} };
  let currentSection = '';
  let currentIsTemplate = false;
  let styleLines = [];
  let templateLines = [];

  for (const line of lines) {
    if (line.endsWith(':') && line === line.toUpperCase()) {
      // Flush previous section
      if (currentSection && currentIsTemplate) {
        result.promptTemplates[currentSection.replace(/:$/, '').toLowerCase()] = templateLines.join('\n');
        templateLines = [];
      }

      if (styleSections.has(line)) {
        currentSection = line;
        currentIsTemplate = false;
      } else if (templateSections.has(line)) {
        currentSection = line;
        currentIsTemplate = true;
      } else {
        currentSection = '';
        currentIsTemplate = false;
      }
      continue;
    }

    if (!currentSection) continue;

    if (currentIsTemplate) {
      templateLines.push(line);
    } else {
      styleLines.push(line);
    }
  }
  // Flush last section
  if (currentSection && currentIsTemplate) {
    result.promptTemplates[currentSection.replace(/:$/, '').toLowerCase()] = templateLines.join('\n');
  }

  // Cap style guide at 28 lines (legacy behavior)
  result.styleGuide = styleLines.slice(0, 28).join('\n');

  return result;
}

/**
 * Legacy wrapper: returns just the condensed style guide string.
 * For backward compatibility with callers that only need the style text.
 */
function summarizeGrammarContext(grammarContext) {
  return parseGrammarContext(grammarContext).styleGuide;
}

function buildBatchPrompt(items, targetLang, grammarContext = '', strictTerms = [], customPrompt = '') {
  const parsed = parseGrammarContext(grammarContext);
  const condensedContext = parsed.styleGuide;
  const templates = parsed.promptTemplates;
  const shieldMaps = [];
  const protectedItems = items.map(item => {
    const normalized = normalizePromptItem(item);
    let pt = item.protectedText;
    let ph = item.placeholders;
    if (pt === undefined || ph === undefined) {
      const shield = _protectPlaceholders(normalized.source);
      pt = shield.protectedText;
      ph = shield.placeholders;
    }
    shieldMaps.push(ph);
    return {
      ...normalized,
      protectedText: pt
    };
  });

  const numbered = protectedItems.map((item, index) => {
    const meta = [];
    if (item.key) meta.push(`field=${item.key}`);
    if (item.contextPacket) meta.push(`ctx:${item.contextPacket}`);
    const metaSuffix = meta.length > 0 ? ` [${meta.join(' | ')}]` : '';
    return `${index + 1}. Source: "${item.protectedText}"${metaSuffix}`;
  }).join('\n');

  // Plugin-delegated prompt context: game name, style, rules.
  // Fallback: generische Defaults — kein Spielwissen im Core (v0.20 H3).
  // v0.27 Hot-Swap: _plugin may be a getter function OR an instance — normalize.
  const _pluginSlot = buildBatchPrompt._plugin;
  const _pluginInstance = typeof _pluginSlot === 'function' ? _pluginSlot() : _pluginSlot;
  const ctx = _pluginInstance?.getPromptContext?.()
    ?? { gameName: 'Game', styleGuide: '', rules: [] };
  if (!_pluginInstance) {
    if (!buildBatchPrompt._warnedNoPlugin) {
      buildBatchPrompt._warnedNoPlugin = true;
      console.warn('[text-prompts] buildBatchPrompt: kein Plugin gesetzt — generischer Fallback aktiv.');
    }
  }

  // ── Language-specific prompt_batch template ────────────────────────
  // Wenn die grammar_context-Datei eine PROMPT_BATCH-Sektion enthält,
  // wird diese als sprachspezifische Anweisung genutzt statt des
  // englischen Hardcodes. Fällt zurück auf Englisch wenn nicht vorhanden.
  // Die System-Message (Rollen-Definition) wird jetzt NUR im system-role
  // Prompt des API-Calls gesetzt (getGrammarContext()), nicht mehr
  // doppelt im User-Prompt.
  const batchTemplate = templates.prompt_batch;

  const lines = customPrompt ? [customPrompt] : [];

  if (batchTemplate) {
    const filled = batchTemplate
      .replace(/\{gameName\}/g, ctx.gameName)
      .replace(/\{targetLang\}/g, targetLang)
      .replace(/\{count\}/g, String(items.length));
    lines.push(filled);

    // Plugin-Regeln + Style-Guide anhängen (game-spezifisch, Englisch)
    if (ctx.rules.length > 0 || ctx.styleGuide) {
      lines.push('');
      const extras = [];
      ctx.rules.forEach((r, i) => extras.push(`${i + 1}. ${r}`));
      if (ctx.styleGuide) extras.push(`${ctx.rules.length + 1}. ${ctx.styleGuide}`);
      lines.push(...extras);
    }
  } else {
    // Fallback: englischer Hardcode (bestehendes Verhalten)
    lines.push(
      'RULES:',
      '1. EXACTLY 1 translation per string. NO recommendations. NO multiple choices. NO explanations.',
      '2. DO NOT modify placeholders (__SHLD_0__, __SHLD_1__, etc.) — leave them exactly as is.',
      ...ctx.rules.map((r, i) => `${i + 3}. ${r}`),
      ctx.styleGuide ? `${ctx.rules.length + 3}. ${ctx.styleGuide}` : '',
      `${(ctx.styleGuide ? ctx.rules.length + 3 : ctx.rules.length + 2) + 1}. CRITICAL: Respond ONLY with a raw JSON array of exactly ${items.length} ${targetLang} strings. NO markdown, NO code fences, NO explanation. Just: ["result 1", "result 2"]`,
    );
  }

  if (strictTerms.length > 0) {
    lines.push('', 'TERMINOLOGY (MANDATORY):');
    strictTerms.forEach(t => {
      lines.push(`- "${t.source_term}" → "${t.target_term}"`);
    });
  }

  if (condensedContext) {
    lines.push('', 'STYLE GUIDE:');
    lines.push(condensedContext);
  }

  lines.push('', 'STRINGS TO TRANSLATE:', numbered);

  return {
    prompt: lines.join('\n'),
    shieldMaps
  };
}

function buildProofreadPrompt(items, targetLang, grammarContext = '', strictTerms = [], customPrompt = '') {
  const parsed = parseGrammarContext(grammarContext);
  const condensedContext = parsed.styleGuide;
  const templates = parsed.promptTemplates;
  const shieldMaps = [];
  const protectedItems = items.map(item => {
    const normalized = normalizePromptItem(item);
    let pt = item.protectedText;
    let ph = item.placeholders;
    if (pt === undefined || ph === undefined) {
      const shield = _protectPlaceholders(normalized.source);
      pt = shield.protectedText;
      ph = shield.placeholders;
    }
    shieldMaps.push(ph);
    return {
      ...normalized,
      protectedText: pt,
      originalSource: item.originalSource || ''
    };
  });

  const numbered = protectedItems.map((item, index) => {
    const meta = [];
    if (item.contextPacket) meta.push(`ctx:${item.contextPacket}`);
    const metaSuffix = meta.length > 0 ? ` [${meta.join(' | ')}]` : '';
    const originalLine = item.originalSource ? `Original: "${item.originalSource}"\n` : '';
    return `${index + 1}. ${originalLine}Current: "${item.protectedText}"${metaSuffix}`;
  }).join('\n');

  // Plugin-delegated prompt context for proofread prompts (v0.20 H1).
  // v0.27: _plugin may be a getter function OR an instance — normalize.
  const _proofPluginSlot = buildProofreadPrompt._plugin;
  const _proofPluginInstance = typeof _proofPluginSlot === 'function' ? _proofPluginSlot() : _proofPluginSlot;
  const proofCtx = _proofPluginInstance?.getPromptContext?.()
    ?? { gameName: 'Game', styleGuide: '', rules: [] };

  // ── Language-specific prompt_proofread template ────────────────────
  // Wenn die grammar_context-Datei eine PROMPT_PROOFREAD-Sektion enthält,
  // wird diese als sprachspezifische Anweisung genutzt statt des
  // englischen Hardcodes. Fällt zurück auf Englisch wenn nicht vorhanden.
  // Die System-Message (Rollen-Definition) wird jetzt NUR im system-role
  // Prompt des API-Calls gesetzt, nicht mehr doppelt im User-Prompt.
  const proofreadTemplate = templates.prompt_proofread;

  const lines = customPrompt ? [customPrompt] : [];

  if (proofreadTemplate) {
    const filled = proofreadTemplate
      .replace(/\{gameName\}/g, proofCtx.gameName)
      .replace(/\{targetLang\}/g, targetLang)
      .replace(/\{count\}/g, String(items.length));
    lines.push(filled);

    if (proofCtx.styleGuide) {
      lines.push('', proofCtx.styleGuide);
    }
  } else {
    // Fallback: englischer Hardcode (bestehendes Verhalten)
    lines.push(
      'RULES:',
      '1. Fix grammar/spelling. EXACTLY 1 polished version per string. NO options. NO explanations.',
      '2. DO NOT modify placeholders (__SHLD_0__, __SHLD_1__, etc.) — leave them exactly as is.',
      proofCtx.styleGuide ? `3. ${proofCtx.styleGuide}` : '3. Keep consistent terminology and tone.',
      '4. Do NOT add new placeholders, tags, or markup.',
      `5. CRITICAL: Respond ONLY with a raw JSON array of exactly ${items.length} strings. NO markdown, NO code fences, NO explanation. Just: ["result 1", "result 2"]`,
    );
  }

  if (strictTerms.length > 0) {
    lines.push('', 'TERMINOLOGY (MANDATORY):');
    strictTerms.forEach(t => {
      lines.push(`- "${t.source_term}" → "${t.target_term}"`);
    });
  }

  if (condensedContext) {
    lines.push('', 'STYLE GUIDE:');
    lines.push(condensedContext);
  }

  lines.push('', 'STRINGS TO POLISH:', numbered);

  return {
    prompt: lines.join('\n'),
    shieldMaps
  };
}

module.exports = {
  normalizePromptItem,
  parseGrammarContext,
  summarizeGrammarContext,
  buildBatchPrompt,
  buildProofreadPrompt
};
