// Study AI Agent backend:
// Supports Gemini, OpenAI, or Groq via env vars or optional user-provided API key,
// plus a zero-setup Built-in Study Tutor (math/equation solver, Wikipedia knowledge lookup,
// summaries, quizzes, and flashcards) so it works immediately with no API key.

const MODE_INSTRUCTIONS = {
  explain: 'Explain the concept clearly in simple, student-friendly language with key takeaways and a short example.',
  solve: 'Solve the problem step-by-step, showing every intermediate step, formula used, and clearly highlighting the final answer.',
  quiz: 'Create 4-5 practice multiple-choice or short-answer quiz questions on the topic, followed by an Answer Key at the bottom.',
  flashcards:
    'Create 6 concise, high-yield study flashcards for active recall. Format EVERY card strictly as:\n**Card 1** (Tag: Concept)\n- **Q:** Clear, specific question\n- **A:** Concise, accurate answer (1-2 sentences)\nDo not add extra intro or outro text outside the title and cards.',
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

function detectEffectiveMode(message, mode) {
  const clean = String(message || '').trim();
  if (mode === 'flashcards') return 'flashcards';
  if (/\bflash\s*cards?\b/i.test(clean)) return 'flashcards';
  return mode || 'explain';
}

function extractTopicQuery(message) {
  let q = String(message || '').trim();
  // Strip polite/action prefixes repeatedly
  q = q.replace(
    /^(?:please\s+|can you\s+|could you\s+|i want\s+|i need\s+|help me\s+)?(?:make|create|generate|give me|build|prepare|write|show me|provide)?\s*(?:some\s+|a few\s+|a set of\s+|\d+\s+)?(?:proper\s+|good\s+|quick\s+|study\s+|revision\s+|practice\s+)?(?:flash\s*cards?|quiz(?:zes)?|study guide|summary|notes)\s*(?:for|on|about|of|regarding|covering|:)?\s*/i,
    ''
  );
  q = q.replace(
    /^(?:please\s+)?(?:explain|define|what is|what are|who is|who was|tell me about|summarize|summary of|quiz me on|make a quiz on|help me study|how does|how do|describe)\s+/i,
    ''
  );
  q = q
    .replace(/\b(?:simply|in simple terms|step by step|step-by-step|for beginners|briefly|please)\b/gi, '')
    .replace(/^[:"'\s-]+|[?!.:"'\s]+$/g, '')
    .trim();
  return q;
}

async function fetchWikipediaSummary(topic, { extended = false } = {}) {
  if (!topic || topic.length < 2) return null;
  const headers = { 'User-Agent': 'StudyAIAgent/1.0 (local-study-app)' };
  try {
    let title = null;
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(topic)}&limit=1&namespace=0&format=json`;
    const sRes = await fetch(searchUrl, { headers, signal: AbortSignal.timeout(4500) });
    if (sRes.ok) {
      const sData = await sRes.json();
      title = sData?.[1]?.[0] || null;
    }

    // Fallback to full-text search if opensearch had no exact prefix match
    if (!title) {
      const fallbackUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(topic)}&srlimit=1&format=json`;
      const fRes = await fetch(fallbackUrl, { headers, signal: AbortSignal.timeout(4500) });
      if (fRes.ok) {
        const fData = await fRes.json();
        title = fData?.query?.search?.[0]?.title || null;
      }
    }
    if (!title) return null;

    const sumUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
    const sumRes = await fetch(sumUrl, { headers, signal: AbortSignal.timeout(4500) });
    if (!sumRes.ok) return null;
    const sumData = await sumRes.json();
    if (!sumData?.extract) return null;

    let fullText = '';
    if (extended) {
      try {
        const extUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exchars=4500&titles=${encodeURIComponent(sumData.title || title)}&format=json`;
        const extRes = await fetch(extUrl, { headers, signal: AbortSignal.timeout(5000) });
        if (extRes.ok) {
          const extData = await extRes.json();
          const pages = extData?.query?.pages || {};
          const firstPage = Object.values(pages)[0];
          if (firstPage && typeof firstPage.extract === 'string') {
            fullText = firstPage.extract;
          }
        }
      } catch {
        // Optional extended text; summary alone still works
      }
    }

    return {
      title: sumData.title || title,
      description: sumData.description || '',
      extract: sumData.extract,
      fullText,
    };
  } catch {
    return null;
  }
}

function splitSentences(text) {
  return String(text || '')
    .replace(/\([^()]{0,60}\)/g, (m) => (/pronunciation|listen|\/.*\/|greek|latin/i.test(m) ? '' : m))
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20 && !/^see also|^references|^external links/i.test(s));
}

function trimAnswer(text, maxLen = 280) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen);
  const lastPeriod = cut.lastIndexOf('.');
  if (lastPeriod > maxLen * 0.55) return cut.slice(0, lastPeriod + 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : maxLen)}...`;
}

function parseWikiSections(fullText) {
  const sections = [];
  if (!fullText) return sections;
  const lines = fullText.split('\n');
  let currentHeading = 'Overview';
  let buffer = [];

  const flush = () => {
    const body = buffer.join(' ').trim();
    if (body) {
      sections.push({ heading: currentHeading, sentences: splitSentences(body) });
    }
    buffer = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const hMatch = line.match(/^={2,3}\s*([^=]+?)\s*={2,3}$/);
    if (hMatch) {
      flush();
      const heading = hMatch[1].trim();
      if (/^(see also|references|external links|further reading|notes|bibliography)$/i.test(heading)) {
        break;
      }
      currentHeading = heading;
    } else {
      buffer.push(line);
    }
  }
  flush();
  return sections;
}

function makeQuestionForSentence(sentence, title, heading) {
  const s = sentence.trim();

  // Check if sentence defines a specific sub-term: "Helicase is an enzyme that..."
  const defMatch = s.match(/^([A-Z][A-Za-z0-9\s-]{2,36}?)\s+(?:is|are|refers to|means|was)\s+(?:a |an |the )?(.+)/);
  if (defMatch) {
    const subj = defMatch[1].trim();
    const lowerSubj = subj.toLowerCase();
    const lowerTitle = title.toLowerCase();
    if (
      subj.split(/\s+/).length <= 5 &&
      !/^(this|that|these|those|it|they|there|here|in|on|during|when|however|for example)$/i.test(lowerSubj) &&
      lowerSubj !== lowerTitle &&
      !lowerSubj.startsWith('the ')
    ) {
      return { question: `What is ${subj}?`, tag: 'Key Term' };
    }
  }

  // Pattern-based tailored questions
  if (/\b(consists? of|composed of|made up of|contains?|includes?)\b/i.test(s)) {
    return { question: `What are the main components of ${title}?`, tag: 'Structure' };
  }
  if (/\b(causes?|leads? to|results? in|produces?|generates?|creates?)\b/i.test(s)) {
    return { question: `What is a key outcome or effect in ${title}?`, tag: 'Cause & Effect' };
  }
  if (/\b(occurs? in|takes? place in|found in|located in)\b/i.test(s)) {
    return { question: `Where or when does ${title} occur?`, tag: 'Location' };
  }
  if (/\b(discovered|invented|proposed|coined|developed|formulated)\b/i.test(s)) {
    return { question: `How or by whom was ${title} discovered or developed?`, tag: 'History' };
  }
  if (/\b(used (?:for|in|to)|applied|application|important for|essential for|role in)\b/i.test(s)) {
    return { question: `Why is ${title} important or how is it used?`, tag: 'Application' };
  }
  if (/\b(begins? with|starts? with|steps?|stages?|phases?|process|mechanism|catalyz|enzyme|pathway)\b/i.test(s)) {
    return { question: `How does the process of ${title} work?`, tag: 'Mechanism' };
  }
  if (/\b(types?|kinds?|categories|classified|forms? of)\b/i.test(s)) {
    return { question: `What are the main types or forms of ${title}?`, tag: 'Classification' };
  }

  // Section-heading-based question
  if (heading && heading !== 'Overview') {
    const h = heading.trim();
    if (/history|etymology|origin/i.test(h)) {
      return { question: `What is a key historical fact about ${title}?`, tag: 'History' };
    }
    if (/mechanism|process|steps|how|pathway/i.test(h)) {
      return { question: `How does the ${h.toLowerCase()} of ${title} work?`, tag: h };
    }
    if (/structure|anatomy|composition/i.test(h)) {
      return { question: `What describes the ${h.toLowerCase()} of ${title}?`, tag: h };
    }
    if (/function|role|importance|significance/i.test(h)) {
      return { question: `What is the ${h.toLowerCase()} of ${title}?`, tag: h };
    }
    if (/type|class|form|category/i.test(h)) {
      return { question: `How is ${title} categorized (${h})?`, tag: h };
    }
    if (/application|use|example/i.test(h)) {
      return { question: `What is a practical ${h.toLowerCase()} of ${title}?`, tag: h };
    }
    return { question: `What should you know about "${h}" in ${title}?`, tag: h };
  }

  return null;
}

function parseNotesToFlashcards(message) {
  const cards = [];
  const lines = String(message || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Explicit Q: / A: pairs in user text
  let pendingQ = null;
  for (const line of lines) {
    const qm = line.match(/^(?:[-*•]\s*)?(?:Q|Question)\s*[:.-]\s*(.+)$/i);
    const am = line.match(/^(?:[-*•]\s*)?(?:A|Answer)\s*[:.-]\s*(.+)$/i);
    if (qm) {
      pendingQ = qm[1].trim();
    } else if (am && pendingQ) {
      cards.push({ question: pendingQ, answer: trimAnswer(am[1].trim()), tag: 'Notes' });
      pendingQ = null;
    }
  }
  if (cards.length >= 2) return cards.slice(0, 8);

  // 2. Term: Definition or Term - Definition lines
  const kvCards = [];
  for (const line of lines) {
    const cleaned = line.replace(/^(?:[-*•]|\d+[.)])\s+/, '').trim();
    const match = cleaned.match(/^([^:—–-]{2,60}?)\s*(?::|—|–|\s-\s)\s+(.{10,})$/);
    if (match) {
      const term = match[1].replace(/\*\*/g, '').trim();
      const def = match[2].trim();
      if (term.split(/\s+/).length <= 8 && !/^(card \d+|note|tip|flashcards?)$/i.test(term)) {
        kvCards.push({
          question: term.endsWith('?') ? term : `What is ${term}?`,
          answer: trimAnswer(def),
          tag: 'Key Term',
        });
      }
    }
  }
  if (kvCards.length >= 2) return kvCards.slice(0, 8);

  return [];
}

function buildBuiltInFlashcards(message, subject, wiki) {
  const title = wiki ? wiki.title : extractTopicQuery(message) || 'Study Topic';

  // Case 1: User pasted structured notes (Q/A or Term: Definition)
  if (!wiki) {
    const noteCards = parseNotesToFlashcards(message);
    if (noteCards.length > 0) {
      return { title: title.length > 48 ? `${subject !== 'All Subjects' ? subject : 'Study Notes'}` : title, cards: noteCards };
    }
  }

  const cards = [];
  const usedQuestions = new Set();
  const usedAnswers = new Set();

  const addCard = (question, answer, tag = 'Concept') => {
    const q = String(question || '').trim();
    const a = trimAnswer(answer);
    if (!q || !a || a.length < 12) return false;
    const qKey = q.toLowerCase();
    const aKey = a.slice(0, 60).toLowerCase();
    if (usedQuestions.has(qKey) || usedAnswers.has(aKey)) return false;
    usedQuestions.add(qKey);
    usedAnswers.add(aKey);
    cards.push({ question: q, answer: a, tag });
    return true;
  };

  // Case 2: Rich Wikipedia topic
  if (wiki) {
    const leadSentences = splitSentences(wiki.extract);
    const defAnswer = leadSentences[0] || wiki.extract;
    addCard(`What is ${title}?`, defAnswer, 'Definition');

    if (wiki.description && wiki.description.length > 8 && leadSentences[1]) {
      // Only add summary card if leadSentences[0] alone was enough for definition
    }

    const sections = parseWikiSections(wiki.fullText);
    const candidates = [];

    // Remaining lead sentences first
    for (const s of leadSentences.slice(1)) {
      candidates.push({ sentence: s, heading: 'Overview' });
    }
    // Section sentences (up to 2 per section for variety)
    for (const sec of sections) {
      if (sec.heading === 'Overview') {
        for (const s of sec.sentences.slice(2, 6)) {
          candidates.push({ sentence: s, heading: 'Overview' });
        }
      } else {
        for (const s of sec.sentences.slice(0, 2)) {
          candidates.push({ sentence: s, heading: sec.heading });
        }
      }
    }

    for (const item of candidates) {
      if (cards.length >= 6) break;
      const made = makeQuestionForSentence(item.sentence, title, item.heading);
      if (made) {
        addCard(made.question, item.sentence, made.tag);
      }
    }

    // If still fewer than 5 cards, pull additional distinct facts from candidates
    const fallbackPrompts = [
      { q: `What is an important property or characteristic of ${title}?`, tag: 'Key Fact' },
      { q: `What additional detail explains how ${title} works?`, tag: 'Mechanism' },
      { q: `What else is notable about ${title}?`, tag: 'Review' },
      { q: `How does ${title} relate to its broader field?`, tag: 'Context' },
    ];
    let fpIdx = 0;
    for (const item of candidates) {
      if (cards.length >= 5 || fpIdx >= fallbackPrompts.length) break;
      const added = addCard(fallbackPrompts[fpIdx].q, item.sentence, fallbackPrompts[fpIdx].tag);
      if (added) fpIdx += 1;
    }

    return { title, cards };
  }

  // Case 3: User pasted prose notes (multiple sentences)
  const noteSentences = splitSentences(message);
  if (noteSentences.length >= 2) {
    const noteTitle = title.length > 48 ? (subject !== 'All Subjects' ? `${subject} Notes` : 'Study Notes') : title;
    noteSentences.slice(0, 8).forEach((s, idx) => {
      if (cards.length >= 6) return;
      const made = makeQuestionForSentence(s, noteTitle, 'Overview');
      if (made) {
        addCard(made.question, s, made.tag);
      } else {
        addCard(`Recall key point #${idx + 1} about ${noteTitle}:`, s, 'Key Point');
      }
    });
    if (cards.length > 0) return { title: noteTitle, cards };
  }

  // Case 4: Offline / unknown short topic fallback — give structured active-recall starter cards
  const subjLabel = subject && subject !== 'All Subjects' ? subject : 'Study';
  addCard(
    `What is the core definition of ${title}?`,
    `${title} is a key concept in ${subjLabel}. Write its concise 1-sentence definition in your own words and verify it against your textbook.`,
    'Definition'
  );
  addCard(
    `How does ${title} work (key mechanism or rules)?`,
    `Break ${title} into 2–3 main steps, rules, or formulas and trace how each part leads to the next.`,
    'Mechanism'
  );
  addCard(
    `What is a real-world example of ${title}?`,
    `Connect ${title} to one concrete everyday or exam example so it sticks during recall.`,
    'Example'
  );
  addCard(
    `What is a common mistake to avoid with ${title}?`,
    `Note the edge case, sign error, or easily confused term associated with ${title}.`,
    'Exam Tip'
  );

  return { title, cards };
}

function formatFlashcardsMarkdown(title, cards) {
  const blocks = cards.map((c, idx) => {
    const tagPart = c.tag ? ` (${c.tag})` : '';
    return `**Card ${idx + 1}${tagPart}**\n- **Q:** ${c.question}\n- **A:** ${c.answer}`;
  });
  return [`### Flashcards: ${title}`, '', ...blocks].join('\n\n');
}

function parseFlashcardsFromMarkdown(md, fallbackTitle = 'Flashcards') {
  const raw = String(md || '').replace(/\r\n/g, '\n');
  const titleMatch = raw.match(/^#{1,3}\s*(?:Flashcards?\s*[:—–-]\s*)?(.+)$/im);
  const title = titleMatch ? titleMatch[1].replace(/\*\*/g, '').trim() : fallbackTitle;

  const cards = [];
  const lines = raw.split('\n');
  let currentTag = '';
  let currentQ = '';
  let currentA = '';

  const flush = () => {
    if (currentQ && currentA) {
      cards.push({
        question: currentQ.trim(),
        answer: currentA.trim(),
        tag: currentTag || 'Concept',
      });
    }
    currentQ = '';
    currentA = '';
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Match "**Card 1** (Tag: Concept)" or "**Card 1 (Definition)**" or "Card 1:"
    const cardHeader = line.match(/^(?:\*\*|#{1,4}\s*)?Card\s+\d+\b[^(\n]*(?:\((?:Tag:\s*)?([^)]+)\))?/i);
    if (cardHeader && !/^\s*[-*•]?\s*\**\s*[QA]\s*:/i.test(line)) {
      flush();
      currentTag = cardHeader[1] ? cardHeader[1].replace(/\*\*/g, '').trim() : '';
      continue;
    }

    const qMatch = line.match(/^(?:[-*•]\s*|\d+\.\s*)?(?:\*\*)?(?:Q|Question|Front)(?:\*\*)?\s*[:—–-]\s*(?:\*\*)?\s*(.+)$/i);
    if (qMatch) {
      if (currentQ && currentA) flush();
      currentQ = qMatch[1].replace(/\*\*/g, '').trim();
      continue;
    }

    const aMatch = line.match(/^(?:[-*•]\s*|\d+\.\s*)?(?:\*\*)?(?:A|Answer|Back)(?:\*\*)?\s*[:—–-]\s*(?:\*\*)?\s*(.+)$/i);
    if (aMatch) {
      currentA = aMatch[1].replace(/\*\*/g, '').trim();
      continue;
    }

    // Continuation line for Q or A
    if (currentA && !/^#{1,3}\s+/.test(line)) {
      currentA += ' ' + line.replace(/\*\*/g, '').trim();
    } else if (currentQ && !currentA && !/^#{1,3}\s+/.test(line)) {
      currentQ += ' ' + line.replace(/\*\*/g, '').trim();
    }
  }
  flush();

  return { title, cards };
}

function formatBuiltInResponse(message, mode, subject, wiki) {
  const sentences = wiki ? splitSentences(wiki.extract) : splitSentences(message);
  const title = wiki ? wiki.title : extractTopicQuery(message) || 'Study Topic';

  if (mode === 'summarize') {
    const bullets = sentences.slice(0, 5).map((s) => `- ${s}`);
    return {
      reply: [
        `### Summary: ${title}`,
        wiki?.description ? `*${wiki.description}*` : '',
        '',
        ...(bullets.length ? bullets : [`- ${message}`]),
        '',
        `**Study Tip:** Try explaining these ${bullets.length || 1} key points aloud in your own words without looking!`,
      ]
        .filter((line) => line !== undefined)
        .join('\n'),
    };
  }

  if (mode === 'flashcards') {
    const deck = buildBuiltInFlashcards(message, subject, wiki);
    return {
      reply: formatFlashcardsMarkdown(deck.title, deck.cards),
      flashcards: deck.cards,
      flashcardTitle: deck.title,
    };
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
    return { reply: qLines.join('\n') };
  }

  if (wiki) {
    return {
      reply: [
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
        .join('\n'),
    };
  }

  // General study tutor fallback for greetings, study plans, or custom text
  if (/^(hi|hello|hey|hlo|yo)\b/i.test(message.trim())) {
    return {
      reply: [
        `### Hi! I'm your Study AI Agent 🎓`,
        `I can help you study smarter right now:`,
        `- **Solve Math:** Type an equation like \`2x^2 - 5x + 2 = 0\`, \`3x + 7 = 22\`, or \`18% of 450\``,
        `- **Explain Any Topic:** Ask *"Explain photosynthesis"*, *"What is Newton's second law?"*, or *"Explain recursion"*`,
        `- **Summarize / Quiz / Flashcards:** Paste a paragraph or topic and pick a mode below!`,
        '',
        `*(Tip: Click **⚙️ AI Key** in the top bar anytime if you want to connect your own Gemini, OpenAI, or Groq API key for full conversational AI.)*`,
      ].join('\n'),
    };
  }

  return {
    reply: [
      `### Study Guide${subject && subject !== 'All Subjects' ? ` (${subject})` : ''}`,
      `Here is a structured way to master **"${title}"**:`,
      `1. **Core Idea:** Break "${title}" down into its main definition and 2-3 core rules.`,
      `2. **Active Recall:** Write down everything you remember without notes, then fill the gaps.`,
      `3. **Practice:** Work through 3 sample questions from easiest to hardest.`,
      `4. **Check Understanding:** Try teaching "${title}" in 3 simple sentences.`,
      '',
      `*Tip: For deeper custom explanations on any complex question, click **⚙️ AI Key** above to connect a free Gemini or Groq API key!*`,
    ].join('\n'),
  };
}

function attachFlashcardsIfApplicable(result, effectiveMode, fallbackTitle) {
  if (!result || effectiveMode !== 'flashcards') return result;
  if (Array.isArray(result.flashcards) && result.flashcards.length > 0) return result;
  const parsed = parseFlashcardsFromMarkdown(result.reply, fallbackTitle);
  if (parsed.cards.length > 0) {
    return {
      ...result,
      flashcards: parsed.cards,
      flashcardTitle: parsed.title,
    };
  }
  return result;
}

async function askStudyAgent({ message, history = [], subject = 'All Subjects', mode = 'explain', customProvider, customApiKey }) {
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) {
    throw new Error('Please enter a study question or topic.');
  }

  const effectiveMode = detectEffectiveMode(cleanMsg, mode);
  const fallbackTitle = extractTopicQuery(cleanMsg) || 'Flashcards';
  const systemPrompt = buildSystemPrompt(subject, effectiveMode);

  // 1. User-supplied API key from UI modal
  if (customApiKey && String(customApiKey).trim()) {
    const key = String(customApiKey).trim();
    let res;
    if (customProvider === 'openai') {
      res = await callOpenAICompatible({
        apiKey: key,
        baseUrl: 'https://api.openai.com/v1',
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        providerName: 'OpenAI',
        systemPrompt,
        history,
        message: cleanMsg,
      });
    } else if (customProvider === 'groq') {
      res = await callOpenAICompatible({
        apiKey: key,
        baseUrl: 'https://api.groq.com/openai/v1',
        model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
        providerName: 'Groq AI',
        systemPrompt,
        history,
        message: cleanMsg,
      });
    } else {
      res = await callGemini(key, systemPrompt, history, cleanMsg);
    }
    return attachFlashcardsIfApplicable(res, effectiveMode, fallbackTitle);
  }

  // 2. Server .env API keys
  if (process.env.GEMINI_API_KEY) {
    const res = await callGemini(process.env.GEMINI_API_KEY, systemPrompt, history, cleanMsg);
    return attachFlashcardsIfApplicable(res, effectiveMode, fallbackTitle);
  }
  if (process.env.OPENAI_API_KEY) {
    const res = await callOpenAICompatible({
      apiKey: process.env.OPENAI_API_KEY,
      baseUrl: 'https://api.openai.com/v1',
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      providerName: 'OpenAI',
      systemPrompt,
      history,
      message: cleanMsg,
    });
    return attachFlashcardsIfApplicable(res, effectiveMode, fallbackTitle);
  }
  if (process.env.GROQ_API_KEY) {
    const res = await callOpenAICompatible({
      apiKey: process.env.GROQ_API_KEY,
      baseUrl: 'https://api.groq.com/openai/v1',
      model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
      providerName: 'Groq AI',
      systemPrompt,
      history,
      message: cleanMsg,
    });
    return attachFlashcardsIfApplicable(res, effectiveMode, fallbackTitle);
  }

  // 3. Built-in Zero-Setup Study Tutor (Math solver + Wikipedia lookup + study formatter)
  if (effectiveMode !== 'flashcards') {
    const mathAnswer = trySolveMath(cleanMsg);
    if (mathAnswer) {
      return { reply: mathAnswer, provider: 'Built-in Tutor' };
    }
  }

  // Only look up Wikipedia if the prompt is a topic/question (not a huge pasted paragraph or multi-line notes)
  let wiki = null;
  const looksLikeNotes = cleanMsg.includes('\n') && cleanMsg.split('\n').filter((l) => l.trim()).length >= 2;
  if (!looksLikeNotes && cleanMsg.length <= 160 && !/^(hi|hello|hey|hlo|yo)\b/i.test(cleanMsg)) {
    const topic = extractTopicQuery(cleanMsg);
    wiki = await fetchWikipediaSummary(topic, { extended: effectiveMode === 'flashcards' || effectiveMode === 'quiz' });
  }

  const formatted = formatBuiltInResponse(cleanMsg, effectiveMode, subject, wiki);
  return { ...formatted, provider: 'Built-in Tutor' };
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
