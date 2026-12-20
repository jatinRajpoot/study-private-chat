// Network-First Auto-Updating Service Worker
// Ensures installed PWA / WebView / TWA apps always load the latest version from the server
// without ever needing a new APK file.

const CACHE_NAME = 'duo-app-live-v2';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API, Socket.IO, or private uploads
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/socket.io/') || url.pathname.startsWith('/uploads/')) {
    return;
  }

  // Network-first: always fetch latest files from server; fallback to cache only if offline
  event.respondWith(
    fetch(req, { cache: 'no-store' })
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Clicking any notification always opens the Study Area directly for security
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = '/?view=study';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin)) {
            client.postMessage({ type: 'OPEN_STUDY_FROM_NOTIFICATION' });
            return client.focus();
          }
        }
        return self.clients.openWindow(targetUrl);
      })
  );
});
