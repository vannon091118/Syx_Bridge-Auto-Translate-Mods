// ─── Provider Registry — extracted to providers/provider-registry.js ────────
const {
  PROVIDER_REGISTRY, PROVIDER_CAPABILITIES, PROVIDER_DEFAULTS,
  setOpenRouterFreeModels, setNvidiaFreeModels, setGeminiFreeModels,
  getDynamicScore, isFreeModel, estimateCostClass, isEnabledFlag,
  translateHttpError,
} = require('./providers/provider-registry');

class Router {
  constructor(config = {}, helpers = {}) {
    this.config = config;
    this.helpers = {
      getApiKey: helpers.getApiKey || (() => null),
      isProviderHealthy: helpers.isProviderHealthy || (() => true),
      isArgosInstalled: helpers.isArgosInstalled || (() => false)
    };
    this.providers = new Map();
    // Item 0d: Metrics-Snapshot für dynamisches Routing
    this._metricsSnapshot = null;
    // OPT-3: 429-Cascade-Detection — trackt 429-Events über alle Provider
    this._cascade429 = { events: [], threshold: 3, windowMs: 120000, circuitOpenUntil: 0 };
  }

  setMetricsSnapshot(snapshot) {
    this._metricsSnapshot = snapshot || null;
  }

  syncDefaults(defaults = {}) {
    for (const [id, data] of Object.entries(defaults)) {
      const current = this.providers.get(id) || {};
      this.providers.set(id, {
        id,
        enabled: true,
        failureCount: 0,
        cooldownUntil: 0,
        lastErrorStatus: 0,
        lastErrorMeaning: '',
        lastErrorAction: '',
        lastCooldownMs: 0,
        flaggedForReview: false,
        consecutiveGarbageBatches: 0,
        ...current,
        ...data
      });
    }
  }

  getProvider(id) {
    return this.providers.get(id) || { id, enabled: true, failureCount: 0, cooldownUntil: 0, lastErrorStatus: 0, lastErrorMeaning: '', lastErrorAction: '', lastCooldownMs: 0, flaggedForReview: false, consecutiveGarbageBatches: 0 };
  }

  hasAccess(id) {
    // R2-Fix: google_free abschaltbar via GOOGLE_FREE_ENABLED Config-Flag.
    // Default: true (Backward-Compat). User kann google_free deaktivieren wenn LLM-Provider verfügbar.
    if (id === 'google_free') return isEnabledFlag(this.config.GOOGLE_FREE_ENABLED, true);
    if (id === 'argos') return this.helpers.isArgosInstalled();
    // FCM removed (v0.25): local daemon proxy defunct — no longer available
    if (id === 'openai') return isEnabledFlag(this.config.OPENAI_ENABLED, true) && !!this.helpers.getApiKey(id);
    // Puter: free-tier cloud provider (OpenAI-compatible via api.puter.com)
    if (id === 'puter') return isEnabledFlag(this.config.PUTER_ENABLED, true) && !!this.helpers.getApiKey(id);
    // Custom API: accessible when enabled and URL is configured
    if (id === 'custom_api') return isEnabledFlag(this.config.CUSTOM_API_ENABLED, true) && !!this.config.CUSTOM_API_URL;
    // Lokale LLM-Modelle (Ollama) nur mit explizitem Opt-in
    // (Hardware-Schutz: lokale LLMs können GPU/CPU überlasten).
    // BUGFIX (PREF-IGNORE #1): Wenn der User Ollama EXPLIZIT als
    // PRIMARY_PROVIDER, AUDITOR_PROVIDER oder POLISHER_PROVIDER konfiguriert hat,
    // wird der Zugriff automatisch erlaubt — auch ohne LOCAL_MODELS_ENABLED=true.
    // Verhindert stillen Fallback auf Cloud-Provider wenn der User bewusst
    // ein lokales Modell gewählt hat.
    if (id === 'ollama') {
      const isExplicitlyConfigured =
        this.config.PRIMARY_PROVIDER === id ||
        this.config.AUDITOR_PROVIDER === id ||
        this.config.POLISHER_PROVIDER === id;
      if (!isExplicitlyConfigured && !isEnabledFlag(this.config.LOCAL_MODELS_ENABLED, false)) {
        return false;
      }
      return true;
    }
    return !!this.helpers.getApiKey(id);
  }

  isAvailable(id) {
    const provider = this.getProvider(id);
    if (provider.enabled === false) return false;
    // Cooldown does NOT block availability — the escalating backoff
    // and key rotation handle rate-limiting at the API level.
    // During cooldown, the next key will be tried automatically.
    if (!this.helpers.isProviderHealthy(id)) return false;
    return this.hasAccess(id);
  }

  // Returns the configured model for a provider, defaulting to the free-tier option.
  // Callers that pass 'auto' expect runtime auto-discovery by config-runtime.
  getDefaultModelForProvider(provider) {
    return PROVIDER_DEFAULTS[provider] || 'auto';
  }

  handleFailure(id, error) {
    const provider = this.getProvider(id);
    const previousStatus = provider.lastErrorStatus || 0;
    provider.failureCount = (provider.failureCount || 0) + 1;

    const status = error && error.response ? error.response.status : 0;
    provider.lastErrorStatus = status;

    // Human-readable error translation for logs
    const errInfo = translateHttpError(status);
    provider.lastErrorAction = errInfo.action;
    provider.lastErrorMeaning = errInfo.meaning;

    if (status === 401 || status === 403) {
      // Auth errors: disable permanently (user must fix key)
      provider.enabled = false;
      provider.flaggedForReview = true;
      console.error(`[ROUTER] ${id}: ${errInfo.meaning} (${status}) → ${errInfo.action}`);
    } else if (status === 429) {
      // 429-RUN-PERMANENT: Key/Provider ist für den gesamten Run raus.
      const runPermanentCooldown = 86400000; // 24h — effektiv Run-permanent
      provider.cooldownUntil = Date.now() + runPermanentCooldown;
      provider.lastCooldownMs = runPermanentCooldown;
      provider.flaggedForReview = true;
      console.warn(`[ROUTER] ${id}: ${errInfo.meaning} → ${errInfo.action} (429: Key/Provider ist für diesen Run deaktiviert)`);
      // OPT-3: 429-Cascade-Detection — Event tracken
      this._cascade429.events.push({ provider: id, at: Date.now() });
      this.checkCascade();
    } else if (status >= 500 || status === 0) {
      // Server/Network errors: double the previous cooldown (escalating backoff)
      // Default cooldown 10s → ×2 on repeat → 20s → 40s → 80s (capped at 5min)
      const baseCooldown = 10000;
      const previousCooldown = provider.lastCooldownMs || baseCooldown;
      const escalatedCooldown = Math.min(previousCooldown * 2, 300000);
      provider.cooldownUntil = Date.now() + escalatedCooldown;
      provider.lastCooldownMs = escalatedCooldown;
      // Same error repeated on (likely) different key → flag for review
      if (previousStatus === status && status !== 0) {
        provider.flaggedForReview = true;
        console.error(`[ROUTER] ${id}: Wiederholter ${errInfo.meaning} (${status}) → ${errInfo.action}`);
      } else {
        console.warn(`[ROUTER] ${id}: ${errInfo.meaning} (${status}) → ${errInfo.action}`);
      }
    } else {
      // Known client errors (400, 404, 405, etc.) — these are FATAL, retry won't help
      // Examples: 404 = Modell nicht gefunden, 400 = ungültige Payload
      if (errInfo.severity === 'fatal') {
        // PERMANENT DISABLE for the session: retrying a dead endpoint (404),
        // invalid payload (400), or billing issue (402) will never succeed.
        // Unlike 401/403 (key-level) these may be model-specific, but the router
        // dispatches per-provider — re-enabling would just loop the same error.
        provider.enabled = false;
        provider.flaggedForReview = true;
        console.error(`[ROUTER] ${id}: ${errInfo.meaning} (${status}) → Provider DEAKTIVIERT. ${errInfo.action}`);
      } else {
        // Unknown or transient client errors: short cooldown, escalate on repeat
        const baseCooldown = 5000;
        const previousCooldown = provider.lastCooldownMs || baseCooldown;
        const escalatedCooldown = Math.min(previousCooldown * 2, 120000);
        provider.cooldownUntil = Date.now() + escalatedCooldown;
        provider.lastCooldownMs = escalatedCooldown;
        console.warn(`[ROUTER] ${id}: ${errInfo.meaning} (${status}) → ${errInfo.action}`);
      }
    }

    // GARBAGE-BATCH-DETECTION: Provider returned 200 OK but all items were
    // critical rejects (pure_number, shield_leak). The error message from
    // translateBatch is: "Provider X lieferte keine brauchbaren Uebersetzungen."
    // Unlike network errors (status=0) or rate limits (429), this is a content
    // quality issue that key rotation doesn't fix. Track consecutively and skip
    // at >= 2 via buildRoutePlan.
    const isGarbageBatch = error && error.message && error.message.includes('keine brauchbaren Uebersetzungen');
    if (isGarbageBatch) {
      provider.consecutiveGarbageBatches = (provider.consecutiveGarbageBatches || 0) + 1;
      // Pipeline GUI: garbage broadcast is now in translation-phases.js with real batchId
      console.warn(`[ROUTER] ${id}: ${provider.consecutiveGarbageBatches}. konsekutive Muell-Batch — Provider wird geskippt ab >=2.`);
    } else if (provider.consecutiveGarbageBatches > 0) {
      // Reset on non-garbage failures — a real network error or rate limit
      // shouldn't count toward the garbage batch threshold.
      provider.consecutiveGarbageBatches = 0;
    }

    this.providers.set(id, provider);
  }

  markBatchSuccess(id) {
    const provider = this.getProvider(id);
    if (provider.consecutiveGarbageBatches > 0) {
      provider.consecutiveGarbageBatches = 0;
      this.providers.set(id, provider);
    }
  }

  // ── OPT-3: 429-Cascade-Detection ──────────────────────────────────────
  checkCascade() {
    var now = Date.now();
    var c = this._cascade429;
    // Alte Events aufräumen (älter als windowMs)
    c.events = c.events.filter(function(e) { return now - e.at < c.windowMs; });
    // Prüfen ob genug verschiedene Provider im Zeitfenster 429 hatten
    var uniqueProviders = new Set(c.events.map(function(e) { return e.provider; }));
    if (uniqueProviders.size >= c.threshold) {
      c.circuitOpenUntil = now + c.windowMs;
      console.error('[ROUTER] ⚡ 429-KASCADE erkannt: ' + uniqueProviders.size + ' Provider gleichzeitig rate-limitet (' + Array.from(uniqueProviders).join(', ') + '). Circuit-Breaker fuer ' + (c.windowMs / 1000) + 's aktiv.');
      return true;
    }
    return false;
  }

  isCircuitOpen() {
    return Date.now() < this._cascade429.circuitOpenUntil;
  }

  reset(id) {
    if (id) {
      const provider = this.getProvider(id);
      provider.failureCount = 0;
      provider.cooldownUntil = 0;
      provider.enabled = true;
      provider.lastErrorStatus = 0;
      provider.lastErrorMeaning = '';
      provider.lastErrorAction = '';
      provider.lastCooldownMs = 0;
      provider.flaggedForReview = false;
      provider.consecutiveGarbageBatches = 0;
      this.providers.set(id, provider);
      return;
    }

    for (const provider of this.providers.values()) {
      provider.failureCount = 0;
      provider.cooldownUntil = 0;
      provider.enabled = true;
      provider.lastErrorStatus = 0;
      provider.lastErrorMeaning = '';
      provider.lastErrorAction = '';
      provider.lastCooldownMs = 0;
      provider.flaggedForReview = false;
      provider.consecutiveGarbageBatches = 0;
    }
  }

  getAllProviderStatuses() {
    const statuses = {};
    // Immer ALLE Provider aus PROVIDER_REGISTRY anzeigen — nicht nur die
    // die bereits in der internen Map sind. GUI soll IMMER Verfügbarkeit zeigen.
    const allProviderIds = Object.keys(PROVIDER_REGISTRY);
    for (const id of allProviderIds) {
      const data = this.providers.get(id) || {};
      statuses[id] = {
        enabled: data.enabled !== false,
        failureCount: data.failureCount || 0,
        cooldownUntil: data.cooldownUntil || 0,
        inCooldown: (data.cooldownUntil || 0) > Date.now(),
        lastErrorStatus: data.lastErrorStatus || 0,
        lastErrorMeaning: data.lastErrorMeaning || '',
        lastErrorAction: data.lastErrorAction || '',
        flaggedForReview: !!data.flaggedForReview,
        consecutiveGarbageBatches: data.consecutiveGarbageBatches || 0,
        isAvailable: this.isAvailable(id),
        hasAccess: this.hasAccess(id)
      };
    }
    return statuses;
  }

  /**
   * Prüft ob ein Provider eine bestimmte Stage-Rolle unterstützt.
   * Unbekannte Provider gelten als vollständig fähig (fail-open).
   */
  supportsRole(provider, role) {
    const caps = PROVIDER_CAPABILITIES[provider];
    if (!caps) return true; // Unbekannte Provider: assume capable
    return caps[role] !== false;
  }

  buildRoutePlan(role = 'translate', options = {}) {
    const plan = [];
    const seen = new Set();

    // ── 1. Determine user-configured provider/model for this role ─────────────
    let userProvider, userModel;
    if (role === 'audit') {
      userProvider = this.config.AUDITOR_PROVIDER;
      userModel    = this.config.EFFECTIVE_AUDITOR_MODEL || this.config.AUDITOR_MODEL;
    } else if (role === 'polish') {
      userProvider = this.config.POLISHER_PROVIDER;
      userModel    = this.config.POLISHER_MODEL;
    } else {
      userProvider = options.preferredProvider || this.config.PRIMARY_PROVIDER;
      userModel    = options.preferredModel    || this.config.EFFECTIVE_PRIMARY_MODEL || this.config.PRIMARY_MODEL;
    }

    // ── 2. Build ordered candidate list ──────────────────────────────────────
    // For polish and audit the fallback chain deliberately includes the free
    // OpenRouter tier so we always have a zero-cost fallback model available.
    const freeFallbacks = [
      { provider: 'openrouter', model: 'openrouter/free' },  // free tier fallback
      { provider: 'groq',       model: 'auto' },             // Groq free tier
      { provider: 'ollama',     model: 'auto' },
      { provider: 'google_free', model: 'google-translate-free' }
    ];

    // BUGFIX (Argos overuse): Argos moved to ABSOLUTE BOTTOM of every candidate list.
    // NVIDIA bumped to HIGH priority (position 2, right after user-configured provider)
    // since NVIDIA has a dedicated API key and delivers quality LLM translations.
    // Groq also promoted — its free tier offers better quality than google_free/argos.
    const candidatesByRole = {
      translate: [
        { provider: userProvider, model: userModel },
        { provider: 'nvidia',     model: 'auto' },             // ← HIGH PRIORITY (API key)
        { provider: 'puter',      model: 'auto' },             // ← Free Premium (Claude Sonnet/DeepSeek)
        { provider: 'groq',       model: 'auto' },             // ← promoted (free quality LLM)
        { provider: 'openrouter', model: 'openrouter/free' },
        { provider: 'gemini',     model: 'auto' },
        { provider: 'openrouter', model: 'auto' },
        { provider: 'ollama',     model: 'auto' },
        { provider: 'google_free', model: 'google-translate-free' },
        { provider: 'argos',      model: 'argos-translate-local' }  // ← ABSOLUTE BOTTOM
      ],
      audit: [
        { provider: userProvider, model: userModel },
        { provider: 'nvidia',     model: 'auto' },
        { provider: 'puter',      model: 'auto' },             // ← Free Premium
        { provider: 'openai',     model: 'auto' },
        { provider: 'groq',       model: 'auto' },
        ...freeFallbacks,
        { provider: 'gemini',     model: 'auto' },
        { provider: 'openrouter', model: 'auto' },
        { provider: 'custom_api', model: 'auto' }
      ],
      polish: [
        { provider: userProvider, model: userModel },
        { provider: 'nvidia',     model: 'auto' },
        { provider: 'puter',      model: 'auto' },             // ← Free Premium
        { provider: 'openai',     model: 'auto' },
        { provider: 'groq',       model: 'auto' },
        ...freeFallbacks,
        { provider: 'gemini',     model: 'auto' },
        { provider: 'openrouter', model: 'auto' },
        { provider: 'custom_api', model: 'auto' }
      ]
    };

    // ── 3. Filter: skip providers we have no access to or that are disabled ───
    for (const cand of candidatesByRole[role] || []) {
      if (!cand || !cand.provider) continue;

      const providerId = cand.provider;
      const modelName  = cand.model || 'auto';
      const key = `${providerId}:${modelName}`;
      if (seen.has(key)) continue;

      const providerStatus = this.getProvider(providerId);
      const isHealthy  = this.isAvailable(providerId);
      const inCooldown = providerStatus.cooldownUntil && providerStatus.cooldownUntil > Date.now();

      // Hard-skip only if truly inaccessible (no key / user-disabled)
      // BUGFIX (PREF-IGNORE #5): Wenn der User-konfigurierte Provider
      // übersprungen wird, explizit warnen statt stillen Fallback.
      if (!this.hasAccess(providerId) || providerStatus.enabled === false) {
        if (providerId === userProvider) {
          const noAccess = !this.hasAccess(providerId);
          let reason, fixHint;
          if (noAccess && providerId === 'ollama') {
            reason = 'Lokaler LLM-Provider geblockt';
            fixHint = 'Setze LOCAL_MODELS_ENABLED=true in .env um lokale LLMs freizuschalten.';
          } else if (noAccess) {
            reason = 'Kein API-Key oder Provider deaktiviert';
            fixHint = `Pruefe ${providerId.toUpperCase()}_KEY in .env oder ${providerId.toUpperCase()}_ENABLED-Flag.`;
          } else {
            reason = 'Provider ist deaktiviert (Fehler/Cooldown)';
            fixHint = 'Provider erholt sich automatisch nach Cooldown-Phase.';
          }
          console.warn(`[ROUTER] User-konfigurierter Provider "${providerId}" nicht verfuegbar: ${reason}. ${fixHint}`);
        }
        continue;
      }

      // 429-LOOP-FIX v2: Erweiterte Provider-Skip-Logik.
      // 1. flaggedForReview + 429: Wiederholter Rate-Limit — Provider ist noch enabled
      //    aber der aktuelle API-Key/Quota ist erschöpft (NVIDIA, OpenRouter).
      // 2. failureCount >= 2 + aktiver Cooldown: Provider liefert konsistent keine
      //    brauchbaren Ergebnisse — z.B. GROQ mit 100% pure_number (garbage responses),
      //    FCM mit Netzwerkfehler (Status 0), oder OpenRouter mit allen Keys im Cooldown.
      //    Der generische Check deckt alle Error-Typen ab (429, 0, 5xx, provider-interne
      //    Fehler) und verhindert dass ein dysfunktionaler Provider durch die gesamte
      //    Fallback-Chain geloopt wird.
      // 3. consecutiveGarbageBatches >= 2: Provider returned HTTP 200 but all items
      //    were critical rejects (pure_number, shield_leak). Content-quality failure
      //    that key rotation doesn't fix. Only resets on session restart.
      // Recovery: Nach Ablauf der cooldownUntil-Sperrfrist wird der Provider automatisch
      // wieder in den Plan aufgenommen (sofern kein flaggedForReview+429 mehr aktiv).
      if (providerStatus.flaggedForReview && providerStatus.lastErrorStatus === 429) continue;
      if (providerStatus.failureCount >= 2 && providerStatus.cooldownUntil > Date.now()) continue;
      if (providerStatus.consecutiveGarbageBatches >= 2) continue;

      // Capability gate: skip providers that don't support this role
      // (e.g. google_free kann nicht auditieren/polishen)
      if (!this.supportsRole(providerId, role)) continue;

      seen.add(key);
      plan.push({
        provider: providerId,
        model: modelName,
        isUserPriority: (providerId === userProvider && modelName === userModel),
        isHealthy,
        inCooldown,
        costClass: estimateCostClass(providerId, modelName)
      });
    }

    // ── 4. Sort: healthy → DB-quality (+ User-Boost) → cheapest fallback ───
    // Dynamische Sortierung: ALLE Stages (audit/polish/translate) nutzen
    // getDynamicScore() aus model_task_metrics. User-konfigurierter Provider
    // bekommt +50 Boost (wie pickBestFromPool) — stark aber übersteuerbar
    // wenn DB-Score dramatisch schlechter ist.
    // Vorher: isUserPriority als harte Bool-Variable → audit ging IMMER zum
    // konfigurierten Provider egal wie schlecht der Score war.
    const metrics = this._metricsSnapshot;
    // First, separate userProvider from fallbacks to ensure it's always tried first
    const userPlan = plan.find(p => p.isUserPriority);
    const fallbackPlan = plan.filter(p => !p.isUserPriority);
    
    // Sort fallbacks by score/cost
    fallbackPlan.sort((a, b) => {
      const scoreA = getDynamicScore(a.provider, a.model, role, metrics);
      const scoreB = getDynamicScore(b.provider, b.model, role, metrics);
      if (scoreA !== scoreB) return scoreB - scoreA;
      return a.costClass - b.costClass;
    });
    
    // Rebuild plan: userProvider FIRST (if it has access), then sorted fallbacks
    const finalPlan = [];
    if (userPlan) {
      // Only add userProvider if it's actually available/healthy
      if (userPlan.isHealthy && !userPlan.inCooldown) {
        finalPlan.push(userPlan);
      } else {
        console.warn(`[ROUTER] User-konfigurierter Provider "${userPlan.provider}" nicht gesund/in Cooldown — Fallback wird genutzt.`);
        // Put it in fallbacks for sorting
        fallbackPlan.push(userPlan);
      }
    }
    finalPlan.push(...fallbackPlan);
    return finalPlan;
  }
}

// L-3: Konsolidierter Export-Block
module.exports = Object.assign(Router, {
  translateHttpError,
  isFreeModel,
  getDynamicScore,
  setOpenRouterFreeModels,
  setNvidiaFreeModels,
  setGeminiFreeModels,
  PROVIDER_REGISTRY,
});
