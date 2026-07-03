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
    const metaLine = meta.length > 0 ? ` [${meta.join(' | ')}]` : '';
    return `${index + 1}. Source: "${item.protectedText}"`;
  }).join('\n');

  // Plugin-delegated prompt context: game name, style, rules.
  // Fallback: generische Defaults — kein Spielwissen im Core (v0.20 H3).
  const ctx = (buildBatchPrompt._plugin?.getPromptContext?.())
    ?? { gameName: 'Game', styleGuide: '', rules: [] };
  if (!buildBatchPrompt._plugin) {
    if (!buildBatchPrompt._warnedNoPlugin) {
      buildBatchPrompt._warnedNoPlugin = true;
      console.warn('[text-prompts] buildBatchPrompt: kein Plugin gesetzt — generischer Fallback aktiv.');
    }
  }

  // ── Language-specific prompt templates ────────────────────────────────────
  // If grammar_context file contains SYSTEM_MESSAGE / PROMPT_BATCH sections,
  // use them (with {gameName} and {count} placeholders). Otherwise fall back
  // to the English default templates.
  const systemMsg = (templates.system_message || '')
    .replace(/\{gameName\}/g, ctx.gameName)
    .replace(/\{targetLang\}/g, targetLang)
    .replace(/\{count\}/g, String(items.length))
    || `You are a localization expert for "${ctx.gameName}".`;

  const lines = [
    systemMsg,
    '',
    customPrompt ? customPrompt : '',
    'RULES:',
    '1. DO NOT CHANGE __SHLD_0__, __SHLD_1__, etc. — leave them exactly as is.',
    ...ctx.rules.map((r, i) => `${i + 2}. ${r}`),
    ctx.styleGuide ? `${ctx.rules.length + 2}. ${ctx.styleGuide}` : '',
    '',
    'RESPONSE FORMAT ONLY: JSON array of exactly ' + items.length + ' ' + targetLang + ' strings, no other text.',
    '',
    'TEXT TO TRANSLATE:',
    numbered
  ].filter(Boolean);

  if (strictTerms.length > 0) {
    lines.push('STRICT TERMINOLOGY RULES (MANDATORY):');
    strictTerms.forEach(t => {
      lines.push(`- Always translate "${t.source_term}" as "${t.target_term}"`);
    });
    lines.push('');
  }

  if (condensedContext) {
    lines.push('TERMINOLOGY & STYLE GUIDE:');
    lines.push(condensedContext);
    lines.push('');
  }

  lines.push('STRINGS TO TRANSLATE:');
  lines.push(numbered);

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
    const metaLine = meta.length > 0 ? ` [${meta.join(' | ')}]` : '';
    const originalLine = item.originalSource ? `Original: "${item.originalSource}"\n` : '';
    return `${index + 1}. ${originalLine}Current: "${item.protectedText}"`;
  }).join('\n');

  // Plugin-delegated prompt context for proofread prompts (v0.20 H1).
  const proofCtx = (buildProofreadPrompt._plugin?.getPromptContext?.())
    ?? { gameName: 'Game', styleGuide: '', rules: [] };

  // ── Language-specific proofread templates ───────────────────────────────
  const proofSystemMsg = (templates.system_message || '')
    .replace(/\{gameName\}/g, proofCtx.gameName)
    .replace(/\{targetLang\}/g, targetLang)
    .replace(/\{count\}/g, String(items.length))
    || `You are an editor for "${proofCtx.gameName}".`;

  const lines = [
    proofSystemMsg,
    '',
    customPrompt ? customPrompt : '',
    'RULES:',
    '1. Fix grammar, spelling, and awkward phrasing.',
    '2. DO NOT CHANGE __SHLD_0__, __SHLD_1__, etc. — leave them exactly as is.',
    proofCtx.styleGuide ? `3. ${proofCtx.styleGuide}` : '3. Keep consistent terminology and tone.',
    '4. Do NOT add new placeholders, tags, or markup.',
    '',
    'RESPONSE FORMAT ONLY: JSON array of exactly ' + items.length + ' polished ' + targetLang + ' strings, no other text.',
    '',
    'TEXT TO POLISH:',
    numbered
  ];

  if (strictTerms.length > 0) {
    lines.push('STRICT TERMINOLOGY RULES:');
    strictTerms.forEach(t => {
      lines.push(`- Must use "${t.target_term}" for "${t.source_term}"`);
    });
    lines.push('');
  }

  if (condensedContext) {
    lines.push('POLISHING GUIDE:');
    lines.push(condensedContext);
    lines.push('');
  }

  lines.push('STRINGS TO POLISH:');
  lines.push(numbered);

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
