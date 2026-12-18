(() => {
  // Block browser screen-sharing / tab capture APIs (getDisplayMedia)
  try {
    if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) {
      navigator.mediaDevices.getDisplayMedia = function () {
        reportAlert('SCREEN_SHARE_BLOCKED', 'Blocked getDisplayMedia screen capture attempt');
        return Promise.reject(new DOMException('Screen sharing is blocked by app security.', 'NotAllowedError'));
      };
    }
  } catch {}

  let shieldEnabled = true;
  let chatActive = false;
  let currentLabel = '';
  let lastAlertAt = {};

  const shieldOverlay = document.getElementById('privacyShieldOverlay');
  const shieldMessage = document.getElementById('privacyShieldMessage');
  const watermarkLayer = document.getElementById('watermarkLayer');

  function reportAlert(type, details) {
    if (!chatActive) return;
    const now = Date.now();
    if (lastAlertAt[type] && now - lastAlertAt[type] < 8000) return;
    lastAlertAt[type] = now;
    fetch('/api/security/alert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, details }),
    }).catch(() => {});
  }

  function showShield(reason) {
    if (!shieldEnabled || !chatActive || !shieldOverlay) return;
    if (shieldMessage && reason) shieldMessage.textContent = reason;
    shieldOverlay.classList.remove('hidden');
  }

  function hideShield() {
    if (!shieldOverlay) return;
    shieldOverlay.classList.add('hidden');
  }

  function renderWatermark() {
    if (!watermarkLayer) return;
    if (!shieldEnabled || !chatActive || !currentLabel) {
      watermarkLayer.innerHTML = '';
      watermarkLayer.classList.add('hidden');
      return;
    }
    watermarkLayer.classList.remove('hidden');
    const stamp = `${currentLabel} • PRIVATE`;
    watermarkLayer.innerHTML = Array.from({ length: 12 })
      .map(() => `<span>${stamp.replace(/</g, '&lt;')}</span>`)
      .join('');
  }

  // Blur/hide screen whenever tab loses focus, minimizes, or switches
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      showShield('Chat hidden while tab is inactive');
    } else {
      hideShield();
    }
  });

  window.addEventListener('blur', () => {
    showShield('Chat hidden — click back inside the window to resume');
  });

  window.addEventListener('focus', () => {
    if (!document.hidden) hideShield();
  });

  if (shieldOverlay) {
    shieldOverlay.addEventListener('click', () => {
      if (!document.hidden) hideShield();
    });
  }

  // Block right-click, copy, cut, drag, print, DevTools, and screenshot shortcuts
  document.addEventListener('contextmenu', (e) => {
    if (shieldEnabled && chatActive) {
      e.preventDefault();
    }
  });

  document.addEventListener('copy', (e) => {
    if (shieldEnabled && chatActive && e.target?.tagName !== 'INPUT') {
      e.preventDefault();
      reportAlert('COPY_BLOCKED', 'Blocked message copy attempt');
    }
  });

  document.addEventListener('dragstart', (e) => {
    if (shieldEnabled && chatActive) e.preventDefault();
  });

  document.addEventListener('keydown', (e) => {
    if (!shieldEnabled || !chatActive) return;

    const key = (e.key || '').toLowerCase();
    const ctrlOrMeta = e.ctrlKey || e.metaKey;

    // PrintScreen
    if (e.key === 'PrintScreen') {
      e.preventDefault();
      showShield('Screenshot attempt detected and blocked');
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText('').catch(() => {});
      }
      reportAlert('SCREENSHOT_KEY', 'PrintScreen key pressed');
      setTimeout(() => {
        if (!document.hidden && document.hasFocus()) hideShield();
      }, 2500);
      return;
    }

    // Block Print (Ctrl+P), Save (Ctrl+S), View Source (Ctrl+U), DevTools (F12, Ctrl+Shift+I/J/C)
    if (
      e.key === 'F12' ||
      (ctrlOrMeta && ['p', 's', 'u'].includes(key)) ||
      (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c', 's'].includes(key))
    ) {
      e.preventDefault();
      reportAlert('SHORTCUT_BLOCKED', `Blocked restricted shortcut (${e.key})`);
      if (e.key === 'F12' || (e.shiftKey && ['i', 'j', 'c'].includes(key))) {
        showShield('Developer tools are restricted in private chat');
      }
    }
  });

  document.addEventListener('keyup', (e) => {
    if (!shieldEnabled || !chatActive) return;
    if (e.key === 'PrintScreen') {
      showShield('Screenshot attempt detected and logged');
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText('').catch(() => {});
      }
      reportAlert('SCREENSHOT_KEY', 'PrintScreen key detected');
      setTimeout(() => {
        if (!document.hidden && document.hasFocus()) hideShield();
      }, 2500);
    }
  });

  // Detect docked DevTools via window outer/inner size delta (desktop only; skip mobile keyboards/WebViews)
  const isMobileDevice =
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  setInterval(() => {
    if (isMobileDevice || !shieldEnabled || !chatActive) return;
    const widthDiff = window.outerWidth - window.innerWidth;
    const heightDiff = window.outerHeight - window.innerHeight;
    if (widthDiff > 180 || heightDiff > 180) {
      showShield('Inspect / DevTools detected — close DevTools to continue');
      reportAlert('DEVTOOLS_DETECTED', 'Possible browser DevTools open');
    }
  }, 2000);

  // Public hook for chat.js
  window.DuoSecurity = {
    configure({ enabled, active, label }) {
      if (enabled !== undefined) shieldEnabled = Boolean(enabled);
      if (active !== undefined) chatActive = Boolean(active);
      if (label !== undefined) currentLabel = String(label || '');
      document.body.classList.toggle('shield-active', shieldEnabled && chatActive);
      if (!shieldEnabled || !chatActive) hideShield();
      renderWatermark();
    },
  };
})();
