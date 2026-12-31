// AI service layer. Real provider calls only when a provider key is
// configured on the server (GEMINI_API_KEY, GROQ_API_KEY or AI_API_KEY);
// otherwise callers must show an honest "not configured" state.
// Never returns fake AI text. Keys never leave the server.
const { env } = require('../config/env');

function aiProvider() {
  if (env.geminiApiKey) return 'gemini';
  if (env.groqApiKey) return 'groq';
  if (env.aiApiKey) return 'openai-compatible';
  return null;
}

function isAiConfigured() {
  return aiProvider() !== null;
}

const TIMEOUT_MS = 30000;

async function callGemini(system, user) {
  const model = encodeURIComponent(env.geminiModel);
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.geminiApiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 800 },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  if (!res.ok) throw new Error(`AI provider error (${res.status})`);
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || '').join('').trim();
  if (!text) throw new Error('AI provider returned no text');
  return text;
}

async function callOpenAiCompatible({ baseUrl, apiKey, model }, system, user) {
  const base = baseUrl.replace(/\/$/, '');
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: 0.4,
      max_tokens: 800,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`AI provider error (${res.status})`);
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('AI provider returned no text');
  return text;
}

// Returns { configured: false } when no provider key is set; otherwise
// { configured: true, text } from the real provider. Provider failures throw.
async function chatWithAi(system, user) {
  const provider = aiProvider();
  if (!provider) return { configured: false };
  let text;
  if (provider === 'gemini') {
    text = await callGemini(system, user);
  } else if (provider === 'groq') {
    text = await callOpenAiCompatible({
      baseUrl: 'https://api.groq.com/openai/v1',
      apiKey: env.groqApiKey,
      model: env.groqModel,
    }, system, user);
  } else {
    text = await callOpenAiCompatible({
      baseUrl: env.aiBaseUrl || 'https://api.openai.com/v1',
      apiKey: env.aiApiKey,
      model: env.aiModel || 'gpt-4o-mini',
    }, system, user);
  }
  return { configured: true, text };
}

async function improveText({ section, text }) {
  const result = await chatWithAi(
    'You improve resume wording for IT freshers. Rewrite only the given text, clearer and more professional. Never invent experience, companies, skills, numbers or achievements that are not in the original. Return only the rewritten text.',
    `Section: ${section}\nText: ${text}`,
  );
  if (!result.configured) return { configured: false };
  return { configured: true, improved: result.text };
}

const MENTOR_SYSTEM = [
  'You are a career mentor for Indian IT freshers and final-year students.',
  'Give practical, honest, step-by-step advice about skills, projects, resumes, interviews and job applications.',
  'Never invent job openings, companies hiring, salaries, or the user\'s experience and skills.',
  'If you do not know something, say so. Keep answers concise and encouraging, with concrete next steps.',
].join(' ');

// context: short factual summary of the user (role, skills, readiness) built
// by the server from real saved data - never invented.
async function mentorChat(message, context = '') {
  const user = context
    ? `My current situation (from my saved profile): ${context}\n\nMy question: ${message}`
    : message;
  const result = await chatWithAi(MENTOR_SYSTEM, user);
  if (!result.configured) return { configured: false };
  return { configured: true, reply: result.text };
}

module.exports = { isAiConfigured, aiProvider, chatWithAi, improveText, mentorChat };
