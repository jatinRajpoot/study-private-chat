(() => {
  const studyView = document.getElementById('studyView');
  const loginView = document.getElementById('loginView');
  const chatView = document.getElementById('chatView');

  const statusPill = document.getElementById('geminiStatusPill');
  const modelSelect = document.getElementById('geminiModelSelect');
  const keyBtn = document.getElementById('geminiKeyBtn');
  const newChatBtn = document.getElementById('geminiNewChatBtn');
  const studyLogoutBtn = document.getElementById('studyLogoutBtn');

  const messagesEl = document.getElementById('geminiMessages');
  const welcomeEl = document.getElementById('geminiWelcome');
  const promptCards = Array.from(document.querySelectorAll('.study-prompt-card'));

  const form = document.getElementById('geminiForm');
  const input = document.getElementById('geminiInput');
  const sendBtn = document.getElementById('geminiSendBtn');
  const attachBtn = document.getElementById('geminiAttachBtn');
  const fileInput = document.getElementById('geminiFileInput');
  const attachPreview = document.getElementById('geminiAttachPreview');

  // Gemini API Key Modal
  const keyModal = document.getElementById('geminiKeyModal');
  const keyInput = document.getElementById('geminiKeyInput');
  const keySaveBtn = document.getElementById('geminiKeySaveBtn');
  const keyCancelBtn = document.getElementById('geminiKeyCancelBtn');
  const keyClearBtn = document.getElementById('geminiKeyClearBtn');

  const STORAGE_KEY_API = 'gemini_api_key_v1';
  const STORAGE_KEY_MODEL = 'gemini_model_v1';
  const STORAGE_KEY_HIST = 'gemini_chat_history_v1';

  const MAX_ATTACHMENTS = 4;
  const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB per file

  let history = [];
  let pendingAttachments = [];
  let isSending = false;
  let serverConfigured = false;
  let serverDefaultModel = 'gemini-3.5-flash-lite';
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
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  }

  function renderMarkdown(md) {
    const raw = String(md || '').replace(/\r\n/g, '\n');
    const codeBlocks = [];
    const withPlaceholders = raw.replace(/```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g, (_m, lang, code) => {
      const idx = codeBlocks.length;
      const cleanCode = code.trimEnd();
      const langLabel = lang ? `<span class="code-lang">${escapeHtml(lang)}</span>` : '<span>code</span>';
      codeBlocks.push(
        `<div class="code-block-wrap"><div class="code-block-head">${langLabel}<button type="button" class="code-copy-btn" data-code-idx="${idx}">Copy</button></div><pre><code>${escapeHtml(cleanCode)}</code></pre></div>`
      );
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
      if (/^#{1,4}\s+/.test(trimmed)) {
        closeLists();
        out.push(`<h3>${formatInlineMarkdown(trimmed.replace(/^#{1,4}\s+/, ''))}</h3>`);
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

    // Extract raw code strings for copy buttons
    const rawCodes = [];
    raw.replace(/```[a-zA-Z0-9_+-]*\n([\s\S]*?)```/g, (_m, code) => {
      rawCodes.push(code.trimEnd());
      return '';
    });

    return { html: out.join(''), rawCodes };
  }

  function loadLocalKey() {
    try {
      return localStorage.getItem(STORAGE_KEY_API) || '';
    } catch {
      return '';
    }
  }

  function saveLocalKey(key) {
    try {
      const clean = String(key || '').trim();
      if (!clean) {
        localStorage.removeItem(STORAGE_KEY_API);
      } else {
        localStorage.setItem(STORAGE_KEY_API, clean);
      }
    } catch {}
    updateStatusPill();
  }

  function loadSavedModel() {
    try {
      return localStorage.getItem(STORAGE_KEY_MODEL) || '';
    } catch {
      return '';
    }
  }

  function saveModel(m) {
    try {
      if (m) localStorage.setItem(STORAGE_KEY_MODEL, m);
    } catch {}
  }

  function updateStatusPill(activeModel) {
    const hasKey = Boolean(loadLocalKey()) || serverConfigured;
    const model = activeModel || modelSelect.value || serverDefaultModel;
    if (hasKey) {
      statusPill.textContent = `✨ ${model}`;
      statusPill.className = 'pill pill-green';
    } else {
      statusPill.textContent = 'API Key Needed';
      statusPill.className = 'pill pill-red';
    }
  }

  function saveHistory() {
    try {
      // Store text + attachment names (skip raw base64 in localStorage)
      const light = history.slice(-40).map((m) => ({
        role: m.role,
        content: m.content,
        model: m.model || '',
        attachmentNames: m.attachmentNames || [],
      }));
      localStorage.setItem(STORAGE_KEY_HIST, JSON.stringify(light));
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

  function autoResizeInput() {
    input.style.height = 'auto';
    input.style.height = `${Math.min(160, input.scrollHeight)}px`;
  }

  function renderAttachmentPreview() {
    attachPreview.innerHTML = '';
    if (pendingAttachments.length === 0) {
      attachPreview.classList.add('hidden');
      return;
    }
    attachPreview.classList.remove('hidden');
    pendingAttachments.forEach((att, idx) => {
      const chip = document.createElement('div');
      chip.className = 'gemini-attach-chip';
      const icon = att.mimeType.startsWith('image/') ? '🖼️' : '📄';
      chip.innerHTML = `<span>${icon} ${escapeHtml(att.name)}</span>`;
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'gemini-attach-remove';
      removeBtn.textContent = '✕';
      removeBtn.title = 'Remove';
      removeBtn.addEventListener('click', () => {
        pendingAttachments.splice(idx, 1);
        renderAttachmentPreview();
      });
      chip.appendChild(removeBtn);
      attachPreview.appendChild(chip);
    });
  }

  function readFileAsAttachment(file) {
    return new Promise((resolve, reject) => {
      if (file.size > MAX_FILE_BYTES) {
        reject(new Error(`"${file.name}" is too large (max 5 MB).`));
        return;
      }
      const isText =
        file.type.startsWith('text/') ||
        /\.(txt|md|js|ts|jsx|tsx|py|java|c|cpp|h|html|css|json|csv|xml|yml|yaml|sql|sh)$/i.test(file.name);

      const reader = new FileReader();
      reader.onerror = () => reject(new Error(`Could not read "${file.name}".`));

      if (isText) {
        reader.onload = () => {
          resolve({
            name: file.name,
            mimeType: file.type || 'text/plain',
            text: String(reader.result || ''),
          });
        };
        reader.readAsText(file);
      } else {
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
          resolve({
            name: file.name,
            mimeType: file.type || 'application/octet-stream',
            data: base64,
          });
        };
        reader.readAsDataURL(file);
      }
    });
  }

  function openKeyModal() {
    keyInput.value = loadLocalKey();
    keyModal.classList.remove('hidden');
    keyInput.focus();
  }

  function buildMessageRow(msg) {
    const row = document.createElement('div');
    row.className = `ai-msg-row ${msg.role === 'user' ? 'user' : 'assistant'}`;

    const bubble = document.createElement('div');
    bubble.className = 'ai-msg-bubble';
    if (msg.role === 'user') {
      if (Array.isArray(msg.attachmentNames) && msg.attachmentNames.length > 0) {
        const attRow = document.createElement('div');
        attRow.className = 'gemini-msg-atts';
        msg.attachmentNames.forEach((name) => {
          const badge = document.createElement('span');
          badge.className = 'gemini-msg-att-badge';
          badge.textContent = `📎 ${name}`;
          attRow.appendChild(badge);
        });
        bubble.appendChild(attRow);
      }
      if (msg.content) {
        const textNode = document.createElement('div');
        textNode.textContent = msg.content;
        bubble.appendChild(textNode);
      }
    } else {
      const rendered = renderMarkdown(msg.content);
      bubble.innerHTML = rendered.html;
      bubble.querySelectorAll('.code-copy-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const idx = Number(btn.dataset.codeIdx);
          const code = rendered.rawCodes[idx] || '';
          try {
            await navigator.clipboard.writeText(code);
            btn.textContent = 'Copied!';
            setTimeout(() => (btn.textContent = 'Copy'), 1500);
          } catch {}
        });
      });

      if (msg.isMissingKey) {
        const btnWrap = document.createElement('div');
        btnWrap.style.marginTop = '10px';
        const setKeyBtn = document.createElement('button');
        setKeyBtn.type = 'button';
        setKeyBtn.className = 'btn btn-primary btn-sm';
        setKeyBtn.textContent = '🔑 Set Gemini API Key';
        setKeyBtn.addEventListener('click', openKeyModal);
        btnWrap.appendChild(setKeyBtn);
        bubble.appendChild(btnWrap);
      }
    }
    row.appendChild(bubble);

    const meta = document.createElement('div');
    meta.className = 'ai-msg-meta';
    const label = document.createElement('span');
    label.textContent = msg.role === 'user' ? 'You' : msg.model ? `Gemini (${msg.model})` : 'Gemini';
    meta.appendChild(label);

    if (msg.role === 'assistant' && msg.content) {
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
    row.id = 'geminiThinkingRow';
    row.innerHTML = `<div class="ai-msg-bubble">✨ Gemini is thinking...</div><div class="ai-msg-meta"><span>Gemini</span></div>`;
    messagesEl.appendChild(row);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return row;
  }

  async function sendGeminiPrompt(text) {
    const clean = String(text || '').trim();
    const attsToSend = pendingAttachments.slice();
    if ((!clean && attsToSend.length === 0) || isSending) return;

    isSending = true;
    sendBtn.disabled = true;
    sendBtn.textContent = '...';

    const userMsg = {
      role: 'user',
      content: clean,
      attachmentNames: attsToSend.map((a) => a.name),
    };
    history.push(userMsg);
    saveHistory();
    welcomeEl.classList.add('hidden');
    messagesEl.appendChild(buildMessageRow(userMsg));
    messagesEl.scrollTop = messagesEl.scrollHeight;

    input.value = '';
    autoResizeInput();
    pendingAttachments = [];
    renderAttachmentPreview();

    const thinkingRow = appendThinkingBubble();

    try {
      const res = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          history: history.slice(0, -1).slice(-20).map((m) => ({ role: m.role, content: m.content })),
          attachments: attsToSend,
          model: modelSelect.value,
          customApiKey: loadLocalKey(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      thinkingRow.remove();

      if (!res.ok) {
        const errMsg = {
          role: 'assistant',
          content: `**Error:** ${data.error || 'Could not reach Gemini.'}`,
          isMissingKey: data.code === 'MISSING_API_KEY',
        };
        messagesEl.appendChild(buildMessageRow(errMsg));
      } else {
        const aiMsg = {
          role: 'assistant',
          content: data.reply || 'No response received.',
          model: data.model || modelSelect.value,
        };
        updateStatusPill(aiMsg.model);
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
      };
      messagesEl.appendChild(buildMessageRow(errMsg));
    } finally {
      isSending = false;
      sendBtn.disabled = false;
      sendBtn.textContent = 'Send';
      input.focus();
    }
  }

  // Event listeners
  promptCards.forEach((card) => {
    card.addEventListener('click', () => {
      if (card.dataset.prompt) sendGeminiPrompt(card.dataset.prompt);
    });
  });

  modelSelect.addEventListener('change', () => {
    saveModel(modelSelect.value);
    updateStatusPill(modelSelect.value);
  });

  attachBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const files = Array.from(fileInput.files || []);
    fileInput.value = '';
    for (const file of files) {
      if (pendingAttachments.length >= MAX_ATTACHMENTS) break;
      try {
        const att = await readFileAsAttachment(file);
        pendingAttachments.push(att);
      } catch (err) {
        alert(err?.message || 'Could not attach file.');
      }
    }
    renderAttachmentPreview();
  });

  input.addEventListener('input', autoResizeInput);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendGeminiPrompt(input.value);
    }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    sendGeminiPrompt(input.value);
  });

  newChatBtn.addEventListener('click', () => {
    history = [];
    pendingAttachments = [];
    renderAttachmentPreview();
    saveHistory();
    renderAllMessages();
    input.focus();
  });

  // API Key modal
  keyBtn.addEventListener('click', openKeyModal);
  keyCancelBtn.addEventListener('click', () => keyModal.classList.add('hidden'));
  keyModal.addEventListener('click', (e) => {
    if (e.target === keyModal) keyModal.classList.add('hidden');
  });

  keyClearBtn.addEventListener('click', () => {
    saveLocalKey('');
    keyInput.value = '';
    keyModal.classList.add('hidden');
  });

  keySaveBtn.addEventListener('click', () => {
    saveLocalKey(keyInput.value.trim());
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
      const res = await fetch('/api/gemini/status');
      if (res.ok) {
        const data = await res.json();
        serverConfigured = Boolean(data.configured);
        if (data.model) serverDefaultModel = data.model;
        const saved = loadSavedModel();
        const chosen = saved || serverDefaultModel;
        if (Array.from(modelSelect.options).some((o) => o.value === chosen)) {
          modelSelect.value = chosen;
        }
        updateStatusPill();
      }
    } catch {}
  }

  const workspace = {
    async open({ onExit } = {}) {
      onExitCallback = onExit || null;
      if (window.DuoSecurity) {
        window.DuoSecurity.configure({ active: false });
      }
      loginView.classList.add('hidden');
      chatView.classList.add('hidden');
      studyView.classList.remove('hidden');
      document.title = 'Gemini AI';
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

  window.GeminiWorkspace = workspace;
  window.StudyWorkspace = workspace;
})();
