#!/usr/bin/env node
/**
 * quality_benchmark.js — Provider Quality Benchmark
 *
 * Vergleicht Übersetzungsqualität über mehrere Provider/Modelle.
 * Testet: Placeholder-Erhaltung, deutsche Grammatik, Bedeutungstreue, Geschwindigkeit.
 *
 * USAGE:
 *   node scripts/quality_benchmark.js                  → Full run (alle Provider)
 *   node scripts/quality_benchmark.js --puter-only     → Nur Puter-Modelle
 *   node scripts/quality_benchmark.js --no-puter       → Ohne Puter
 *   node scripts/quality_benchmark.js --json           → JSON Output
 *   node scripts/quality_benchmark.js --model claude-sonnet-5  → Nur ein Modell
 *   node scripts/quality_benchmark.js --help
 */

/* shieldMaps is destructured from buildBatchPrompt() in translation/text-prompts.js
   and propagated through callProvider()'s result object. No global declaration
   needed — it's now properly scoped as a const inside callProvider(). */

const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { buildBatchPrompt } = require('../Translation/text-prompts');
const { restorePlaceholders } = require('../Translation/extractor');

const CORE_DIR = path.join(__dirname, '..');
const ENV_PATH = path.join(CORE_DIR, '.env');

// Minimal plugin for prompt context — makes benchmark prompts match production.
// Songs of Syx plugin is used as default since the test cases are SoS-themed.
buildBatchPrompt._plugin = {
  getPromptContext: () => ({
    gameName: 'Songs of Syx',
    styleGuide: 'Use a medieval, professional, and slightly gritty tone. Avoid modern corporate language.',
    rules: [
      'PRESERVE TAGS: Keep all tokens like [[0]], [[1]], etc. EXACTLY unchanged and in their correct grammatical position.',
      'PRESERVE PLACEHOLDERS: Keep {0}, $VAR, %s EXACTLY unchanged.',
      'CRITICAL: Respond ONLY with a raw JSON array of strings. NO markdown, NO code fences, NO explanation. Just: ["result 1", "result 2"]'
    ]
  })
};

// ── CLI Args ────────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const isJson = args.includes('--json');
const isHelp = args.includes('--help') || args.includes('-h');
const puterOnly = args.includes('--puter-only');
const noPuter = args.includes('--no-puter');
const singleModel = args.includes('--model') ? args[args.indexOf('--model') + 1] : null;

if (isHelp) {
  console.log(`
📊 quality_benchmark.js — SyxBridge Provider Quality Benchmark

USAGE:
  node scripts/quality_benchmark.js                  → Full run
  node scripts/quality_benchmark.js --puter-only     → Nur Puter-Modelle
  node scripts/quality_benchmark.js --no-puter       → Ohne Puter
  node scripts/quality_benchmark.js --json           → JSON Output
  node scripts/quality_benchmark.js --model NAME     → Nur ein Modell
  node scripts/quality_benchmark.js --help

VERGLEICHT:
  Puter:   claude-sonnet-5, gpt-4o-mini, gemini-2.5-flash, deepseek-chat
  Groq:    llama-3.3-70b-versatile (Free Tier)
  OpenRouter: openrouter/free
  NVIDIA:  meta/llama-3.1-8b-instruct
`);
  process.exit(0);
}

// ── .env Loading ────────────────────────────────────────────────────────────
function loadEnv() {
  const env = {};
  if (!fs.existsSync(ENV_PATH)) {
    console.error(`❌ .env nicht gefunden: ${ENV_PATH}`);
    process.exit(1);
  }
  const raw = fs.readFileSync(ENV_PATH, 'utf-8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith('\'') && val.endsWith('\''))) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

function parseKeys(raw) {
  if (!raw) return [];
  return raw.split(',').map(k => k.trim()).filter(Boolean).map(k => {
    if (k.includes('::')) return k.split('::').pop().trim();
    return k;
  });
}

// ── Test Cases ──────────────────────────────────────────────────────────────
// 12 representative game texts covering different scenarios:
// UI strings, lore, items, skills, dialogue, placeholders, proper nouns
const TEST_CASES = [
  {
    id: 'UI-01',
    category: 'UI',
    source: 'The city treasury is empty.',
    expected: 'Die Stadtkasse ist leer.',
    note: 'Simple UI string'
  },
  {
    id: 'UI-02',
    category: 'UI',
    source: 'Not enough resources to build [[0]].',
    expected: 'Nicht genug Ressourcen, um [[0]] zu bauen.',
    note: 'Must preserve [[0]] placeholder'
  },
  {
    id: 'UI-03',
    category: 'UI',
    source: '[[0]] citizens are starving and demand food!',
    expected: '[[0]] Bürger hungern und verlangen Nahrung!',
    note: 'Placeholder + exclamation'
  },
  {
    id: 'LORE-01',
    category: 'Lore',
    source: 'The ancient temple was built by the Toccan Empire during the Age of Sorrows.',
    expected: 'Der alte Tempel wurde vom Toccanischen Reich im Zeitalter der Schmerzen erbaut.',
    note: 'Proper nouns (Toccan Empire), historical tone'
  },
  {
    id: 'LORE-02',
    category: 'Lore',
    source: 'A dark presence lurks beneath the mountain, feeding on the despair of those who dare to enter.',
    expected: 'Eine dunkle Präsenz lauert unter dem Berg und nährt sich von der Verzweiflung derer, die es wagen einzutreten.',
    note: 'Atmospheric/evocative prose'
  },
  {
    id: 'ITEM-01',
    category: 'Item',
    source: 'A legendary sword forged in dragon fire. +15 Attack, +5 Fire Resistance.',
    expected: 'Ein legendäres Schwert, geschmiedet im Drachenfeuer. +15 Angriff, +5 Feuerresistenz.',
    note: 'Stats + fantasy vocabulary'
  },
  {
    id: 'ITEM-02',
    category: 'Item',
    source: 'This potion restores [[0]] health over [[1]] seconds.',
    expected: 'Dieser Trank stellt [[0]] Gesundheit über [[1]] Sekunden wieder her.',
    note: 'Two placeholders, game mechanic'
  },
  {
    id: 'SKILL-01',
    category: 'Skill',
    source: 'Master the art of diplomacy to unlock advanced trade routes and reduce tribute costs by [[0]]%.',
    expected: 'Meistere die Kunst der Diplomatie, um erweiterte Handelsrouten freizuschalten und Tributkosten um [[0]]% zu senken.',
    note: 'Long sentence + percentage placeholder'
  },
  {
    id: 'DIALOG-01',
    category: 'Dialog',
    source: '"I have served this kingdom for forty years," the general said, "and I will not see it fall to ruin."',
    expected: '"Ich habe diesem Reich vierzig Jahre gedient," sagte der General, "und ich werde nicht zulassen, dass es in Ruinen fällt."',
    note: 'Direct speech, character voice'
  },
  {
    id: 'DIALOG-02',
    category: 'Dialog',
    source: 'The emissary from Quald just arrived. Shall I send them to the throne room?',
    expected: 'Der Gesandte aus Quald ist gerade angekommen. Soll ich ihn in den Thronsaal schicken?',
    note: 'Proper noun (Quald), gender agreement'
  },
  {
    id: 'TECH-01',
    category: 'Technical',
    source: 'Happiness: +[[0]] (from luxury goods)\nHappiness: -[[1]] (from overcrowding)',
    expected: 'Zufriedenheit: +[[0]] (durch Luxusgüter)\nZufriedenheit: -[[1]] (durch Überbevölkerung)',
    note: 'Multi-line, +/- signs, multiple placeholders'
  },
  {
    id: 'COMPLEX-01',
    category: 'Complex',
    source: 'The [[0]] of [[1]] has declared war on [[2]]. Their armies, numbering [[3]] strong, march toward our borders.',
    expected: 'Die [[0]] von [[1]] hat [[2]] den Krieg erklärt. Ihre Armeen, [[3]] Mann stark, marschieren auf unsere Grenzen zu.',
    note: '4 placeholders, complex sentence structure'
  }
];

// ── Provider Definitions ────────────────────────────────────────────────────
const PUTER_BASE = 'https://api.puter.com/puterai/openai/v1/chat/completions';

// ── Translation Call ────────────────────────────────────────────────────────
 
async function callProvider(providerConfig, texts) {
  const { id, model, url, apiKey, timeout } = providerConfig;
  const startedAt = Date.now();

  // Use production prompt-builder (text-prompts.js) for representative results.
  // Items are plain strings — buildBatchPrompt handles shielding + numbering.
  const buildResult = buildBatchPrompt(
    texts.map(t => ({ source: t })),
    'German',      // targetLang
    '',            // grammarContext (empty = English fallback)
    [],            // strictTerms
    ''             // customPrompt
  );
  const prompt = buildResult.prompt;
  const shieldMaps = buildResult.shieldMaps || [];

  const payload = {
    model,
    messages: [
      { role: 'system', content: 'You are a professional game translator. Translate from English to German. CRITICAL: Respond ONLY with a raw JSON array of strings. NO markdown, NO code fences, NO explanation. Just: ["result 1", "result 2"]' },
      { role: 'user', content: prompt }
    ],
    temperature: 0.1,
    max_tokens: 4000
  };

  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

  try {
    const response = await axios.post(url, payload, {
      headers,
      timeout: timeout || 60000
    });

    const elapsed = Date.now() - startedAt;
    const raw = response.data.choices?.[0]?.message?.content ?? '';

    // Parse JSON array from response
    let translations;
    try {
      // Strip markdown code fences if present
      const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      translations = JSON.parse(cleaned);
    } catch (parseErr) {
      // Try to extract array from response
      const match = raw.match(/\[[\s\S]*\]/);
      if (match) {
        try { translations = JSON.parse(match[0]); } catch (_) {
          translations = null;
        }
      }
    }

    if (!Array.isArray(translations)) {
      return { id, model, ok: false, error: 'JSON parse failed', raw: raw.substring(0, 200), ms: elapsed };
    }

    return { id, model, ok: true, translations, shieldMaps, ms: elapsed };
  } catch (e) {
    const elapsed = Date.now() - startedAt;
    const status = e.response?.status || 0;
    const detail = e.response?.data?.error?.message || e.message;
    return { id, model, ok: false, error: `HTTP ${status}: ${detail}`, ms: elapsed };
  }
}

// ── Quality Scoring ─────────────────────────────────────────────────────────
function scoreTranslation(source, translation, expected) {
  const scores = {};
  const issues = [];

  // 1. Placeholder Preservation (0-100)
  const placeholders = source.match(/\[\[\d+\]\]/g) || [];
  if (placeholders.length > 0) {
    let preserved = 0;
    for (const ph of placeholders) {
      if (translation.includes(ph)) preserved++;
    }
    scores.placeholder = Math.round((preserved / placeholders.length) * 100);
    if (scores.placeholder < 100) {
      issues.push(`Missing ${placeholders.length - preserved} placeholder(s)`);
    }
  } else {
    scores.placeholder = 100; // No placeholders to preserve
  }

  // 2. Non-empty (binary)
  scores.nonEmpty = (translation && translation.trim().length > 0) ? 100 : 0;

  // 3. Not source copy (should actually be translated)
  scores.translated = (translation.trim().toLowerCase() !== source.trim().toLowerCase()) ? 100 : 0;
  if (!scores.translated) issues.push('Source copied unchanged');

  // 4. Length ratio check (German is ~10-30% longer than English)
  const ratio = translation.length / source.length;
  scores.lengthRatio = (ratio >= 0.5 && ratio <= 3.0) ? 100 : (ratio >= 0.3 ? 60 : 20);
  if (ratio < 0.5) issues.push('Translation suspiciously short');
  if (ratio > 3.0) issues.push('Translation suspiciously long');

  // 5. Expected similarity (fuzzy match against reference)
  if (expected) {
    const similarity = fuzzyMatch(translation, expected);
    scores.expectedMatch = Math.round(similarity * 100);
    if (scores.expectedMatch < 50) issues.push('Low similarity to expected translation');
  } else {
    scores.expectedMatch = null;
  }

  // 6. German language indicators (Umlaute, common patterns)
  const germanIndicators = /[äöüßÄÖÜ]/;
  const germanWords = /\b(der|die|das|und|ist|ein|eine|von|zu|für|mit|den|des|dem|nicht|sich|auf|auch|werden|hat|oder|wird|können|nach|wie|über|noch)\b/i;
  const germanMatches = (translation.match(germanWords) || []).length;
  scores.germanCheck = germanMatches >= 1 ? 100 : (germanIndicators.test(translation) ? 70 : 0);
  if (!scores.germanCheck) issues.push('No German words detected');

  // 7. Special chars preserved (quotes, newlines, +/-)
  const specialChars = source.match(/[""\n+\-%]/g) || [];
  if (specialChars.length > 0) {
    let kept = 0;
    for (const ch of specialChars) {
      if (translation.includes(ch)) kept++;
    }
    scores.specialChars = Math.round((kept / specialChars.length) * 100);
  } else {
    scores.specialChars = 100;
  }

  // Weighted total score
  const weights = { placeholder: 25, nonEmpty: 10, translated: 10, lengthRatio: 5, expectedMatch: 30, germanCheck: 15, specialChars: 5 };
  let totalWeight = 0;
  let totalScore = 0;
  for (const [key, weight] of Object.entries(weights)) {
    if (scores[key] !== null && scores[key] !== undefined) {
      totalScore += scores[key] * weight;
      totalWeight += weight;
    }
  }
  scores.total = totalWeight > 0 ? Math.round(totalScore / totalWeight) : 0;

  return { scores, issues };
}

// Simple fuzzy match (normalized edit distance ratio)
function fuzzyMatch(a, b) {
  if (!a || !b) return 0;
  const na = a.toLowerCase().replace(/\s+/g, ' ').trim();
  const nb = b.toLowerCase().replace(/\s+/g, ' ').trim();
  if (na === nb) return 1.0;

  // Token overlap (Jaccard)
  const tokensA = new Set(na.split(/\s+/));
  const tokensB = new Set(nb.split(/\s+/));
  const intersection = new Set([...tokensA].filter(t => tokensB.has(t)));
  const union = new Set([...tokensA, ...tokensB]);
  const jaccard = union.size > 0 ? intersection.size / union.size : 0;

  // Character trigram overlap
  const trigrams = (s) => {
    const set = new Set();
    for (let i = 0; i <= s.length - 3; i++) set.add(s.substring(i, i + 3));
    return set;
  };
  const triA = trigrams(na);
  const triB = trigrams(nb);
  const triInter = new Set([...triA].filter(t => triB.has(t)));
  const triUnion = new Set([...triA, ...triB]);
  const triSim = triUnion.size > 0 ? triInter.size / triUnion.size : 0;

  return Math.max(jaccard, triSim);
}

// ── Main ────────────────────────────────────────────────────────────────────
async function main() {
  const env = loadEnv();
  const groqKey = parseKeys(env.GROQ_KEY || env.GROQ_KEYS)[0];
  const orKey = parseKeys(env.OPENROUTER_KEY || env.OPENROUTER_KEYS)[0];
  const nvidiaKey = parseKeys(env.NVIDIA_KEY || env.NVIDIA_KEYS)[0];

  // Define providers
  const providers = [];

  if (!noPuter) {
    const puterToken = parseKeys(env.PUTER_KEY || env.PUTER_KEYS || env.PUTER_TOKEN)[0];
    if (puterToken) {
      providers.push(
        { id: 'puter-claude', model: 'claude-sonnet-5', url: PUTER_BASE, apiKey: puterToken, timeout: 90000 },
        { id: 'puter-gpt4o-mini', model: 'gpt-4o-mini', url: PUTER_BASE, apiKey: puterToken, timeout: 60000 },
        { id: 'puter-gemini-flash', model: 'gemini-2.5-flash', url: PUTER_BASE, apiKey: puterToken, timeout: 60000 },
        { id: 'puter-deepseek', model: 'deepseek-chat', url: PUTER_BASE, apiKey: puterToken, timeout: 90000 }
      );
    } else {
      console.warn('⚠️  Kein PUTER_KEY/PUTER_TOKEN in .env gefunden. Puter-Provider werden übersprungen.');
    }
  }

  if (!puterOnly) {
    if (groqKey) {
      providers.push({ id: 'groq', model: 'llama-3.3-70b-versatile', url: 'https://api.groq.com/openai/v1/chat/completions', apiKey: groqKey, timeout: 60000 });
    }
    if (orKey) {
      providers.push({ id: 'openrouter', model: 'openrouter/auto', url: 'https://openrouter.ai/api/v1/chat/completions', apiKey: orKey, timeout: 90000 });
    }
    if (nvidiaKey) {
      providers.push({ id: 'nvidia', model: 'meta/llama-3.1-8b-instruct', url: 'https://integrate.api.nvidia.com/v1/chat/completions', apiKey: nvidiaKey, timeout: 90000 });
    }
  }

  // Filter to single model if specified
  const activeProviders = singleModel
    ? providers.filter(p => p.model.includes(singleModel) || p.id.includes(singleModel))
    : providers;

  if (activeProviders.length === 0) {
    console.error('❌ No providers available. Check .env keys or CLI flags.');
    process.exit(1);
  }

  // Extract source texts
  const sourceTexts = TEST_CASES.map(tc => tc.source);

  // Header
  if (!isJson) {
    console.log('\n📊 SyxBridge Quality Benchmark');
    console.log('═'.repeat(70));
    console.log(`  Test cases: ${TEST_CASES.length}   Providers: ${activeProviders.length}`);
    console.log(`  ${TEST_CASES.map(tc => tc.category).filter((v, i, a) => a.indexOf(v) === i).join(', ')}`);
    console.log('═'.repeat(70));
  }

  // Run benchmarks sequentially (avoid rate limits)
  const results = [];
  for (const provider of activeProviders) {
    if (!isJson) {
      process.stdout.write(`\n⏳ ${provider.id} (${provider.model})...`);
    }

    const result = await callProvider(provider, sourceTexts);

    if (result.ok) {
      // Restore shielded placeholders (__SHLD_0__ → [[0]]) before scoring.
      // buildBatchPrompt shields placeholders internally; scoring expects the
      // original [[0]] format, so we must restore before scoreTranslation().
      const restoredTranslations = result.translations.map((t, i) => {
        const restored = restorePlaceholders(t || '', (result.shieldMaps || [])[i] || {});
        return restored.restored;
      });

      // Score each translation
      const scored = [];
      for (let i = 0; i < TEST_CASES.length; i++) {
        const tc = TEST_CASES[i];
        const translation = restoredTranslations[i] || '';
        const { scores, issues } = scoreTranslation(tc.source, translation, tc.expected);
        scored.push({
          id: tc.id,
          source: tc.source,
          translation,
          expected: tc.expected,
          scores,
          issues
        });
      }

      const avgScore = Math.round(scored.reduce((sum, s) => sum + s.scores.total, 0) / scored.length);
      const avgTime = Math.round(result.ms / TEST_CASES.length);

      results.push({
        id: provider.id,
        model: provider.model,
        ok: true,
        avgScore,
        avgMsPerItem: avgTime,
        totalMs: result.ms,
        items: scored
      });

      if (!isJson) {
        process.stdout.write(` ✅ Score: ${avgScore}/100 (${result.ms}ms)`);
      }
    } else {
      results.push({
        id: provider.id,
        model: provider.model,
        ok: false,
        error: result.error,
        ms: result.ms
      });
      if (!isJson) {
        process.stdout.write(` ❌ ${result.error}`);
      }
    }

    // Small delay between providers to avoid rate limits
    await new Promise(r => setTimeout(r, 500));
  }

  // ── Output ──────────────────────────────────────────────────────────────
  if (isJson) {
    console.log(JSON.stringify(results, null, 2));
    return;
  }

  // Summary table
  console.log('\n\n' + '═'.repeat(70));
  console.log('  RESULTS SUMMARY');
  console.log('═'.repeat(70));

  const okResults = results.filter(r => r.ok).sort((a, b) => b.avgScore - a.avgScore);

  // Header
  const header = '  Rank │ Provider            │ Model                 │ Score │ Avg/Item │ Total  ';
  const sep =    '───────┼─────────────────────┼───────────────────────┼───────┼──────────┼────────';
  console.log(header);
  console.log(sep);

  for (let i = 0; i < okResults.length; i++) {
    const r = okResults[i];
    const rank = `  #${i + 1}  `.padEnd(6);
    const prov = r.id.padEnd(19);
    const mod = r.model.padEnd(21);
    const score = `${r.avgScore}/100`.padEnd(5);
    const avgMs = `${r.avgMsPerItem}ms`.padEnd(8);
    const totalMs = `${r.totalMs}ms`.padEnd(6);
    const bar = '█'.repeat(Math.round(r.avgScore / 10)) + '░'.repeat(10 - Math.round(r.avgScore / 10));
    console.log(`${rank}│ ${prov} │ ${mod} │ ${score} │ ${avgMs} │ ${totalMs} ${bar}`);
  }

  // Failed providers
  const failed = results.filter(r => !r.ok);
  if (failed.length > 0) {
    console.log(sep);
    for (const r of failed) {
      console.log(`  ❌   │ ${r.id.padEnd(19)} │ ${r.model.padEnd(21)} │ ERROR │          │ ${r.error.substring(0, 30)}`);
    }
  }

  // Detailed per-test-case breakdown
  if (okResults.length > 0) {
    console.log('\n' + '═'.repeat(70));
    console.log('  DETAILED SCORES (by test case)');
    console.log('═'.repeat(70));

    // Header with provider IDs
    const colW = 10;
    const idCol = 'TestCase'.padEnd(12);
    const provHeader = okResults.map(r => r.id.substring(0, colW).padEnd(colW)).join(' │ ');
    console.log(`\n  ${idCol} │ ${provHeader}`);
    console.log(`  ${'─'.repeat(12)}─┼─${okResults.map(() => '─'.repeat(colW)).join('─┼─')}`);

    for (let i = 0; i < TEST_CASES.length; i++) {
      const tc = TEST_CASES[i];
      const scores = okResults.map(r => {
        const item = r.items[i];
        if (!item) return 'N/A'.padEnd(colW);
        const s = item.scores.total;
        const color = s >= 80 ? '🟢' : (s >= 60 ? '🟡' : '🔴');
        return `${color}${s}`.padEnd(colW);
      }).join(' │ ');
      console.log(`  ${tc.id.padEnd(12)} │ ${scores}`);
    }

    // Category averages
    const categories = [...new Set(TEST_CASES.map(tc => tc.category))];
    console.log(`\n  ${'─'.repeat(12)}─┼─${okResults.map(() => '─'.repeat(colW)).join('─┼─')}`);

    for (const cat of categories) {
      const catIndices = TEST_CASES.map((tc, i) => tc.category === cat ? i : -1).filter(i => i >= 0);
      const catScores = okResults.map(r => {
        const scores = catIndices.map(i => r.items[i]?.scores?.total || 0);
        const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
        return String(avg).padEnd(colW);
      }).join(' │ ');
      console.log(`  ${`[${cat}]`.padEnd(12)} │ ${catScores}`);
    }
  }

  // Sample translations (best provider vs worst)
  if (okResults.length >= 2) {
    const best = okResults[0];
    const worst = okResults[okResults.length - 1];

    console.log('\n' + '═'.repeat(70));
    console.log(`  SAMPLE COMPARISON: ${best.id} (best) vs ${worst.id} (worst)`);
    console.log('═'.repeat(70));

    for (let i = 0; i < Math.min(5, TEST_CASES.length); i++) {
      const tc = TEST_CASES[i];
      const bestT = best.items[i]?.translation || '(N/A)';
      const worstT = worst.items[i]?.translation || '(N/A)';
      console.log(`\n  [${tc.id}] ${tc.source}`);
      console.log(`  🟢 ${best.id}: ${bestT}`);
      console.log(`  🔴 ${worst.id}: ${worstT}`);
      if (best.items[i]?.issues.length > 0) {
        console.log(`     ⚠️  Best issues: ${best.items[i].issues.join(', ')}`);
      }
    }
  }

  // Winner announcement
  if (okResults.length > 0) {
    console.log('\n' + '═'.repeat(70));
    console.log(`  🏆 WINNER: ${okResults[0].id} (${okResults[0].model}) — Score: ${okResults[0].avgScore}/100`);
    console.log(`  ⏱️  FASTEST: ${okResults.reduce((a, b) => a.avgMsPerItem < b.avgMsPerItem ? a : b).id} (${Math.round(okResults.reduce((a, b) => a.avgMsPerItem < b.avgMsPerItem ? a : b).avgMsPerItem)}ms/item)`);
    if (okResults.find(r => r.id.startsWith('puter'))) {
      const bestPuter = okResults.find(r => r.id.startsWith('puter'));
      const bestPaid = okResults.find(r => !r.id.startsWith('puter'));
      if (bestPuter && bestPaid) {
        const diff = bestPuter.avgScore - bestPaid.avgScore;
        console.log(`  💰 Puter vs Paid: ${diff >= 0 ? '+' : ''}${diff} points (${diff >= 0 ? 'Puter wins' : 'Paid wins'})`);
      }
    }
    console.log('═'.repeat(70));
  }
}

main().catch(e => {
  console.error(`❌ FATAL: ${e.message}`);
  process.exit(1);
});
