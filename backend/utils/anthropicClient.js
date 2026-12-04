const Anthropic = require('@anthropic-ai/sdk');

/**
 * Single shared AI client/config for all of CampusBloom's AI features
 * ("Teach Me Back" and the Mental Health Check's personalized analysis).
 * Everything else in the app (XP, streaks, badges) stays deliberately
 * rule-based — see utils/xp.js.
 *
 * Providers (choose with AI_PROVIDER in backend/.env, or leave it unset to auto-detect):
 *   anthropic  -> ANTHROPIC_API_KEY   (default model: claude-sonnet-5-5, override: ANTHROPIC_MODEL)
 *   groq       -> GROQ_API_KEY        (free tier; text: openai/gpt-oss-120b, photos: qwen/qwen3.6-27b;
 *                                      override: GROQ_MODEL / GROQ_VISION_MODEL. If a model is retired,
 *                                      the next one in the fallback list is tried automatically)
 *   gemini     -> GEMINI_API_KEY      (free tier; default model: gemini-2.5-flash, override: GEMINI_MODEL)
 * Auto-detect order when AI_PROVIDER is unset: anthropic, then groq, then gemini.
 *
 * Whatever the provider, getClient() returns an object with the same
 * `messages.create({ model, max_tokens, system, messages })` method that returns
 * `{ content: [{ type: 'text', text }] }`, so callers (aiTutor.js, mentalHealthAI.js)
 * don't need to know which provider is running.
 *
 * Callers should use isAiAvailable() to decide whether to attempt an AI call
 * at all, so every AI-backed feature can degrade gracefully (deterministic
 * fallback) instead of throwing when no key is set.
 */

const PLACEHOLDERS = new Set(['', 'your_anthropic_api_key', 'your_groq_api_key', 'your_gemini_api_key']);

const KEY_ENV = {
  anthropic: 'ANTHROPIC_API_KEY',
  groq: 'GROQ_API_KEY',
  gemini: 'GEMINI_API_KEY',
};

function readKey(provider) {
  const key = (process.env[KEY_ENV[provider]] || '').trim();
  return PLACEHOLDERS.has(key) ? '' : key;
}

function getProvider() {
  const forced = (process.env.AI_PROVIDER || '').trim().toLowerCase();
  if (KEY_ENV[forced]) return forced;
  return ['anthropic', 'groq', 'gemini'].find((p) => readKey(p)) || 'anthropic';
}

const PROVIDER = getProvider();

const DEFAULT_MODELS = {
  anthropic: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
  groq: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
  gemini: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
};
const GROQ_VISION_MODEL = process.env.GROQ_VISION_MODEL || 'qwen/qwen3.6-27b';

// Providers retire models regularly (Groq retired llama-3.3-70b-versatile and llama-4-scout in 2026).
// If the chosen model is gone, the next candidate is tried automatically.
const uniq = (list) => [...new Set(list.filter(Boolean))];
const GROQ_TEXT_CANDIDATES = uniq([
  DEFAULT_MODELS.groq,
  'openai/gpt-oss-120b',
  'qwen/qwen3.6-27b',
  'openai/gpt-oss-20b',
]);
const GROQ_VISION_CANDIDATES = uniq([GROQ_VISION_MODEL, 'qwen/qwen3.6-27b', 'qwen/qwen3.8-27b']);
const GEMINI_CANDIDATES = uniq([DEFAULT_MODELS.gemini, 'gemini-2.5-flash', 'gemini-3.5-flash', 'gemini-3.1-flash-lite']);

const isModelGone = (err) =>
  err && (err.status === 404 || (err.status === 400 && /decommission|not found|does not exist|no longer supported|model_not_found|deprecated/i.test(err.message || '')));

// Reasoning models may wrap their thinking in <think> tags — never show that to students.
const stripThinking = (text) => String(text || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

// The one model string used across every CampusBloom AI feature (for the active provider).
const MODEL = DEFAULT_MODELS[PROVIDER];

function isAiAvailable() {
  return Boolean(readKey(PROVIDER));
}

// ---------------------------------------------------------------------------
// Helpers shared by the non-Anthropic adapters
// ---------------------------------------------------------------------------

function normaliseContent(content) {
  // Accept a plain string or Anthropic-style content blocks.
  if (typeof content === 'string') return [{ type: 'text', text: content }];
  return Array.isArray(content) ? content : [];
}

function hasImage(messages) {
  return messages.some((m) => normaliseContent(m.content).some((b) => b.type === 'image'));
}

async function postJson(url, headers, body) {
  if (typeof fetch !== 'function') {
    const err = new Error('This Node.js version has no built-in fetch. Please use Node 18 or newer.');
    err.status = 500;
    throw err;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55000);
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (e) {
    const err = new Error(e.name === 'AbortError' ? 'AI request timed out.' : `Could not reach the AI service: ${e.message}`);
    err.status = e.name === 'AbortError' ? 504 : 502;
    throw err;
  } finally {
    clearTimeout(timer);
  }

  const raw = await res.text();
  let data = null;
  try {
    data = JSON.parse(raw);
  } catch {
    // non-JSON error body
  }
  if (!res.ok) {
    const msg = data?.error?.message || data?.message || raw.slice(0, 300) || `HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

// ---------------------------------------------------------------------------
// Groq (OpenAI-compatible chat completions)
// ---------------------------------------------------------------------------

function groqClient() {
  return {
    messages: {
      async create({ max_tokens, system, messages }) {
        const withImage = hasImage(messages);
        const chat = [];
        if (system) chat.push({ role: 'system', content: system });
        for (const m of messages) {
          const blocks = normaliseContent(m.content);
          const parts = blocks.map((b) =>
            b.type === 'image'
              ? { type: 'image_url', image_url: { url: `data:${b.source.media_type};base64,${b.source.data}` } }
              : { type: 'text', text: b.text }
          );
          // Text-only messages go as a plain string (widest model compatibility).
          chat.push({ role: m.role, content: withImage ? parts : parts.map((p) => p.text).join('\n') });
        }
        const candidates = withImage ? GROQ_VISION_CANDIDATES : GROQ_TEXT_CANDIDATES;
        let lastErr;
        for (const model of candidates) {
          const body = { model, messages: chat, max_tokens: Math.max(max_tokens || 0, 3000), temperature: 0.3 };
          if (model.startsWith('openai/gpt-oss')) body.reasoning_effort = 'low';
          try {
            let data;
            try {
              data = await postJson('https://api.groq.com/openai/v1/chat/completions', { Authorization: `Bearer ${readKey('groq')}` }, body);
            } catch (e) {
              // Some models reject the optional reasoning parameter — retry once without it.
              if (e.status === 400 && body.reasoning_effort && /reasoning/i.test(e.message || '')) {
                delete body.reasoning_effort;
                data = await postJson('https://api.groq.com/openai/v1/chat/completions', { Authorization: `Bearer ${readKey('groq')}` }, body);
              } else {
                throw e;
              }
            }
            const text = stripThinking(data?.choices?.[0]?.message?.content);
            if (!text) {
              // e.g. a reasoning model used all its tokens thinking — try the next model.
              lastErr = new Error('The AI returned an empty response.');
              lastErr.status = 502;
              continue;
            }
            return { content: [{ type: 'text', text }] };
          } catch (e) {
            lastErr = e;
            if (!isModelGone(e)) throw e;
            console.warn(`Groq model "${model}" is unavailable (${e.message}); trying the next one…`);
          }
        }
        throw lastErr;
      },
    },
  };
}

// ---------------------------------------------------------------------------
// Google Gemini (generateContent)
// ---------------------------------------------------------------------------

function geminiClient() {
  return {
    messages: {
      async create({ max_tokens, system, messages }) {
        const contents = messages.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: normaliseContent(m.content).map((b) =>
            b.type === 'image'
              ? { inlineData: { mimeType: b.source.media_type, data: b.source.data } }
              : { text: b.text }
          ),
        }));
        const baseConfig = {
          // Gemini 2.5 "thinking" tokens count towards this limit, so leave generous headroom.
          maxOutputTokens: Math.max(max_tokens || 0, 4096),
          temperature: 0.3,
          responseMimeType: 'application/json',
        };

        let lastErr;
        for (const model of GEMINI_CANDIDATES) {
          const generationConfig = { ...baseConfig };
          if (/2\.5-flash/.test(model)) generationConfig.thinkingConfig = { thinkingBudget: 0 };
          const body = { contents, generationConfig };
          if (system) body.systemInstruction = { parts: [{ text: system }] };
          try {
            const data = await postJson(
              `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
              { 'x-goog-api-key': readKey('gemini') },
              body
            );
            const parts = data?.candidates?.[0]?.content?.parts || [];
            const text = parts.map((p) => p.text || '').join('').trim();
            if (!text) {
              const err = new Error(
                data?.promptFeedback?.blockReason
                  ? 'The AI declined to analyse this content.'
                  : 'The AI returned an empty response.'
              );
              err.status = 502;
              throw err;
            }
            return { content: [{ type: 'text', text }] };
          } catch (e) {
            lastErr = e;
            if (!isModelGone(e)) throw e;
            console.warn(`Gemini model "${model}" is unavailable (${e.message}); trying the next one…`);
          }
        }
        throw lastErr;
      },
    },
  };
}

// ---------------------------------------------------------------------------

let client = null;

function getClient() {
  if (!isAiAvailable()) {
    const err = new Error(
      `${KEY_ENV[PROVIDER]} is not set. AI-personalized features are temporarily unavailable.`
    );
    err.status = 503;
    err.aiUnavailable = true;
    throw err;
  }
  if (!client) {
    if (PROVIDER === 'groq') client = groqClient();
    else if (PROVIDER === 'gemini') client = geminiClient();
    else client = new Anthropic({ apiKey: readKey('anthropic') });
  }
  return client;
}

/**
 * Converts an error thrown by an AI provider into a safe, student-facing
 * error that can NEVER carry a 401/403.
 *
 * Why: when the API key is wrong the provider answers 401/403 and the error
 * carries that status. If it were passed straight to the HTTP response, the
 * frontend would think the student's own login expired and sign them out.
 * Upstream failures are reported as 502/503/429 instead.
 */
function wrapAiError(err) {
  if (err && err.aiUnavailable) return err; // already a clean 503
  const upstream = err && err.status;
  console.error(`AI provider error (${PROVIDER}):`, upstream || '', err && err.message);

  let status = 502;
  let message = 'The AI tutor had a problem. Please try again in a moment.';
  const keyProblem =
    upstream === 401 || upstream === 403 || (upstream === 400 && /api key|api_key|invalid.*key/i.test(err.message || ''));
  if (keyProblem) {
    status = 503;
    message = `The AI tutor is not set up correctly (check ${KEY_ENV[PROVIDER]} on the server). Your login is fine.`;
  } else if (upstream === 404) {
    message = 'The AI model could not be found (check the model name in backend/.env).';
  } else if (upstream === 429) {
    status = 429;
    message = 'The AI tutor is busy or the free limit was reached. Please try again in a minute.';
  } else if (upstream === 504) {
    message = 'The AI took too long to answer. Please try again.';
  } else if (upstream === 400 && /credit|billing/i.test(err.message || '')) {
    status = 503;
    message = 'The AI tutor is temporarily unavailable (API billing issue on the server).';
  }
  const wrapped = new Error(message);
  wrapped.status = status;
  return wrapped;
}

/** Defensively strips accidental markdown code fences before JSON.parse. */
function safeParseJson(text) {
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch (err) {
    // Fall back to the outermost {...} in case the model added a sentence around the JSON.
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw err;
  }
}

module.exports = { getClient, isAiAvailable, MODEL, PROVIDER, safeParseJson, wrapAiError };
