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
  }

  function autoResizeInput() {
    input.style.height = 'auto';
    input.style.height = `${Math.min(140, input.scrollHeight)}px`;
  }

  function buildMessageRow(msg) {
    const row = document.createElement('div');
    row.className = `ai-msg-row ${msg.role === 'user' ? 'user' : 'assistant'}`;

    const bubble = document.createElement('div');
    bubble.className = 'ai-msg-bubble';
    if (msg.role === 'user') {
      bubble.textContent = msg.content;
    } else {
      bubble.innerHTML = renderMarkdown(msg.content);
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
