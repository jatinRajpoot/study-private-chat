// Direct Google Gemini AI backend
// Supports full general-purpose chat, coding, math, writing, translation,
// study help, and multimodal image/document analysis via Gemini API.

const AVAILABLE_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
];

const FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
];

const SYSTEM_INSTRUCTION = [
  'You are Gemini, a smart, versatile, and friendly AI assistant that can help with anything the user asks.',
  'You can answer general questions, write and debug code in any language, solve math and science problems step-by-step,',
  'write emails, essays, stories, and messages, translate languages (including Hindi, Hinglish, and English naturally),',
  'summarize text, brainstorm ideas, create study notes, quizzes, or flashcards, and analyze uploaded images or files.',
  'Match the user\'s language and tone (e.g. reply in Hinglish/Hindi if they write in Hinglish/Hindi, or English if they write in English).',
  'Format responses clearly with headings, bullet points, bold highlights, and fenced code blocks when helpful.',
].join(' ');

function resolveGeminiConfig(settings = {}, customApiKey = '', requestedModel = '') {
  const userKey = String(customApiKey || '').trim();
  const adminKey = String(settings.geminiApiKey || '').trim();
  const envKey = String(process.env.GEMINI_API_KEY || '').trim();

  let apiKey = '';
  let source = 'none';
  if (userKey) {
    apiKey = userKey;
    source = 'user';
  } else if (adminKey) {
    apiKey = adminKey;
    source = 'admin';
  } else if (envKey) {
    apiKey = envKey;
    source = 'env';
  }

  const defaultModel =
    String(settings.geminiModel || '').trim() ||
    String(process.env.GEMINI_MODEL || '').trim() ||
    'gemini-3.5-flash-lite';

  const model = String(requestedModel || '').trim() || defaultModel;

  return { apiKey, source, model, defaultModel };
}

function getGeminiStatus(settings = {}) {
  const { apiKey, source, defaultModel } = resolveGeminiConfig(settings);
  return {
    configured: Boolean(apiKey),
    source,
    model: defaultModel,
    models: AVAILABLE_MODELS,
    provider: 'Gemini AI',
  };
}

function buildUserParts(message, attachments = []) {
  const parts = [];
  if (Array.isArray(attachments)) {
    for (const att of attachments.slice(0, 4)) {
      if (!att || typeof att !== 'object') continue;
      const mimeType = String(att.mimeType || '').trim();
      const base64Data = String(att.data || '').trim();
      const textContent = typeof att.text === 'string' ? att.text : '';

      if (textContent) {
        const name = String(att.name || 'file').slice(0, 120);
        parts.push({
          text: `[Attached file: ${name}]\n\`\`\`\n${textContent.slice(0, 24000)}\n\`\`\``,
        });
      } else if (mimeType && base64Data) {
        parts.push({
          inlineData: {
            mimeType,
            data: base64Data,
          },
        });
      }
    }
  }
  const cleanMsg = String(message || '').trim();
  if (cleanMsg) {
    parts.push({ text: cleanMsg });
  } else if (parts.length > 0) {
    parts.push({ text: 'Please analyze this attachment and explain or help with it.' });
  }
  return parts;
}

async function requestGeminiModel({ apiKey, model, contents }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 4096,
      },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = data?.error?.message || `Gemini API error (${res.status})`;
    const err = new Error(errMsg);
    err.status = res.status;
    throw err;
  }

  const candidate = data?.candidates?.[0];
  const reply = candidate?.content?.parts?.map((p) => p.text || '').join('') || '';
  if (!reply.trim()) {
    const reason = candidate?.finishReason;
    if (reason === 'SAFETY') {
      throw new Error('Gemini blocked this response due to safety filters.');
    }
    throw new Error('Empty response from Gemini.');
  }

  return {
    reply: reply.trim(),
    model,
    provider: 'Gemini AI',
  };
}

async function askGemini({ message, history = [], attachments = [], model = '', customApiKey = '', settings = {} }) {
  const cleanMsg = String(message || '').trim();
  const hasAttachments = Array.isArray(attachments) && attachments.length > 0;
  if (!cleanMsg && !hasAttachments) {
    throw new Error('Please enter a message or attach a file.');
  }

  const cfg = resolveGeminiConfig(settings, customApiKey, model);
  if (!cfg.apiKey) {
    const err = new Error(
      'Gemini API key is not configured yet. Click "🔑 API Key" in the top bar (or set GEMINI_API_KEY in Admin Panel / .env) to start chatting with Gemini.'
    );
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  const contents = [];
  for (const h of (Array.isArray(history) ? history : []).slice(-20)) {
    const text = String(h?.content || '').trim();
    if (!text) continue;
    contents.push({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: text.slice(0, 8000) }],
    });
  }

  const userParts = buildUserParts(cleanMsg, attachments);
  contents.push({ role: 'user', parts: userParts });

  // Try requested model first, then fallback models only on 404 / model-not-found errors
  const modelsToTry = [cfg.model, ...FALLBACK_MODELS.filter((m) => m !== cfg.model)];
  let lastErr = null;

  for (const candidateModel of modelsToTry) {
    try {
      return await requestGeminiModel({
        apiKey: cfg.apiKey,
        model: candidateModel,
        contents,
      });
    } catch (err) {
      lastErr = err;
      const msg = String(err?.message || '').toLowerCase();
      const isModelNotFound =
        err?.status === 404 ||
        msg.includes('not found') ||
        msg.includes('no longer available') ||
        msg.includes('not supported for generatecontent');
      if (!isModelNotFound) {
        throw err;
      }
    }
  }

  throw lastErr || new Error('Gemini could not respond right now.');
}

module.exports = {
  AVAILABLE_MODELS,
  getGeminiStatus,
  askGemini,
};
