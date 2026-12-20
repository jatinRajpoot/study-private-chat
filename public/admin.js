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

  const createUserAlert = document.getElementById('createUserAlert');

  const adminMessagesList = document.getElementById('adminMessagesList');
  const chatPairFilter = document.getElementById('chatPairFilter');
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

  const geminiConfigForm = document.getElementById('geminiConfigForm');
  const adminGeminiModel = document.getElementById('adminGeminiModel');
  const adminGeminiApiKey = document.getElementById('adminGeminiApiKey');
  const clearAdminGeminiKeyBtn = document.getElementById('clearAdminGeminiKeyBtn');
  const geminiAdminStatusPill = document.getElementById('geminiAdminStatusPill');

  const cloudSyncPill = document.getElementById('cloudSyncPill');
  const cloudSyncInfo = document.getElementById('cloudSyncInfo');
  const cloudSyncNowBtn = document.getElementById('cloudSyncNowBtn');
  const restoreBackupBtn = document.getElementById('restoreBackupBtn');
  const restoreBackupInput = document.getElementById('restoreBackupInput');
  const backupAlert = document.getElementById('backupAlert');

  const auditLogsBody = document.getElementById('auditLogsBody');
  const refreshLogsBtn = document.getElementById('refreshLogsBtn');

  // Live Location DOM
  const locationCountBadge = document.getElementById('locationCountBadge');
  const locationPermStatusPill = document.getElementById('locationPermStatusPill');
  const locationBlockedBanner = document.getElementById('locationBlockedBanner');
  const reloadLocationsBtn = document.getElementById('reloadLocationsBtn');
  const refreshAllLocationsBtn = document.getElementById('refreshAllLocationsBtn');
  const clearAllLocationsBtn = document.getElementById('clearAllLocationsBtn');
  const liveLocationsPill = document.getElementById('liveLocationsPill');
  const locationsList = document.getElementById('locationsList');
  const selectedMapTitle = document.getElementById('selectedMapTitle');
  const selectedMapSubtitle = document.getElementById('selectedMapSubtitle');
  const selectedMapActions = document.getElementById('selectedMapActions');
  const selectedGoogleMapsLink = document.getElementById('selectedGoogleMapsLink');
  const selectedOsmLink = document.getElementById('selectedOsmLink');
  const locationMapEmpty = document.getElementById('locationMapEmpty');
  const locationMapFrameWrap = document.getElementById('locationMapFrameWrap');
  const locationTrailCanvas = document.getElementById('locationTrailCanvas');
  const mapMotionHud = document.getElementById('mapMotionHud');
  const mapZoomInBtn = document.getElementById('mapZoomInBtn');
  const mapZoomOutBtn = document.getElementById('mapZoomOutBtn');
  const mapRecenterBtn = document.getElementById('mapRecenterBtn');
  const selectedLocationMeta = document.getElementById('selectedLocationMeta');
  const locationHistoryTitle = document.getElementById('locationHistoryTitle');
  const locationHistoryCount = document.getElementById('locationHistoryCount');
  const locationHistoryList = document.getElementById('locationHistoryList');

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

  genEditCodeBtn.addEventListener('click', () => {
    editAccessCode.value = random4DigitCode();
  });

  [pairCode1, pairCode2, editAccessCode, studyCodeInput].forEach((input) => {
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

  function groupUsersByPair(users) {
    const map = new Map();
    for (const u of users) {
      const pid = u.pairId != null ? u.pairId : 0;
      if (!map.has(pid)) map.set(pid, []);
      map.get(pid).push(u);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }

  copyBothCodesBtn.addEventListener('click', async () => {
    if (state.users.length === 0) return;
    const pairs = groupUsersByPair(state.users);
    const text = pairs
      .map(([pid, members]) => {
        const header = pid > 0 ? `Pair #${pid}` : 'Unpaired';
        const lines = members.map((u) => `  ${u.displayName}: ${u.accessCode}`).join('\n');
        return `${header}\n${lines}`;
      })
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      showNotice('Copied all pair codes to clipboard.');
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
    locations: [],
  };
  let selectedLocationUserId = null;
  let selectedLocationHistory = [];
  let mapZoom = 18;
  let mapCenter = null; // { lat, lng }
  let mapAutoFollow = true;
  let mapIsDragging = false;
  let mapDragStart = null;
  let mapAnimFrame = null;
  let animatedPinPos = null; // { userId, lat, lng } for smooth live motion gliding
  let animatedHeading = null; // { userId, deg } for smooth compass cone rotation
  const osmTileCache = new Map();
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

  function syncChatPairFilterOptions() {
    if (!chatPairFilter) return;
    const prev = chatPairFilter.value || 'all';
    const pairs = groupUsersByPair(state.users);
    chatPairFilter.innerHTML = '<option value="all">All Pairs</option>';
    for (const [pid, members] of pairs) {
      if (pid <= 0) continue;
      const opt = document.createElement('option');
      opt.value = String(pid);
      opt.textContent = `Pair #${pid} (${members.map((m) => m.displayName).join(' & ')})`;
      chatPairFilter.appendChild(opt);
    }
    if ([...chatPairFilter.options].some((o) => o.value === prev)) {
      chatPairFilter.value = prev;
    } else {
      chatPairFilter.value = 'all';
    }
  }

  function renderUsers() {
    const count = state.users.length;
    const pairs = groupUsersByPair(state.users);
    const pairCount = pairs.length;
    userCountBadge.textContent = String(count);
    slotsPill.textContent = `${pairCount} ${pairCount === 1 ? 'Pair' : 'Pairs'} (${count} Users)`;
    slotsPill.className = 'pill pill-green';

    // Always show the Pair Creation form (users can only be created in pairs)
    createCardTitle.textContent = 'Create New User Pair';
    createPairForm.classList.remove('hidden');

    if (count > 0) {
      pairReadyBox.classList.remove('hidden');
      pairReadySummary.innerHTML = pairs
        .map(([pid, members]) => {
          const rows = members
            .map(
              (u) =>
                `<div class="user-card" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;padding:8px 12px;">
                  <strong>${escapeHtml(u.displayName)}</strong>
                  <span class="code-chip">${escapeHtml(u.accessCode || '----')}</span>
                </div>`
            )
            .join('');
          return `<div style="margin-bottom:10px;">
            <div class="section-label" style="margin-bottom:6px;">${pid > 0 ? `PAIR #${pid}` : 'USERS'}</div>
            ${rows}
          </div>`;
        })
        .join('');
    } else {
      pairReadyBox.classList.add('hidden');
    }

    syncChatPairFilterOptions();

    usersList.innerHTML = '';
    if (count === 0) {
      usersList.innerHTML = '<p class="partner-sub">No user pairs created yet. Create a new pair with 4-digit codes using the form.</p>';
      return;
    }

    for (const [pid, members] of pairs) {
      const groupEl = document.createElement('div');
      groupEl.className = 'pair-group';

      const header = document.createElement('div');
      header.className = 'pair-group-header';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'pair-group-title';
      const pairNames = members.map((m) => escapeHtml(m.displayName)).join(' &amp; ');
      titleWrap.innerHTML = `<span class="pill pill-green">${pid > 0 ? `Pair #${pid}` : 'Pair'}</span> <strong>${pairNames}</strong>`;

      const pairActions = document.createElement('div');
      pairActions.className = 'pair-group-actions';

      const copyPairBtn = document.createElement('button');
      copyPairBtn.className = 'btn btn-outline btn-sm';
      copyPairBtn.textContent = 'Copy Pair';
      copyPairBtn.addEventListener('click', async () => {
        const text = members.map((m) => `${m.displayName}: ${m.accessCode}`).join('\n');
        try {
          await navigator.clipboard.writeText(text);
          showNotice(`Copied Pair #${pid} codes.`);
        } catch {
          showNotice(text);
        }
      });

      pairActions.appendChild(copyPairBtn);

      if (pid > 0) {
        const delPairBtn = document.createElement('button');
        delPairBtn.className = 'btn btn-danger btn-sm';
        delPairBtn.textContent = 'Delete Pair';
        delPairBtn.addEventListener('click', () => deletePair(pid, members));
        pairActions.appendChild(delPairBtn);
      }

      header.append(titleWrap, pairActions);
      groupEl.appendChild(header);

      for (const u of members) {
        const card = document.createElement('div');
        card.className = 'user-card';

        const statusBadge = !u.isActive
          ? '<span class="pill pill-red">Disabled</span>'
          : u.online
            ? '<span class="pill pill-green">Online</span>'
            : '<span class="pill pill-gray">Offline</span>';

        const lockNote = u.deviceLocked
          ? `<div class="partner-sub" style="margin-top:2px;">🔒 Locked to: <strong>${escapeHtml(u.boundDeviceName || 'Bound Device')}</strong></div>`
          : `<div class="partner-sub" style="margin-top:2px;">🔓 Not bound to a device yet</div>`;

        card.innerHTML = `
          <div class="user-card-top">
            <div>
              <strong>${escapeHtml(u.displayName)}</strong>
              <div style="margin: 8px 0 4px;">
                <span class="code-chip">${escapeHtml(u.accessCode || '----')}</span>
              </div>
              <div class="partner-sub">Last seen: ${escapeHtml(formatDateTime(u.lastSeenAt))}</div>
              ${lockNote}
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

        const locBtn = document.createElement('button');
        locBtn.className = 'btn btn-outline btn-sm';
        locBtn.textContent = '📍 Location';
        locBtn.addEventListener('click', () => openUserLocationTab(u.id));

        actions.append(copyBtn, editBtn, toggleBtn, kickBtn, locBtn);
        if (u.deviceLocked) {
          const unlockBtn = document.createElement('button');
          unlockBtn.className = 'btn btn-outline btn-sm';
          unlockBtn.textContent = '🔓 Unlock Device';
          unlockBtn.addEventListener('click', () => unbindUserDevice(u));
          actions.appendChild(unlockBtn);
        }
        card.appendChild(actions);
        groupEl.appendChild(card);
      }

      usersList.appendChild(groupEl);
    }
  }

  function renderMessages() {
    const q = chatSearch.value.trim().toLowerCase();
    const selectedPair = chatPairFilter ? chatPairFilter.value : 'all';
    const filtered = state.messages.filter((m) => {
      if (selectedPair !== 'all' && String(m.pair_id ?? '') !== selectedPair) {
        return false;
      }
      if (!q) return true;
      return (
        (m.content || '').toLowerCase().includes(q) ||
        (m.sender_name || '').toLowerCase().includes(q) ||
        (m.sender_user_id || '').toLowerCase().includes(q)
      );
    });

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
      const roomTag = m.pair_id
        ? `<span class="pill pill-green" style="font-size:11px;padding:1px 7px;">Pair #${escapeHtml(m.pair_id)}</span>`
        : '<span class="pill pill-gray" style="font-size:11px;padding:1px 7px;">Private</span>';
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

    const locAllowed = perms.location !== false;
    if (locationPermStatusPill) {
      locationPermStatusPill.textContent = locAllowed ? 'Location Allowed' : 'Location Blocked';
      locationPermStatusPill.className = `pill ${locAllowed ? 'pill-green' : 'pill-red'}`;
    }
    if (locationBlockedBanner) {
      locationBlockedBanner.classList.toggle('hidden', locAllowed);
    }

    const studyEnabled = state.settings.studyCodeEnabled !== false;
    toggleStudyCodeBtn.textContent = studyEnabled ? 'Enabled' : 'Disabled';
    toggleStudyCodeBtn.className = `btn btn-sm ${studyEnabled ? 'btn-primary' : 'btn-outline'}`;
    studyCodeStatusPill.textContent = studyEnabled ? `Active (${state.settings.studyCode || '0000'})` : 'Disabled';
    studyCodeStatusPill.className = `pill ${studyEnabled ? 'pill-green' : 'pill-gray'}`;
    studyCodeInput.value = state.settings.studyCode || '0000';

    if (adminGeminiModel) {
      adminGeminiModel.value = state.settings.geminiModel || 'gemini-3.5-flash-lite';
    }
    if (adminGeminiApiKey) {
      adminGeminiApiKey.value = state.settings.geminiApiKey || '';
    }
    if (geminiAdminStatusPill) {
      const hasAdminKey = Boolean(state.settings.geminiApiKey);
      geminiAdminStatusPill.textContent = hasAdminKey ? 'Key Saved' : 'Using Env / User Key';
      geminiAdminStatusPill.className = `pill ${hasAdminKey ? 'pill-green' : 'pill-gray'}`;
    }

    if (cloudSyncPill && cloudSyncInfo) {
      const cs = state.cloudSync || {};
      if (cs.enabled && cs.connected) {
        cloudSyncPill.textContent = 'Cloud DB Connected';
        cloudSyncPill.className = 'pill pill-green';
        cloudSyncInfo.textContent = cs.lastSyncedAt
          ? `Auto-saved to PostgreSQL cloud database. Last synced: ${formatDateTime(cs.lastSyncedAt)}`
          : 'Connected to PostgreSQL cloud database. All pairs & chats persist across deploys.';
        cloudSyncNowBtn?.classList.remove('hidden');
      } else if (cs.enabled) {
        cloudSyncPill.textContent = 'Cloud DB Error';
        cloudSyncPill.className = 'pill pill-red';
        cloudSyncInfo.textContent = cs.lastSyncError
          ? `Cloud DB connection error: ${cs.lastSyncError}`
          : 'Cloud DB configured but could not connect. Check DATABASE_URL.';
        cloudSyncNowBtn?.classList.remove('hidden');
      } else {
        cloudSyncPill.textContent = 'Local Only';
        cloudSyncPill.className = 'pill pill-amber';
        cloudSyncInfo.innerHTML =
          'Set <code>DATABASE_URL</code> (free Neon or Supabase PostgreSQL) on Render Environment Variables so user pairs &amp; chats never reset on deploy.';
        cloudSyncNowBtn?.classList.add('hidden');
      }
    }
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

  function hasValidCoords(loc) {
    return (
      loc &&
      typeof loc.latitude === 'number' &&
      Number.isFinite(loc.latitude) &&
      typeof loc.longitude === 'number' &&
      Number.isFinite(loc.longitude)
    );
  }

  function buildGoogleMapsUrl(lat, lng) {
    return `https://www.google.com/maps?q=${encodeURIComponent(`${lat},${lng}`)}`;
  }

  function buildOsmDirectUrl(lat, lng) {
    return `https://www.openstreetmap.org/?mlat=${encodeURIComponent(lat)}&mlon=${encodeURIComponent(lng)}#map=18/${encodeURIComponent(lat)}/${encodeURIComponent(lng)}`;
  }

  function formatMotionBadge(motionState) {
    switch (String(motionState || '').toLowerCase()) {
      case 'walking':
        return { icon: '🚶', label: 'Walking', cls: 'pill-green' };
      case 'running':
        return { icon: '🏃', label: 'Running', cls: 'pill-amber' };
      case 'driving':
        return { icon: '🚗', label: 'Moving Fast', cls: 'pill-amber' };
      default:
        return { icon: '🧍', label: 'Stationary', cls: 'pill-gray' };
    }
  }

  function formatRelativeAgo(iso) {
    const ms = parseUtcMs(iso);
    if (!ms) return 'Never';
    const sec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (sec < 15) return 'Just now';
    if (sec < 60) return `${sec}s ago`;
    const mins = Math.floor(sec / 60);
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  }

  function formatShortTime(iso) {
    const ms = parseUtcMs(iso);
    if (!ms) return '';
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function getLocationReasonText(loc) {
    if (!loc) return '';
    const status = String(loc.status || '').toLowerCase();
    const isIp = String(loc.provider || '').toLowerCase() === 'ip';
    const hasCoords = hasValidCoords(loc);
    const liveNow = (loc.online && hasCoords && status === 'active' && !isIp) || isBackgroundLive(loc);
    const rawErr = String(loc.errorMessage || '').trim();

    if (status === 'blocked') return '🔒 Location blocked by admin';
    if (status === 'denied') return `🚫 ${rawErr || 'Location permission denied on phone'}`;
    if (status === 'insecure_context') return '🔒 HTTPS required for live GPS';
    if (status === 'unsupported') return '⚠️ GPS not supported on this browser';
    if (status === 'unavailable') return `📡 ${rawErr || 'Phone GPS / Location is turned OFF'}`;
    if (status === 'timeout') return '⌛ Weak GPS signal (indoors / no lock)';
    if (isIp) return rawErr ? `🌐 ${rawErr} (GPS Off)` : '🌐 GPS Off — showing approx IP area';
    if (!liveNow) {
      if (!hasCoords) {
        return loc.online ? '⏳ Waiting for phone GPS fix...' : '📵 Offline / No internet or not logged in';
      }
      const ms = parseUtcMs(loc.updatedAt);
      const mins = ms ? Math.floor((Date.now() - ms) / 60000) : 0;
      if (mins >= 60) {
        return '📵 Offline / Internet off or app killed';
      }
      return '📵 No internet / Phone sleeping or app closed';
    }
    return '';
  }

  function formatSpeedKmh(speedMps) {
    if (typeof speedMps !== 'number' || !Number.isFinite(speedMps) || speedMps < 0.25) {
      return '0.0 km/h';
    }
    return `${(speedMps * 3.6).toFixed(1)} km/h`;
  }

  function formatDistance(meters) {
    const m = Number(meters || 0);
    if (!Number.isFinite(m) || m <= 0) return '0 m';
    if (m >= 1000) return `${(m / 1000).toFixed(2)} km`;
    return `${Math.round(m)} m`;
  }

  function latLngToWorldPx(lat, lng, zoom) {
    const scale = 256 * Math.pow(2, zoom);
    const x = ((lng + 180) / 360) * scale;
    const sinLat = Math.sin((lat * Math.PI) / 180);
    const clampedSin = Math.max(-0.9999, Math.min(0.9999, sinLat));
    const y = (0.5 - Math.log((1 + clampedSin) / (1 - clampedSin)) / (4 * Math.PI)) * scale;
    return { x, y };
  }

  function worldPxToLatLng(x, y, zoom) {
    const scale = 256 * Math.pow(2, zoom);
    const lng = (x / scale) * 360 - 180;
    const n = Math.PI - (2 * Math.PI * y) / scale;
    const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
    return { lat, lng };
  }

  function getOsmTile(z, x, y) {
    const maxTile = Math.pow(2, z);
    const wrappedX = ((x % maxTile) + maxTile) % maxTile;
    if (y < 0 || y >= maxTile) return null;
    const key = `${z}/${wrappedX}/${y}`;
    let entry = osmTileCache.get(key);
    if (!entry) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const primaryUrl = `https://tile.openstreetmap.org/${z}/${wrappedX}/${y}.png`;
      const fallbackUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${wrappedX}`;
      entry = { img, loaded: false, failed: false, triedFallback: false };
      img.onload = () => {
        entry.loaded = true;
        drawTrailMap();
      };
      img.onerror = () => {
        if (!entry.triedFallback) {
          entry.triedFallback = true;
          img.src = fallbackUrl;
          return;
        }
        entry.failed = true;
      };
      img.src = primaryUrl;
      osmTileCache.set(key, entry);
      if (osmTileCache.size > 160) {
        const oldestKey = osmTileCache.keys().next().value;
        osmTileCache.delete(oldestKey);
      }
    }
    return entry;
  }

  function drawFootprintMarker(ctx, x, y, angleRad, isLeft) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angleRad);
    const sideOffset = isLeft ? -4 : 4;
    ctx.fillStyle = '#10b981';
    ctx.strokeStyle = '#064e3b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, sideOffset, 4.2, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawTrailMap() {
    if (!locationTrailCanvas || !locationMapFrameWrap || locationMapFrameWrap.classList.contains('hidden')) {
      return;
    }
    const locations = Array.isArray(state.locations) ? state.locations : [];
    const selected = locations.find((l) => l.userId === selectedLocationUserId) || null;
    if (!selected || !hasValidCoords(selected)) return;

    if (mapAutoFollow || !mapCenter) {
      mapCenter = { lat: selected.latitude, lng: selected.longitude };
    }

    const rect = locationMapFrameWrap.getBoundingClientRect();
    const cssW = Math.max(280, Math.floor(rect.width));
    const cssH = Math.max(280, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (locationTrailCanvas.width !== Math.floor(cssW * dpr) || locationTrailCanvas.height !== Math.floor(cssH * dpr)) {
      locationTrailCanvas.width = Math.floor(cssW * dpr);
      locationTrailCanvas.height = Math.floor(cssH * dpr);
      locationTrailCanvas.style.width = `${cssW}px`;
      locationTrailCanvas.style.height = `${cssH}px`;
    }

    const ctx = locationTrailCanvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);

    // Background
    ctx.fillStyle = '#131c31';
    ctx.fillRect(0, 0, cssW, cssH);

    const centerWorld = latLngToWorldPx(mapCenter.lat, mapCenter.lng, mapZoom);
    const topLeftX = centerWorld.x - cssW / 2;
    const topLeftY = centerWorld.y - cssH / 2;

    // 1. Draw OpenStreetMap street tiles
    const startTileX = Math.floor(topLeftX / 256);
    const endTileX = Math.floor((topLeftX + cssW) / 256);
    const startTileY = Math.floor(topLeftY / 256);
    const endTileY = Math.floor((topLeftY + cssH) / 256);

    for (let tx = startTileX; tx <= endTileX; tx++) {
      for (let ty = startTileY; ty <= endTileY; ty++) {
        const tile = getOsmTile(mapZoom, tx, ty);
        const drawX = Math.round(tx * 256 - topLeftX);
        const drawY = Math.round(ty * 256 - topLeftY);
        if (tile && tile.loaded) {
          ctx.drawImage(tile.img, drawX, drawY, 256, 256);
        } else {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
          ctx.strokeRect(drawX, drawY, 256, 256);
        }
      }
    }

    const project = (lat, lng) => {
      const wp = latLngToWorldPx(lat, lng, mapZoom);
      return { x: wp.x - topLeftX, y: wp.y - topLeftY };
    };

    // 2. Smoothly glide live pin to latest coordinates (live motion)
    if (!animatedPinPos || animatedPinPos.userId !== selected.userId) {
      animatedPinPos = { userId: selected.userId, lat: selected.latitude, lng: selected.longitude };
    } else {
      const dLat = selected.latitude - animatedPinPos.lat;
      const dLng = selected.longitude - animatedPinPos.lng;
      if (Math.abs(dLat) > 0.01 || Math.abs(dLng) > 0.01) {
        animatedPinPos.lat = selected.latitude;
        animatedPinPos.lng = selected.longitude;
      } else {
        animatedPinPos.lat += dLat * 0.18;
        animatedPinPos.lng += dLng * 0.18;
      }
    }

    // 3. GPS accuracy radius circle (live location only — no green trail/footprints)
    const curPt = project(animatedPinPos.lat, animatedPinPos.lng);
    if (selected.accuracy != null && selected.accuracy > 0) {
      const metersPerPx =
        (156543.03392 * Math.cos((selected.latitude * Math.PI) / 180)) / Math.pow(2, mapZoom);
      const accRadiusPx = Math.max(10, Math.min(220, selected.accuracy / metersPerPx));
      ctx.fillStyle = 'rgba(59, 130, 246, 0.16)';
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(curPt.x, curPt.y, accRadiusPx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 3. Directional heading cone (smoothly animated to match phone rotation)
    const rawHeadingDeg = selected.heading;
    if (rawHeadingDeg != null && Number.isFinite(rawHeadingDeg)) {
      const targetDeg = ((rawHeadingDeg % 360) + 360) % 360;
      if (!animatedHeading || animatedHeading.userId !== selected.userId) {
        animatedHeading = { userId: selected.userId, deg: targetDeg };
      } else {
        const delta = ((targetDeg - animatedHeading.deg + 540) % 360) - 180;
        animatedHeading.deg = ((animatedHeading.deg + delta * 0.22) % 360 + 360) % 360;
      }
      const rad = ((animatedHeading.deg - 90) * Math.PI) / 180;
      ctx.save();
      ctx.translate(curPt.x, curPt.y);
      ctx.rotate(rad);
      ctx.fillStyle = 'rgba(37, 99, 235, 0.34)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 34, -0.42, 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 4. Google Find My Device style smartphone teardrop pin + live motion pulse
    const isLiveNow = (selected.online && selected.status === 'active') || isBackgroundLive(selected);
    const motionKey = String(selected.motionState || 'stationary').toLowerCase();
    const isMoving = motionKey === 'walking' || motionKey === 'running' || motionKey === 'driving';
    const pulseSpeed = isMoving ? 220 : 380;
    const pulse = (Math.sin(Date.now() / pulseSpeed) + 1) / 2;
    if (isLiveNow) {
      const glowRgba =
        motionKey === 'driving'
          ? `rgba(239, 68, 68, ${(0.38 - pulse * 0.25).toFixed(2)})`
          : motionKey === 'running'
            ? `rgba(249, 115, 22, ${(0.38 - pulse * 0.25).toFixed(2)})`
            : `rgba(16, 185, 129, ${(0.36 - pulse * 0.24).toFixed(2)})`;
      ctx.fillStyle = glowRgba;
      ctx.beginPath();
      ctx.arc(curPt.x, curPt.y, 16 + pulse * (isMoving ? 22 : 16), 0, Math.PI * 2);
      ctx.fill();
    }

    // Teardrop pin centered just above curPt so its bottom tip touches the exact coordinate
    const pinR = 20;
    const tipH = 7;
    const pinCy = curPt.y - pinR - tipH + 2;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;

    // White outer teardrop silhouette
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(curPt.x, pinCy, pinR, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(curPt.x - 8, pinCy + pinR - 3);
    ctx.lineTo(curPt.x + 8, pinCy + pinR - 3);
    ctx.lineTo(curPt.x, curPt.y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Soft inner circle (light warm gray like Find My Device, tinted border when live)
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath();
    ctx.arc(curPt.x, pinCy, pinR - 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isLiveNow ? '#10b981' : '#94a3b8';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Minimalist smartphone icon inside the pin
    const phoneW = 13;
    const phoneH = 21;
    const phoneX = curPt.x - phoneW / 2;
    const phoneY = pinCy - phoneH / 2;
    ctx.save();
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, phoneX, phoneY, phoneW, phoneH, 2.8);
    ctx.stroke();
    // Side power button notch
    ctx.fillStyle = '#374151';
    ctx.fillRect(phoneX + phoneW + 0.5, phoneY + 5, 1.8, 4.5);
    // Top speaker / camera dot
    ctx.beginPath();
    ctx.arc(curPt.x, phoneY + 3.8, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 5. Floating live status pill right above the smartphone pin (Moving/Stopped + Speed + Time + Problem Reason)
    const motionWord =
      motionKey === 'driving'
        ? 'Driving'
        : motionKey === 'running'
          ? 'Running'
          : motionKey === 'walking'
            ? 'Moving'
            : 'Stopped';
    const speedLabel = formatSpeedKmh(selected.speed);
    const line1 = `${selected.displayName || 'User'} • ${motionWord} • ${speedLabel}`;
    const agoText = formatRelativeAgo(selected.updatedAt);
    const clockText = formatShortTime(selected.updatedAt);
    const line2 = clockText ? `${agoText} • ${clockText}` : agoText;
    const reasonLine = getLocationReasonText(selected);

    ctx.save();
    ctx.font = '600 12px system-ui, -apple-system, sans-serif';
    const w1 = ctx.measureText(line1).width;
    ctx.font = '500 11px system-ui, -apple-system, sans-serif';
    const w2 = ctx.measureText(line2).width;
    const w3 = reasonLine ? ctx.measureText(reasonLine).width : 0;

    const padX = 11;
    const dotSpace = 12;
    const boxW = Math.ceil(Math.max(w1 + dotSpace, w2, w3) + padX * 2);
    const boxH = reasonLine ? 56 : 40;
    const pointerH = 6;
    const boxX = Math.max(8, Math.min(cssW - boxW - 8, Math.round(curPt.x - boxW / 2)));
    const boxY = Math.max(8, Math.round(pinCy - pinR - 10 - pointerH - boxH));

    // Shadow + pill background
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 10);
    ctx.fill();

    // Pointer triangle
    const tipX = Math.max(boxX + 12, Math.min(boxX + boxW - 12, Math.round(curPt.x)));
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.beginPath();
    ctx.moveTo(tipX - 6, boxY + boxH - 0.5);
    ctx.lineTo(tipX + 6, boxY + boxH - 0.5);
    ctx.lineTo(tipX, boxY + boxH + pointerH);
    ctx.closePath();
    ctx.fill();

    // Crisp border
    ctx.strokeStyle = reasonLine
      ? 'rgba(245, 158, 11, 0.65)'
      : isLiveNow
        ? 'rgba(16, 185, 129, 0.55)'
        : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 10);
    ctx.stroke();

    // Status dot + Line 1
    ctx.fillStyle = reasonLine ? '#f59e0b' : isMoving ? '#10b981' : isLiveNow ? '#38bdf8' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(boxX + padX + 3, boxY + 14, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 12px system-ui, -apple-system, sans-serif';
    ctx.fillText(line1, boxX + padX + dotSpace, boxY + 14);

    // Line 2 (Just now / 1 min ago • 11:56 PM)
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 11px system-ui, -apple-system, sans-serif';
    ctx.fillText(line2, boxX + padX, boxY + 29);

    // Line 3 (Problem / Offline reason when applicable)
    if (reasonLine) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = '600 11px system-ui, -apple-system, sans-serif';
      ctx.fillText(reasonLine, boxX + padX, boxY + 45);
    }
    ctx.restore();

    ctx.restore();
  }

  function startMapPulseLoop() {
    if (mapAnimFrame) return;
    const tick = () => {
      if (locationMapFrameWrap && !locationMapFrameWrap.classList.contains('hidden')) {
        drawTrailMap();
      }
      mapAnimFrame = requestAnimationFrame(tick);
    };
    mapAnimFrame = requestAnimationFrame(tick);
  }

  function openUserLocationTab(userId) {
    selectedLocationUserId = userId;
    document.querySelectorAll('.tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === 'location');
    });
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('hidden', p.id !== 'tab-location');
    });
    renderLocations();
    loadLocationHistory(userId);
  }

  const BG_LIVE_WINDOW_MS = 3 * 60 * 1000;

  function parseUtcMs(iso) {
    if (!iso) return 0;
    const str = String(iso).trim();
    if (!str) return 0;
    const ms = Date.parse(str.includes('T') ? str : str.replace(' ', 'T') + 'Z');
    return Number.isFinite(ms) ? ms : 0;
  }

  function isBackgroundLive(loc) {
    if (!loc || loc.online || !hasValidCoords(loc) || loc.status !== 'active') return false;
    const updatedMs = parseUtcMs(loc.updatedAt);
    return updatedMs > 0 && Date.now() - updatedMs <= BG_LIVE_WINDOW_MS;
  }

  function getLocationStatusInfo(loc) {
    const hasCoords = hasValidCoords(loc);
    const isIp = String(loc.provider || '').toLowerCase() === 'ip';
    if (isIp && hasCoords) {
      return {
        label: loc.online ? 'Approx (IP)' : 'Last Known (IP)',
        pillClass: 'pill-amber',
        isLive: Boolean(loc.online),
      };
    }
    if (loc.online && hasCoords && loc.status === 'active') {
      return { label: 'Live GPS', pillClass: 'pill-green', isLive: true };
    }
    if (isBackgroundLive(loc)) {
      return { label: 'Live GPS (BG)', pillClass: 'pill-green', isLive: true };
    }
    if (loc.status === 'denied') {
      return { label: 'Permission Denied', pillClass: 'pill-red', isLive: false };
    }
    if (loc.status === 'insecure_context') {
      return { label: 'HTTPS Required', pillClass: 'pill-red', isLive: false };
    }
    if (loc.status === 'unsupported') {
      return { label: 'Unsupported', pillClass: 'pill-red', isLive: false };
    }
    if (loc.status === 'timeout' || loc.status === 'unavailable') {
      return { label: hasCoords ? 'Last Known (GPS Weak)' : 'GPS Unavailable', pillClass: 'pill-amber', isLive: false };
    }
    if (hasCoords) {
      return { label: 'Last Known', pillClass: 'pill-amber', isLive: false };
    }
    return { label: loc.online ? 'Waiting for GPS...' : 'No Data', pillClass: 'pill-gray', isLive: false };
  }

  function renderSelectedLocationMap() {
    if (!locationMapEmpty || !locationMapFrameWrap || !locationTrailCanvas) return;
    const locations = Array.isArray(state.locations) ? state.locations : [];
    let selected = locations.find((l) => l.userId === selectedLocationUserId) || null;
    if (!selected) {
      selected =
        locations.find((l) => l.online && hasValidCoords(l)) ||
        locations.find((l) => hasValidCoords(l)) ||
        null;
      if (selected) {
        selectedLocationUserId = selected.userId;
        loadLocationHistory(selected.userId);
      }
    }

    if (!selected || !hasValidCoords(selected)) {
      selectedMapTitle.textContent = selected ? `${selected.displayName} — No Coordinates Yet` : 'Live Map View';
      selectedMapSubtitle.textContent = selected
        ? (selected.errorMessage || 'Waiting for user device to share GPS coordinates')
        : 'Select a user with coordinates to inspect on map';
      selectedMapActions.classList.add('hidden');
      locationMapFrameWrap.classList.add('hidden');
      selectedLocationMeta.classList.add('hidden');
      locationMapEmpty.classList.remove('hidden');
      return;
    }

    const statusInfo = getLocationStatusInfo(selected);
    const motion = formatMotionBadge(selected.motionState);
    const latStr = selected.latitude.toFixed(6);
    const lngStr = selected.longitude.toFixed(6);

    selectedMapTitle.textContent = `${selected.displayName} ${selected.pairId ? `(Pair #${selected.pairId})` : ''}`;
    selectedMapSubtitle.textContent = `${statusInfo.label} • Updated ${formatDateTime(selected.updatedAt)}`;
    selectedGoogleMapsLink.href = buildGoogleMapsUrl(selected.latitude, selected.longitude);
    selectedOsmLink.href = buildOsmDirectUrl(selected.latitude, selected.longitude);
    selectedMapActions.classList.remove('hidden');
    locationMapEmpty.classList.add('hidden');
    locationMapFrameWrap.classList.remove('hidden');

    if (mapMotionHud) {
      const speedKmh = selected.speed != null && selected.speed > 0.3 ? ` • ${(selected.speed * 3.6).toFixed(1)} km/h` : '';
      const stepsStr = selected.steps > 0 ? ` • 👣 ${selected.steps} steps` : '';
      const cadStr = selected.cadence > 0 ? ` (${Math.round(selected.cadence)}/min)` : '';
      mapMotionHud.textContent = `${motion.icon} ${motion.label}${speedKmh}${stepsStr}${cadStr}`;
    }

    if (mapAutoFollow || !mapCenter) {
      mapCenter = { lat: selected.latitude, lng: selected.longitude };
    }
    startMapPulseLoop();
    drawTrailMap();

    const provLabel = selected.provider ? ` (${selected.provider.toUpperCase()})` : '';
    const accText = selected.accuracy != null ? `±${Math.round(selected.accuracy)}m${provLabel}` : 'N/A';
    const speedText = selected.speed != null && selected.speed > 0.3 ? `${(selected.speed * 3.6).toFixed(1)} km/h` : '0 km/h';
    const deviceText = selected.deviceName ? escapeHtml(selected.deviceName) : 'Unknown';
    const batteryText =
      selected.batteryLevel != null
        ? `${selected.batteryCharging ? '⚡' : '🔋'} ${Math.round(selected.batteryLevel)}%`
        : 'N/A';
    selectedLocationMeta.innerHTML = `
      <span><strong>Device:</strong> 📱 ${deviceText}</span>
      <span><strong>Battery:</strong> ${escapeHtml(batteryText)}</span>
      <span><strong>Accuracy:</strong> ${escapeHtml(accText)}</span>
      <span><strong>Motion:</strong> ${motion.icon} ${escapeHtml(motion.label)}</span>
      <span><strong>Footsteps:</strong> 👣 ${escapeHtml(selected.steps || 0)}${selected.cadence > 0 ? ` (${Math.round(selected.cadence)} spm)` : ''}</span>
      <span><strong>Distance:</strong> ${escapeHtml(formatDistance(selected.distanceMeters))}</span>
      <span><strong>Speed:</strong> ${escapeHtml(speedText)}</span>
      <span><strong>Coords:</strong> <code>${escapeHtml(latStr)}, ${escapeHtml(lngStr)}</code></span>
    `;
    selectedLocationMeta.classList.remove('hidden');
  }

  function renderLocations() {
    if (!locationsList) return;
    const locations = Array.isArray(state.locations) ? state.locations : [];
    const liveCount = locations.filter(
      (l) => (l.online && hasValidCoords(l) && l.status === 'active') || isBackgroundLive(l)
    ).length;
    const withCoordsCount = locations.filter((l) => hasValidCoords(l)).length;

    if (locationCountBadge) locationCountBadge.textContent = String(liveCount || withCoordsCount);
    if (liveLocationsPill) {
      liveLocationsPill.textContent = `${liveCount} Live • ${withCoordsCount} Located`;
      liveLocationsPill.className = `pill ${liveCount > 0 ? 'pill-green' : 'pill-gray'}`;
    }

    locationsList.innerHTML = '';
    if (locations.length === 0) {
      locationsList.innerHTML = '<p class="partner-sub">No users created yet.</p>';
      renderSelectedLocationMap();
      return;
    }

    for (const loc of locations) {
      const card = document.createElement('div');
      const isSelected = loc.userId === selectedLocationUserId;
      card.className = `user-card location-user-card${isSelected ? ' location-user-card-active' : ''}`;

      const statusInfo = getLocationStatusInfo(loc);
      const motion = formatMotionBadge(loc.motionState);
      const hasCoords = hasValidCoords(loc);
      const isIp = String(loc.provider || '').toLowerCase() === 'ip';
      const provTag = loc.provider ? ` ${loc.provider.toUpperCase()}` : '';
      const accDisplay =
        loc.accuracy != null
          ? loc.accuracy >= 1000
            ? `~${(loc.accuracy / 1000).toFixed(1)} km${escapeHtml(provTag)}`
            : `±${Math.round(loc.accuracy)}m${escapeHtml(provTag)}`
          : '';
      const deviceParts = [];
      if (loc.deviceName) deviceParts.push(`📱 ${escapeHtml(loc.deviceName)}`);
      if (loc.batteryLevel != null) {
        const battIcon = loc.batteryCharging ? '⚡' : '🔋';
        deviceParts.push(`${battIcon} ${Math.round(loc.batteryLevel)}%`);
      }
      const deviceBatteryInline = deviceParts.length ? ` · ${deviceParts.join(' · ')}` : '';
      const coordsLine = hasCoords
        ? `<code>${loc.latitude.toFixed(6)}, ${loc.longitude.toFixed(6)}</code>${accDisplay ? ` · ${accDisplay}` : ''}${deviceBatteryInline}`
        : `<span class="partner-sub">${escapeHtml(loc.errorMessage || 'No coordinates recorded yet')}${deviceBatteryInline}</span>`;
      const ipNoteLine =
        isIp && loc.errorMessage
          ? `<div class="partner-sub" style="margin-top:3px;">🌐 ${escapeHtml(loc.errorMessage)} (GPS Off)</div>`
          : '';
      const speedChip = ` · 🚀 ${formatSpeedKmh(loc.speed)}`;
      const reasonText = getLocationReasonText(loc);
      const reasonBanner = reasonText
        ? `<div class="partner-sub" style="margin-top:3px;color:#fbbf24;">${escapeHtml(reasonText)}</div>`
        : '';
      const motionLine = hasCoords && !isIp
        ? `<div class="partner-sub" style="margin-top:3px;">${motion.icon} <strong>${escapeHtml(motion.label)}</strong>${escapeHtml(speedChip)} · 👣 ${escapeHtml(loc.steps || 0)} steps · 📏 ${escapeHtml(formatDistance(loc.distanceMeters))}</div>${reasonBanner}`
        : reasonBanner;

      card.innerHTML = `
        <div class="user-card-top">
          <div>
            <strong>${escapeHtml(loc.displayName)}</strong>
            ${loc.pairId ? `<span class="pill pill-gray" style="margin-left:6px;font-size:11px;padding:1px 7px;">Pair #${escapeHtml(loc.pairId)}</span>` : ''}
            <div style="margin: 6px 0 4px; font-size: 13px;">${coordsLine}</div>
            ${motionLine}
            <div class="partner-sub">
              ${loc.online ? '🟢 Online' : isBackgroundLive(loc) ? '📡 Background Live' : '⚫ Offline'} · Updated: ${escapeHtml(formatDateTime(loc.updatedAt))}
            </div>
          </div>
          <span class="pill ${statusInfo.pillClass}">${statusInfo.isLive ? '<span class="live-pulse-dot"></span>' : ''}${escapeHtml(statusInfo.label)}</span>
        </div>
      `;

      const actions = document.createElement('div');
      actions.className = 'user-actions';

      const mapBtn = document.createElement('button');
      mapBtn.className = `btn btn-sm ${isSelected ? 'btn-primary' : 'btn-outline'}`;
      mapBtn.textContent = hasCoords ? '🗺️ View Map' : 'Inspect';
      mapBtn.addEventListener('click', () => {
        selectedLocationUserId = loc.userId;
        mapAutoFollow = true;
        renderLocations();
        loadLocationHistory(loc.userId);
      });

      const reloadBtn = document.createElement('button');
      reloadBtn.className = 'btn btn-outline btn-sm';
      reloadBtn.textContent = '↻ Reload';
      reloadBtn.title = 'Reload latest saved location and trail from server';
      reloadBtn.addEventListener('click', () => reloadLocationsFromServer(loc.userId, loc.displayName, reloadBtn));

      const refreshBtn = document.createElement('button');
      refreshBtn.className = 'btn btn-outline btn-sm';
      refreshBtn.textContent = '🔄 Ping';
      refreshBtn.disabled = !loc.online;
      refreshBtn.title = loc.online
        ? 'Request fresh GPS update from user'
        : 'Ping works only when user is online in chat — use Reload for Background GPS';
      refreshBtn.addEventListener('click', () => requestLocationRefresh(loc.userId, loc.displayName));

      actions.append(mapBtn, reloadBtn, refreshBtn);

      if (hasCoords) {
        const gmapsLink = document.createElement('a');
        gmapsLink.className = 'btn btn-outline btn-sm';
        gmapsLink.href = buildGoogleMapsUrl(loc.latitude, loc.longitude);
        gmapsLink.target = '_blank';
        gmapsLink.rel = 'noopener noreferrer';
        gmapsLink.textContent = 'Google Maps ↗';
        actions.appendChild(gmapsLink);
      }

      card.appendChild(actions);
      locationsList.appendChild(card);
    }

    renderSelectedLocationMap();
  }

  async function loadLocationHistory(userId) {
    if (!locationHistoryList || !userId) return;
    const loc = (state.locations || []).find((l) => l.userId === userId);
    if (locationHistoryTitle) {
      locationHistoryTitle.textContent = loc ? `Recent Trail — ${loc.displayName}` : 'Recent Location Trail';
    }
    try {
      const res = await fetch(`/api/admin/locations/${userId}/history`);
      if (!res.ok) return;
      const data = await res.json();
      const history = Array.isArray(data.history) ? data.history : [];
      if (userId === selectedLocationUserId) {
        selectedLocationHistory = history;
        drawTrailMap();
      }
      if (locationHistoryCount) {
        locationHistoryCount.textContent = `${history.length} ${history.length === 1 ? 'point' : 'points'}`;
      }
      if (history.length === 0) {
        locationHistoryList.innerHTML = '<p class="partner-sub">No location trail recorded for this user yet.</p>';
        return;
      }
      locationHistoryList.innerHTML = history
        .slice(0, 50)
        .map((pt) => {
          const latStr = Number(pt.latitude).toFixed(6);
          const lngStr = Number(pt.longitude).toFixed(6);
          const acc = pt.accuracy != null ? `±${Math.round(pt.accuracy)}m` : '';
          const motion = formatMotionBadge(pt.motion_state);
          const stepsTag = pt.steps > 0 ? ` · 👣 ${pt.steps}` : '';
          const gUrl = buildGoogleMapsUrl(pt.latitude, pt.longitude);
          return `
            <div class="location-history-row">
              <div>
                <code>${escapeHtml(latStr)}, ${escapeHtml(lngStr)}</code>
                ${acc ? `<span class="partner-sub" style="margin-left:6px;">${escapeHtml(acc)}</span>` : ''}
                <div class="partner-sub">${motion.icon} ${escapeHtml(motion.label)}${escapeHtml(stepsTag)} · ${escapeHtml(formatDateTime(pt.created_at))}</div>
              </div>
              <a href="${escapeHtml(gUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Maps ↗</a>
            </div>
          `;
        })
        .join('');
    } catch {}
  }

  async function reloadLocationsFromServer(focusUserId = null, label = '', triggerBtn = null) {
    const origText = triggerBtn ? triggerBtn.textContent : '';
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = '↻ Reloading...';
    }
    try {
      const res = await fetch('/api/admin/locations', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice(data.error || 'Could not reload locations.');
        return;
      }
      state.locations = Array.isArray(data.locations) ? data.locations : [];
      renderLocations();
      const historyTargetId = focusUserId || selectedLocationUserId;
      if (historyTargetId && historyTargetId === selectedLocationUserId) {
        await loadLocationHistory(historyTargetId);
      }
      showNotice(label ? `Reloaded latest location for "${label}".` : 'Locations reloaded from server.');
    } catch {
      showNotice('Failed to contact server to reload locations.');
    } finally {
      if (triggerBtn && triggerBtn.isConnected) {
        triggerBtn.disabled = false;
        triggerBtn.textContent = origText;
      }
    }
  }

  async function requestLocationRefresh(userId = null, label = '') {
    try {
      const res = await fetch('/api/admin/locations/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userId != null ? { userId } : {}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice(data.error || 'Could not request location refresh.');
        return;
      }
      if (data.requestedCount === 0) {
        showNotice(label ? `"${label}" is currently offline.` : 'No online users to refresh right now.');
      } else {
        showNotice(
          label
            ? `Requested live GPS refresh from "${label}".`
            : `Requested live GPS refresh from ${data.requestedCount} online user(s).`
        );
      }
    } catch {
      showNotice('Failed to contact server for location refresh.');
    }
  }

  async function loadOverview() {
    const res = await fetch('/api/admin/overview');
    if (!res.ok) return false;
    state = await res.json();
    state.locations = Array.isArray(state.locations) ? state.locations : [];
    renderUsers();
    renderMessages();
    renderSettings();
    renderLogs();
    renderLocations();
    if (selectedLocationUserId) {
      loadLocationHistory(selectedLocationUserId);
    }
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
      if (Array.isArray(state.locations)) {
        const byId = new Map(users.map((u) => [u.id, u]));
        state.locations = state.locations
          .filter((l) => byId.has(l.userId))
          .map((l) => {
            const u = byId.get(l.userId);
            return {
              ...l,
              displayName: u.displayName,
              pairId: u.pairId,
              isActive: u.isActive,
              online: u.online,
              lastSeenAt: u.lastSeenAt,
            };
          });
        for (const u of users) {
          if (!state.locations.some((l) => l.userId === u.id)) {
            state.locations.push({
              userId: u.id,
              displayName: u.displayName,
              pairId: u.pairId,
              isActive: u.isActive,
              online: u.online,
              lastSeenAt: u.lastSeenAt,
              latitude: null,
              longitude: null,
              accuracy: null,
              speed: null,
              heading: null,
              status: 'unknown',
              errorMessage: '',
              updatedAt: null,
            });
          }
        }
      }
      renderUsers();
      renderLocations();
    });

    adminSocket.on('locations_snapshot', ({ locations }) => {
      state.locations = Array.isArray(locations) ? locations : [];
      renderLocations();
    });

    adminSocket.on('location_update', (loc) => {
      if (!loc || !loc.userId) return;
      if (!Array.isArray(state.locations)) state.locations = [];
      const idx = state.locations.findIndex((l) => l.userId === loc.userId);
      if (idx !== -1) {
        state.locations[idx] = loc;
      } else {
        state.locations.push(loc);
      }
      renderLocations();
      if (selectedLocationUserId === loc.userId && hasValidCoords(loc)) {
        loadLocationHistory(loc.userId);
      }
    });

    adminSocket.on('new_message', (msg) => {
      if (!state.messages.some((m) => m.id === msg.id)) {
        state.messages.push(msg);
        renderMessages();
      }
    });

    adminSocket.on('messages_read', ({ readerId, pairId }) => {
      for (const m of state.messages) {
        if (pairId != null && m.pair_id !== pairId) continue;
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
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: adminUsername.value.trim(),
          password: adminPassword.value,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        adminLoginAlert.textContent = data.error || `Login failed (${res.status}).`;
        adminLoginAlert.classList.remove('hidden');
        return;
      }
      adminPassword.value = '';
      await enterDashboard();
    } catch (err) {
      adminLoginAlert.textContent = 'Could not sign in right now. Please try again.';
      adminLoginAlert.classList.remove('hidden');
    }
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
      const createdPairLabel = data.pairId ? `Pair #${data.pairId}` : 'New pair';
      showNotice(
        `Created ${createdPairLabel}: ${data.users[0].displayName} (${data.users[0].accessCode}) & ${data.users[1].displayName} (${data.users[1].accessCode}).`
      );
      await loadOverview();
    } catch {
      createUserAlert.textContent = 'Unable to reach server. Make sure node server.js is running.';
      createUserAlert.classList.remove('hidden');
    }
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

  async function unbindUserDevice(u) {
    if (!confirm(`Unlock device binding for "${u.displayName}" (${u.boundDeviceName || 'Bound Device'}) so this code can be used on a new device?`)) {
      return;
    }
    const res = await fetch(`/api/admin/users/${u.id}/unbind-device`, { method: 'POST' });
    if (res.ok) {
      showNotice(`Unlocked device binding for "${u.displayName}".`);
      await loadOverview();
    } else {
      const data = await res.json().catch(() => ({}));
      showNotice(data.error || 'Could not unlock device.');
    }
  }

  async function deletePair(pairId, members) {
    const names = members.map((m) => `${m.displayName} (${m.accessCode})`).join(' & ');
    if (!confirm(`Delete Pair #${pairId}: ${names} and all their private messages?`)) return;
    const res = await fetch(`/api/admin/pairs/${pairId}`, { method: 'DELETE' });
    if (res.ok) {
      showNotice(`Deleted Pair #${pairId}.`);
      await loadOverview();
    } else {
      const data = await res.json().catch(() => ({}));
      showNotice(data.error || `Failed to delete Pair #${pairId}.`);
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
  if (chatPairFilter) {
    chatPairFilter.addEventListener('change', renderMessages);
  }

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

  geminiConfigForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    updateSettings({
      geminiApiKey: adminGeminiApiKey.value.trim(),
      geminiModel: adminGeminiModel.value,
    });
  });

  clearAdminGeminiKeyBtn?.addEventListener('click', () => {
    adminGeminiApiKey.value = '';
    updateSettings({ geminiApiKey: '' });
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

  reloadLocationsBtn?.addEventListener('click', () => {
    reloadLocationsFromServer(selectedLocationUserId, '', reloadLocationsBtn);
  });

  refreshAllLocationsBtn?.addEventListener('click', () => {
    requestLocationRefresh(null);
  });

  clearAllLocationsBtn?.addEventListener('click', async () => {
    if (!confirm('Clear all stored live location coordinates and history?')) return;
    const res = await fetch('/api/admin/locations', { method: 'DELETE' });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      state.locations = Array.isArray(data.locations) ? data.locations : [];
      selectedLocationHistory = [];
      mapCenter = null;
      renderLocations();
      if (locationHistoryList) {
        locationHistoryList.innerHTML = '<p class="partner-sub">Location history cleared.</p>';
      }
      if (locationHistoryCount) locationHistoryCount.textContent = '0 points';
      showNotice('Cleared all stored location data.');
    }
  });

  // Interactive Canvas Trail Map Controls (Zoom, Pan, Recenter)
  mapZoomInBtn?.addEventListener('click', () => {
    mapZoom = Math.min(19, mapZoom + 1);
    drawTrailMap();
  });

  mapZoomOutBtn?.addEventListener('click', () => {
    mapZoom = Math.max(13, mapZoom - 1);
    drawTrailMap();
  });

  mapRecenterBtn?.addEventListener('click', () => {
    mapAutoFollow = true;
    const selected = (state.locations || []).find((l) => l.userId === selectedLocationUserId);
    if (selected && hasValidCoords(selected)) {
      mapCenter = { lat: selected.latitude, lng: selected.longitude };
    }
    drawTrailMap();
  });

  if (locationTrailCanvas) {
    locationTrailCanvas.addEventListener('pointerdown', (e) => {
      if (!mapCenter) return;
      mapIsDragging = true;
      mapAutoFollow = false;
      mapDragStart = { x: e.clientX, y: e.clientY, center: { ...mapCenter } };
      locationTrailCanvas.setPointerCapture?.(e.pointerId);
    });

    locationTrailCanvas.addEventListener('pointermove', (e) => {
      if (!mapIsDragging || !mapDragStart) return;
      const dx = e.clientX - mapDragStart.x;
      const dy = e.clientY - mapDragStart.y;
      const startWorld = latLngToWorldPx(mapDragStart.center.lat, mapDragStart.center.lng, mapZoom);
      mapCenter = worldPxToLatLng(startWorld.x - dx, startWorld.y - dy, mapZoom);
      drawTrailMap();
    });

    const endDrag = () => {
      mapIsDragging = false;
      mapDragStart = null;
    };
    locationTrailCanvas.addEventListener('pointerup', endDrag);
    locationTrailCanvas.addEventListener('pointercancel', endDrag);

    locationTrailCanvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        mapZoom = e.deltaY < 0 ? Math.min(19, mapZoom + 1) : Math.max(13, mapZoom - 1);
        drawTrailMap();
      },
      { passive: false }
    );
  }

  if (cloudSyncNowBtn) {
    cloudSyncNowBtn.addEventListener('click', async () => {
      cloudSyncNowBtn.disabled = true;
      cloudSyncNowBtn.textContent = 'Syncing...';
      try {
        const res = await fetch('/api/admin/cloud-sync', { method: 'POST' });
        const data = await res.json().catch(() => ({}));
        if (data.cloudSync) {
          state.cloudSync = data.cloudSync;
          renderSettings();
        }
        showNotice(data.ok ? 'Synced database to cloud successfully!' : 'Cloud sync failed. Check DATABASE_URL.');
      } finally {
        cloudSyncNowBtn.disabled = false;
        cloudSyncNowBtn.textContent = '☁️ Sync to Cloud Now';
      }
    });
  }

  if (restoreBackupBtn && restoreBackupInput) {
    restoreBackupBtn.addEventListener('click', () => {
      backupAlert?.classList.add('hidden');
      restoreBackupInput.value = '';
      restoreBackupInput.click();
    });

    restoreBackupInput.addEventListener('change', async () => {
      const file = restoreBackupInput.files?.[0];
      if (!file) return;
      if (!confirm('Restore backup? This will replace current user pairs and messages with the backup file.')) {
        return;
      }
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const res = await fetch('/api/admin/backup/restore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(parsed),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (backupAlert) {
            backupAlert.className = 'alert alert-error';
            backupAlert.textContent = data.error || 'Failed to restore backup.';
            backupAlert.classList.remove('hidden');
          }
          return;
        }
        if (backupAlert) {
          backupAlert.className = 'alert alert-info';
          backupAlert.textContent = `Restored ${data.importedUsers} user(s) and ${data.importedMessages} message(s)!`;
          backupAlert.classList.remove('hidden');
        }
        showNotice(`Backup restored: ${data.importedUsers} users, ${data.importedMessages} messages.`);
        await loadOverview();
      } catch {
        if (backupAlert) {
          backupAlert.className = 'alert alert-error';
          backupAlert.textContent = 'Invalid JSON backup file.';
          backupAlert.classList.remove('hidden');
        }
      }
    });
  }

  // Re-evaluate Background Live GPS freshness every 15s
  setInterval(() => {
    if (Array.isArray(state.locations) && state.locations.length > 0 && adminDashboard && !adminDashboard.classList.contains('hidden')) {
      renderLocations();
    }
  }, 15000);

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
