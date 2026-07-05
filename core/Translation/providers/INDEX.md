# 📖 INDEX — core/Translation/providers/ (5 Dateien, ~1.100 LOC)

> **Generiert:** 2026-06-19 | **Aktualisiert:** 2026-07-05 | **Version:** v0.25.0
> **Zweck:** Referenzbuch für die Provider-Schicht (zentrale callProvider-Dispatch)
> **CL-Refs:** Kanonische Quelle ist `../INDEX.md`. Lokale CL-Refs sind Kurzform. Bei Konflikt gilt `../INDEX.md`.

---

## client-factory.js (~537 LOC)
*Provider-Client-Factory: Zentraler callProvider-Dispatch + executeStageRequest*
> **v0.23 Extraktion:** `PROVIDER_CHAT_CONFIG` → provider-chat-config.js, `callArgosBatch` → argos-client.js, `buildGeminiSchema`/`buildGeminiRequest` → gemini-utils.js

| Zeile | Funktion | Beschreibung |
|-------|----------|--------------|
| 8 | `createProviderClients(ctx)` | **Factory** — erstellt alle Provider-Clients |
| 24 | `normalizeWhitespace(text)` | Whitespace normalisieren |
| 89 | `getBatchProfile(provider, model, mode)` | **Batch-Profil** (Items/Chars pro Provider + adaptive Multiplikatoren) |
| 159 | `handleRateLimits(provider, headers)` | Rate-Limit-Handling + adaptive Batch-Multiplikator |
| 188 | `async callChatCompletions(provider, items, modelOverride, attemptCount)` | **Generischer OpenAI-kompatibler Batch-Client** (groq, openrouter, nvidia, openai, custom_api) |
| 302 | `async callProvider(provider, items, modelOverride)` | **Zentraler Dispatcher** — dispatcht zu callChatCompletions, callGeminiBatch oder callOllamaBatch |
| 322 | `async callGeminiBatch(items, modelOverride, attemptCount)` | **Gemini** Batch-Client — nutzt `buildGeminiSchema` + `buildGeminiRequest` aus gemini-utils.js |
| 348 | `async callArgosBatch(texts)` → `createArgosClient()` aus argos-client.js | **Argos** Translate-Client (Factory, async spawn, BU-020) |
| 428 | `async callGoogleTranslateFree(texts)` | **Google Free** Translate-Client |
| 460 | `async callOllamaBatch(items, modelOverride, attemptCount)` | **Ollama** Batch-Client (/api/chat-Format) |
| 514 | `async executeStageRequest(stage, route, prompt, options, attemptCount)` | **Stage-Executor** — dispatcht zu korrektem Provider |

**CHANGELOG-Ref (7× client-factory):**
- [CL:0.15.0-alpha] createProviderClients erstellt (Gemini, Groq, OpenRouter, Argos, Google Free)
- [CL:0.19.05b] BUG-001 Google Free Flagging (scoreTranslationQuality vor inferFlagReason)
- [CL:0.19.6-fcm] FCM Proxy-Integration (callFcmBatch) — ENTFERNT v0.25.0
- [CL:0.19.7] callNvidiaBatch+callFcmBatch erstellt — FCM ENTFERNT v0.25.0
- [CL:0.19.7-chain] NVIDIA Batch-Reduktion (8-12→3-6)
- [CL:0.20.0-wip] Phase 2b shieldResults in executeStageRequest extrahiert und propagiert
- [CL:0.20.0-bu020] BU-020 AbortController an allen 20+ axios-Aufrufen + callArgosBatch async spawn
- [CL:0.21.0-item4] Item 4: 5 Thin-Wrapper entfernt — alle via callProvider(provider, ...) integriert
- [CL:0.25.0] FCM komplett entfernt (22 Dateien). Player2-Provider entfernt (16 Dateien, ~130 Refs). 9 Provider verbleibend.

---

## provider-chat-config.js (~80 LOC)
*Extrahiert aus client-factory.js (v0.23) — 7-Provider-Chat-Config als Factory*

| Zeile | Funktion | Beschreibung |
|-------|----------|--------------|
| 1 | `getProviderChatConfig(config)` | **Factory** — liefert PROVIDER_CHAT_CONFIG mit live config-Referenzen |

---

## argos-client.js (~61 LOC)
*Extrahiert aus client-factory.js (v0.23) — Argos Translate Batch-Client*

| Zeile | Funktion | Beschreibung |
|-------|----------|--------------|
| 1 | `createArgosClient({ targetLang, langCodes, getAbortSignal })` | **Factory** — liefert `callArgosBatch(texts)` |

---

## gemini-utils.js (~41 LOC)
*Extrahiert aus client-factory.js (v0.23) — Gemini Schema + Request Builder*

| Zeile | Funktion | Beschreibung |
|-------|----------|--------------|
| 1 | `buildGeminiSchema(expectedCount, mode)` | Gemini responseSchema bauen (text/flag-Mode) |
| 12 | `buildGeminiRequest(prompt, mode, expectedCount)` | Gemini API-Request-Body bauen |

---

## provider-registry.js (~189 LOC)
*Zentrale Provider-Registry: Free-Model-Listen, Provider-Health-Tracking, Model-Ranking*

| Zeile | Funktion | Beschreibung |
|-------|----------|--------------|
| 1 | `PROVIDER_REGISTRY` | Konstante: Alle Provider-Definitionen (costClass, families, defaultModel) |
| 60 | `isFreeModel(provider, model)` | Prüft ob Modell kostenlos ist |
| 70 | `setOpenRouterFreeModels(models)` | Setzt OpenRouter Free-Modell-Liste dynamisch |
| 76 | `setNvidiaFreeModels(models)` | Setzt Nvidia Free-Modell-Liste dynamisch |
| 82 | `translateHttpError(error, provider)` | HTTP-Fehler in lesbare Provider-Fehler übersetzen |
| 130 | `getDynamicScore(model, provider, taskType, metricsSnapshot)` | Dynamischer Routing-Score aus DB-Metriken |

---

*📖 Provider-INDEX v0.25.0 — 5 Dateien, ~1.100 LOC, 16 Funktionen*

