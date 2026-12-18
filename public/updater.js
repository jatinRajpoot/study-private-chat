(() => {
  const CHECK_INTERVAL_MS = 60 * 1000;
  let loadedVersion = null;
  let pendingVersion = null;
  let reloading = false;
  let swRegistration = null;
  let deferredInstallPrompt = null;

  function isCallBusy() {
    const activeCall = document.getElementById('activeCallOverlay');
    const incomingCall = document.getElementById('incomingCallModal');
    const inActive = activeCall && !activeCall.classList.contains('hidden');
    const inIncoming = incomingCall && !incomingCall.classList.contains('hidden');
    return Boolean(inActive || inIncoming);
  }

  function showUpdateToast(text) {
    let toast = document.getElementById('otaUpdateToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'otaUpdateToast';
      toast.className = 'ota-update-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = text;
    toast.classList.remove('hidden');
  }

  async function applyUpdateNow(nextVersion) {
    if (reloading) return;
    if (isCallBusy()) {
      pendingVersion = nextVersion;
      return;
    }
    reloading = true;
    pendingVersion = null;
    showUpdateToast('✨ New update available — updating app...');

    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if (swRegistration) {
        await swRegistration.update().catch(() => {});
      }
    } catch {}

    setTimeout(() => {
      window.location.reload();
    }, 900);
  }

  function handleVersion(version) {
    if (!version) return;
    if (!loadedVersion) {
      loadedVersion = version;
      return;
    }
    if (version !== loadedVersion) {
      applyUpdateNow(version);
    }
  }

  async function checkVersion() {
    if (reloading) return;
    try {
      const res = await fetch(`/api/version?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      handleVersion(data.version);
    } catch {
      // ignore offline errors
    }
  }

  // Register Service Worker for PWA / WebView / TWA auto-updates
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          swRegistration = reg;
          reg.update().catch(() => {});
        })
        .catch(() => {});
    });
  }

  // Check on startup, periodically, and whenever the app returns to foreground
  checkVersion();
  setInterval(checkVersion, CHECK_INTERVAL_MS);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      if (pendingVersion && !isCallBusy()) {
        applyUpdateNow(pendingVersion);
      } else {
        checkVersion();
      }
    }
  });
  window.addEventListener('online', checkVersion);

  // Capture beforeinstallprompt silently (install button is hidden)
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (installBtn) installBtn.classList.add('hidden');
  });

  window.AppUpdater = {
    checkNow: checkVersion,
    notifyNewVersion(version) {
      handleVersion(version);
    },
    flushPendingIfIdle() {
      if (pendingVersion && !isCallBusy()) {
        applyUpdateNow(pendingVersion);
      }
    },
  };
})();
