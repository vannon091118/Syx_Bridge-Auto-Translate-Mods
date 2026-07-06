'use strict';

// ─── PROVIDER_REGISTRY — Single Source of Truth for ALL 10 Providers ─────
// Every Provider MUST be listed here. No implicit providers allowed.
// Pattern: { type, defaultModel, fetchMethod, costClass, limits, capabilities }
// Missing provider = INCOMPLETE code (immediately visible in diff).
// Used by: router.js (isFreeModel, estimateCostClass, supportsRole),
//   config-runtime.js (fetchModelsFor, getDefaultModelForProvider),
//   client-factory.js (getBatchProfile, PROVIDER_CHAT_CONFIG).
const PROVIDER_REGISTRY = {
  openrouter:   { type: 'cloud', defaultModel: 'openrouter/free',       fetchMethod: 'fetchOpenRouterModels', costClass: 4,  limits: { items: 10, chars: 1800, pItems: 6, pChars: 1200 }, caps: { translate: true, audit: true, polish: true, compare: true, review: true } },
  openai:       { type: 'cloud', defaultModel: 'gpt-4o-mini',          fetchMethod: 'fetchOpenAIModels',     costClass: 5,  limits: { items: 10, chars: 1800, pItems: 6, pChars: 1200 }, caps: { translate: true, audit: true, polish: true, compare: true, review: true } },
  groq:         { type: 'cloud', defaultModel: 'llama-3.1-8b-instant',  fetchMethod: 'fetchGroqModels',       costClass: 4,  limits: { items: 8,  chars: 1200, pItems: 5, pChars: 900 },  caps: { translate: true, audit: true, polish: true, compare: true, review: true } },
  gemini:       { type: 'cloud', defaultModel: 'gemini-2.5-flash-lite', fetchMethod: 'fetchGeminiModels',     costClass: 5,  limits: { items: 8,  chars: 1500, pItems: 5, pChars: 1000 }, caps: { translate: true, audit: true, polish: true, compare: true, review: true } },
  nvidia:       { type: 'cloud', defaultModel: 'auto',                  fetchMethod: 'fetchNvidiaModels',     costClass: 4,  limits: { items: 15, chars: 3000, pItems: 10, pChars: 2200 }, caps: { translate: true, audit: true, polish: true, compare: true, review: true } },
  puter:        { type: 'cloud', defaultModel: 'deepseek-chat',         fetchMethod: 'fetchPuterModels',     costClass: 2,  limits: { items: 10, chars: 1800, pItems: 6, pChars: 1200 }, caps: { translate: true, audit: true, polish: true, compare: true, review: true } },
  custom_api:   { type: 'cloud', defaultModel: 'auto',                  fetchMethod: 'fetchCustomApiModels',  costClass: 3,  limits: { items: 10, chars: 1800, pItems: 6, pChars: 1200 }, caps: { translate: true, audit: true, polish: true, compare: true, review: true } },
  ollama:       { type: 'local', defaultModel: 'llama3.2',              fetchMethod: 'fetchOllamaModels',     costClass: 1,  limits: { items: 12, chars: 1800, pItems: 8, pChars: 1200 }, caps: { translate: true, audit: true, polish: true, compare: true, review: true } },
  google_free:  { type: 'local', defaultModel: 'google-translate-free', fetchMethod: null,                    costClass: 9,  limits: { items: 8,  chars: 1200, pItems: 8, pChars: 1200 }, caps: { translate: true, audit: false, polish: false, compare: false, review: false } },
  argos:        { type: 'local', defaultModel: 'argos-translate-local', fetchMethod: null,                    costClass: 10, limits: { items: 10, chars: 1500, pItems: 10, pChars: 1500 }, caps: { translate: true, audit: false, polish: false, compare: false, review: false } }
};

// Backward-compatible aliases (existing code references)
const PROVIDER_CAPABILITIES = Object.fromEntries(
  Object.entries(PROVIDER_REGISTRY).map(([id, reg]) => [id, reg.caps])
);
const PROVIDER_DEFAULTS = Object.fromEntries(
  Object.entries(PROVIDER_REGISTRY).map(([id, reg]) => [id, reg.defaultModel])
);

// ─── Free-Model Static Lists (Fallback when no API cache) ───────────────
// NVIDIA: API provides NO Free-Tier flag → static list as fallback.
//   Cache is filled via fetchNvidiaModels() with all available models
//   (since NVIDIA keys only access Free-Tier models).
// Groq: All models in Free-Tier → null = Wildcard.
// Gemini: API provides NO Free-Tier flag → static list as fallback.
//   Cache is filled via fetchGeminiModels().
const NVIDIA_FREE_MODELS = new Set([
  'meta/llama-3.3-70b-instruct',
  'meta/llama-3.1-8b-instruct',
  'nvidia/llama-3.1-nemotron-70b-instruct',
]);

const GEMINI_FREE_MODELS = new Set([
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash-lite-preview',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-1.5-flash',
  'gemini-1.5-flash-8b',
  'gemini-1.5-pro',
]);

// ─── Free-Model Caches (OpenRouter → NVIDIA → Gemini, consistent pattern) ─
let _openRouterFreeCache = null;
let _nvidiaFreeCache = null;
let _geminiFreeCache = null;

function setOpenRouterFreeModels(modelIds) {
  _openRouterFreeCache = new Set(modelIds.map(m => m.toLowerCase()));
}

function setNvidiaFreeModels(modelIds) {
  _nvidiaFreeCache = new Set(modelIds.map(m => m.toLowerCase()));
}

function setGeminiFreeModels(modelIds) {
  _geminiFreeCache = new Set(modelIds.map(m => m.toLowerCase()));
}

// ─── Item 0d: Dynamic Model Scoring ─────────────────────────────────────
// Computes a dynamic quality score for Provider+Model+Task from DB metrics.
// Higher score = better model for this task.
// Factors:
//   - avg_quality (0-100) — primary quality signal
//   - success_rate (0-1) — reliability bonus
//   - latency_score (0-100) — speed bonus (lower latency = higher score)
//   - recency_weight — exponential decay for stale data
//   - provider_health — failure rate penalty
//   - task_type_weight — task-specific calibration
// Fallback when no metrics: inverted cost class (cheaper providers preferred).
function getDynamicScore(provider, model, taskType, metricsSnapshot) {
  if (!metricsSnapshot || !provider || !model) {
    return 100 - (estimateCostClass(provider, model) * 10);
  }

  const key = `${provider}:${model}:${taskType}`;
  const m = metricsSnapshot[key];

  // No metrics or too few data points (<10 calls) → cost-based fallback
  if (!m || m.total_calls < 10) {
    return 100 - (estimateCostClass(provider, model) * 10);
  }

  // ── Primary: avg_quality (0-100) ──────────────────────────────────────
  const quality = Math.max(0, Math.min(100, m.avg_quality || 0));

  // ── Secondary: success rate bonus (0..+5) ─────────────────────────────
  const successRate = m.total_calls > 0 ? m.success_count / m.total_calls : 0;
  const reliabilityBonus = successRate * 5;

  // ── Latency score (0..+15): faster = better ───────────────────────────
  // avg_latency_ms from metrics (lower is better). Normalize: 0ms=100, 10000ms=0
  let latencyBonus = 0;
  if (m.avg_latency_ms != null) {
    latencyBonus = Math.max(0, 100 - (m.avg_latency_ms / 100));
    latencyBonus = (latencyBonus / 100) * 15; // Scale to 0..15
  }

  // ── Recency weight: exponential decay based on age of last call ────────
  // last_call_ts in milliseconds. Half-life = 7 days (604800000 ms)
  let recencyWeight = 1.0;
  if (m.last_call_ts) {
    const ageMs = Date.now() - m.last_call_ts;
    const halfLifeMs = 7 * 24 * 60 * 60 * 1000; // 7 days
    recencyWeight = Math.exp(-Math.log(2) * ageMs / halfLifeMs);
    recencyWeight = Math.max(0.1, recencyWeight); // Floor at 10%
  }

  // ── Provider health penalty (from router failure tracking) ────────────
  // routerStats provides inCooldown, failureCount, consecutiveGarbageBatches
  // We'll apply a penalty if the provider is currently degraded
  let healthPenalty = 0;
  // Note: router stats not directly available here, but metrics could include
  // provider-level aggregates. For now, use flaggedForReview from providerStatus.

  // ── Task-type calibration ──────────────────────────────────────────────
  // Some tasks are more sensitive to quality than others
  const taskWeights = {
    translate: 1.0,  // baseline
    audit: 1.2,      // quality critical
    polish: 1.1,     // quality important
    compare: 0.9,    // relative quality
    review: 1.1      // quality important
  };
  const taskWeight = taskWeights[taskType] || 1.0;

  // ── Combined Score ────────────────────────────────────────────────────
  const baseScore = quality * taskWeight;
  const totalScore = (baseScore + reliabilityBonus + latencyBonus) * recencyWeight;

  // Cap at 100
  return Math.min(100, Math.max(0, totalScore));
}

// ─── Scoring Explanation (for debugging/UI) ─────────────────────────────
function explainDynamicScore(provider, model, taskType, metricsSnapshot) {
  if (!metricsSnapshot || !provider || !model) {
    return { score: 100 - (estimateCostClass(provider, model) * 10), reason: 'No metrics — cost fallback' };
  }

  const key = `${provider}:${model}:${taskType}`;
  const m = metricsSnapshot[key];

  if (!m || m.total_calls < 10) {
    return { score: 100 - (estimateCostClass(provider, model) * 10), reason: 'Insufficient data — cost fallback' };
  }

  const quality = m.avg_quality || 0;
  const successRate = m.total_calls > 0 ? m.success_count / m.total_calls : 0;
  const reliabilityBonus = successRate * 5;
  
  let latencyBonus = 0, latencyMs = null;
  if (m.avg_latency_ms != null) {
    latencyMs = m.avg_latency_ms;
    latencyBonus = Math.max(0, 100 - (m.avg_latency_ms / 100)) / 100 * 15;
  }

  let recencyWeight = 1.0;
  if (m.last_call_ts) {
    const ageMs = Date.now() - m.last_call_ts;
    const halfLifeMs = 7 * 24 * 60 * 60 * 1000;
    recencyWeight = Math.max(0.1, Math.exp(-Math.log(2) * ageMs / halfLifeMs));
  }

  const taskWeights = { translate: 1.0, audit: 1.2, polish: 1.1, compare: 0.9, review: 1.1 };
  const taskWeight = taskWeights[taskType] || 1.0;

  const baseScore = quality * taskWeight;
  const totalScore = Math.min(100, (baseScore + reliabilityBonus + latencyBonus) * recencyWeight);

  return {
    score: Math.round(totalScore * 10) / 10,
    breakdown: {
      quality: Math.round(quality * 10) / 10,
      taskWeight,
      reliabilityBonus: Math.round(reliabilityBonus * 10) / 10,
      latencyBonus: Math.round(latencyBonus * 10) / 10,
      latencyMs,
      recencyWeight: Math.round(recencyWeight * 100) / 100,
      taskType
    },
    reason: `Quality ${quality} × ${taskWeight} + Reliability ${reliabilityBonus.toFixed(1)} + Latency ${latencyBonus.toFixed(1)} × Recency ${recencyWeight.toFixed(2)}`
  };
}

// ─── Free-model detection (Provider-aware) ──────────────────────────────
function isFreeModel(provider, model) {
  const name = String(model || '').toLowerCase();
  const reg = PROVIDER_REGISTRY[provider];

  // 'auto' is NOT a real model — no free-tier check possible
  if (name === 'auto' || !name) return false;

  // Local/offline providers: always free
  if (reg && reg.type === 'local') return true;

  // OpenRouter: dynamic cache (filled via fetchOpenRouterModels)
  if (provider === 'openrouter') {
    if (_openRouterFreeCache && _openRouterFreeCache.size > 0) {
      return _openRouterFreeCache.has(name);
    }
    // Bootstrap fallback before first API call: name heuristic
    return name === 'openrouter/free' || name.endsWith(':free') || name.includes('/free');
  }

  // NVIDIA: cache-first, fallback to static list
  // NVIDIA API keys ONLY access free-tier models — all models returned by
  // /v1/models are implicitly free-tier.
  if (provider === 'nvidia') {
    if (_nvidiaFreeCache && _nvidiaFreeCache.size > 0) {
      return _nvidiaFreeCache.has(name);
    }
    return NVIDIA_FREE_MODELS.has(name);
  }

  // Gemini: cache-first, fallback to static list
  // Gemini API provides no tier field → static list as fallback.
  if (provider === 'gemini') {
    if (_geminiFreeCache && _geminiFreeCache.size > 0) {
      return _geminiFreeCache.has(name);
    }
    return GEMINI_FREE_MODELS.has(name);
  }

  return false;
}

// ─── Cost class: lower = cheaper / preferred ────────────────────────────
// 0 = fully local/offline  →  10 = absolute last resort
// Uses PROVIDER_REGISTRY.costClass instead of hardcoded if/else chain.
function estimateCostClass(provider, model) {
  const reg = PROVIDER_REGISTRY[provider];
  // Free cloud models get cost 2 instead of their paid class
  if (reg && reg.type === 'cloud' && isFreeModel(provider, model)) return 2;
  return reg ? reg.costClass : 6;
}

function isEnabledFlag(value, defaultValue = true) {
  if (value === undefined || value === null || value === '') return defaultValue;
  if (typeof value === 'boolean') return value;
  const normalized = String(value).trim().toLowerCase();
  return ['1', 'true', 'yes', 'on'].includes(normalized);
}

// ─── HTTP Error → Human-readable Action Translator ──────────────────────
// Each error code gets a human-readable meaning + recommended action.
// Used by handleFailure() so logs show more than "status code 404".
function translateHttpError(status) {
  const map = {
    400: { severity: 'fatal',    meaning: 'Ungültige Anfrage',            action: 'API-Endpunkt oder Payload prüfen. Modell-Name möglicherweise falsch.' },
    401: { severity: 'fatal',    meaning: 'Key ungültig',                 action: 'API-Key ist abgelaufen oder wurde revoked. Neuen Key generieren.' },
    402: { severity: 'fatal',    meaning: 'Zahlung erforderlich',         action: 'Guthaben aufgeladen? Free-Tier-Limit erreicht? Konto prüfen.' },
    403: { severity: 'fatal',    meaning: 'Zugriff verweigert',           action: 'Key hat nicht die nötigen Rechte für dieses Modell. Key-Scope prüfen.' },
    404: { severity: 'fatal',    meaning: 'Modell/Endpunkt nicht gefunden', action: 'Modell-Name existiert nicht oder API-URL ist falsch. Modell-Liste des Providers prüfen.' },
    408: { severity: 'transient', meaning: 'Timeout (Anfrage dauerte zu lange)', action: 'Provider überlastet oder Netzwerk langsam. Automatischer Retry.' },
    429: { severity: 'transient', meaning: 'Rate-Limit — zu viele Anfragen', action: 'Aktuelles Zeitfenster erschöpft. Cooldown oder Key-Rotation aktiv.' },
    500: { severity: 'transient', meaning: 'Provider-Serverfehler',       action: 'Interner Fehler beim Provider. Automatischer Retry.' },
    502: { severity: 'transient', meaning: 'Bad Gateway',                 action: 'Provider-Gateway nicht erreichbar. Meist nach <60s behoben.' },
    503: { severity: 'transient', meaning: 'Provider überlastet/Wartung', action: 'Provider temporär nicht verfügbar. Automatischer Retry mit Cooldown.' },
    504: { severity: 'transient', meaning: 'Gateway Timeout',             action: 'Upstream-Provider antwortet nicht. Automatischer Retry.' }
  };
  // Status 0 = network error (no HTTP response received)
  if (status === 0) return { severity: 'transient', meaning: 'Netzwerkfehler', action: 'Keine Internetverbindung oder Provider offline. DNS/Proxy prüfen.' };
  return map[status] || { severity: 'unknown', meaning: `HTTP ${status}`, action: 'Unbekannter Status-Code. Doku des Providers konsultieren.' };
}

module.exports = {
  PROVIDER_REGISTRY,
  PROVIDER_CAPABILITIES,
  PROVIDER_DEFAULTS,
  NVIDIA_FREE_MODELS,
  GEMINI_FREE_MODELS,
  setOpenRouterFreeModels,
  setNvidiaFreeModels,
  setGeminiFreeModels,
  getDynamicScore,
  explainDynamicScore,
  isFreeModel,
  estimateCostClass,
  isEnabledFlag,
  translateHttpError,
};
