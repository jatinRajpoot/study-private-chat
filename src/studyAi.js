// Study AI Agent backend:
// Supports Gemini, OpenAI, or Groq via env vars or optional user-provided API key,
// plus a zero-setup Built-in Study Tutor (math/equation solver, Wikipedia knowledge lookup,
// summaries, quizzes, and flashcards) so it works immediately with no API key.

const MODE_INSTRUCTIONS = {
  explain: 'Explain the concept clearly in simple, student-friendly language with key takeaways and a short example.',
  solve: 'Solve the problem step-by-step, showing every intermediate step, formula used, and clearly highlighting the final answer.',
  quiz: 'Create 4-5 practice multiple-choice or short-answer quiz questions on the topic, followed by an Answer Key at the bottom.',
  flashcards: 'Create 5 concise Question & Answer flashcards for quick revision.',
  summarize: 'Summarize the topic or text into clean, structured bullet points and key terms.',
};

function buildSystemPrompt(subject, mode) {
  const modeHint = MODE_INSTRUCTIONS[mode] || MODE_INSTRUCTIONS.explain;
  const subjHint = subject && subject !== 'All Subjects' ? `Focus subject: ${subject}.` : '';
  return [
    'You are Study AI Agent, a helpful, encouraging personal study tutor.',
    subjHint,
    modeHint,
    'Use clear headings, bullet points, bold key terms, and concise explanations suitable for students.',
  ]
    .filter(Boolean)
    .join(' ');
}

async function callGemini(apiKey, systemPrompt, history, message) {
  const contents = [];
  for (const h of history.slice(-10)) {
    contents.push({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(h.content || '').slice(0, 4000) }],
    });
  }
  contents.push({ role: 'user', parts: [{ text: message }] });

  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: { temperature: 0.6, maxOutputTokens: 1200 },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Gemini API error (${res.status})`);
  }
  const reply = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  if (!reply.trim()) throw new Error('Empty response from Gemini.');
  return { reply: reply.trim(), provider: 'Gemini AI' };
}

async function callOpenAICompatible({ apiKey, baseUrl, model, providerName, systemPrompt, history, message }) {
  const messages = [{ role: 'system', content: systemPrompt }];
  for (const h of history.slice(-10)) {
    messages.push({
      role: h.role === 'assistant' ? 'assistant' : 'user',
      content: String(h.content || '').slice(0, 4000),
    });
  }
  messages.push({ role: 'user', content: message });

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.6,
      max_tokens: 1200,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `${providerName} API error (${res.status})`);
  }
  const reply = data?.choices?.[0]?.message?.content || '';
  if (!reply.trim()) throw new Error(`Empty response from ${providerName}.`);
  return { reply: reply.trim(), provider: providerName };
}

// --- Built-in Zero-Setup Study Tutor ---

function trySolveMath(input) {
  const cleaned = input.trim();

  // 1. Quadratic equation: ax^2 + bx + c = 0 (supports ^2 or ²)
  const quadNorm = cleaned
    .replace(/^(solve|find x|calculate|equation|math)\s*:?\s*/i, '')
    .replace(/²/g, '^2')
    .replace(/\s+/g, '');

  const quadMatch = quadNorm.match(/^([+-]?\d*\.?\d*)x\^2([+-]\d*\.?\d*)x([+-]\d+\.?\d*)=0$/i);
  if (quadMatch) {
    const parseCoeff = (s) => (s === '' || s === '+' ? 1 : s === '-' ? -1 : Number(s));
    const a = parseCoeff(quadMatch[1]);
    const b = parseCoeff(quadMatch[2]);
    const c = Number(quadMatch[3]);
    if (a !== 0 && Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c)) {
      const d = b * b - 4 * a * c;
      const steps = [
        `### Step-by-Step Quadratic Solution`,
        `Equation: **${a}x² ${b >= 0 ? '+' : '-'} ${Math.abs(b)}x ${c >= 0 ? '+' : '-'} ${Math.abs(c)} = 0**`,
        `- Coefficients: **a = ${a}**, **b = ${b}**, **c = ${c}**`,
        `- Formula: \`x = (-b ± √(b² - 4ac)) / (2a)\``,
        `- Discriminant: \`D = (${b})² - 4(${a})(${c}) = ${b * b} - ${4 * a * c} = ${d}\``,
      ];
      if (d > 0) {
        const sqrtD = Math.sqrt(d);
        const x1 = Number(((-b + sqrtD) / (2 * a)).toFixed(4));
        const x2 = Number(((-b - sqrtD) / (2 * a)).toFixed(4));
        steps.push(`- Since **D > 0**, there are **2 real roots**:`);
        steps.push(`- **x₁ = ${x1}** and **x₂ = ${x2}**`);
      } else if (d === 0) {
        const x = Number((-b / (2 * a)).toFixed(4));
        steps.push(`- Since **D = 0**, there is **1 repeated real root**: **x = ${x}**`);
      } else {
        const real = Number((-b / (2 * a)).toFixed(4));
        const imag = Number((Math.sqrt(-d) / (2 * a)).toFixed(4));
        steps.push(`- Since **D < 0**, there are **2 complex roots**:`);
        steps.push(`- **x₁ = ${real} + ${imag}i** and **x₂ = ${real} - ${imag}i**`);
      }
      return steps.join('\n');
    }
  }

  // 2. Linear equation: ax + b = c
  const linMatch = quadNorm.match(/^([+-]?\d*\.?\d*)x([+-]\d+\.?\d*)?=([+-]?\d+\.?\d*)$/i);
  if (linMatch) {
    const a = linMatch[1] === '' || linMatch[1] === '+' ? 1 : linMatch[1] === '-' ? -1 : Number(linMatch[1]);
    const b = linMatch[2] ? Number(linMatch[2]) : 0;
    const c = Number(linMatch[3]);
    if (a !== 0 && Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c)) {
      const rhs = c - b;
      const x = Number((rhs / a).toFixed(4));
      return [
        `### Step-by-Step Linear Equation`,
        `Equation: **${a}x ${b >= 0 ? '+' : '-'} ${Math.abs(b)} = ${c}**`,
        `1. Move the constant term to the right side: \`${a}x = ${c} ${b >= 0 ? '-' : '+'} ${Math.abs(b)} = ${rhs}\``,
        `2. Divide both sides by **${a}**: \`x = ${rhs} / ${a}\``,
        `3. **Final Answer: x = ${x}**`,
      ].join('\n');
    }
  }

  // 3. Percentage: "15% of 240"
  const pctMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)/i);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    const base = Number(pctMatch[2]);
    const result = Number(((pct / 100) * base).toFixed(4));
    return [
      `### Percentage Calculation`,
      `1. Convert **${pct}%** to decimal: \`${pct} / 100 = ${pct / 100}\``,
      `2. Multiply by **${base}**: \`${pct / 100} × ${base} = ${result}\``,
      `3. **Answer: ${result}**`,
    ].join('\n');
  }

  // 4. Safe arithmetic expression (digits, + - * / ^ ( ) . sqrt)
  const exprCandidate = cleaned
    .replace(/^(calculate|compute|evaluate|what is|what's|solve)\s+/i, '')
    .replace(/\?+$/, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\^/g, '**')
    .trim();

  if (/^[\d\s+\-*/().,%]+$/.test(exprCandidate) && /\d/.test(exprCandidate) && /[+\-*/]/.test(exprCandidate)) {
    try {
      const val = Function(`"use strict"; return (${exprCandidate});`)();
      if (typeof val === 'number' && Number.isFinite(val)) {
        const rounded = Number(val.toFixed(6));
        return [
          `### Step-by-Step Calculation`,
          `- Expression: \`${exprCandidate.replace(/\*\*/g, '^')}\``,
          `- **Result: ${rounded}**`,
        ].join('\n');
      }
    } catch {
      // fall through
    }
  }

  return null;
}

function extractTopicQuery(message) {
  return message
    .replace(
      /^(please\s+)?(explain|define|what is|what are|who is|who was|tell me about|summarize|summary of|quiz me on|make a quiz on|flashcards for|flashcards on|help me study|study guide for|how does|how do|describe)\s+/i,
      ''
    )
    .replace(/\b(simply|in simple terms|step by step|step-by-step|for beginners|briefly)\b/gi, '')
    .replace(/[?!.]+$/g, '')
    .trim();
}

async function fetchWikipediaSummary(topic) {
  if (!topic || topic.length < 2) return null;
  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(topic)}&limit=1&namespace=0&format=json`;
    const sRes = await fetch(searchUrl, {
      headers: { 'User-Agent': 'StudyAIAgent/1.0 (local-study-app)' },
      signal: AbortSignal.timeout(4500),
    });
    if (!sRes.ok) return null;
    const sData = await sRes.json();
    const title = sData?.[1]?.[0];
    if (!title) return null;

    const sumUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
    const sumRes = await fetch(sumUrl, {
      headers: { 'User-Agent': 'StudyAIAgent/1.0 (local-study-app)' },
      signal: AbortSignal.timeout(4500),
    });
    if (!sumRes.ok) return null;
    const sumData = await sumRes.json();
    if (!sumData?.extract) return null;
    return {
      title: sumData.title || title,
      description: sumData.description || '',
      extract: sumData.extract,
    };
  } catch {
    return null;
  }
}

function splitSentences(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 15);
}

function formatBuiltInResponse(message, mode, subject, wiki) {
  const sentences = wiki ? splitSentences(wiki.extract) : splitSentences(message);
  const title = wiki ? wiki.title : extractTopicQuery(message) || 'Study Topic';

  if (mode === 'summarize') {
    const bullets = sentences.slice(0, 5).map((s) => `- ${s}`);
    return [
      `### Summary: ${title}`,
      wiki?.description ? `*${wiki.description}*` : '',
      '',
      ...(bullets.length ? bullets : [`- ${message}`]),
      '',
      `**Study Tip:** Try explaining these ${bullets.length || 1} key points aloud in your own words without looking!`,
    ]
      .filter((line) => line !== undefined)
      .join('\n');
  }

  if (mode === 'flashcards') {
    const cards = [];
    if (wiki) {
      cards.push(`**Card 1**\n- **Q:** What is ${title}?\n- **A:** ${sentences[0] || wiki.extract}`);
      if (sentences[1]) {
        cards.push(`**Card 2**\n- **Q:** What is a key detail or property of ${title}?\n- **A:** ${sentences[1]}`);
      }
      if (sentences[2]) {
        cards.push(`**Card 3**\n- **Q:** How does ${title} work or why is it important?\n- **A:** ${sentences[2]}`);
      }
    } else {
      sentences.slice(0, 4).forEach((s, idx) => {
        cards.push(`**Card ${idx + 1}**\n- **Q:** Key concept #${idx + 1} from your notes?\n- **A:** ${s}`);
      });
    }
    return [
      `### Flashcards: ${title}`,
      '',
      ...(cards.length
        ? cards
        : [`**Card 1**\n- **Q:** Define ${title}.\n- **A:** Review your class notes on ${title} and add key terms here.`]),
    ].join('\n\n');
  }

  if (mode === 'quiz') {
    const qLines = [
      `### Practice Quiz: ${title}`,
      '',
      `1. **Concept Check:** In your own words, how would you define **${title}**?`,
      `2. **Key Fact:** ${sentences[1] ? `Explain the significance of this fact: *"${sentences[1].slice(0, 90)}..."*` : `Name two main components or characteristics of **${title}**.`}`,
      `3. **Application:** Give one real-world example where **${title}** is used or observed.`,
      `4. **Quick Recall:** What is the most common mistake students make when studying **${title}**?`,
      '',
      `### Reference Answer Key`,
      `- **Core Definition:** ${sentences[0] || `Review the main definition of ${title}.`}`,
      sentences[1] ? `- **Detail:** ${sentences[1]}` : '',
    ].filter(Boolean);
    return qLines.join('\n');
  }

  if (wiki) {
    return [
      `### ${wiki.title}`,
      wiki.description ? `*${wiki.description}*` : '',
      '',
      sentences[0] || wiki.extract,
      '',
      sentences.length > 1 ? `**Key Points:**` : '',
      ...sentences.slice(1, 4).map((s) => `- ${s}`),
      '',
      `*Want to test yourself? Switch mode to **Quiz Me** or **Flashcards** and ask about "${wiki.title}"!*`,
    ]
      .filter((l) => l !== '')
      .join('\n');
  }

  // General study tutor fallback for greetings, study plans, or custom text
  if (/^(hi|hello|hey|hlo|yo)\b/i.test(message.trim())) {
    return [
      `### Hi! I'm your Study AI Agent 🎓`,
      `I can help you study smarter right now:`,
      `- **Solve Math:** Type an equation like \`2x^2 - 5x + 2 = 0\`, \`3x + 7 = 22\`, or \`18% of 450\``,
      `- **Explain Any Topic:** Ask *"Explain photosynthesis"*, *"What is Newton's second law?"*, or *"Explain recursion"*`,
      `- **Summarize / Quiz / Flashcards:** Paste a paragraph or topic and pick a mode below!`,
      '',
      `*(Tip: Click **⚙️ AI Key** in the top bar anytime if you want to connect your own Gemini, OpenAI, or Groq API key for full conversational AI.)*`,
    ].join('\n');
  }

  return [
    `### Study Guide${subject && subject !== 'All Subjects' ? ` (${subject})` : ''}`,
    `Here is a structured way to master **"${title}"**:`,
    `1. **Core Idea:** Break "${title}" down into its main definition and 2-3 core rules.`,
    `2. **Active Recall:** Write down everything you remember without notes, then fill the gaps.`,
    `3. **Practice:** Work through 3 sample questions from easiest to hardest.`,
    `4. **Check Understanding:** Try teaching "${title}" in 3 simple sentences.`,
    '',
    `*Tip: For deeper custom explanations on any complex question, click **⚙️ AI Key** above to connect a free Gemini or Groq API key!*`,
  ].join('\n');
}

async function askStudyAgent({ message, history = [], subject = 'All Subjects', mode = 'explain', customProvider, customApiKey }) {
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) {
    throw new Error('Please enter a study question or topic.');
  }

  const systemPrompt = buildSystemPrompt(subject, mode);

  // 1. User-supplied API key from UI modal
  if (customApiKey && String(customApiKey).trim()) {
    const key = String(customApiKey).trim();
    if (customProvider === 'openai') {
      return callOpenAICompatible({
        apiKey: key,
        baseUrl: 'https://api.openai.com/v1',
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        providerName: 'OpenAI',
        systemPrompt,
        history,
        message: cleanMsg,
      });
    }
    if (customProvider === 'groq') {
      return callOpenAICompatible({
        apiKey: key,
        baseUrl: 'https://api.groq.com/openai/v1',
        model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
        providerName: 'Groq AI',
        systemPrompt,
        history,
        message: cleanMsg,
      });
    }
    return callGemini(key, systemPrompt, history, cleanMsg);
  }

  // 2. Server .env API keys
  if (process.env.GEMINI_API_KEY) {
    return callGemini(process.env.GEMINI_API_KEY, systemPrompt, history, cleanMsg);
  }
  if (process.env.OPENAI_API_KEY) {
    return callOpenAICompatible({
      apiKey: process.env.OPENAI_API_KEY,
      baseUrl: 'https://api.openai.com/v1',
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      providerName: 'OpenAI',
      systemPrompt,
      history,
      message: cleanMsg,
    });
  }
  if (process.env.GROQ_API_KEY) {
    return callOpenAICompatible({
      apiKey: process.env.GROQ_API_KEY,
      baseUrl: 'https://api.groq.com/openai/v1',
      model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
      providerName: 'Groq AI',
      systemPrompt,
      history,
      message: cleanMsg,
    });
  }

  // 3. Built-in Zero-Setup Study Tutor (Math solver + Wikipedia lookup + study formatter)
  const mathAnswer = trySolveMath(cleanMsg);
  if (mathAnswer) {
    return { reply: mathAnswer, provider: 'Built-in Tutor' };
  }

  // Only look up Wikipedia if the prompt is a topic/question (not a huge pasted paragraph)
  let wiki = null;
  if (cleanMsg.length <= 160 && !/^(hi|hello|hey|hlo|yo)\b/i.test(cleanMsg)) {
    const topic = extractTopicQuery(cleanMsg);
    wiki = await fetchWikipediaSummary(topic);
  }

  const reply = formatBuiltInResponse(cleanMsg, mode, subject, wiki);
  return { reply, provider: 'Built-in Tutor' };
}

function getConfiguredServerProvider() {
  if (process.env.GEMINI_API_KEY) return 'Gemini AI';
  if (process.env.OPENAI_API_KEY) return 'OpenAI';
  if (process.env.GROQ_API_KEY) return 'Groq AI';
  return 'Built-in Tutor';
}

module.exports = {
  askStudyAgent,
  getConfiguredServerProvider,
};
