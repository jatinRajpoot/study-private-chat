(() => {
  const STORAGE_KEY = 'app_color_theme_v2';
  const DEFAULT_THEME = 'dark';
  const THEMES = {
    dark: {
      label: 'Dark',
      metaColor: '#0b0f19',
    },
    'sky-blue': {
      label: 'Sky Blue',
      metaColor: '#0284c7',
    },
    'sky-green': {
      label: 'Sky Green',
      metaColor: '#059669',
    },
  };

  function getSavedTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && THEMES[saved]) return saved;
    } catch (_e) {}
    return DEFAULT_THEME;
  }

  function applyTheme(themeName, persist = true) {
    const next = THEMES[themeName] ? themeName : DEFAULT_THEME;
    document.documentElement.setAttribute('data-theme', next);

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', THEMES[next].metaColor);
    }

    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch (_e) {}
    }

    syncSwitchers(next);
  }

  function syncSwitchers(activeTheme) {
    const buttons = document.querySelectorAll('[data-theme-option]');
    buttons.forEach((btn) => {
      const isActive = btn.getAttribute('data-theme-option') === activeTheme;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  }

  function bindSwitchers() {
    const current = document.documentElement.getAttribute('data-theme') || getSavedTheme();
    syncSwitchers(current);

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-theme-option]');
      if (!btn) return;
      const chosen = btn.getAttribute('data-theme-option');
      if (chosen && THEMES[chosen]) {
        applyTheme(chosen, true);
      }
    });
  }

  // Apply immediately to avoid flash of wrong theme
  applyTheme(getSavedTheme(), false);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindSwitchers);
  } else {
    bindSwitchers();
  }

  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY && e.newValue && THEMES[e.newValue]) {
      applyTheme(e.newValue, false);
    }
  });

  window.AppTheme = {
    get: () => document.documentElement.getAttribute('data-theme') || DEFAULT_THEME,
    set: (name) => applyTheme(name, true),
    toggle: () => {
      const order = ['dark', 'sky-blue', 'sky-green'];
      const cur = document.documentElement.getAttribute('data-theme') || DEFAULT_THEME;
      const next = order[(order.indexOf(cur) + 1) % order.length];
      applyTheme(next, true);
    },
  };
})();
