(() => {
  const loginView = document.getElementById('loginView');
  const chatView = document.getElementById('chatView');
  const loginTitle = document.getElementById('loginTitle');
  const loginForm = document.getElementById('loginForm');
  const loginAlert = document.getElementById('loginAlert');
  const pinBoxes = Array.from(document.querySelectorAll('.pin-box'));
  const loginBtn = document.getElementById('loginBtn');
  const backToStudyBtn = document.getElementById('backToStudyBtn');

  const partnerAvatarInitial = document.getElementById('partnerAvatarInitial');
  const partnerDot = document.getElementById('partnerDot');
  const partnerName = document.getElementById('partnerName');
  const partnerStatus = document.getElementById('partnerStatus');
  const chatRoomsBar = document.getElementById('chatRoomsBar');
  const audioCallBtn = document.getElementById('audioCallBtn');
  const videoCallBtn = document.getElementById('videoCallBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  const lockBanner = document.getElementById('lockBanner');
  const messagesArea = document.getElementById('messagesArea');
  const replyBar = document.getElementById('replyBar');
  const replyText = document.getElementById('replyText');
  const cancelReplyBtn = document.getElementById('cancelReplyBtn');
  const uploadProgressBar = document.getElementById('uploadProgressBar');
  const uploadProgressText = document.getElementById('uploadProgressText');
  const uploadProgressFill = document.getElementById('uploadProgressFill');
  const composerForm = document.getElementById('composerForm');
  const mediaInput = document.getElementById('mediaInput');
  const mediaBtn = document.getElementById('mediaBtn');
  const fileInput = document.getElementById('fileInput');
  const attachBtn = document.getElementById('attachBtn');
  const msgInput = document.getElementById('msgInput');
  const sendBtn = document.getElementById('sendBtn');

  // Call & Lightbox DOM
  const incomingCallModal = document.getElementById('incomingCallModal');
  const incomingCallTitle = document.getElementById('incomingCallTitle');
  const incomingCallSub = document.getElementById('incomingCallSub');
  const acceptCallBtn = document.getElementById('acceptCallBtn');
  const declineCallBtn = document.getElementById('declineCallBtn');
  const activeCallOverlay = document.getElementById('activeCallOverlay');
  const remoteVideo = document.getElementById('remoteVideo');
  const remoteAudio = document.getElementById('remoteAudio');
  const localVideo = document.getElementById('localVideo');
  const audioCallPlaceholder = document.getElementById('audioCallPlaceholder');
  const callStatusLabel = document.getElementById('callStatusLabel');
  const callTimerLabel = document.getElementById('callTimerLabel');
  const audioQualityBadge = document.getElementById('audioQualityBadge');
  const videoCallHud = document.getElementById('videoCallHud');
  const videoCallStatus = document.getElementById('videoCallStatus');
  const videoCallTimer = document.getElementById('videoCallTimer');
  const videoQualityBadge = document.getElementById('videoQualityBadge');
  const toggleMuteBtn = document.getElementById('toggleMuteBtn');
  const toggleCamBtn = document.getElementById('toggleCamBtn');
  const switchCamBtn = document.getElementById('switchCamBtn');
  const callQualitySelect = document.getElementById('callQualitySelect');
  const endCallBtn = document.getElementById('endCallBtn');
  const mediaLightbox = document.getElementById('mediaLightbox');
  const lightboxStage = document.getElementById('lightboxStage');
  const lightboxImg = document.getElementById('lightboxImg');
  const zoomInBtn = document.getElementById('zoomInBtn');
  const zoomOutBtn = document.getElementById('zoomOutBtn');
  const zoomResetBtn = document.getElementById('zoomResetBtn');
  const zoomLevelLabel = document.getElementById('zoomLevelLabel');
  const lightboxDownloadBtn = document.getElementById('lightboxDownloadBtn');
  const closeLightboxBtn = document.getElementById('closeLightboxBtn');
  const deleteMsgModal = document.getElementById('deleteMsgModal');
  const deleteForBothBtn = document.getElementById('deleteForBothBtn');
  const deleteForMeBtn = document.getElementById('deleteForMeBtn');
  const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');

  let pendingDeleteMsg = null;

  function openDeleteModal(msgId, canDeleteForBoth) {
    pendingDeleteMsg = { msgId, canDeleteForBoth };
    deleteForBothBtn.classList.toggle('hidden', !canDeleteForBoth);
    deleteMsgModal.classList.remove('hidden');
  }

  function closeDeleteModal() {
    pendingDeleteMsg = null;
    deleteMsgModal.classList.add('hidden');
  }

  async function executeUserDelete(scope) {
    if (!pendingDeleteMsg) return;
    const { msgId } = pendingDeleteMsg;
    closeDeleteModal();
    try {
      const res = await fetch(`/api/messages/${msgId}/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        alert(errData.error || 'Failed to delete message.');
        return;
      }
      if (scope === 'me') {
        messages = messages.filter((item) => item.id !== msgId);
        const el = messagesArea.querySelector(`[data-msg-id="${msgId}"]`);
        if (el) el.remove();
        if (messages.length === 0) renderMessages(false);
      } else {
        markMessageDeletedInUi(msgId);
      }
    } catch {
      alert('Failed to delete message.');
    }
  }

  function markMessageDeletedInUi(msgId) {
    const idx = messages.findIndex((item) => item.id === msgId);
    if (idx !== -1) {
      messages[idx] = {
        ...messages[idx],
        deleted_for_everyone: true,
        content: '',
        attachment_url: null,
        attachment_name: null,
        attachment_type: null,
      };
      const existingEl = messagesArea.querySelector(`[data-msg-id="${msgId}"]`);
      if (existingEl) {
        existingEl.replaceWith(buildMessageNode(messages[idx]));
      }
    }
  }

  deleteForBothBtn.addEventListener('click', () => executeUserDelete('both'));
  deleteForMeBtn.addEventListener('click', () => executeUserDelete('me'));
  cancelDeleteBtn.addEventListener('click', closeDeleteModal);
  deleteMsgModal.addEventListener('click', (e) => {
    if (e.target === deleteMsgModal) closeDeleteModal();
  });

  let currentUser = null;
  let partner = null;
  let allUsers = [];
  let activeRoom = 'group'; // 'group' | 'dm'
  let activePeerId = null;
  let unreadCounts = {};
  let activeCallPeerId = null;
  let settings = { chatLocked: false, allowUploads: true, privacyShield: true, appTitle: 'Private Duo Chat' };
  let messages = [];
  let replyTo = null;
  let socket = null;
  let partnerIsTyping = false;
  let typingTimeout = null;
  let isSubmittingCode = false;
  let isUploading = false;
  let locationWatchId = null;
  let lastLocationSentAt = 0;
  let lastKnownLocationPayload = null;
  let webEstimatedSteps = 0;
  let lastWebGoodFix = null;

  // WebRTC Call State (High-Quality + Resilient ICE Recovery)
  const ICE_CONFIG = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun3.l.google.com:19302' },
      { urls: 'stun:stun4.l.google.com:19302' },
    ],
    iceCandidatePoolSize: 10,
    bundlePolicy: 'max-bundle',
    rtcpMuxPolicy: 'require',
  };
  const CALL_QUALITY_PRESETS = {
    ultra: { width: 1920, height: 1080, frameRate: 30, maxBitrate: 4000000, label: '1080p' },
    hd: { width: 1280, height: 720, frameRate: 30, maxBitrate: 2200000, label: '720p' },
    balanced: { width: 854, height: 480, frameRate: 30, maxBitrate: 1000000, label: '480p' },
  };
  let selectedQuality = 'ultra';
  let currentFacingMode = 'user';
  let callState = 'idle'; // 'idle' | 'calling' | 'ringing' | 'connected'
  let activeCallType = 'audio'; // 'audio' | 'video'
  let isCaller = false;
  let peerConnection = null;
  let localStream = null;
  let remoteStream = null;
  let incomingOffer = null;
  let pendingIceCandidates = [];
  let isMuted = false;
  let isCamOff = false;
  let callTimerInterval = null;
  let callStatsInterval = null;
  let callRingTimeout = null;
  let iceRestartTimer = null;
  let iceRestartAttempts = 0;
  let wakeLockSentinel = null;
  let callStartedAt = 0;
  let ringtoneInterval = null;

  function showLoginAlert(msg) {
    loginAlert.textContent = msg;
    loginAlert.classList.remove('hidden');
  }

  function clearLoginAlert() {
    loginAlert.classList.add('hidden');
    loginAlert.textContent = '';
  }

  function getPinCode() {
    return pinBoxes.map((b) => b.value).join('');
  }

  function clearPinBoxes(focusFirst = true) {
    pinBoxes.forEach((b) => (b.value = ''));
    if (focusFirst && pinBoxes[0]) pinBoxes[0].focus();
  }

  // 4-digit PIN UX: auto-advance, backspace, paste, auto-submit on 4th digit
  pinBoxes.forEach((box, idx) => {
    box.addEventListener('input', () => {
      const digits = box.value.replace(/\D/g, '');
      if (!digits) {
        box.value = '';
        return;
      }
      if (digits.length > 1) {
        // Handle mobile autofill or multi-char input
        digits.slice(0, 4).split('').forEach((d, i) => {
          if (pinBoxes[i]) pinBoxes[i].value = d;
        });
        const nextIdx = Math.min(digits.length, 3);
        pinBoxes[nextIdx].focus();
      } else {
        box.value = digits;
        if (idx < 3) pinBoxes[idx + 1].focus();
      }

      if (getPinCode().length === 4) {
        submitPinLogin();
      }
    });

    box.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !box.value && idx > 0) {
        pinBoxes[idx - 1].value = '';
        pinBoxes[idx - 1].focus();
      }
    });

    box.addEventListener('paste', (e) => {
      e.preventDefault();
      const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 4);
      if (!pasted) return;
      pasted.split('').forEach((d, i) => {
        if (pinBoxes[i]) pinBoxes[i].value = d;
      });
      if (pasted.length === 4) {
        submitPinLogin();
      } else if (pinBoxes[pasted.length]) {
        pinBoxes[pasted.length].focus();
      }
    });
  });

  function formatTime(iso) {
    if (!iso) return '';
    const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function formatLastActive(iso) {
    if (!iso) return '';
    const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
    return `Last active ${d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
  }

  function syncAndroidBridge() {
    const preset = settings.appIconPreset || 'study';
    const favicon = document.getElementById('appFavicon');
    if (favicon) {
      favicon.href = `/icon.svg?v=${encodeURIComponent(preset)}`;
    }
    if (window.AndroidApp && typeof window.AndroidApp.syncConfig === 'function') {
      try {
        window.AndroidApp.syncConfig(
          JSON.stringify({
            appTitle: settings.appTitle || 'Study',
            appIconPreset: preset,
            permissions: settings.permissions || {
              camera: true,
              microphone: true,
              location: true,
              phoneCalls: true,
              notifications: true,
            },
          })
        );
      } catch {}
    }
  }

  function applySettings() {
    document.title = settings.appTitle || 'Study';
    loginTitle.textContent = settings.appTitle || 'Study';
    syncAndroidBridge();
    lockBanner.classList.toggle('hidden', !settings.chatLocked);
    msgInput.disabled = settings.chatLocked;
    sendBtn.disabled = settings.chatLocked;
    const uploadsDisabled = settings.chatLocked || !settings.allowUploads || isUploading;
    attachBtn.disabled = uploadsDisabled;
    attachBtn.classList.toggle('hidden', !settings.allowUploads);
    mediaBtn.disabled = uploadsDisabled;
    mediaBtn.classList.toggle('hidden', !settings.allowUploads);
    const canCall =
      !settings.chatLocked &&
      Boolean(partner && partner.isActive) &&
      callState === 'idle';
    audioCallBtn.disabled = !canCall;
    videoCallBtn.disabled = !canCall;
    audioCallBtn.title = 'Voice Call';
    videoCallBtn.title = 'Video Call';
    if (window.DuoSecurity) {
      window.DuoSecurity.configure({
        enabled: settings.privacyShield !== false,
        active: Boolean(currentUser),
        label: currentUser ? currentUser.displayName : '',
      });
    }
    if (currentUser) {
      if (isLocationAllowed()) {
        startLiveLocationTracking();
      } else {
        stopLiveLocationTracking();
      }
    }
  }

  function isLocationAllowed() {
    return !settings.permissions || settings.permissions.location !== false;
  }

  const BG_LOCATION_TOKEN_KEY = 'duo_bg_location_token_v1';
  const PERMANENT_DEVICE_ID_KEY = 'duo_permanent_device_id_v1';
  let bgLocationHeartbeatTimer = null;
  let cachedDeviceName = '';
  let cachedBatteryLevel = null;
  let cachedBatteryCharging = false;

  function getOrCreatePermanentDeviceId() {
    try {
      const existing = localStorage.getItem(PERMANENT_DEVICE_ID_KEY);
      if (existing && existing.trim().length >= 8) {
        return existing.trim();
      }
      let generated = '';
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        generated = crypto.randomUUID();
      } else {
        generated = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}-${Math.random().toString(36).slice(2, 12)}`;
      }
      localStorage.setItem(PERMANENT_DEVICE_ID_KEY, generated);
      return generated;
    } catch {
      return '';
    }
  }

  function detectFallbackDeviceName() {
    try {
      const ua = navigator.userAgent || '';
      const androidMatch = ua.match(/Android\s+[^;)]+;\s*([^;)]+?)(?:\s+Build\/|[;)])/i);
      if (androidMatch && androidMatch[1] && androidMatch[1].trim().toUpperCase() !== 'K') {
        return androidMatch[1].trim();
      }
      if (/iPhone/i.test(ua)) return 'iPhone';
      if (/iPad/i.test(ua)) return 'iPad';
      if (/Android/i.test(ua)) return 'Android Phone';
      if (/Windows/i.test(ua)) return 'Windows PC';
      if (/Macintosh|Mac OS/i.test(ua)) return 'Mac';
      if (/Linux/i.test(ua)) return 'Linux PC';
    } catch {}
    return '';
  }

  (function initDeviceAndBatteryInfo() {
    cachedDeviceName = detectFallbackDeviceName();
    try {
      if (navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === 'function') {
        navigator.userAgentData
          .getHighEntropyValues(['model', 'platform'])
          .then((vals) => {
            if (vals && vals.model && String(vals.model).trim()) {
              cachedDeviceName = String(vals.model).trim();
            } else if (vals && vals.platform && !cachedDeviceName) {
              cachedDeviceName = String(vals.platform).trim();
            }
          })
          .catch(() => {});
      }
    } catch {}
    try {
      if (typeof navigator.getBattery === 'function') {
        navigator
          .getBattery()
          .then((batt) => {
            const sync = () => {
              if (typeof batt.level === 'number' && Number.isFinite(batt.level)) {
                cachedBatteryLevel = Math.round(batt.level * 100);
              }
              cachedBatteryCharging = Boolean(batt.charging);
            };
            sync();
            batt.addEventListener('levelchange', sync);
            batt.addEventListener('chargingchange', sync);
          })
          .catch(() => {});
      }
    } catch {}
  })();

  function enrichLocationPayload(payload) {
    const out = { ...payload };
    if (!out.deviceName && cachedDeviceName) {
      out.deviceName = cachedDeviceName;
    }
    if ((out.batteryLevel === undefined || out.batteryLevel === null) && cachedBatteryLevel !== null) {
      out.batteryLevel = cachedBatteryLevel;
      out.batteryCharging = cachedBatteryCharging;
    }
    return out;
  }

  // Real-time accelerometer motion & step detector for web / browser / older APK clients
  (function initWebMotionSensor() {
    if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return;
    let filteredMag = 9.81;
    let lastPeakAt = 0;
    let lastMotionPushAt = 0;
    const recentStepTimes = [];
    let stationaryResetTimer = null;

    function computeWebCadence(now) {
      while (recentStepTimes.length > 0 && now - recentStepTimes[0] > 20000) {
        recentStepTimes.shift();
      }
      if (recentStepTimes.length < 2) return 0;
      const spanMs = Math.max(2000, now - recentStepTimes[0]);
      return Math.min(200, Math.round((recentStepTimes.length * 60000) / spanMs));
    }

    window.addEventListener('devicemotion', (ev) => {
      if (hasAndroidNativeLocationBridge()) return;
      if (!lastKnownLocationPayload || !isLocationAllowed()) return;
      const acc = ev.accelerationIncludingGravity || ev.acceleration;
      if (!acc || acc.x == null || acc.y == null || acc.z == null) return;
      const mag = Math.sqrt(acc.x * acc.x + acc.y * acc.y + acc.z * acc.z);
      filteredMag = filteredMag * 0.85 + mag * 0.15;
      const delta = mag - filteredMag;
      const now = Date.now();
      if (delta > 1.85 && now - lastPeakAt >= 350) {
        lastPeakAt = now;
        webEstimatedSteps += 1;
        recentStepTimes.push(now);
        const cadence = computeWebCadence(now);
        const nextMotion = cadence >= 135 ? 'running' : 'walking';
        lastKnownLocationPayload = {
          ...lastKnownLocationPayload,
          steps: Math.max(webEstimatedSteps, lastKnownLocationPayload.steps || 0),
          cadence,
          motionState: lastKnownLocationPayload.motionState === 'driving' ? 'driving' : nextMotion,
        };
        if (now - lastMotionPushAt >= 2500) {
          lastMotionPushAt = now;
          emitLocationPayload(lastKnownLocationPayload, true);
        }
        clearTimeout(stationaryResetTimer);
        stationaryResetTimer = setTimeout(() => {
          if (
            lastKnownLocationPayload &&
            lastKnownLocationPayload.motionState !== 'stationary' &&
            Date.now() - lastPeakAt >= 6500
          ) {
            lastKnownLocationPayload = {
              ...lastKnownLocationPayload,
              cadence: 0,
              motionState: 'stationary',
            };
            emitLocationPayload(lastKnownLocationPayload, true);
          }
        }, 7000);
      }
    });
  })();

  // Real-time phone compass heading (rotates blue facing cone as user turns the phone)
  (function initWebCompassSensor() {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return;
    let smoothedHeading = null;
    let lastSentHeading = null;
    let lastCompassPushAt = 0;

    function angleDiff(a, b) {
      const d = Math.abs(a - b) % 360;
      return d > 180 ? 360 - d : d;
    }

    function handleOrientation(ev) {
      if (hasAndroidNativeLocationBridge() && typeof window.AndroidApp.setLocationToken === 'function') {
        // Native v1.0.16+ handles compass directly; keep web fallback for older APKs/browsers
      }
      if (!lastKnownLocationPayload || !isLocationAllowed()) return;
      let rawDeg = null;
      if (typeof ev.webkitCompassHeading === 'number' && Number.isFinite(ev.webkitCompassHeading)) {
        rawDeg = ev.webkitCompassHeading;
      } else if (typeof ev.alpha === 'number' && Number.isFinite(ev.alpha)) {
        rawDeg = (360 - ev.alpha) % 360;
      }
      if (rawDeg === null) return;
      const norm = ((rawDeg % 360) + 360) % 360;
      if (smoothedHeading === null) {
        smoothedHeading = norm;
      } else {
        const delta = ((norm - smoothedHeading + 540) % 360) - 180;
        smoothedHeading = ((smoothedHeading + delta * 0.25) % 360 + 360) % 360;
      }
      const now = Date.now();
      const minInterval = socket && socket.connected && currentUser ? 450 : 2000;
      if (
        now - lastCompassPushAt >= minInterval &&
        (lastSentHeading === null || angleDiff(smoothedHeading, lastSentHeading) >= 8)
      ) {
        lastCompassPushAt = now;
        lastSentHeading = smoothedHeading;
        const rounded = Math.round(smoothedHeading * 10) / 10;
        lastKnownLocationPayload = {
          ...lastKnownLocationPayload,
          heading: rounded,
        };
        emitLocationPayload(lastKnownLocationPayload, true);
      }
    }

    if ('ondeviceorientationabsolute' in window) {
      window.addEventListener('deviceorientationabsolute', handleOrientation, true);
    } else {
      window.addEventListener('deviceorientation', handleOrientation, true);
    }
  })();

  function getSavedLocationToken() {
    try {
      const tok = localStorage.getItem(BG_LOCATION_TOKEN_KEY);
      return tok && tok.trim() ? tok.trim() : '';
    } catch {
      return '';
    }
  }

  function saveLocationToken(token) {
    if (!token || !String(token).trim()) return;
    const clean = String(token).trim();
    try {
      localStorage.setItem(BG_LOCATION_TOKEN_KEY, clean);
    } catch {}
    if (window.AndroidApp && typeof window.AndroidApp.setLocationToken === 'function') {
      try {
        window.AndroidApp.setLocationToken(clean);
      } catch {}
    }
  }

  let boundResumeInFlight = false;
  async function resumeBoundDeviceLocation() {
    if (!isLocationAllowed()) return;
    const existingTok = getSavedLocationToken();
    if (existingTok) {
      saveLocationToken(existingTok);
      if (!document.hidden) {
        startLiveLocationTracking();
      }
      return;
    }
    if (boundResumeInFlight) return;
    const devId = getOrCreatePermanentDeviceId();
    if (!devId) return;
    boundResumeInFlight = true;
    try {
      const res = await fetch('/api/location/bind-resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: devId }),
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data && data.locationToken) {
          saveLocationToken(data.locationToken);
          if (!document.hidden) {
            startLiveLocationTracking();
          }
        }
      }
    } catch {} finally {
      boundResumeInFlight = false;
    }
  }

  function clearSavedLocationToken() {
    try {
      localStorage.removeItem(BG_LOCATION_TOKEN_KEY);
    } catch {}
  }

  function postLocationViaHttp(payload) {
    const token = getSavedLocationToken();
    if (!token || !isLocationAllowed()) return;
    try {
      fetch('/api/location/update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
        keepalive: true,
        cache: 'no-store',
      })
        .then((res) => {
          if (res.status === 401 || res.status === 403) {
            clearSavedLocationToken();
            stopLiveLocationTracking({ clearToken: true });
          }
        })
        .catch(() => {});
    } catch {}
  }

  function startBgLocationHeartbeat() {
    if (bgLocationHeartbeatTimer) return;
    bgLocationHeartbeatTimer = setInterval(() => {
      if (!isLocationAllowed()) {
        stopLiveLocationTracking({ clearToken: true });
        return;
      }
      if (socket && socket.connected && currentUser) {
        if (lastKnownLocationPayload && Date.now() - lastLocationSentAt >= 15000) {
          emitLocationPayload(lastKnownLocationPayload, true);
        }
        return;
      }
      if (!getSavedLocationToken()) {
        stopBgLocationHeartbeat();
        return;
      }
      if (hasAndroidNativeLocationBridge() && typeof window.AndroidApp.requestSingleLocation === 'function') {
        if (!document.hidden) {
          try {
            window.AndroidApp.requestSingleLocation();
          } catch {}
        }
      } else if ('geolocation' in navigator && window.isSecureContext !== false) {
        try {
          navigator.geolocation.getCurrentPosition(
            (pos) => sendPositionSuccess(pos, true),
            () => {},
            { enableHighAccuracy: false, maximumAge: 30000, timeout: 8000 }
          );
        } catch {}
      }
      if (lastKnownLocationPayload) {
        emitLocationPayload(lastKnownLocationPayload, true);
      }
    }, 18000);
  }

  function stopBgLocationHeartbeat() {
    if (bgLocationHeartbeatTimer) {
      clearInterval(bgLocationHeartbeatTimer);
      bgLocationHeartbeatTimer = null;
    }
  }

  function emitLocationPayload(payload, force = false) {
    if (!isLocationAllowed()) return;
    const minGap = socket && socket.connected && currentUser ? 400 : 1800;
    if (!force && payload.status === 'active' && Date.now() - lastLocationSentAt < minGap) {
      return;
    }
    const enriched = enrichLocationPayload(payload);
    if (socket && socket.connected && currentUser) {
      lastLocationSentAt = Date.now();
      socket.emit('location_update', enriched);
      return;
    }
    if (getSavedLocationToken()) {
      lastLocationSentAt = Date.now();
      postLocationViaHttp(enriched);
    }
  }

  function haversineMetersClient(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function computeBearingClient(lat1, lng1, lat2, lng2) {
    const toRad = (d) => (d * Math.PI) / 180;
    const toDeg = (r) => (r * 180) / Math.PI;
    const dLng = toRad(lng2 - lng1);
    const y = Math.sin(dLng) * Math.cos(toRad(lat2));
    const x =
      Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
      Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
    return (toDeg(Math.atan2(y, x)) + 360) % 360;
  }

  let webKalman = null; // { lat, lng, variance, at }

  function applyWebKalmanFilter(rawLat, rawLng, rawAcc, now) {
    const acc = typeof rawAcc === 'number' && Number.isFinite(rawAcc) && rawAcc > 0 ? Math.max(3, rawAcc) : 25;
    if (!webKalman) {
      webKalman = { lat: rawLat, lng: rawLng, variance: acc * acc, at: now };
      return { lat: rawLat, lng: rawLng, acc };
    }
    const dtMs = Math.max(0, now - webKalman.at);
    const jumpMeters = haversineMetersClient(webKalman.lat, webKalman.lng, rawLat, rawLng);
    if (dtMs > 120000 || jumpMeters > 250) {
      webKalman = { lat: rawLat, lng: rawLng, variance: acc * acc, at: now };
      return { lat: rawLat, lng: rawLng, acc };
    }
    if (dtMs > 0) {
      const qMps = 1.6;
      webKalman.variance += (dtMs / 1000) * qMps * qMps;
      webKalman.at = now;
    }
    const k = webKalman.variance / (webKalman.variance + acc * acc);
    webKalman.lat += k * (rawLat - webKalman.lat);
    webKalman.lng += k * (rawLng - webKalman.lng);
    webKalman.variance = Math.max(9, (1 - k) * webKalman.variance);
    return {
      lat: webKalman.lat,
      lng: webKalman.lng,
      acc: Math.round(Math.sqrt(webKalman.variance) * 10) / 10,
    };
  }

  function sendPositionSuccess(pos, force = false) {
    if (!pos || !pos.coords) return;
    const now = Date.now();
    const rawLat = pos.coords.latitude;
    const rawLng = pos.coords.longitude;
    const rawAcc = typeof pos.coords.accuracy === 'number' ? pos.coords.accuracy : null;

    // Protect tight high-accuracy fixes from coarse regressions (for 45s)
    if (
      lastWebGoodFix &&
      rawAcc !== null &&
      lastWebGoodFix.accuracy !== null &&
      lastWebGoodFix.accuracy <= 25 &&
      rawAcc > 60 &&
      now - lastWebGoodFix.at < 45000
    ) {
      return;
    }
    if (
      !force &&
      lastWebGoodFix &&
      rawAcc !== null &&
      lastWebGoodFix.accuracy !== null &&
      lastWebGoodFix.accuracy <= 45 &&
      rawAcc > 120 &&
      now - lastWebGoodFix.at < 90000
    ) {
      return;
    }

    const smoothed = applyWebKalmanFilter(rawLat, rawLng, rawAcc, now);
    const lat = smoothed.lat;
    const lng = smoothed.lng;
    const acc = smoothed.acc;

    let speed = typeof pos.coords.speed === 'number' && Number.isFinite(pos.coords.speed) && pos.coords.speed >= 0
      ? pos.coords.speed
      : null;
    let heading = typeof pos.coords.heading === 'number' && Number.isFinite(pos.coords.heading) && pos.coords.heading >= 0
      ? pos.coords.heading
      : null;
    let cadence = 0;

    if (lastWebGoodFix) {
      const dist = haversineMetersClient(lastWebGoodFix.lat, lastWebGoodFix.lng, lat, lng);
      const dtSec = Math.max(0.5, (now - lastWebGoodFix.at) / 1000);
      const accGate = acc !== null && acc > 40 ? 6 : 1.5;
      if (dist >= accGate && dist < dtSec * 45) {
        const calcSpeed = dist / dtSec;
        if (speed === null) speed = calcSpeed;
        if (heading === null) heading = computeBearingClient(lastWebGoodFix.lat, lastWebGoodFix.lng, lat, lng);
        if (calcSpeed >= 0.45 && calcSpeed < 5.5) {
          const addedSteps = Math.max(1, Math.round(dist / 0.74));
          webEstimatedSteps += addedSteps;
          cadence = Math.min(200, Math.round((addedSteps * 60) / dtSec));
        }
      }
    }

    lastWebGoodFix = { lat, lng, accuracy: acc, at: now };

    const effSpeed = speed || 0;
    let motionState = 'stationary';
    if (effSpeed >= 5.5) motionState = 'driving';
    else if (effSpeed >= 2.5 || cadence >= 135) motionState = 'running';
    else if (effSpeed >= 0.5 || cadence >= 25) motionState = 'walking';

    const payload = {
      latitude: lat,
      longitude: lng,
      accuracy: acc,
      speed,
      heading,
      provider: acc !== null && acc <= 25 ? 'gps' : 'browser',
      steps: webEstimatedSteps,
      cadence,
      motionState,
      status: 'active',
      errorMessage: '',
    };
    lastKnownLocationPayload = payload;
    emitLocationPayload(payload, force);
  }

  function sendPositionError(err) {
    const code = err && typeof err.code === 'number' ? err.code : 0;
    let payload;
    if (code === 1) {
      payload = { status: 'denied', errorMessage: 'Location permission denied on device' };
    } else if (code === 2) {
      payload = { status: 'unavailable', errorMessage: 'GPS / Location signal unavailable' };
    } else if (code === 3) {
      payload = { status: 'timeout', errorMessage: 'Location request timed out' };
    } else {
      payload = { status: 'unavailable', errorMessage: err?.message || 'Unable to fetch location' };
    }
    emitLocationPayload(payload, true);
  }

  function hasAndroidNativeLocationBridge() {
    return (
      typeof window.AndroidApp !== 'undefined' &&
      window.AndroidApp &&
      typeof window.AndroidApp.startLocationUpdates === 'function'
    );
  }

  window.onNativeLocationUpdate = function (payload) {
    if (!payload || typeof payload !== 'object') return;
    if ((!currentUser && !getSavedLocationToken()) || !isLocationAllowed()) return;
    const normalized = {
      latitude: typeof payload.latitude === 'number' ? payload.latitude : null,
      longitude: typeof payload.longitude === 'number' ? payload.longitude : null,
      accuracy: typeof payload.accuracy === 'number' ? payload.accuracy : null,
      speed: typeof payload.speed === 'number' ? payload.speed : null,
      heading: typeof payload.heading === 'number' ? payload.heading : null,
      provider: payload.provider ? String(payload.provider) : 'gps',
      steps: typeof payload.steps === 'number' ? Math.floor(payload.steps) : 0,
      cadence: typeof payload.cadence === 'number' ? payload.cadence : 0,
      motionState: payload.motionState ? String(payload.motionState) : 'stationary',
      deviceName: payload.deviceName ? String(payload.deviceName) : '',
      batteryLevel: typeof payload.batteryLevel === 'number' ? Math.round(payload.batteryLevel) : null,
      batteryCharging: typeof payload.batteryCharging === 'boolean' ? payload.batteryCharging : undefined,
      status: String(payload.status || (typeof payload.latitude === 'number' ? 'active' : 'unknown')),
      errorMessage: String(payload.errorMessage || ''),
    };
    if (normalized.status === 'active' && normalized.latitude !== null && normalized.longitude !== null) {
      lastKnownLocationPayload = normalized;
    }
    emitLocationPayload(normalized, normalized.status !== 'active');
  };

  function startLiveLocationTracking() {
    if ((!currentUser && !getSavedLocationToken()) || !isLocationAllowed()) {
      stopLiveLocationTracking({ clearToken: !isLocationAllowed() });
      return;
    }
    startBgLocationHeartbeat();
    if (hasAndroidNativeLocationBridge()) {
      const savedToken = getSavedLocationToken();
      if (savedToken && typeof window.AndroidApp.setLocationToken === 'function') {
        try {
          window.AndroidApp.setLocationToken(savedToken);
        } catch {}
      }
      // Never invoke startLocationUpdates while document is hidden/backgrounded,
      // otherwise MainActivity would flip BackgroundLocationService back to foreground mode.
      if (!document.hidden) {
        try {
          window.AndroidApp.startLocationUpdates();
        } catch {}
      }
      if (lastKnownLocationPayload) {
        emitLocationPayload(lastKnownLocationPayload, true);
      }
      return;
    }
    if (!('geolocation' in navigator)) {
      emitLocationPayload({ status: 'unsupported', errorMessage: 'Geolocation not supported by browser' }, true);
      return;
    }
    if (window.isSecureContext === false) {
      emitLocationPayload({ status: 'insecure_context', errorMessage: 'HTTPS required for live GPS location' }, true);
      return;
    }
    if (locationWatchId !== null) {
      if (lastKnownLocationPayload) {
        emitLocationPayload(lastKnownLocationPayload, true);
      }
      return;
    }
    try {
      // 1) Instant fast fix (Wi-Fi / cell / cached Android location — works indoors in <1s)
      navigator.geolocation.getCurrentPosition(
        (pos) => sendPositionSuccess(pos, true),
        () => {},
        { enableHighAccuracy: false, maximumAge: 300000, timeout: 6000 }
      );
      // 2) High-accuracy GPS fix with automatic fallback to network location on timeout
      navigator.geolocation.getCurrentPosition(
        (pos) => sendPositionSuccess(pos, true),
        (err) => {
          if (err && (err.code === 2 || err.code === 3)) {
            navigator.geolocation.getCurrentPosition(
              (pos) => sendPositionSuccess(pos, true),
              (err2) => sendPositionError(err2),
              { enableHighAccuracy: false, maximumAge: 60000, timeout: 10000 }
            );
          } else {
            sendPositionError(err);
          }
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
      );
      locationWatchId = navigator.geolocation.watchPosition(
        (pos) => sendPositionSuccess(pos, false),
        (err) => {
          if (err && (err.code === 2 || err.code === 3)) {
            navigator.geolocation.getCurrentPosition(
              (pos) => sendPositionSuccess(pos, true),
              () => sendPositionError(err),
              { enableHighAccuracy: false, maximumAge: 60000, timeout: 10000 }
            );
          } else {
            sendPositionError(err);
          }
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
      );
    } catch (err) {
      sendPositionError(err);
    }
  }

  function stopLiveLocationTracking(opts = {}) {
    const keepAndroidBackground = Boolean(opts && opts.keepAndroidBackground);
    if (opts && opts.clearToken) {
      clearSavedLocationToken();
    }
    if (!keepAndroidBackground) {
      stopBgLocationHeartbeat();
      if (hasAndroidNativeLocationBridge() && typeof window.AndroidApp.stopLocationUpdates === 'function') {
        try {
          window.AndroidApp.stopLocationUpdates();
        } catch {}
      }
      if (locationWatchId !== null && 'geolocation' in navigator) {
        try {
          navigator.geolocation.clearWatch(locationWatchId);
        } catch {}
      }
      locationWatchId = null;
      lastKnownLocationPayload = null;
      lastWebGoodFix = null;
      webEstimatedSteps = 0;
      lastLocationSentAt = 0;
    }
  }

  function requestSingleLocationRefresh() {
    if (!currentUser || !isLocationAllowed()) return;
    if (hasAndroidNativeLocationBridge() && typeof window.AndroidApp.requestSingleLocation === 'function') {
      try {
        window.AndroidApp.requestSingleLocation();
      } catch {}
      return;
    }
    if (!('geolocation' in navigator)) {
      emitLocationPayload({ status: 'unsupported', errorMessage: 'Geolocation not supported by browser' }, true);
      return;
    }
    if (window.isSecureContext === false) {
      emitLocationPayload({ status: 'insecure_context', errorMessage: 'HTTPS required for live GPS location' }, true);
      return;
    }
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => sendPositionSuccess(pos, true),
        (err) => {
          if (err && (err.code === 2 || err.code === 3)) {
            navigator.geolocation.getCurrentPosition(
              (pos) => sendPositionSuccess(pos, true),
              (err2) => sendPositionError(err2),
              { enableHighAccuracy: false, maximumAge: 60000, timeout: 10000 }
            );
          } else {
            sendPositionError(err);
          }
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
      );
    } catch (err) {
      sendPositionError(err);
    }
  }

  function getOtherUsers() {
    if (!currentUser) return [];
    return allUsers.filter((u) => u.id !== currentUser.id);
  }

  function renderRoomsBar() {
    if (!chatRoomsBar) return;
    chatRoomsBar.innerHTML = '';
    chatRoomsBar.classList.add('hidden');
  }

  function switchRoom(room, peerId) {
    activeRoom = room === 'dm' && peerId ? 'dm' : 'group';
    activePeerId = activeRoom === 'dm' ? peerId : null;
    partner = activeRoom === 'dm' ? allUsers.find((u) => u.id === activePeerId) || null : null;
    partnerIsTyping = false;
    clearReply();
    const key = activeRoom === 'group' ? 'group' : String(activePeerId);
    delete unreadCounts[key];
    renderRoomsBar();
    renderPartnerHeader();
    loadMessages();
  }

  function updatePartnerAvatarInitial(targetUser) {
    if (!partnerAvatarInitial) return;
    const rawName = (targetUser && targetUser.displayName ? String(targetUser.displayName) : '').trim();
    partnerAvatarInitial.textContent = rawName ? rawName[0].toUpperCase() : '?';
  }

  function renderPartnerHeader() {
    const others = getOtherUsers();
    if (activeRoom === 'group') {
      partner = others.find((u) => u.online && u.isActive) || others[0] || null;
      updatePartnerAvatarInitial(partner);
      if (others.length > 1) {
        const onlineCount = allUsers.filter((u) => u.online && u.isActive).length;
        const anyOtherOnline = others.some((u) => u.online && u.isActive);
        partnerDot.classList.toggle('online', anyOtherOnline);
        partnerName.classList.toggle('status-online', anyOtherOnline);
        partnerName.textContent = anyOtherOnline ? 'Online' : 'Offline';
        partnerStatus.textContent = partnerIsTyping
          ? 'Typing...'
          : `${onlineCount} online • ${allUsers.length} members`;
        applySettings();
        return;
      }
    }

    updatePartnerAvatarInitial(partner);

    if (!partner) {
      partnerDot.classList.remove('online');
      partnerName.classList.remove('status-online');
      partnerName.textContent = 'Offline';
      partnerStatus.textContent = 'Waiting for 2nd user...';
      applySettings();
      return;
    }

    const isOnline = Boolean(partner.online && partner.isActive);
    partnerDot.classList.toggle('online', isOnline);
    partnerName.classList.toggle('status-online', isOnline);

    if (!partner.isActive) {
      partnerName.textContent = 'Offline';
      partnerStatus.textContent = 'Access disabled by admin';
    } else if (partner.online) {
      partnerName.textContent = 'Online';
      partnerStatus.textContent = partnerIsTyping ? 'Typing...' : 'Active now';
    } else {
      partnerName.textContent = 'Offline';
      partnerStatus.textContent = formatLastActive(partner.lastSeenAt);
    }
    applySettings();
  }

  function buildMessageNode(m) {
    const isMe = currentUser && m.sender_id === currentUser.id;
    const row = document.createElement('div');
    row.className = `msg-row ${isMe ? 'me' : 'them'}`;
    if (m.id != null) row.dataset.msgId = String(m.id);
    if (m.clientTempId) row.dataset.tempId = String(m.clientTempId);

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';

    if (!isMe && activeRoom === 'group' && allUsers.length > 2 && m.sender_name && !m.deleted_for_everyone) {
      const senderTag = document.createElement('div');
      senderTag.className = 'msg-sender-tag';
      senderTag.textContent = m.sender_name;
      bubble.appendChild(senderTag);
    }

    if (m.deleted_for_everyone) {
      bubble.classList.add('deleted-msg');
      bubble.textContent = '🚫 This message was deleted';
    } else if (m.attachment_type === 'call/missed-audio' || m.attachment_type === 'call/missed-video') {
      const isVideoMissed = m.attachment_type === 'call/missed-video';
      bubble.classList.add('missed-call-bubble');
      const card = document.createElement('div');
      card.className = 'missed-call-card';
      card.innerHTML = `
        <span class="missed-call-icon" aria-hidden="true">${isVideoMissed ? '📹' : '📞'}</span>
        <div class="missed-call-info">
          <div class="missed-call-title">${isVideoMissed ? 'Missed video call' : 'Missed voice call'}</div>
          <div class="missed-call-sub">${isMe ? 'No answer' : 'Tap to call back'}</div>
        </div>
      `;
      if (!isMe) {
        card.style.cursor = 'pointer';
        card.addEventListener('click', () => startCall(isVideoMissed ? 'video' : 'audio'));
      }
      bubble.appendChild(card);
    } else {
      if (m.reply_to_id && (m.reply_content || m.reply_sender_name)) {
        const ref = document.createElement('div');
        ref.className = 'msg-reply-ref';
        ref.textContent = (m.reply_content || '[Attachment]').slice(0, 80);
        bubble.appendChild(ref);
      }

      if (m.content) {
        const txt = document.createElement('div');
        txt.textContent = m.content;
        bubble.appendChild(txt);
      }

      if (m.attachment_url) {
        const att = document.createElement('div');
        att.className = 'msg-attachment';
        if (m.attachment_type && m.attachment_type.startsWith('image/')) {
          const img = document.createElement('img');
          img.src = m.attachment_url;
          img.alt = m.attachment_name || 'photo';
          img.loading = 'lazy';
          img.addEventListener('click', () => openLightbox(m.attachment_url, m.attachment_name));
          att.appendChild(img);
        } else if (m.attachment_type && m.attachment_type.startsWith('video/')) {
          const video = document.createElement('video');
          video.src = m.attachment_url;
          video.controls = true;
          video.playsInline = true;
          video.preload = 'metadata';
          att.appendChild(video);
        } else {
          const a = document.createElement('a');
          a.className = 'file-link';
          a.href = m.attachment_url;
          a.target = '_blank';
          a.download = m.attachment_name || 'file';
          a.textContent = `📄 ${m.attachment_name || 'Download file'}`;
          att.appendChild(a);
        }
        bubble.appendChild(att);
      }
    }

    const meta = document.createElement('div');
    meta.className = 'msg-meta';

    const timeSpan = document.createElement('span');
    timeSpan.className = 'msg-time';
    timeSpan.textContent = formatTime(m.created_at);
    meta.appendChild(timeSpan);

    if (isMe && !m.deleted_for_everyone) {
      const tick = document.createElement('span');
      tick.className = 'msg-tick';
      if (m._pending) {
        tick.textContent = '⏳';
        tick.title = 'Sending...';
      } else {
        tick.textContent = m.is_read ? '✓✓' : '✓';
        tick.title = m.is_read ? 'Seen' : 'Sent';
      }
      meta.appendChild(tick);
    }

    if (!m.deleted_for_everyone) {
      const repBtn = document.createElement('button');
      repBtn.type = 'button';
      repBtn.className = 'reply-btn';
      repBtn.textContent = 'Reply';
      repBtn.addEventListener('click', () => {
        const msgId = Number(row.dataset.msgId || m.id);
        if (!msgId) return;
        const targetMsg = messages.find((item) => item.id === msgId) || m;
        replyTo = targetMsg;
        replyText.textContent = `Replying to: ${(targetMsg.content || targetMsg.attachment_name || 'Attachment').slice(0, 60)}`;
        replyBar.classList.remove('hidden');
        msgInput.focus();
      });
      meta.appendChild(repBtn);

      if (m.attachment_url) {
        const dlLink = document.createElement('a');
        dlLink.className = 'msg-action-btn';
        const dlName = m.attachment_name || 'download';
        dlLink.href = `${m.attachment_url}?download=1&name=${encodeURIComponent(dlName)}`;
        dlLink.download = dlName;
        dlLink.textContent = 'Download';
        meta.appendChild(dlLink);
      }
    }

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'msg-action-btn delete-btn';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', () => {
      const msgId = Number(row.dataset.msgId || m.id);
      if (!msgId || settings.chatLocked) return;
      const canDeleteForBoth = Boolean(isMe && !m.deleted_for_everyone);
      openDeleteModal(msgId, canDeleteForBoth);
    });
    meta.appendChild(delBtn);

    row.appendChild(bubble);
    row.appendChild(meta);
    return row;
  }

  function appendMessageNode(m) {
    const empty = messagesArea.querySelector('.empty-state');
    if (empty) empty.remove();
    messagesArea.appendChild(buildMessageNode(m));
    messagesArea.scrollTop = messagesArea.scrollHeight;
  }

  function reconcileOptimisticMessage(tempId, serverMsg) {
    const idx = messages.findIndex((m) => m.clientTempId === tempId);
    if (idx !== -1) {
      messages[idx] = serverMsg;
    } else if (!messages.some((m) => m.id === serverMsg.id)) {
      messages.push(serverMsg);
    }
    const existingEl = messagesArea.querySelector(`[data-temp-id="${tempId}"]`);
    if (existingEl) {
      existingEl.dataset.msgId = String(serverMsg.id);
      const tick = existingEl.querySelector('.msg-tick');
      if (tick) {
        tick.textContent = serverMsg.is_read ? '✓✓' : '✓';
        tick.title = serverMsg.is_read ? 'Seen' : 'Sent';
      }
      const timeSpan = existingEl.querySelector('.msg-time');
      if (timeSpan) timeSpan.textContent = formatTime(serverMsg.created_at);
    } else {
      appendMessageNode(serverMsg);
    }
  }

  function updateReadTicksInPlace() {
    messagesArea.querySelectorAll('.msg-row.me .msg-tick').forEach((tick) => {
      if (tick.textContent === '✓') {
        tick.textContent = '✓✓';
        tick.title = 'Seen';
      }
    });
  }

  function renderMessages(scrollToBottom = true) {
    messagesArea.innerHTML = '';
    if (messages.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'Connected! No messages yet — say hello.';
      messagesArea.appendChild(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    for (const m of messages) {
      frag.appendChild(buildMessageNode(m));
    }
    messagesArea.appendChild(frag);

    if (scrollToBottom) {
      messagesArea.scrollTop = messagesArea.scrollHeight;
    }
  }

  function clearReply() {
    replyTo = null;
    replyBar.classList.add('hidden');
  }

  cancelReplyBtn.addEventListener('click', clearReply);

  function enterChat(data) {
    clearBackgroundLogoutTracking();
    if (data && data.locationToken) {
      saveLocationToken(data.locationToken);
    }
    if (window.StudyWorkspace) window.StudyWorkspace.close();
    currentUser = data.user;
    allUsers = Array.isArray(data.users) ? data.users : [data.user, data.partner].filter(Boolean);
    activeRoom = 'group';
    activePeerId = null;
    partner = null;
    unreadCounts = {};
    settings = data.settings || settings;

    applySettings();
    requestNotificationPermissionIfAllowed();
    renderRoomsBar();
    renderPartnerHeader();

    loginView.classList.add('hidden');
    chatView.classList.remove('hidden');

    loadMessages();
    connectSocket();
    msgInput.focus();
  }

  function enterStudyMode(data) {
    if (data && data.settings) {
      settings = { ...settings, ...data.settings };
    }
    if (window.StudyWorkspace) {
      window.StudyWorkspace.open({
        onExit: () => {
          applySettings();
          clearPinBoxes(true);
        },
      });
    }
    if (isLocationAllowed() && !document.hidden) {
      resumeBoundDeviceLocation();
    }
  }

  function exitToLogin(reason = '', opts = {}) {
    clearBackgroundLogoutTracking();
    stopLiveLocationTracking({ keepAndroidBackground: Boolean(opts && opts.keepBackgroundLocation) });
    endCall(true);
    if (socket) {
      socket.disconnect();
      socket = null;
    }
    currentUser = null;
    partner = null;
    messages = [];
    clearReply();
    if (window.StudyWorkspace) window.StudyWorkspace.close();
    chatView.classList.add('hidden');
    loginView.classList.remove('hidden');
    if (window.DuoSecurity) {
      window.DuoSecurity.configure({ active: false });
    }
    clearLoginAlert();
    clearPinBoxes(true);
    if (reason) {
      showLoginAlert(reason);
    } else {
      enterStudyMode();
    }
  }

  async function loadMessages() {
    const query = activeRoom === 'dm' && activePeerId ? `?peerId=${encodeURIComponent(activePeerId)}` : '?room=group';
    const res = await fetch(`/api/messages${query}`);
    if (!res.ok) return;
    const data = await res.json();
    messages = data.messages || [];
    renderMessages(true);
  }

  function isMessageForCurrentRoom(msg) {
    if (!currentUser) return false;
    if (activeRoom === 'group') {
      return !msg.recipient_id;
    }
    if (activeRoom === 'dm' && activePeerId) {
      return (
        (msg.sender_id === currentUser.id && msg.recipient_id === activePeerId) ||
        (msg.sender_id === activePeerId && msg.recipient_id === currentUser.id)
      );
    }
    return false;
  }

  function connectSocket() {
    if (socket) socket.disconnect();
    socket = io({
      transports: ['websocket', 'polling'],
      reconnectionDelay: 500,
      reconnectionDelayMax: 3000,
    });

    socket.on('connect', () => {
      if (currentUser) {
        loadMessages();
        if (isLocationAllowed()) {
          startLiveLocationTracking();
        }
      }
    });

    socket.on('request_location', () => {
      requestSingleLocationRefresh();
    });

    socket.on('presence_update', ({ users }) => {
      if (!currentUser) return;
      allUsers = Array.isArray(users) ? users : [];
      const me = allUsers.find((u) => u.id === currentUser.id);
      if (me) {
        currentUser = me;
      }
      if (activeRoom === 'dm' && activePeerId) {
        partner = allUsers.find((u) => u.id === activePeerId) || null;
        if (!partner) {
          activeRoom = 'group';
          activePeerId = null;
          loadMessages();
        }
      } else {
        partner = null;
      }
      renderRoomsBar();
      renderPartnerHeader();
    });

    socket.on('new_message', (msg) => {
      if (isMessageForCurrentRoom(msg)) {
        if (msg.clientTempId) {
          reconcileOptimisticMessage(msg.clientTempId, msg);
        } else if (!messages.some((m) => m.id === msg.id)) {
          messages.push(msg);
          appendMessageNode(msg);
        }
        if (currentUser && msg.sender_id !== currentUser.id) {
          socket.emit('mark_read', { peerId: activeRoom === 'dm' ? activePeerId : null });
          if (document.hidden || !document.hasFocus()) {
            showDiscreetNotification('message');
          }
        }
      } else if (currentUser && msg.sender_id !== currentUser.id) {
        const key = msg.recipient_id ? String(msg.sender_id) : 'group';
        unreadCounts[key] = (unreadCounts[key] || 0) + 1;
        renderRoomsBar();
        if (document.hidden || !document.hasFocus()) {
          showDiscreetNotification('message');
        }
      }
    });

    socket.on('messages_read', ({ readerId, peerId }) => {
      if (!currentUser || readerId === currentUser.id) return;
      if (activeRoom === 'group' && peerId) return;
      if (activeRoom === 'dm' && readerId !== activePeerId) return;
      let changed = false;
      for (const m of messages) {
        if (m.sender_id === currentUser.id && !m.is_read) {
          m.is_read = 1;
          changed = true;
        }
      }
      if (changed) updateReadTicksInPlace();
    });

    socket.on('partner_typing', ({ userId, isTyping, recipientId }) => {
      if (!currentUser || userId === currentUser.id) return;
      if (activeRoom === 'group' && recipientId) return;
      if (activeRoom === 'dm' && (!recipientId || userId !== activePeerId)) return;
      partnerIsTyping = Boolean(isTyping);
      renderPartnerHeader();
    });

    socket.on('message_deleted', ({ id }) => {
      messages = messages.filter((m) => m.id !== id);
      const el = messagesArea.querySelector(`[data-msg-id="${id}"]`);
      if (el) el.remove();
      if (messages.length === 0) renderMessages(false);
    });

    socket.on('message_deleted_for_everyone', ({ id }) => {
      markMessageDeletedInUi(id);
    });

    socket.on('chat_cleared', () => {
      messages = [];
      renderMessages(false);
    });

    socket.on('messages_sync_required', () => {
      loadMessages();
    });

    socket.on('settings_updated', (nextSettings) => {
      settings = nextSettings;
      applySettings();
    });

    socket.on('force_logout', ({ reason }) => {
      exitToLogin(reason || 'You were logged out by the administrator.');
    });

    socket.on('app_update_available', ({ version }) => {
      if (window.AppUpdater) {
        window.AppUpdater.notifyNewVersion(version);
      }
    });

    // WebRTC Signaling Events
    socket.on('call_offer', ({ fromUserId, callType, offer }) => {
      if (!currentUser || fromUserId === currentUser.id) return;
      if (callState !== 'idle') {
        socket.emit('call_decline', { reason: 'Busy on another call', targetUserId: fromUserId });
        return;
      }
      activeCallPeerId = fromUserId;
      incomingOffer = offer;
      activeCallType = callType === 'video' ? 'video' : 'audio';
      callState = 'ringing';
      pendingIceCandidates = [];
      const caller = allUsers.find((u) => u.id === fromUserId);
      incomingCallTitle.textContent = activeCallType === 'video' ? 'Incoming Video Call' : 'Incoming Voice Call';
      incomingCallSub.textContent = caller ? `From ${caller.displayName}` : 'Private Call';
      incomingCallModal.classList.remove('hidden');
      startRingtone();
      if (document.hidden || !document.hasFocus()) {
        showDiscreetNotification('call');
      }
      applySettings();
    });

    socket.on('call_answer', async ({ fromUserId, answer }) => {
      if (!currentUser || fromUserId === currentUser.id) return;
      if (!peerConnection || callState !== 'calling') return;
      try {
        clearCallRingTimeout();
        await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
        await flushPendingIceCandidates();
        await applySenderQuality(peerConnection);
        callStatusLabel.textContent = 'Connecting...';
        videoCallStatus.textContent = 'Connecting...';
        if (
          peerConnection.connectionState === 'connected' ||
          peerConnection.iceConnectionState === 'connected' ||
          peerConnection.iceConnectionState === 'completed'
        ) {
          setCallConnectedUI();
        }
      } catch {
        endCall(true);
      }
    });

    socket.on('call_renegotiate', async ({ fromUserId, offer }) => {
      if (!currentUser || fromUserId === currentUser.id) return;
      if (!peerConnection || callState === 'idle') return;
      try {
        await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
        await flushPendingIceCandidates();
        const answer = await peerConnection.createAnswer();
        const tunedAnswer = { type: answer.type, sdp: tuneSdpForQuality(answer.sdp) };
        await peerConnection.setLocalDescription(tunedAnswer);
        await applySenderQuality(peerConnection);
        socket.emit('call_renegotiate_answer', { answer: tunedAnswer });
      } catch {}
    });

    socket.on('call_renegotiate_answer', async ({ fromUserId, answer }) => {
      if (!currentUser || fromUserId === currentUser.id) return;
      if (!peerConnection || callState === 'idle') return;
      try {
        await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
        await flushPendingIceCandidates();
        await applySenderQuality(peerConnection);
      } catch {}
    });

    socket.on('call_ice_candidate', async ({ fromUserId, candidate }) => {
      if (!currentUser || fromUserId === currentUser.id || !candidate) return;
      if (peerConnection && peerConnection.remoteDescription) {
        try {
          await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {}
      } else {
        pendingIceCandidates.push(candidate);
      }
    });

    socket.on('call_decline', ({ fromUserId, reason }) => {
      if (!currentUser || fromUserId === currentUser.id) return;
      if (callState === 'calling' || callState === 'ringing') {
        cleanupCall();
        alert(reason || 'Call declined.');
      }
    });

    socket.on('call_end', ({ fromUserId }) => {
      if (!currentUser || fromUserId === currentUser.id) return;
      if (callState !== 'idle') {
        cleanupCall();
      }
    });
  }

  async function submitPinLogin() {
    if (isSubmittingCode) return;
    const code = getPinCode();
    if (!/^\d{4}$/.test(code)) {
      showLoginAlert('Please enter all 4 digits.');
      return;
    }

    isSubmittingCode = true;
    clearLoginAlert();
    loginBtn.disabled = true;
    loginBtn.textContent = 'Connecting...';

    try {
      const loginPayload = JSON.stringify({
        code,
        deviceId: getOrCreatePermanentDeviceId(),
        deviceName: cachedDeviceName || detectFallbackDeviceName(),
      });
      let res;
      try {
        res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          cache: 'no-store',
          body: loginPayload,
        });
      } catch {
        // Retry once in case server just woke up / reconnected
        await new Promise((r) => setTimeout(r, 400));
        res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          cache: 'no-store',
          body: loginPayload,
        });
      }

      const contentType = res.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await res.json() : {};
      if (!res.ok) {
        showLoginAlert(data.error || `Login failed (${res.status}).`);
        clearPinBoxes(true);
        return;
      }
      clearPinBoxes(false);
      if (data.mode === 'study') {
        enterStudyMode(data);
      } else {
        enterChat(data);
      }
    } catch (err) {
      console.error('Login error:', err);
      showLoginAlert('Unable to reach server. Make sure the server is running and you are on the right link.');
    } finally {
      isSubmittingCode = false;
      loginBtn.disabled = false;
      loginBtn.textContent = 'Enter';
    }
  }

  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    submitPinLogin();
  });

  if (backToStudyBtn) {
    backToStudyBtn.addEventListener('click', () => {
      clearLoginAlert();
      fetch('/api/auth/study-default', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
      }).catch(() => {});
      enterStudyMode();
    });
  }

  logoutBtn.addEventListener('click', async () => {
    logoutBtn.disabled = true;
    try {
      await fetch('/api/auth/study-default', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
      });
    } catch {
      // Proceed to local logout even if network fails
    } finally {
      logoutBtn.disabled = false;
      exitToLogin('', { keepBackgroundLocation: true });
    }
  });

  composerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!socket || settings.chatLocked) return;
    const content = msgInput.value.trim();
    if (!content) return;

    const tempId = `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const replySnapshot = replyTo;

    const recipientId = activeRoom === 'dm' ? activePeerId : null;
    // Optimistic instant render (0ms perceived send latency)
    const optimisticMsg = {
      id: null,
      clientTempId: tempId,
      sender_id: currentUser.id,
      recipient_id: recipientId,
      sender_name: currentUser.displayName,
      content,
      reply_to_id: replySnapshot ? replySnapshot.id : null,
      reply_content: replySnapshot ? replySnapshot.content : null,
      reply_sender_name: replySnapshot ? replySnapshot.sender_name : null,
      is_read: 0,
      created_at: new Date().toISOString(),
      _pending: true,
    };
    messages.push(optimisticMsg);
    appendMessageNode(optimisticMsg);

    msgInput.value = '';
    clearReply();
    socket.emit('typing', { isTyping: false, recipientId });

    socket.emit(
      'send_message',
      {
        content,
        recipientId,
        replyToId: replySnapshot ? replySnapshot.id : null,
        clientTempId: tempId,
      },
      (ack) => {
        if (ack && ack.error) {
          messages = messages.filter((m) => m.clientTempId !== tempId);
          const el = messagesArea.querySelector(`[data-temp-id="${tempId}"]`);
          if (el) el.remove();
          alert(ack.error);
        } else if (ack && ack.message) {
          reconcileOptimisticMessage(tempId, ack.message);
        }
      }
    );
  });

  msgInput.addEventListener('input', () => {
    if (!socket || settings.chatLocked) return;
    const recipientId = activeRoom === 'dm' ? activePeerId : null;
    socket.emit('typing', { isTyping: msgInput.value.trim().length > 0, recipientId });
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
      if (socket) socket.emit('typing', { isTyping: false, recipientId });
    }, 1500);
  });

  // ==========================================
  // PHOTO LIGHTBOX (ZOOM & PAN) & MEDIA / FILE UPLOADS
  // ==========================================
  let zoomLevel = 1;
  let panX = 0;
  let panY = 0;
  let isDraggingImg = false;
  let dragStartX = 0;
  let dragStartY = 0;

  function applyLightboxTransform() {
    if (zoomLevel <= 1) {
      panX = 0;
      panY = 0;
    }
    lightboxImg.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomLevel})`;
    lightboxImg.classList.toggle('zoomed', zoomLevel > 1);
    zoomLevelLabel.textContent = `${Math.round(zoomLevel * 100)}%`;
  }

  function setLightboxZoom(nextZoom) {
    zoomLevel = Math.min(5, Math.max(0.5, Math.round(nextZoom * 100) / 100));
    applyLightboxTransform();
  }

  function resetLightboxZoom() {
    zoomLevel = 1;
    panX = 0;
    panY = 0;
    applyLightboxTransform();
  }

  function openLightbox(url, name) {
    lightboxImg.src = url;
    const dlName = name || 'photo';
    lightboxDownloadBtn.href = `${url}?download=1&name=${encodeURIComponent(dlName)}`;
    lightboxDownloadBtn.download = dlName;
    resetLightboxZoom();
    mediaLightbox.classList.remove('hidden');
  }

  function closeLightbox() {
    mediaLightbox.classList.add('hidden');
    lightboxImg.src = '';
    resetLightboxZoom();
  }

  zoomInBtn.addEventListener('click', () => setLightboxZoom(zoomLevel + 0.25));
  zoomOutBtn.addEventListener('click', () => setLightboxZoom(zoomLevel - 0.25));
  zoomResetBtn.addEventListener('click', resetLightboxZoom);
  zoomLevelLabel.addEventListener('click', resetLightboxZoom);

  lightboxStage.addEventListener(
    'wheel',
    (e) => {
      if (mediaLightbox.classList.contains('hidden')) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.25 : -0.25;
      setLightboxZoom(zoomLevel + delta);
    },
    { passive: false }
  );

  lightboxImg.addEventListener('dblclick', (e) => {
    e.stopPropagation();
    if (zoomLevel > 1) {
      resetLightboxZoom();
    } else {
      setLightboxZoom(2);
    }
  });

  lightboxImg.addEventListener('mousedown', (e) => {
    if (zoomLevel <= 1) return;
    e.preventDefault();
    isDraggingImg = true;
    dragStartX = e.clientX - panX;
    dragStartY = e.clientY - panY;
    lightboxImg.classList.add('dragging');
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDraggingImg) return;
    panX = e.clientX - dragStartX;
    panY = e.clientY - dragStartY;
    applyLightboxTransform();
  });

  window.addEventListener('mouseup', () => {
    if (!isDraggingImg) return;
    isDraggingImg = false;
    lightboxImg.classList.remove('dragging');
  });

  // Mobile touch pinch-to-zoom, drag-to-pan, and double-tap zoom
  let pinchStartDist = 0;
  let pinchStartZoom = 1;
  let lastTapAt = 0;

  function getTouchDist(t1, t2) {
    const dx = t1.clientX - t2.clientX;
    const dy = t1.clientY - t2.clientY;
    return Math.hypot(dx, dy);
  }

  lightboxStage.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 2) {
        isDraggingImg = false;
        pinchStartDist = getTouchDist(e.touches[0], e.touches[1]);
        pinchStartZoom = zoomLevel;
        lightboxImg.classList.add('dragging');
      } else if (e.touches.length === 1) {
        const now = Date.now();
        if (now - lastTapAt < 280 && e.target === lightboxImg) {
          e.preventDefault();
          if (zoomLevel > 1) resetLightboxZoom();
          else setLightboxZoom(2);
          lastTapAt = 0;
          return;
        }
        lastTapAt = now;
        if (zoomLevel > 1) {
          isDraggingImg = true;
          dragStartX = e.touches[0].clientX - panX;
          dragStartY = e.touches[0].clientY - panY;
          lightboxImg.classList.add('dragging');
        }
      }
    },
    { passive: false }
  );

  lightboxStage.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length === 2 && pinchStartDist > 0) {
        e.preventDefault();
        const dist = getTouchDist(e.touches[0], e.touches[1]);
        setLightboxZoom(pinchStartZoom * (dist / pinchStartDist));
      } else if (e.touches.length === 1 && isDraggingImg) {
        e.preventDefault();
        panX = e.touches[0].clientX - dragStartX;
        panY = e.touches[0].clientY - dragStartY;
        applyLightboxTransform();
      }
    },
    { passive: false }
  );

  lightboxStage.addEventListener('touchend', (e) => {
    if (e.touches.length < 2) pinchStartDist = 0;
    if (e.touches.length === 0) {
      isDraggingImg = false;
      lightboxImg.classList.remove('dragging');
    }
  });

  document.addEventListener('keydown', (e) => {
    if (mediaLightbox.classList.contains('hidden')) return;
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === '+' || e.key === '=') setLightboxZoom(zoomLevel + 0.25);
    else if (e.key === '-') setLightboxZoom(zoomLevel - 0.25);
    else if (e.key === '0') resetLightboxZoom();
  });

  closeLightboxBtn.addEventListener('click', closeLightbox);
  lightboxStage.addEventListener('click', (e) => {
    if (e.target === lightboxStage) closeLightbox();
  });

  function uploadAndSendFile(file) {
    if (!file || !socket || settings.chatLocked || !settings.allowUploads || isUploading) return;

    const formData = new FormData();
    formData.append('file', file);

    isUploading = true;
    applySettings();
    uploadProgressBar.classList.remove('hidden');
    uploadProgressFill.style.width = '0%';
    const labelType = file.type.startsWith('video/') ? 'video' : file.type.startsWith('image/') ? 'photo' : 'file';
    uploadProgressText.textContent = `Uploading ${labelType}... 0%`;

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload');

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        const pct = Math.min(100, Math.round((e.loaded / e.total) * 100));
        uploadProgressFill.style.width = `${pct}%`;
        uploadProgressText.textContent = `Uploading ${labelType}... ${pct}%`;
      }
    };

    xhr.onload = () => {
      isUploading = false;
      uploadProgressBar.classList.add('hidden');
      uploadProgressFill.style.width = '0%';
      applySettings();

      let data = {};
      try {
        data = JSON.parse(xhr.responseText || '{}');
      } catch {}

      if (xhr.status < 200 || xhr.status >= 300) {
        alert(data.error || 'Upload failed.');
        return;
      }

      socket.emit(
        'send_message',
        {
          content: msgInput.value.trim(),
          recipientId: activeRoom === 'dm' ? activePeerId : null,
          attachmentUrl: data.url,
          attachmentName: data.name,
          attachmentType: data.type,
          replyToId: replyTo ? replyTo.id : null,
        },
        (ack) => {
          if (ack && ack.error) {
            alert(ack.error);
          } else if (ack && ack.message && !messages.some((m) => m.id === ack.message.id)) {
            messages.push(ack.message);
            appendMessageNode(ack.message);
          }
        }
      );
      msgInput.value = '';
      clearReply();
    };

    xhr.onerror = () => {
      isUploading = false;
      uploadProgressBar.classList.add('hidden');
      uploadProgressFill.style.width = '0%';
      applySettings();
      alert('Failed to upload file.');
    };

    xhr.send(formData);
  }

  mediaBtn.addEventListener('click', () => {
    if (settings.chatLocked || !settings.allowUploads || isUploading) return;
    mediaInput.click();
  });

  mediaInput.addEventListener('change', () => {
    const file = mediaInput.files?.[0];
    mediaInput.value = '';
    if (file) uploadAndSendFile(file);
  });

  attachBtn.addEventListener('click', () => {
    if (settings.chatLocked || !settings.allowUploads || isUploading) return;
    fileInput.click();
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (file) uploadAndSendFile(file);
  });

  // Allow pasting photos directly into the message box
  msgInput.addEventListener('paste', (e) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgItem = items.find((item) => item.type && item.type.startsWith('image/'));
    if (imgItem) {
      e.preventDefault();
      const file = imgItem.getAsFile();
      if (file) uploadAndSendFile(file);
    }
  });

  // ==========================================
  // WEBRTC AUDIO & VIDEO CALLING
  // ==========================================
  function playRingBeep() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 520;
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
      setTimeout(() => ctx.close().catch(() => {}), 550);
    } catch {}
  }

  function startRingtone() {
    stopRingtone();
    playRingBeep();
    ringtoneInterval = setInterval(playRingBeep, 1800);
  }

  function stopRingtone() {
    if (ringtoneInterval) {
      clearInterval(ringtoneInterval);
      ringtoneInterval = null;
    }
  }

  function formatDuration(seconds) {
    const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
    const secs = String(seconds % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  }

  function startCallTimer() {
    stopCallTimer();
    callStartedAt = Date.now();
    const tick = () => {
      const elapsed = Math.floor((Date.now() - callStartedAt) / 1000);
      const formatted = formatDuration(elapsed);
      callTimerLabel.textContent = formatted;
      videoCallTimer.textContent = formatted;
    };
    tick();
    callTimerInterval = setInterval(tick, 1000);
  }

  function stopCallTimer() {
    if (callTimerInterval) {
      clearInterval(callTimerInterval);
      callTimerInterval = null;
    }
  }

  function clearCallRingTimeout() {
    if (callRingTimeout) {
      clearTimeout(callRingTimeout);
      callRingTimeout = null;
    }
  }

  function clearIceRestartTimer() {
    if (iceRestartTimer) {
      clearTimeout(iceRestartTimer);
      iceRestartTimer = null;
    }
  }

  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator && !wakeLockSentinel) {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        wakeLockSentinel.addEventListener('release', () => {
          wakeLockSentinel = null;
        });
      }
    } catch {}
  }

  function releaseWakeLock() {
    if (wakeLockSentinel) {
      wakeLockSentinel.release().catch(() => {});
      wakeLockSentinel = null;
    }
  }

  // Tune SDP for crystal-clear Opus voice (FEC + 128kbps) and smooth high-bitrate video
  function tuneSdpForQuality(sdp) {
    if (!sdp) return sdp;
    try {
      let out = sdp;
      const opusMatch = out.match(/a=rtpmap:(\d+)\s+opus\/48000\/2/i);
      if (opusMatch) {
        const pt = opusMatch[1];
        const fmtpRegex = new RegExp(`a=fmtp:${pt}\\s+([^\\r\\n]+)`, 'i');
        if (fmtpRegex.test(out)) {
          out = out.replace(fmtpRegex, (_m, params) => {
            let p = params;
            if (!/useinbandfec=/i.test(p)) p += ';useinbandfec=1';
            if (!/usedtx=/i.test(p)) p += ';usedtx=0';
            if (!/maxaveragebitrate=/i.test(p)) p += ';maxaveragebitrate=128000';
            return `a=fmtp:${pt} ${p}`;
          });
        } else {
          out = out.replace(
            new RegExp(`(a=rtpmap:${pt}\\s+opus\\/48000\\/2\\r?\\n)`, 'i'),
            `$1a=fmtp:${pt} minptime=10;useinbandfec=1;usedtx=0;maxaveragebitrate=128000\r\n`
          );
        }
      }
      return out;
    } catch {
      return sdp;
    }
  }

  async function applySenderQuality(pc) {
    if (!pc || typeof pc.getSenders !== 'function') return;
    const preset = CALL_QUALITY_PRESETS[selectedQuality] || CALL_QUALITY_PRESETS.ultra;
    for (const sender of pc.getSenders()) {
      if (!sender.track) continue;
      try {
        const params = sender.getParameters();
        if (!params.encodings || params.encodings.length === 0) {
          params.encodings = [{}];
        }
        if (sender.track.kind === 'video') {
          params.degradationPreference = 'maintain-framerate';
          params.encodings[0].maxBitrate = preset.maxBitrate;
          params.encodings[0].maxFramerate = preset.frameRate;
          params.encodings[0].scaleResolutionDownBy = 1.0;
          params.encodings[0].networkPriority = 'high';
          params.encodings[0].priority = 'high';
        } else if (sender.track.kind === 'audio') {
          params.encodings[0].maxBitrate = 128000;
          params.encodings[0].networkPriority = 'high';
          params.encodings[0].priority = 'high';
        }
        await sender.setParameters(params);
      } catch {}
    }
  }

  function stopCallStatsMonitor() {
    if (callStatsInterval) {
      clearInterval(callStatsInterval);
      callStatsInterval = null;
    }
  }

  function startCallStatsMonitor() {
    stopCallStatsMonitor();
    callStatsInterval = setInterval(async () => {
      if (!peerConnection || callState !== 'connected') return;
      try {
        const stats = await peerConnection.getStats();
        let rttMs = null;
        let videoHeight = 0;
        let fps = 0;
        let packetsLost = 0;
        let packetsReceived = 0;

        stats.forEach((report) => {
          if (report.type === 'candidate-pair' && report.state === 'succeeded' && report.currentRoundTripTime != null) {
            rttMs = Math.round(report.currentRoundTripTime * 1000);
          }
          if (report.type === 'inbound-rtp' && report.kind === 'video') {
            if (report.frameHeight) videoHeight = report.frameHeight;
            if (report.framesPerSecond) fps = Math.round(report.framesPerSecond);
            packetsLost += report.packetsLost || 0;
            packetsReceived += report.packetsReceived || 0;
          }
          if (report.type === 'inbound-rtp' && report.kind === 'audio') {
            packetsLost += report.packetsLost || 0;
            packetsReceived += report.packetsReceived || 0;
          }
        });

        const totalPkts = packetsLost + packetsReceived;
        const lossPct = totalPkts > 0 ? (packetsLost / totalPkts) * 100 : 0;
        let tier = 'good';
        let tierLabel = 'Excellent';
        if ((rttMs !== null && rttMs > 280) || lossPct > 6) {
          tier = 'poor';
          tierLabel = 'Weak';
        } else if ((rttMs !== null && rttMs > 140) || lossPct > 2) {
          tier = 'fair';
          tierLabel = 'Fair';
        }

        const rttText = rttMs !== null ? `${rttMs}ms` : '';
        if (activeCallType === 'video') {
          const resText = videoHeight >= 1000 ? '1080p' : videoHeight >= 680 ? '720p' : videoHeight > 0 ? `${videoHeight}p` : 'HD';
          const fpsText = fps > 0 ? `${fps}fps` : '';
          videoQualityBadge.textContent = [resText, fpsText, rttText, tierLabel].filter(Boolean).join(' • ');
          videoQualityBadge.className = `call-quality-pill ${tier === 'poor' ? 'quality-poor' : tier === 'fair' ? 'quality-fair' : ''}`;
        } else {
          audioQualityBadge.classList.remove('hidden');
          audioQualityBadge.textContent = ['HD Audio', rttText, tierLabel].filter(Boolean).join(' • ');
          audioQualityBadge.className = `call-quality-badge ${tier === 'poor' ? 'quality-poor' : tier === 'fair' ? 'quality-fair' : ''}`;
        }
      } catch {}
    }, 2000);
  }

  async function triggerIceRestart() {
    if (!peerConnection || !socket || callState === 'idle') return;
    if (iceRestartAttempts >= 3) {
      cleanupCall();
      return;
    }
    iceRestartAttempts += 1;
    callStatusLabel.textContent = `Reconnecting (${iceRestartAttempts}/3)...`;
    videoCallStatus.textContent = `Reconnecting (${iceRestartAttempts}/3)...`;

    // Caller initiates ICE restart offer so both sides don't glare
    if (!isCaller) return;
    try {
      const offer = await peerConnection.createOffer({ iceRestart: true });
      const tunedOffer = { type: offer.type, sdp: tuneSdpForQuality(offer.sdp) };
      await peerConnection.setLocalDescription(tunedOffer);
      socket.emit('call_renegotiate', { offer: tunedOffer, iceRestart: true });
    } catch {}
  }

  function showActiveCallUI(statusText) {
    incomingCallModal.classList.add('hidden');
    activeCallOverlay.classList.remove('hidden');
    const isVideo = activeCallType === 'video';
    toggleCamBtn.classList.toggle('hidden', !isVideo);
    switchCamBtn.classList.toggle('hidden', !isVideo);
    callQualitySelect.classList.toggle('hidden', !isVideo);
    localVideo.classList.toggle('hidden', !isVideo);
    remoteVideo.classList.toggle('hidden', !isVideo);
    videoCallHud.classList.toggle('hidden', !isVideo);
    audioCallPlaceholder.classList.toggle('hidden', isVideo);
    audioQualityBadge.classList.add('hidden');
    videoQualityBadge.textContent = (CALL_QUALITY_PRESETS[selectedQuality] || CALL_QUALITY_PRESETS.ultra).label;
    videoQualityBadge.className = 'call-quality-pill';
    callStatusLabel.textContent = statusText;
    videoCallStatus.textContent = statusText;
    callTimerLabel.textContent = '00:00';
    videoCallTimer.textContent = '00:00';
    toggleMuteBtn.textContent = '🎤 Mute';
    toggleMuteBtn.classList.remove('active-off');
    toggleCamBtn.textContent = '📷 Camera';
    toggleCamBtn.classList.remove('active-off');
  }

  function setCallConnectedUI() {
    clearCallRingTimeout();
    clearIceRestartTimer();
    iceRestartAttempts = 0;
    const wasConnected = callState === 'connected';
    callState = 'connected';
    callStatusLabel.textContent = 'Connected';
    videoCallStatus.textContent = 'Connected';
    if (!wasConnected) {
      startCallTimer();
    }
    startCallStatsMonitor();
    applySenderQuality(peerConnection);
    applySettings();
  }

  async function flushPendingIceCandidates() {
    while (pendingIceCandidates.length > 0 && peerConnection) {
      const cand = pendingIceCandidates.shift();
      try {
        await peerConnection.addIceCandidate(new RTCIceCandidate(cand));
      } catch {}
    }
  }

  function attachRemoteStream(stream) {
    if (activeCallType === 'video') {
      remoteAudio.srcObject = null;
      if (remoteVideo.srcObject !== stream) {
        remoteVideo.srcObject = stream;
      }
      remoteVideo.muted = false;
      remoteVideo.play().catch(() => {});
    } else {
      remoteVideo.srcObject = null;
      if (remoteAudio.srcObject !== stream) {
        remoteAudio.srcObject = stream;
      }
      remoteAudio.muted = false;
      remoteAudio.play().catch(() => {});
    }
  }

  function createPeerConnection() {
    const pc = new RTCPeerConnection(ICE_CONFIG);
    remoteStream = new MediaStream();
    attachRemoteStream(remoteStream);

    pc.onicecandidate = (e) => {
      if (e.candidate && socket) {
        const cand = typeof e.candidate.toJSON === 'function' ? e.candidate.toJSON() : e.candidate;
        socket.emit('call_ice_candidate', { candidate: cand, targetUserId: activeCallPeerId });
      }
    };

    pc.ontrack = (e) => {
      if (e.track && !remoteStream.getTracks().some((t) => t.id === e.track.id)) {
        remoteStream.addTrack(e.track);
      }
      attachRemoteStream(remoteStream);
    };

    const handleStateUpdate = () => {
      const connState = pc.connectionState;
      const iceState = pc.iceConnectionState;

      if (connState === 'connected' || iceState === 'connected' || iceState === 'completed') {
        setCallConnectedUI();
      } else if (connState === 'disconnected' || iceState === 'disconnected') {
        callStatusLabel.textContent = 'Reconnecting...';
        videoCallStatus.textContent = 'Reconnecting...';
        if (!iceRestartTimer) {
          iceRestartTimer = setTimeout(() => {
            iceRestartTimer = null;
            if (
              peerConnection === pc &&
              (pc.connectionState === 'disconnected' || pc.iceConnectionState === 'disconnected')
            ) {
              triggerIceRestart();
            }
          }, 3000);
        }
      } else if (connState === 'failed' || iceState === 'failed') {
        clearIceRestartTimer();
        if (iceRestartAttempts < 3 && callState !== 'idle') {
          triggerIceRestart();
        } else if (callState !== 'idle') {
          cleanupCall();
        }
      } else if (connState === 'closed') {
        if (callState !== 'idle') {
          cleanupCall();
        }
      }
    };

    pc.onconnectionstatechange = handleStateUpdate;
    pc.oniceconnectionstatechange = handleStateUpdate;

    return pc;
  }

  function getAudioConstraints() {
    return {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      sampleRate: { ideal: 48000 },
      channelCount: { ideal: 1 },
    };
  }

  function getVideoConstraints(qualityKey = selectedQuality, facingMode = currentFacingMode) {
    const preset = CALL_QUALITY_PRESETS[qualityKey] || CALL_QUALITY_PRESETS.ultra;
    return {
      facingMode: { ideal: facingMode },
      width: { ideal: preset.width, min: 640 },
      height: { ideal: preset.height, min: 360 },
      frameRate: { ideal: preset.frameRate, min: 15 },
    };
  }

  function applyTrackHints(stream) {
    if (!stream) return;
    stream.getAudioTracks().forEach((t) => {
      try { t.contentHint = 'speech'; } catch {}
    });
    stream.getVideoTracks().forEach((t) => {
      try { t.contentHint = 'motion'; } catch {}
    });
  }

  async function getUserMediaStream(callType) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const host = window.location.hostname;
      throw new Error(
        `Browser blocked microphone/camera on HTTP. Open the HTTPS link on mobile: https://${host}:3443`
      );
    }
    const audioOpts = getAudioConstraints();
    if (callType === 'video') {
      // Progressive HD fallback: 1080p -> 720p -> basic video -> audio-only
      const videoAttempts = [
        getVideoConstraints(selectedQuality, currentFacingMode),
        getVideoConstraints('hd', currentFacingMode),
        { facingMode: currentFacingMode },
      ];
      for (const videoOpt of videoAttempts) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: audioOpts, video: videoOpt });
          applyTrackHints(stream);
          return stream;
        } catch {}
      }
      // Fallback to audio-only if camera is busy (e.g., testing on same PC) or unavailable
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: audioOpts, video: false });
        applyTrackHints(stream);
        return stream;
      } catch {
        return null;
      }
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: audioOpts, video: false });
      applyTrackHints(stream);
      return stream;
    } catch {
      try {
        return await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      } catch {
        return null;
      }
    }
  }

  async function startCall(callType) {
    if (!socket || callState !== 'idle') return;
    if (settings.chatLocked) {
      alert('Chat is currently locked by admin.');
      return;
    }
    if (!partner || !partner.isActive) {
      alert('User is currently unavailable.');
      return;
    }

    const cleanType = callType === 'video' ? 'video' : 'audio';
    const roomRecipientId = activeRoom === 'dm' ? activePeerId : null;

    // If partner is offline, record a Missed Call directly in chat
    if (!partner.online) {
      socket.emit('call_missed', { callType: cleanType, recipientId: roomRecipientId }, (ack) => {
        if (ack && ack.message && !messages.some((m) => m.id === ack.message.id)) {
          messages.push(ack.message);
          appendMessageNode(ack.message);
        }
      });
      return;
    }

    activeCallPeerId = partner.id;
    activeCallType = cleanType;
    isCaller = true;
    iceRestartAttempts = 0;
    callState = 'calling';
    pendingIceCandidates = [];
    isMuted = false;
    isCamOff = false;
    showActiveCallUI(activeCallType === 'video' ? 'Video calling...' : 'Calling...');
    applySettings();
    requestWakeLock();

    try {
      localStream = await getUserMediaStream(activeCallType);
      if (localStream && activeCallType === 'video' && localStream.getVideoTracks().length > 0) {
        localVideo.srcObject = localStream;
        localVideo.play().catch(() => {});
      } else {
        localVideo.classList.add('hidden');
      }

      peerConnection = createPeerConnection();
      if (localStream) {
        localStream.getTracks().forEach((track) => peerConnection.addTrack(track, localStream));
        if (activeCallType === 'video' && localStream.getVideoTracks().length === 0) {
          peerConnection.addTransceiver('video', { direction: 'recvonly' });
        }
      } else {
        peerConnection.addTransceiver('audio', { direction: 'recvonly' });
        if (activeCallType === 'video') {
          peerConnection.addTransceiver('video', { direction: 'recvonly' });
        }
      }

      await applySenderQuality(peerConnection);

      const offer = await peerConnection.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: activeCallType === 'video',
      });
      const tunedOffer = { type: offer.type, sdp: tuneSdpForQuality(offer.sdp) };
      await peerConnection.setLocalDescription(tunedOffer);

      socket.emit(
        'call_offer',
        { callType: activeCallType, offer: tunedOffer, targetUserId: activeCallPeerId, recipientId: roomRecipientId },
        (ack) => {
          if (ack && ack.missed) {
            cleanupCall();
            if (ack.message && !messages.some((m) => m.id === ack.message.id)) {
              messages.push(ack.message);
              appendMessageNode(ack.message);
            }
          } else if (ack && ack.error) {
            cleanupCall();
            alert(ack.error);
          }
        }
      );

      // Cancel if unanswered after 45 seconds and log missed call
      clearCallRingTimeout();
      callRingTimeout = setTimeout(() => {
        if (callState === 'calling') {
          socket.emit('call_missed', { callType: activeCallType, recipientId: roomRecipientId });
          endCall(true);
        }
      }, 45000);
    } catch (err) {
      cleanupCall();
      alert(err?.message || 'Could not start call.');
    }
  }

  async function acceptIncomingCall() {
    if (!socket || callState !== 'ringing' || !incomingOffer) return;
    stopRingtone();
    isCaller = false;
    iceRestartAttempts = 0;
    isMuted = false;
    isCamOff = false;
    showActiveCallUI('Connecting...');
    requestWakeLock();

    try {
      localStream = await getUserMediaStream(activeCallType);
      if (localStream && activeCallType === 'video' && localStream.getVideoTracks().length > 0) {
        localVideo.srcObject = localStream;
        localVideo.play().catch(() => {});
      } else {
        localVideo.classList.add('hidden');
      }

      peerConnection = createPeerConnection();
      if (localStream) {
        localStream.getTracks().forEach((track) => peerConnection.addTrack(track, localStream));
      }

      await peerConnection.setRemoteDescription(new RTCSessionDescription(incomingOffer));
      incomingOffer = null;
      await flushPendingIceCandidates();

      const answer = await peerConnection.createAnswer();
      const tunedAnswer = { type: answer.type, sdp: tuneSdpForQuality(answer.sdp) };
      await peerConnection.setLocalDescription(tunedAnswer);
      await applySenderQuality(peerConnection);
      socket.emit('call_answer', { answer: tunedAnswer, targetUserId: activeCallPeerId });

      if (
        peerConnection.connectionState === 'connected' ||
        peerConnection.iceConnectionState === 'connected' ||
        peerConnection.iceConnectionState === 'completed'
      ) {
        setCallConnectedUI();
      }
    } catch (err) {
      socket.emit('call_decline', { reason: 'Could not connect call', targetUserId: activeCallPeerId });
      cleanupCall();
      alert(err?.message || 'Could not connect call.');
    }
  }

  function declineIncomingCall() {
    if (socket && callState === 'ringing') {
      socket.emit('call_decline', { reason: 'Call declined', targetUserId: activeCallPeerId });
    }
    cleanupCall();
  }

  function cleanupCall() {
    stopRingtone();
    stopCallTimer();
    stopCallStatsMonitor();
    clearCallRingTimeout();
    clearIceRestartTimer();
    releaseWakeLock();
    if (peerConnection) {
      peerConnection.onicecandidate = null;
      peerConnection.ontrack = null;
      peerConnection.onconnectionstatechange = null;
      peerConnection.oniceconnectionstatechange = null;
      try {
        peerConnection.close();
      } catch {}
      peerConnection = null;
    }
    if (localStream) {
      localStream.getTracks().forEach((t) => t.stop());
      localStream = null;
    }
    if (remoteStream) {
      remoteStream.getTracks().forEach((t) => t.stop());
      remoteStream = null;
    }
    localVideo.srcObject = null;
    remoteVideo.srcObject = null;
    remoteAudio.srcObject = null;
    incomingOffer = null;
    activeCallPeerId = null;
    pendingIceCandidates = [];
    callState = 'idle';
    isCaller = false;
    iceRestartAttempts = 0;
    isMuted = false;
    isCamOff = false;
    incomingCallModal.classList.add('hidden');
    activeCallOverlay.classList.add('hidden');
    applySettings();
    if (window.AppUpdater) {
      window.AppUpdater.flushPendingIfIdle();
    }
  }

  function endCall(notifyPeer = true) {
    if (notifyPeer && socket && callState !== 'idle') {
      socket.emit('call_end', { reason: 'Call ended', targetUserId: activeCallPeerId });
    }
    cleanupCall();
  }

  audioCallBtn.addEventListener('click', () => startCall('audio'));
  videoCallBtn.addEventListener('click', () => startCall('video'));
  acceptCallBtn.addEventListener('click', acceptIncomingCall);
  declineCallBtn.addEventListener('click', declineIncomingCall);
  endCallBtn.addEventListener('click', () => endCall(true));

  toggleMuteBtn.addEventListener('click', () => {
    if (!localStream) return;
    isMuted = !isMuted;
    localStream.getAudioTracks().forEach((t) => (t.enabled = !isMuted));
    toggleMuteBtn.textContent = isMuted ? '🔇 Unmute' : '🎤 Mute';
    toggleMuteBtn.classList.toggle('active-off', isMuted);
  });

  toggleCamBtn.addEventListener('click', () => {
    if (!localStream) return;
    isCamOff = !isCamOff;
    localStream.getVideoTracks().forEach((t) => (t.enabled = !isCamOff));
    toggleCamBtn.textContent = isCamOff ? '🚫 Camera Off' : '📷 Camera';
    toggleCamBtn.classList.toggle('active-off', isCamOff);
  });

  switchCamBtn.addEventListener('click', async () => {
    if (!localStream || !peerConnection || activeCallType !== 'video') return;
    const nextFacing = currentFacingMode === 'user' ? 'environment' : 'user';
    try {
      const newVideoStream = await navigator.mediaDevices.getUserMedia({
        video: getVideoConstraints(selectedQuality, nextFacing),
        audio: false,
      });
      const newTrack = newVideoStream.getVideoTracks()[0];
      if (!newTrack) return;
      try { newTrack.contentHint = 'motion'; } catch {}
      newTrack.enabled = !isCamOff;

      const sender = peerConnection.getSenders().find((s) => s.track && s.track.kind === 'video');
      if (sender) {
        await sender.replaceTrack(newTrack);
      }
      localStream.getVideoTracks().forEach((t) => {
        t.stop();
        localStream.removeTrack(t);
      });
      localStream.addTrack(newTrack);
      localVideo.srcObject = localStream;
      localVideo.play().catch(() => {});
      currentFacingMode = nextFacing;
      await applySenderQuality(peerConnection);
    } catch {
      // Single camera device — ignore flip error
    }
  });

  callQualitySelect.addEventListener('change', async () => {
    selectedQuality = callQualitySelect.value || 'ultra';
    if (localStream && activeCallType === 'video') {
      const videoTrack = localStream.getVideoTracks()[0];
      if (videoTrack && typeof videoTrack.applyConstraints === 'function') {
        try {
          await videoTrack.applyConstraints(getVideoConstraints(selectedQuality, currentFacingMode));
        } catch {}
      }
    }
    if (peerConnection) {
      await applySenderQuality(peerConnection);
    }
  });

  // ==========================================
  // DISCREET NOTIFICATIONS (CLICK -> STUDY AREA)
  // ==========================================
  function areNotificationsAllowedByAdmin() {
    return !settings.permissions || settings.permissions.notifications !== false;
  }

  function requestNotificationPermissionIfAllowed() {
    if (!areNotificationsAllowedByAdmin()) return;
    if (typeof Notification === 'undefined') return;
    if (Notification.permission === 'default') {
      try {
        Notification.requestPermission().catch(() => {});
      } catch {}
    }
  }

  function openStudyFromNotification() {
    // Immediately switch to Study Area for security (hides private chat)
    if (currentUser) {
      chatView.classList.add('hidden');
      loginView.classList.add('hidden');
      if (window.DuoSecurity) {
        window.DuoSecurity.configure({ active: false });
      }
    }
    enterStudyMode();
  }

  async function showDiscreetNotification(kind = 'message') {
    if (!areNotificationsAllowedByAdmin()) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

    const title = settings.appTitle || 'Study';
    const isCall = kind === 'call';
    const options = {
      body: isCall ? 'Important study reminder — tap to open' : 'New study update available',
      icon: `/icon.svg?v=${encodeURIComponent(settings.appIconPreset || 'study')}`,
      badge: `/icon.svg?v=${encodeURIComponent(settings.appIconPreset || 'study')}`,
      tag: isCall ? 'study-call-alert' : 'study-msg-alert',
      renotify: true,
      requireInteraction: isCall,
      data: { openView: 'study' },
    };

    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(title, options);
          return;
        }
      }
    } catch {}

    try {
      const n = new Notification(title, options);
      n.onclick = () => {
        try { window.focus(); } catch {}
        openStudyFromNotification();
        n.close();
      };
    } catch {}
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data && event.data.type === 'OPEN_STUDY_FROM_NOTIFICATION') {
        openStudyFromNotification();
      }
    });
  }

  // ==========================================
  // AUTO-LOGOUT AFTER 6s IN BACKGROUND / RECENTS
  // ==========================================
  const BG_LOGOUT_MS = 6 * 1000;
  const BG_HIDDEN_AT_KEY = 'chat_bg_hidden_at_v1';
  let bgHiddenAt = 0;
  let bgLogoutTimer = null;

  function clearBackgroundLogoutTracking() {
    bgHiddenAt = 0;
    if (bgLogoutTimer) {
      clearTimeout(bgLogoutTimer);
      bgLogoutTimer = null;
    }
    try {
      localStorage.removeItem(BG_HIDDEN_AT_KEY);
    } catch {}
  }

  function getSavedHiddenAt() {
    if (bgHiddenAt > 0) return bgHiddenAt;
    try {
      const val = Number(localStorage.getItem(BG_HIDDEN_AT_KEY) || '0');
      return Number.isFinite(val) && val > 0 ? val : 0;
    } catch {
      return 0;
    }
  }

  async function triggerBackgroundAutoLogout() {
    clearBackgroundLogoutTracking();
    if (!currentUser) return;
    exitToLogin('', { keepBackgroundLocation: true });
    try {
      await fetch('/api/auth/study-default', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        keepalive: true,
      });
    } catch {}
  }

  function markAppBackgrounded() {
    if (!currentUser || callState !== 'idle') return;
    if (!bgHiddenAt) {
      bgHiddenAt = Date.now();
      try {
        localStorage.setItem(BG_HIDDEN_AT_KEY, String(bgHiddenAt));
      } catch {}
    }
    if (!bgLogoutTimer) {
      const elapsed = Date.now() - bgHiddenAt;
      const remaining = Math.max(0, BG_LOGOUT_MS - elapsed);
      bgLogoutTimer = setTimeout(() => {
        bgLogoutTimer = null;
        if (document.hidden && currentUser && callState === 'idle') {
          triggerBackgroundAutoLogout();
        }
      }, remaining);
    }
  }

  function handleAppForegrounded() {
    const savedAt = getSavedHiddenAt();
    if (!savedAt) return;
    const elapsed = Date.now() - savedAt;
    if (elapsed >= BG_LOGOUT_MS && currentUser && callState === 'idle') {
      triggerBackgroundAutoLogout();
    } else {
      clearBackgroundLogoutTracking();
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      markAppBackgrounded();
    } else {
      handleAppForegrounded();
    }
  });

  window.addEventListener('pagehide', markAppBackgrounded);
  window.addEventListener('pageshow', handleAppForegrounded);
  window.addEventListener('focus', handleAppForegrounded);

  // Bootstrap session
  (async function init() {
    try {
      const cfg = await fetch('/api/config', { cache: 'no-store' }).then((r) => r.json());
      if (cfg.appTitle) settings.appTitle = cfg.appTitle;
      if (cfg.appIconPreset) settings.appIconPreset = cfg.appIconPreset;
      if (cfg.permissions) settings.permissions = cfg.permissions;
      applySettings();
    } catch {}

    // Always open/refresh into logged-in Study Area by default (never auto-open private chat)
    clearBackgroundLogoutTracking();

    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'study') {
      try {
        window.history.replaceState({}, '', '/');
      } catch {}
    }

    let studyData = null;
    try {
      const res = await fetch('/api/auth/study-default', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (res.ok) {
        studyData = await res.json();
      }
    } catch {}

    // Default landing screen: logged-in Study Area (Gemini AI)
    enterStudyMode(studyData);
    if (isLocationAllowed() && !document.hidden) {
      resumeBoundDeviceLocation();
    }
  })();
})();
