(() => {
  const studyView = document.getElementById('studyView');
  const loginView = document.getElementById('loginView');
  const chatView = document.getElementById('chatView');

  const providerPill = document.getElementById('studyAiProviderPill');
  const subjectSelect = document.getElementById('studySubjectSelect');
  const configBtn = document.getElementById('studyAiConfigBtn');
  const newChatBtn = document.getElementById('studyNewChatBtn');
  const studyLogoutBtn = document.getElementById('studyLogoutBtn');

  const messagesEl = document.getElementById('studyAiMessages');
  const welcomeEl = document.getElementById('studyAiWelcome');
  const promptCards = Array.from(document.querySelectorAll('.study-prompt-card'));
  const modeChips = Array.from(document.querySelectorAll('.study-mode-chip'));

  const form = document.getElementById('studyAiForm');
  const input = document.getElementById('studyAiInput');
  const sendBtn = document.getElementById('studyAiSendBtn');

  // Optional API Key Modal
  const keyModal = document.getElementById('studyAiKeyModal');
  const providerSelect = document.getElementById('studyAiProviderSelect');
  const keyInput = document.getElementById('studyAiKeyInput');
  const keySaveBtn = document.getElementById('studyAiKeySaveBtn');
  const keyCancelBtn = document.getElementById('studyAiKeyCancelBtn');
  const keyClearBtn = document.getElementById('studyAiKeyClearBtn');

  const STORAGE_KEY_CFG = 'study_ai_key_config_v1';
  const STORAGE_KEY_HIST = 'study_ai_history_v1';

  let history = [];
  let activeMode = 'explain';
  let isSending = false;
  let serverProvider = 'Built-in Tutor';
  let onExitCallback = null;

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatInlineMarkdown(text) {
    return escapeHtml(text)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  }

  function renderMarkdown(md) {
    const raw = String(md || '').replace(/\r\n/g, '\n');
    const codeBlocks = [];
    const withPlaceholders = raw.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_m, _lang, code) => {
      const idx = codeBlocks.length;
      codeBlocks.push(`<pre><code>${escapeHtml(code.trimEnd())}</code></pre>`);
      return `@@CODEBLOCK_${idx}@@`;
    });

    const lines = withPlaceholders.split('\n');
    const out = [];
    let inUl = false;
    let inOl = false;

    const closeLists = () => {
      if (inUl) {
        out.push('</ul>');
        inUl = false;
      }
      if (inOl) {
        out.push('</ol>');
        inOl = false;
      }
    };

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        closeLists();
        continue;
      }
      const cbMatch = trimmed.match(/^@@CODEBLOCK_(\d+)@@$/);
      if (cbMatch) {
        closeLists();
        out.push(codeBlocks[Number(cbMatch[1])]);
        continue;
      }
      if (/^#{1,3}\s+/.test(trimmed)) {
        closeLists();
        out.push(`<h3>${formatInlineMarkdown(trimmed.replace(/^#{1,3}\s+/, ''))}</h3>`);
        continue;
      }
      if (/^[-*•]\s+/.test(trimmed)) {
        if (inOl) {
          out.push('</ol>');
          inOl = false;
        }
        if (!inUl) {
          out.push('<ul>');
          inUl = true;
        }
        out.push(`<li>${formatInlineMarkdown(trimmed.replace(/^[-*•]\s+/, ''))}</li>`);
        continue;
      }
      if (/^\d+\.\s+/.test(trimmed)) {
        if (inUl) {
          out.push('</ul>');
          inUl = false;
        }
        if (!inOl) {
          out.push('<ol>');
          inOl = true;
        }
        out.push(`<li>${formatInlineMarkdown(trimmed.replace(/^\d+\.\s+/, ''))}</li>`);
        continue;
      }
      closeLists();
      out.push(`<p>${formatInlineMarkdown(trimmed)}</p>`);
    }
    closeLists();
    return out.join('');
  }

  function loadKeyConfig() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY_CFG) || '{}');
    } catch {
      return {};
    }
  }

  function saveKeyConfig(cfg) {
    try {
      if (!cfg || !cfg.apiKey) {
        localStorage.removeItem(STORAGE_KEY_CFG);
      } else {
        localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(cfg));
      }
    } catch {}
    updateProviderPill();
  }

  function updateProviderPill(explicitProvider) {
    const cfg = loadKeyConfig();
    if (explicitProvider) {
      providerPill.textContent = explicitProvider;
      return;
    }
    if (cfg.apiKey) {
      const label = cfg.provider === 'openai' ? 'OpenAI' : cfg.provider === 'groq' ? 'Groq AI' : 'Gemini AI';
      providerPill.textContent = label;
    } else {
      providerPill.textContent = serverProvider || 'Built-in Tutor';
    }
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_KEY_HIST, JSON.stringify(history.slice(-30)));
    } catch {}
  }

  function loadHistory() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY_HIST) || '[]');
      history = Array.isArray(parsed) ? parsed : [];
    } catch {
      history = [];
    }
  }

  function setMode(mode) {
    activeMode = mode || 'explain';
    modeChips.forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.mode === activeMode);
    });
    const placeholders = {
      explain: 'Ask a study question, paste a math problem, or paste notes...',
      solve: 'Type an equation or math problem (e.g. 2x^2 - 5x + 2 = 0)...',
      quiz: 'Enter a topic or paste notes to generate a practice quiz...',
      flashcards: 'Enter any topic (e.g. DNA replication) or paste Term: Definition notes...',
      summarize: 'Paste a paragraph or enter a topic to summarize...',
    };
    input.placeholder = placeholders[activeMode] || placeholders.explain;
  }

  function autoResizeInput() {
    input.style.height = 'auto';
    input.style.height = `${Math.min(140, input.scrollHeight)}px`;
  }

  function parseFlashcardsFromText(md) {
    const raw = String(md || '').replace(/\r\n/g, '\n');
    const titleMatch = raw.match(/^#{1,3}\s*(?:Flashcards?\s*[:—–-]\s*)?(.+)$/im);
    const title = titleMatch ? titleMatch[1].replace(/\*\*/g, '').trim() : 'Flashcards';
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
      if (currentA && !/^#{1,3}\s+/.test(line)) {
        currentA += ' ' + line.replace(/\*\*/g, '').trim();
      } else if (currentQ && !currentA && !/^#{1,3}\s+/.test(line)) {
        currentQ += ' ' + line.replace(/\*\*/g, '').trim();
      }
    }
    flush();
    return { title, cards };
  }

  function buildFlashcardDeck(title, initialCards) {
    const deck = document.createElement('div');
    deck.className = 'fc-deck';

    let cards = initialCards.map((c, idx) => ({
      id: idx,
      question: c.question,
      answer: c.answer,
      tag: c.tag || 'Concept',
      status: null, // 'known' | 'review' | null
    }));
    let currentIndex = 0;
    let isFlipped = false;
    let viewMode = 'single'; // 'single' | 'grid'

    const header = document.createElement('div');
    header.className = 'fc-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'fc-title-wrap';
    const titleEl = document.createElement('h3');
    titleEl.className = 'fc-title';
    titleEl.textContent = `🗂️ ${title || 'Flashcards'}`;
    const statsEl = document.createElement('span');
    statsEl.className = 'fc-stats';
    titleWrap.appendChild(titleEl);
    titleWrap.appendChild(statsEl);

    const headerBtns = document.createElement('div');
    headerBtns.className = 'fc-header-actions';

    const shuffleBtn = document.createElement('button');
    shuffleBtn.type = 'button';
    shuffleBtn.className = 'fc-mini-btn';
    shuffleBtn.textContent = '🔀 Shuffle';

    const toggleViewBtn = document.createElement('button');
    toggleViewBtn.type = 'button';
    toggleViewBtn.className = 'fc-mini-btn';
    toggleViewBtn.textContent = 'All Cards';

    headerBtns.appendChild(shuffleBtn);
    headerBtns.appendChild(toggleViewBtn);
    header.appendChild(titleWrap);
    header.appendChild(headerBtns);
    deck.appendChild(header);

    const progressTrack = document.createElement('div');
    progressTrack.className = 'fc-progress-track';
    const progressFill = document.createElement('div');
    progressFill.className = 'fc-progress-fill';
    progressTrack.appendChild(progressFill);
    deck.appendChild(progressTrack);

    const body = document.createElement('div');
    body.className = 'fc-body';
    deck.appendChild(body);

    function updateStats() {
      const knownCount = cards.filter((c) => c.status === 'known').length;
      statsEl.textContent = `${cards.length} cards • ${knownCount}/${cards.length} mastered`;
      const pct = viewMode === 'single'
        ? Math.round(((currentIndex + 1) / Math.max(1, cards.length)) * 100)
        : Math.round((knownCount / Math.max(1, cards.length)) * 100);
      progressFill.style.width = `${pct}%`;
    }

    function renderSingleView() {
      body.innerHTML = '';
      const card = cards[currentIndex];
      if (!card) return;

      const stage = document.createElement('div');
      stage.className = 'fc-stage';

      const cardEl = document.createElement('div');
      cardEl.className = `fc-card${isFlipped ? ' is-flipped' : ''}${card.status === 'known' ? ' is-known' : card.status === 'review' ? ' is-review' : ''}`;
      cardEl.setAttribute('role', 'button');
      cardEl.setAttribute('tabindex', '0');
      cardEl.setAttribute('aria-label', isFlipped ? 'Flashcard answer. Click to show question.' : 'Flashcard question. Click to reveal answer.');

      const front = document.createElement('div');
      front.className = 'fc-face fc-front';
      front.innerHTML = `
        <div class="fc-face-top">
          <span class="fc-tag">${escapeHtml(card.tag)}</span>
          <span class="fc-counter">Card ${currentIndex + 1} / ${cards.length}</span>
        </div>
        <div class="fc-side-label">QUESTION</div>
        <div class="fc-text">${formatInlineMarkdown(card.question)}</div>
        <div class="fc-tap-hint">Tap card to flip &amp; reveal answer</div>
      `;

      const back = document.createElement('div');
      back.className = 'fc-face fc-back';
      back.innerHTML = `
        <div class="fc-face-top">
          <span class="fc-tag fc-tag-answer">${escapeHtml(card.tag)}</span>
          <span class="fc-counter">Card ${currentIndex + 1} / ${cards.length}</span>
        </div>
        <div class="fc-side-label fc-side-answer">ANSWER</div>
        <div class="fc-text fc-answer-text">${formatInlineMarkdown(card.answer)}</div>
        <div class="fc-tap-hint">Tap card to flip back</div>
      `;

      cardEl.appendChild(front);
      cardEl.appendChild(back);

      const toggleFlip = () => {
        isFlipped = !isFlipped;
        cardEl.classList.toggle('is-flipped', isFlipped);
      };

      cardEl.addEventListener('click', toggleFlip);
      cardEl.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          toggleFlip();
        }
      });

      stage.appendChild(cardEl);
      body.appendChild(stage);

      // Self-check mastery row
      const rateRow = document.createElement('div');
      rateRow.className = 'fc-rate-row';

      const reviewBtn = document.createElement('button');
      reviewBtn.type = 'button';
      reviewBtn.className = `fc-rate-btn fc-rate-review${card.status === 'review' ? ' active' : ''}`;
      reviewBtn.textContent = '↻ Still Learning';
      reviewBtn.addEventListener('click', () => {
        card.status = 'review';
        updateStats();
        if (currentIndex < cards.length - 1) {
          currentIndex += 1;
          isFlipped = false;
        }
        render();
      });

      const knownBtn = document.createElement('button');
      knownBtn.type = 'button';
      knownBtn.className = `fc-rate-btn fc-rate-known${card.status === 'known' ? ' active' : ''}`;
      knownBtn.textContent = '✓ Got It!';
      knownBtn.addEventListener('click', () => {
        card.status = 'known';
        updateStats();
        if (currentIndex < cards.length - 1) {
          currentIndex += 1;
          isFlipped = false;
        }
        render();
      });

      rateRow.appendChild(reviewBtn);
      rateRow.appendChild(knownBtn);
      body.appendChild(rateRow);

      // Navigation controls
      const nav = document.createElement('div');
      nav.className = 'fc-nav';

      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'fc-nav-btn';
      prevBtn.textContent = '← Prev';
      prevBtn.disabled = currentIndex === 0;
      prevBtn.addEventListener('click', () => {
        if (currentIndex > 0) {
          currentIndex -= 1;
          isFlipped = false;
          render();
        }
      });

      const flipBtn = document.createElement('button');
      flipBtn.type = 'button';
      flipBtn.className = 'fc-nav-btn fc-nav-flip';
      flipBtn.textContent = '🔄 Flip Card';
      flipBtn.addEventListener('click', toggleFlip);

      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'fc-nav-btn';
      nextBtn.textContent = 'Next →';
      nextBtn.disabled = currentIndex === cards.length - 1;
      nextBtn.addEventListener('click', () => {
        if (currentIndex < cards.length - 1) {
          currentIndex += 1;
          isFlipped = false;
          render();
        }
      });

      nav.appendChild(prevBtn);
      nav.appendChild(flipBtn);
      nav.appendChild(nextBtn);
      body.appendChild(nav);
    }

    function renderGridView() {
      body.innerHTML = '';
      const grid = document.createElement('div');
      grid.className = 'fc-grid';

      cards.forEach((card, idx) => {
        const mini = document.createElement('div');
        mini.className = `fc-grid-card${card.status === 'known' ? ' is-known' : ''}`;
        mini.setAttribute('role', 'button');
        mini.setAttribute('tabindex', '0');

        let flipped = false;
        const renderMini = () => {
          mini.classList.toggle('is-flipped', flipped);
          mini.innerHTML = `
            <div class="fc-face-top">
              <span class="fc-tag${flipped ? ' fc-tag-answer' : ''}">${escapeHtml(card.tag)}</span>
              <span class="fc-counter">#${idx + 1}</span>
            </div>
            <div class="fc-side-label${flipped ? ' fc-side-answer' : ''}">${flipped ? 'ANSWER' : 'QUESTION'}</div>
            <div class="fc-grid-text">${formatInlineMarkdown(flipped ? card.answer : card.question)}</div>
            <div class="fc-tap-hint">${flipped ? 'Tap for question' : 'Tap for answer'}</div>
          `;
        };
        renderMini();

        const toggle = () => {
          flipped = !flipped;
          renderMini();
        };
        mini.addEventListener('click', toggle);
        mini.addEventListener('keydown', (e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            toggle();
          }
        });
        grid.appendChild(mini);
      });

      body.appendChild(grid);
    }

    function render() {
      updateStats();
      toggleViewBtn.textContent = viewMode === 'single' ? 'All Cards' : 'Deck View';
      if (viewMode === 'single') {
        renderSingleView();
      } else {
        renderGridView();
      }
    }

    shuffleBtn.addEventListener('click', () => {
      for (let i = cards.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
      }
      currentIndex = 0;
      isFlipped = false;
      render();
    });

    toggleViewBtn.addEventListener('click', () => {
      viewMode = viewMode === 'single' ? 'grid' : 'single';
      isFlipped = false;
      render();
    });

    render();
    return deck;
  }

  function buildMessageRow(msg) {
    const row = document.createElement('div');
    row.className = `ai-msg-row ${msg.role === 'user' ? 'user' : 'assistant'}`;

    const bubble = document.createElement('div');
    bubble.className = 'ai-msg-bubble';
    if (msg.role === 'user') {
      bubble.textContent = msg.content;
    } else {
      let cards = Array.isArray(msg.flashcards) && msg.flashcards.length > 0 ? msg.flashcards : null;
      let fcTitle = msg.flashcardTitle || '';
      if (!cards && /Card\s+1\b/i.test(msg.content || '') && /\bQ\s*:/i.test(msg.content || '')) {
        const parsed = parseFlashcardsFromText(msg.content);
        if (parsed.cards.length > 0) {
          cards = parsed.cards;
          fcTitle = parsed.title;
        }
      }
      if (cards) {
        row.classList.add('has-flashcards');
        bubble.classList.add('fc-bubble');
        bubble.appendChild(buildFlashcardDeck(fcTitle, cards));
      } else {
        bubble.innerHTML = renderMarkdown(msg.content);
      }
    }
    row.appendChild(bubble);

    const meta = document.createElement('div');
    meta.className = 'ai-msg-meta';
    const label = document.createElement('span');
    label.textContent = msg.role === 'user' ? 'You' : msg.provider || 'Study AI';
    meta.appendChild(label);

    if (msg.role === 'assistant') {
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'msg-action-btn';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(msg.content);
          copyBtn.textContent = 'Copied!';
          setTimeout(() => (copyBtn.textContent = 'Copy'), 1500);
        } catch {}
      });
      meta.appendChild(copyBtn);
    }

    row.appendChild(meta);
    return row;
  }

  function renderAllMessages() {
    Array.from(messagesEl.querySelectorAll('.ai-msg-row')).forEach((el) => el.remove());
    if (history.length === 0) {
      welcomeEl.classList.remove('hidden');
      return;
    }
    welcomeEl.classList.add('hidden');
    const frag = document.createDocumentFragment();
    for (const msg of history) {
      frag.appendChild(buildMessageRow(msg));
    }
    messagesEl.appendChild(frag);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function appendThinkingBubble() {
    welcomeEl.classList.add('hidden');
    const row = document.createElement('div');
    row.className = 'ai-msg-row assistant';
    row.id = 'studyAiThinkingRow';
    row.innerHTML = `<div class="ai-msg-bubble">Thinking...</div><div class="ai-msg-meta"><span>Study AI</span></div>`;
    messagesEl.appendChild(row);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return row;
  }

  async function sendStudyPrompt(text) {
    const clean = String(text || '').trim();
    if (!clean || isSending) return;

    isSending = true;
    sendBtn.disabled = true;
    sendBtn.textContent = 'Thinking...';

    const userMsg = { role: 'user', content: clean };
    history.push(userMsg);
    saveHistory();
    welcomeEl.classList.add('hidden');
    messagesEl.appendChild(buildMessageRow(userMsg));
    messagesEl.scrollTop = messagesEl.scrollHeight;

    input.value = '';
    autoResizeInput();

    const thinkingRow = appendThinkingBubble();
    const keyCfg = loadKeyConfig();

    try {
      const res = await fetch('/api/study/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          history: history.slice(0, -1).slice(-10),
          subject: subjectSelect.value,
          mode: activeMode,
          customProvider: keyCfg.provider || '',
          customApiKey: keyCfg.apiKey || '',
        }),
      });
      const data = await res.json().catch(() => ({}));
      thinkingRow.remove();

      if (!res.ok) {
        const errMsg = {
          role: 'assistant',
          content: `**Error:** ${data.error || 'Could not reach Study AI Agent.'}`,
          provider: 'Study AI',
        };
        history.push(errMsg);
        messagesEl.appendChild(buildMessageRow(errMsg));
      } else {
        const aiMsg = {
          role: 'assistant',
          content: data.reply || 'No response received.',
          provider: data.provider || 'Study AI',
          ...(Array.isArray(data.flashcards) && data.flashcards.length > 0
            ? { flashcards: data.flashcards, flashcardTitle: data.flashcardTitle || '' }
            : {}),
        };
        updateProviderPill(aiMsg.provider);
        history.push(aiMsg);
        saveHistory();
        messagesEl.appendChild(buildMessageRow(aiMsg));
      }
      messagesEl.scrollTop = messagesEl.scrollHeight;
    } catch {
      thinkingRow.remove();
      const errMsg = {
        role: 'assistant',
        content: '**Error:** Unable to reach server. Make sure the app server is running.',
        provider: 'Study AI',
      };
      messagesEl.appendChild(buildMessageRow(errMsg));
    } finally {
      isSending = false;
      sendBtn.disabled = false;
      sendBtn.textContent = 'Ask AI';
      input.focus();
    }
  }

  // Event listeners
  modeChips.forEach((chip) => {
    chip.addEventListener('click', () => setMode(chip.dataset.mode));
  });

  promptCards.forEach((card) => {
    card.addEventListener('click', () => {
      if (card.dataset.mode) setMode(card.dataset.mode);
      if (card.dataset.prompt) sendStudyPrompt(card.dataset.prompt);
    });
  });

  input.addEventListener('input', autoResizeInput);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendStudyPrompt(input.value);
    }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    sendStudyPrompt(input.value);
  });

  newChatBtn.addEventListener('click', () => {
    history = [];
    saveHistory();
    renderAllMessages();
    input.focus();
  });

  // API Key modal
  configBtn.addEventListener('click', () => {
    const cfg = loadKeyConfig();
    providerSelect.value = cfg.provider || 'gemini';
    keyInput.value = cfg.apiKey || '';
    keyModal.classList.remove('hidden');
    keyInput.focus();
  });

  keyCancelBtn.addEventListener('click', () => keyModal.classList.add('hidden'));
  keyModal.addEventListener('click', (e) => {
    if (e.target === keyModal) keyModal.classList.add('hidden');
  });

  keyClearBtn.addEventListener('click', () => {
    saveKeyConfig(null);
    keyInput.value = '';
    keyModal.classList.add('hidden');
  });

  keySaveBtn.addEventListener('click', () => {
    const apiKey = keyInput.value.trim();
    if (!apiKey) {
      saveKeyConfig(null);
    } else {
      saveKeyConfig({ provider: providerSelect.value, apiKey });
    }
    keyModal.classList.add('hidden');
  });

  studyLogoutBtn.addEventListener('click', async () => {
    studyLogoutBtn.disabled = true;
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
      });
    } catch {
      // Proceed to local logout even if network fails
    } finally {
      studyLogoutBtn.disabled = false;
      keyModal.classList.add('hidden');
      studyView.classList.add('hidden');
      chatView.classList.add('hidden');
      loginView.classList.remove('hidden');
      document.title = 'Private Duo Chat';
      if (typeof onExitCallback === 'function') {
        onExitCallback();
      }
    }
  });

  async function fetchServerStatus() {
    try {
      const res = await fetch('/api/study/ai/status');
      if (res.ok) {
        const data = await res.json();
        if (data.provider) serverProvider = data.provider;
        updateProviderPill();
      }
    } catch {}
  }

  window.StudyWorkspace = {
    async open({ onExit } = {}) {
      onExitCallback = onExit || null;
      if (window.DuoSecurity) {
        window.DuoSecurity.configure({ active: false });
      }
      loginView.classList.add('hidden');
      chatView.classList.add('hidden');
      studyView.classList.remove('hidden');
      document.title = 'Study AI Agent';
      loadHistory();
      renderAllMessages();
      await fetchServerStatus();
      input.focus();
    },
    close() {
      studyView.classList.add('hidden');
      keyModal.classList.add('hidden');
    },
  };
})();
