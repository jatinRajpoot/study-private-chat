(() => {
  const adminLoginView = document.getElementById('adminLoginView');
  const adminDashboard = document.getElementById('adminDashboard');
  const adminLoginForm = document.getElementById('adminLoginForm');
  const adminLoginAlert = document.getElementById('adminLoginAlert');
  const adminUsername = document.getElementById('adminUsername');
  const adminPassword = document.getElementById('adminPassword');
  const adminLogoutBtn = document.getElementById('adminLogoutBtn');
  const globalNotice = document.getElementById('globalNotice');

  const userCountBadge = document.getElementById('userCountBadge');
  const msgCountBadge = document.getElementById('msgCountBadge');
  const slotsPill = document.getElementById('slotsPill');
  const usersList = document.getElementById('usersList');
  const createCardTitle = document.getElementById('createCardTitle');
  const createPairForm = document.getElementById('createPairForm');
  const pairName1 = document.getElementById('pairName1');
  const pairCode1 = document.getElementById('pairCode1');
  const pairName2 = document.getElementById('pairName2');
  const pairCode2 = document.getElementById('pairCode2');
  const genPairCode1Btn = document.getElementById('genPairCode1Btn');
  const genPairCode2Btn = document.getElementById('genPairCode2Btn');
  const genBothCodesBtn = document.getElementById('genBothCodesBtn');
  const pairReadyBox = document.getElementById('pairReadyBox');
  const pairReadySummary = document.getElementById('pairReadySummary');
  const copyBothCodesBtn = document.getElementById('copyBothCodesBtn');

  const createUserForm = document.getElementById('createUserForm');
  const createUserAlert = document.getElementById('createUserAlert');
  const createUserBtn = document.getElementById('createUserBtn');
  const newDisplayName = document.getElementById('newDisplayName');
  const newAccessCode = document.getElementById('newAccessCode');
  const genCreateCodeBtn = document.getElementById('genCreateCodeBtn');

  const adminMessagesList = document.getElementById('adminMessagesList');
  const chatSearch = document.getElementById('chatSearch');
  const quickLockBtn = document.getElementById('quickLockBtn');
  const clearChatBtn = document.getElementById('clearChatBtn');

  const toggleLockBtn = document.getElementById('toggleLockBtn');
  const toggleUploadsBtn = document.getElementById('toggleUploadsBtn');
  const toggleShieldBtn = document.getElementById('toggleShieldBtn');
  const pushUpdateBtn = document.getElementById('pushUpdateBtn');
  const appTitleForm = document.getElementById('appTitleForm');
  const appTitleInput = document.getElementById('appTitleInput');

  const appIconPresetPill = document.getElementById('appIconPresetPill');
  const iconPresetBtns = Array.from(document.querySelectorAll('.icon-preset-btn'));
  const togglePermCameraBtn = document.getElementById('togglePermCameraBtn');
  const togglePermMicBtn = document.getElementById('togglePermMicBtn');
  const togglePermLocationBtn = document.getElementById('togglePermLocationBtn');
  const togglePermPhoneBtn = document.getElementById('togglePermPhoneBtn');
  const togglePermNotifBtn = document.getElementById('togglePermNotifBtn');

  const studyCodeStatusPill = document.getElementById('studyCodeStatusPill');
  const studyCodeAlert = document.getElementById('studyCodeAlert');
  const toggleStudyCodeBtn = document.getElementById('toggleStudyCodeBtn');
  const studyCodeForm = document.getElementById('studyCodeForm');
  const studyCodeInput = document.getElementById('studyCodeInput');
  const genStudyCodeBtn = document.getElementById('genStudyCodeBtn');
  const copyStudyCodeBtn = document.getElementById('copyStudyCodeBtn');

  const adminPwForm = document.getElementById('adminPwForm');
  const adminPwAlert = document.getElementById('adminPwAlert');
  const currentAdminPw = document.getElementById('currentAdminPw');
  const newAdminPw = document.getElementById('newAdminPw');

  const auditLogsBody = document.getElementById('auditLogsBody');
  const refreshLogsBtn = document.getElementById('refreshLogsBtn');

  const editModal = document.getElementById('editModal');
  const editUserForm = document.getElementById('editUserForm');
  const editUserAlert = document.getElementById('editUserAlert');
  const editUserDbId = document.getElementById('editUserDbId');
  const editDisplayName = document.getElementById('editDisplayName');
  const editAccessCode = document.getElementById('editAccessCode');
  const genEditCodeBtn = document.getElementById('genEditCodeBtn');
  const closeEditModalBtn = document.getElementById('closeEditModalBtn');

  function random4DigitCode(exclude = []) {
    const used = new Set([
      ...state.users.map((u) => u.accessCode),
      state.settings?.studyCode || '',
      ...exclude,
    ]);
    for (let i = 0; i < 100; i++) {
      const code = String(Math.floor(1000 + Math.random() * 9000));
      if (!used.has(code)) return code;
    }
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  genPairCode1Btn.addEventListener('click', () => {
    pairCode1.value = random4DigitCode([pairCode2.value]);
  });

  genPairCode2Btn.addEventListener('click', () => {
    pairCode2.value = random4DigitCode([pairCode1.value]);
  });

  genBothCodesBtn.addEventListener('click', () => {
    const c1 = random4DigitCode();
    const c2 = random4DigitCode([c1]);
    pairCode1.value = c1;
    pairCode2.value = c2;
  });

  genCreateCodeBtn.addEventListener('click', () => {
    newAccessCode.value = random4DigitCode();
  });

  genEditCodeBtn.addEventListener('click', () => {
    editAccessCode.value = random4DigitCode();
  });

  [pairCode1, pairCode2, newAccessCode, editAccessCode, studyCodeInput].forEach((input) => {
    input.addEventListener('input', () => {
      input.value = input.value.replace(/\D/g, '').slice(0, 4);
    });
  });

  genStudyCodeBtn.addEventListener('click', () => {
    studyCodeInput.value = random4DigitCode();
  });

  copyStudyCodeBtn.addEventListener('click', async () => {
    const code = studyCodeInput.value.trim() || state.settings?.studyCode || '';
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      showNotice(`Copied Study Work code: ${code}`);
    } catch {
      showNotice(`Study Work code: ${code}`);
    }
  });

  copyBothCodesBtn.addEventListener('click', async () => {
    if (state.users.length < 2) return;
    const text = state.users
      .map((u) => `${u.displayName}: ${u.accessCode}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      showNotice('Copied both 4-digit codes to clipboard.');
    } catch {
      showNotice(text);
    }
  });

  let state = {
    maxUsers: 2,
    users: [],
    messages: [],
    settings: { chatLocked: false, allowUploads: true, appTitle: 'Private Duo Chat' },
    auditLogs: [],
  };
  let adminSocket = null;
  let noticeTimer = null;

  function showNotice(msg) {
    globalNotice.textContent = msg;
    globalNotice.classList.remove('hidden');
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => globalNotice.classList.add('hidden'), 3500);
  }

  function formatDateTime(iso) {
    if (!iso) return 'Never';
    const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
    return d.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  // Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.add('hidden'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).classList.remove('hidden');
    });
  });

  function renderUsers() {
    const count = state.users.length;
    userCountBadge.textContent = String(count);
    slotsPill.textContent = `${count} ${count === 1 ? 'User' : 'Users'}`;
    slotsPill.className = 'pill pill-green';

    if (count === 0) {
      createCardTitle.textContent = 'Create First 2 Users';
      createPairForm.classList.remove('hidden');
      createUserForm.classList.add('hidden');
      pairReadyBox.classList.add('hidden');
    } else {
      createCardTitle.textContent = 'Add New User';
      createPairForm.classList.add('hidden');
      createUserForm.classList.remove('hidden');
      createUserBtn.disabled = false;
      if (count >= 2) {
        pairReadyBox.classList.remove('hidden');
        pairReadySummary.innerHTML = state.users
          .map(
            (u) =>
              `<div class="user-card" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;padding:10px 14px;">
                <strong>${escapeHtml(u.displayName)}</strong>
                <span class="code-chip">${escapeHtml(u.accessCode || '----')}</span>
              </div>`
          )
          .join('');
      } else {
        pairReadyBox.classList.add('hidden');
      }
    }

    usersList.innerHTML = '';
    if (count === 0) {
      usersList.innerHTML = '<p class="partner-sub">No codes created yet. Create users with 4-digit codes using the form.</p>';
      return;
    }

    for (const u of state.users) {
      const card = document.createElement('div');
      card.className = 'user-card';

      const statusBadge = !u.isActive
        ? '<span class="pill pill-red">Disabled</span>'
        : u.online
          ? '<span class="pill pill-green">Online</span>'
          : '<span class="pill pill-gray">Offline</span>';

      card.innerHTML = `
        <div class="user-card-top">
          <div>
            <strong>${escapeHtml(u.displayName)}</strong>
            <div style="margin: 8px 0 4px;">
              <span class="code-chip">${escapeHtml(u.accessCode || '----')}</span>
            </div>
            <div class="partner-sub">Last seen: ${escapeHtml(formatDateTime(u.lastSeenAt))}</div>
          </div>
          ${statusBadge}
        </div>
      `;

      const actions = document.createElement('div');
      actions.className = 'user-actions';

      const copyBtn = document.createElement('button');
      copyBtn.className = 'btn btn-primary btn-sm';
      copyBtn.textContent = 'Copy Code';
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(u.accessCode || '');
          showNotice(`Copied code ${u.accessCode} for "${u.displayName}".`);
        } catch {
          showNotice(`Code for "${u.displayName}": ${u.accessCode}`);
        }
      });

      const editBtn = document.createElement('button');
      editBtn.className = 'btn btn-outline btn-sm';
      editBtn.textContent = 'Edit / Change Code';
      editBtn.addEventListener('click', () => openEditModal(u));

      const toggleBtn = document.createElement('button');
      toggleBtn.className = 'btn btn-outline btn-sm';
      toggleBtn.textContent = u.isActive ? 'Disable' : 'Enable';
      toggleBtn.addEventListener('click', () => toggleUserActive(u));

      const kickBtn = document.createElement('button');
      kickBtn.className = 'btn btn-outline btn-sm';
      kickBtn.textContent = 'Force Logout';
      kickBtn.addEventListener('click', () => forceLogoutUser(u));

      const delBtn = document.createElement('button');
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => deleteUser(u));

      actions.append(copyBtn, editBtn, toggleBtn, kickBtn, delBtn);
      card.appendChild(actions);
      usersList.appendChild(card);
    }
  }

  function renderMessages() {
    const q = chatSearch.value.trim().toLowerCase();
    const filtered = q
      ? state.messages.filter(
          (m) =>
            (m.content || '').toLowerCase().includes(q) ||
            (m.sender_name || '').toLowerCase().includes(q) ||
            (m.sender_user_id || '').toLowerCase().includes(q)
        )
      : state.messages;

    msgCountBadge.textContent = String(state.messages.length);
    adminMessagesList.innerHTML = '';

    if (filtered.length === 0) {
      adminMessagesList.innerHTML = '<p class="partner-sub">No messages to display.</p>';
      return;
    }

    for (const m of filtered) {
      const item = document.createElement('div');
      item.className = 'admin-msg-item';

      const body = document.createElement('div');
      body.className = 'admin-msg-body';

      const head = document.createElement('div');
      head.className = 'admin-msg-head';
      let badges = '';
      if (m.deleted_for_everyone) {
        badges += ' <span class="pill pill-red">Deleted for both</span>';
      }
      if (Array.isArray(m.deleted_for_users) && m.deleted_for_users.length > 0) {
        const names = m.deleted_for_users
          .map((uid) => state.users.find((u) => u.id === uid)?.displayName || `User #${uid}`)
          .join(', ');
        badges += ` <span class="pill pill-amber">Deleted for ${escapeHtml(names)}</span>`;
      }
      const roomTag = m.recipient_id
        ? `<span class="pill pill-gray" style="font-size:11px;padding:1px 7px;">1-on-1 → ${escapeHtml(m.recipient_name || 'User')}</span>`
        : '<span class="pill pill-green" style="font-size:11px;padding:1px 7px;">Group</span>';
      head.innerHTML = `<strong>${escapeHtml(m.sender_name)}</strong> ${roomTag} · <span>${escapeHtml(formatDateTime(m.created_at))}</span> · <span>${m.is_read ? 'Seen' : 'Sent'}</span>${badges}`;
      body.appendChild(head);

      if (m.content) {
        const text = document.createElement('div');
        text.className = 'admin-msg-text';
        text.textContent = m.content;
        body.appendChild(text);
      }

      if (m.attachment_url) {
        const att = document.createElement('div');
        att.className = 'msg-attachment';
        if (m.attachment_type && m.attachment_type.startsWith('image/')) {
          att.innerHTML = `<a href="${escapeHtml(m.attachment_url)}" target="_blank"><img src="${escapeHtml(m.attachment_url)}" alt="attachment" /></a>`;
        } else if (m.attachment_type && m.attachment_type.startsWith('video/')) {
          att.innerHTML = `<video src="${escapeHtml(m.attachment_url)}" controls playsinline preload="metadata"></video>`;
        } else {
          att.innerHTML = `<a class="file-link" href="${escapeHtml(m.attachment_url)}" target="_blank">📄 ${escapeHtml(m.attachment_name || 'Attachment')}</a>`;
        }
        body.appendChild(att);
      }

      const delBtn = document.createElement('button');
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => deleteMessage(m.id));

      item.append(body, delBtn);
      adminMessagesList.appendChild(item);
    }

    adminMessagesList.scrollTop = adminMessagesList.scrollHeight;
  }

  function renderSettings() {
    const locked = Boolean(state.settings.chatLocked);
    const uploads = Boolean(state.settings.allowUploads);
    const shield = state.settings.privacyShield !== false;

    toggleLockBtn.textContent = locked ? 'Locked (Click to Unlock)' : 'Unlocked (Click to Lock)';
    toggleLockBtn.className = `btn btn-sm ${locked ? 'btn-danger' : 'btn-outline'}`;
    quickLockBtn.textContent = locked ? 'Unlock Chat' : 'Lock Chat';
    quickLockBtn.className = `btn btn-sm ${locked ? 'btn-danger' : 'btn-outline'}`;

    toggleUploadsBtn.textContent = uploads ? 'Enabled' : 'Disabled';
    toggleUploadsBtn.className = `btn btn-sm ${uploads ? 'btn-primary' : 'btn-outline'}`;

    toggleShieldBtn.textContent = shield ? 'Enabled' : 'Disabled';
    toggleShieldBtn.className = `btn btn-sm ${shield ? 'btn-primary' : 'btn-outline'}`;

    appTitleInput.value = state.settings.appTitle || 'Study';

    const preset = state.settings.appIconPreset || 'study';
    const presetLabels = { study: 'Study', notes: 'Notes', calculator: 'Calculator', calendar: 'Calendar' };
    if (appIconPresetPill) appIconPresetPill.textContent = presetLabels[preset] || 'Study';
    iconPresetBtns.forEach((btn) => {
      const active = btn.dataset.preset === preset;
      btn.className = `btn btn-sm icon-preset-btn ${active ? 'btn-primary' : 'btn-outline'}`;
    });

    const perms = state.settings.permissions || {
      camera: true,
      microphone: true,
      location: true,
      phoneCalls: true,
      notifications: true,
    };
    const setPermBtn = (btn, allowed) => {
      if (!btn) return;
      btn.textContent = allowed ? 'Allowed' : 'Blocked';
      btn.className = `btn btn-sm ${allowed ? 'btn-primary' : 'btn-outline'}`;
    };
    setPermBtn(togglePermCameraBtn, perms.camera !== false);
    setPermBtn(togglePermMicBtn, perms.microphone !== false);
    setPermBtn(togglePermLocationBtn, perms.location !== false);
    setPermBtn(togglePermPhoneBtn, perms.phoneCalls !== false);
    setPermBtn(togglePermNotifBtn, perms.notifications !== false);

    const studyEnabled = state.settings.studyCodeEnabled !== false;
    toggleStudyCodeBtn.textContent = studyEnabled ? 'Enabled' : 'Disabled';
    toggleStudyCodeBtn.className = `btn btn-sm ${studyEnabled ? 'btn-primary' : 'btn-outline'}`;
    studyCodeStatusPill.textContent = studyEnabled ? `Active (${state.settings.studyCode || '0000'})` : 'Disabled';
    studyCodeStatusPill.className = `pill ${studyEnabled ? 'pill-green' : 'pill-gray'}`;
    studyCodeInput.value = state.settings.studyCode || '0000';
  }

  function renderLogs() {
    auditLogsBody.innerHTML = '';
    if (state.auditLogs.length === 0) {
      auditLogsBody.innerHTML = '<tr><td colspan="5" class="partner-sub">No activity yet.</td></tr>';
      return;
    }
    for (const log of state.auditLogs) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(formatDateTime(log.created_at))}</td>
        <td><span class="pill ${log.actor_type === 'admin' ? 'pill-amber' : 'pill-gray'}">${escapeHtml(log.actor_type)}: ${escapeHtml(log.actor_name)}</span></td>
        <td><code>${escapeHtml(log.action)}</code></td>
        <td>${escapeHtml(log.details || '')}</td>
        <td>${escapeHtml(log.ip_address || '')}</td>
      `;
      auditLogsBody.appendChild(tr);
    }
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function loadOverview() {
    const res = await fetch('/api/admin/overview');
    if (!res.ok) return false;
    state = await res.json();
    renderUsers();
    renderMessages();
    renderSettings();
    renderLogs();
    return true;
  }

  async function refreshLogs() {
    const res = await fetch('/api/admin/audit-logs');
    if (!res.ok) return;
    const data = await res.json();
    state.auditLogs = data.auditLogs || [];
    renderLogs();
  }

  function connectAdminSocket() {
    if (adminSocket) adminSocket.disconnect();
    adminSocket = io('/admin', {
      transports: ['websocket', 'polling'],
      reconnectionDelay: 500,
    });

    adminSocket.on('presence_update', ({ users }) => {
      state.users = users;
      renderUsers();
    });

    adminSocket.on('new_message', (msg) => {
      if (!state.messages.some((m) => m.id === msg.id)) {
        state.messages.push(msg);
        renderMessages();
      }
    });

    adminSocket.on('messages_read', ({ readerId }) => {
      for (const m of state.messages) {
        if (m.sender_id !== readerId) m.is_read = 1;
      }
      renderMessages();
    });

    adminSocket.on('message_deleted', ({ id }) => {
      state.messages = state.messages.filter((m) => m.id !== id);
      renderMessages();
    });

    adminSocket.on('message_updated_admin', (updatedMsg) => {
      const idx = state.messages.findIndex((m) => m.id === updatedMsg.id);
      if (idx !== -1) {
        state.messages[idx] = updatedMsg;
        renderMessages();
      }
    });

    adminSocket.on('chat_cleared', () => {
      state.messages = [];
      renderMessages();
    });

    adminSocket.on('messages_sync_required', async () => {
      const res = await fetch('/api/admin/messages');
      if (res.ok) {
        const data = await res.json();
        state.messages = data.messages || [];
        renderMessages();
      }
    });

    adminSocket.on('settings_updated', (settings) => {
      state.settings = settings;
      renderSettings();
    });

    adminSocket.on('audit_updated', () => {
      refreshLogs();
    });

    adminSocket.on('app_update_available', ({ version }) => {
      if (window.AppUpdater) {
        window.AppUpdater.notifyNewVersion(version);
      }
    });
  }

  async function enterDashboard() {
    const ok = await loadOverview();
    if (!ok) return;
    adminLoginView.classList.add('hidden');
    adminDashboard.classList.remove('hidden');
    connectAdminSocket();
  }

  // Admin login
  adminLoginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    adminLoginAlert.classList.add('hidden');
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: adminUsername.value.trim(),
        password: adminPassword.value,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      adminLoginAlert.textContent = data.error || 'Login failed.';
      adminLoginAlert.classList.remove('hidden');
      return;
    }
    adminPassword.value = '';
    enterDashboard();
  });

  // Admin logout
  adminLogoutBtn.addEventListener('click', async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    if (adminSocket) {
      adminSocket.disconnect();
      adminSocket = null;
    }
    adminDashboard.classList.add('hidden');
    adminLoginView.classList.remove('hidden');
  });

  // Create both connected users at once
  createPairForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    createUserAlert.classList.add('hidden');
    try {
      const res = await fetch('/api/admin/users/pair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user1: {
            displayName: pairName1.value.trim(),
            accessCode: pairCode1.value.trim(),
          },
          user2: {
            displayName: pairName2.value.trim(),
            accessCode: pairCode2.value.trim(),
          },
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await res.json() : {};
      if (!res.ok) {
        createUserAlert.textContent =
          data.error ||
          (res.status === 404
            ? 'Server needs a restart to load the latest update.'
            : 'Failed to create connected pair.');
        createUserAlert.classList.remove('hidden');
        return;
      }
      pairName1.value = '';
      pairCode1.value = '';
      pairName2.value = '';
      pairCode2.value = '';
      showNotice(
        `Created connected pair: ${data.users[0].displayName} (${data.users[0].accessCode}) & ${data.users[1].displayName} (${data.users[1].accessCode}).`
      );
      await loadOverview();
    } catch {
      createUserAlert.textContent = 'Unable to reach server. Make sure node server.js is running.';
      createUserAlert.classList.remove('hidden');
    }
  });

  // Create single user (when 1 slot remains)
  createUserForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    createUserAlert.classList.add('hidden');
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: newDisplayName.value.trim(),
        accessCode: newAccessCode.value.trim(),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      createUserAlert.textContent = data.error || 'Failed to create user code.';
      createUserAlert.classList.remove('hidden');
      return;
    }
    newDisplayName.value = '';
    newAccessCode.value = '';
    showNotice(`Created "${data.user.displayName}" with code ${data.user.accessCode}.`);
    await loadOverview();
  });

  // Edit user modal
  function openEditModal(u) {
    editUserAlert.classList.add('hidden');
    editUserDbId.value = u.id;
    editDisplayName.value = u.displayName;
    editAccessCode.value = u.accessCode || '';
    editModal.classList.remove('hidden');
  }

  closeEditModalBtn.addEventListener('click', () => {
    editModal.classList.add('hidden');
  });

  editUserForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    editUserAlert.classList.add('hidden');
    const id = editUserDbId.value;
    const payload = {
      displayName: editDisplayName.value.trim(),
      accessCode: editAccessCode.value.trim(),
    };

    const res = await fetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      editUserAlert.textContent = data.error || 'Update failed.';
      editUserAlert.classList.remove('hidden');
      return;
    }
    editModal.classList.add('hidden');
    showNotice(`Updated "${data.user.displayName}" (Code: ${data.user.accessCode}).`);
    await loadOverview();
  });

  async function toggleUserActive(u) {
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    if (res.ok) {
      showNotice(`${u.isActive ? 'Disabled' : 'Enabled'} "${u.displayName}".`);
      await loadOverview();
    }
  }

  async function forceLogoutUser(u) {
    const res = await fetch(`/api/admin/users/${u.id}/force-logout`, { method: 'POST' });
    if (res.ok) {
      showNotice(`Forced logout for "${u.displayName}".`);
    }
  }

  async function deleteUser(u) {
    if (!confirm(`Delete "${u.displayName}" (code ${u.accessCode}) and all their messages?`)) return;
    const res = await fetch(`/api/admin/users/${u.id}`, { method: 'DELETE' });
    if (res.ok) {
      showNotice(`Deleted "${u.displayName}".`);
      await loadOverview();
    }
  }

  async function deleteMessage(id) {
    const res = await fetch(`/api/admin/messages/${id}`, { method: 'DELETE' });
    if (res.ok) {
      showNotice(`Deleted message #${id}.`);
    }
  }

  clearChatBtn.addEventListener('click', async () => {
    if (!confirm('Clear ALL chat messages permanently?')) return;
    const res = await fetch('/api/admin/messages', { method: 'DELETE' });
    if (res.ok) {
      showNotice('All chat messages cleared.');
    }
  });

  chatSearch.addEventListener('input', renderMessages);

  async function updateSettings(patch) {
    studyCodeAlert.classList.add('hidden');
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      state.settings = data.settings;
      renderSettings();
      showNotice('Settings updated.');
      return true;
    }
    if (patch.studyCode !== undefined) {
      studyCodeAlert.textContent = data.error || 'Failed to update Study Work code.';
      studyCodeAlert.classList.remove('hidden');
    } else {
      showNotice(data.error || 'Failed to update settings.');
    }
    return false;
  }

  toggleLockBtn.addEventListener('click', () =>
    updateSettings({ chatLocked: !state.settings.chatLocked })
  );
  quickLockBtn.addEventListener('click', () =>
    updateSettings({ chatLocked: !state.settings.chatLocked })
  );
  toggleUploadsBtn.addEventListener('click', () =>
    updateSettings({ allowUploads: !state.settings.allowUploads })
  );
  toggleShieldBtn.addEventListener('click', () =>
    updateSettings({ privacyShield: state.settings.privacyShield === false })
  );
  if (pushUpdateBtn) {
    pushUpdateBtn.addEventListener('click', async () => {
      pushUpdateBtn.disabled = true;
      pushUpdateBtn.textContent = 'Pushing...';
      try {
        const res = await fetch('/api/admin/push-update', { method: 'POST' });
        if (res.ok) {
          const data = await res.json();
          showNotice(`Live update (${data.version}) pushed to all connected devices!`);
        }
      } finally {
        pushUpdateBtn.disabled = false;
        pushUpdateBtn.textContent = '🚀 Push Update Now';
      }
    });
  }
  toggleStudyCodeBtn.addEventListener('click', () =>
    updateSettings({ studyCodeEnabled: state.settings.studyCodeEnabled === false })
  );

  studyCodeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = studyCodeInput.value.trim();
    if (!/^\d{4}$/.test(code)) {
      studyCodeAlert.textContent = 'Study Work code must be exactly 4 digits (0-9).';
      studyCodeAlert.classList.remove('hidden');
      return;
    }
    updateSettings({ studyCode: code });
  });

  appTitleForm.addEventListener('submit', (e) => {
    e.preventDefault();
    updateSettings({ appTitle: appTitleInput.value.trim() });
  });

  iconPresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = btn.dataset.preset;
      const presetTitles = { study: 'Study', notes: 'Notes', calculator: 'Calculator', calendar: 'Calendar' };
      updateSettings({ appIconPreset: preset, appTitle: presetTitles[preset] || 'Study' });
    });
  });

  function togglePerm(key) {
    const perms = state.settings.permissions || {
      camera: true,
      microphone: true,
      location: true,
      phoneCalls: true,
      notifications: true,
    };
    updateSettings({ permissions: { [key]: perms[key] === false } });
  }

  togglePermCameraBtn?.addEventListener('click', () => togglePerm('camera'));
  togglePermMicBtn?.addEventListener('click', () => togglePerm('microphone'));
  togglePermLocationBtn?.addEventListener('click', () => togglePerm('location'));
  togglePermPhoneBtn?.addEventListener('click', () => togglePerm('phoneCalls'));
  togglePermNotifBtn?.addEventListener('click', () => togglePerm('notifications'));

  adminPwForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    adminPwAlert.classList.add('hidden');
    const res = await fetch('/api/admin/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        currentPassword: currentAdminPw.value,
        newPassword: newAdminPw.value,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      adminPwAlert.className = 'alert alert-error';
      adminPwAlert.textContent = data.error || 'Failed to update password.';
      adminPwAlert.classList.remove('hidden');
      return;
    }
    currentAdminPw.value = '';
    newAdminPw.value = '';
    adminPwAlert.className = 'alert alert-info';
    adminPwAlert.textContent = 'Admin password updated successfully.';
    adminPwAlert.classList.remove('hidden');
  });

  refreshLogsBtn.addEventListener('click', refreshLogs);

  // Check existing admin session
  (async function init() {
    try {
      const res = await fetch('/api/admin/me');
      if (res.ok) {
        enterDashboard();
      }
    } catch {}
  })();
})();
