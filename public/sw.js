const CACHE_VERSION = 'nityadham-v2';
const STATIC_ASSETS = ['/', '/library', '/nitya', '/japamala', '/panchang', '/festivals', '/puja', '/cards', '/manifest.webmanifest', '/icons/diya.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // NEVER cache Superadmin portal, private/stateful APIs, auth, AI, MCP, or sync endpoints
  if (
    url.pathname.startsWith('/superadmin') ||
    url.pathname.startsWith('/api/admin') ||
    url.pathname.startsWith('/api/auth') ||
    url.pathname.startsWith('/api/ai') ||
    url.pathname.startsWith('/api/mcp') ||
    url.pathname.startsWith('/api/sync') ||
    url.pathname.startsWith('/api/nitya') ||
    url.pathname.startsWith('/api/japamala') ||
    url.pathname.startsWith('/api/reminders') ||
    (url.pathname.startsWith('/api/') &&
      !url.pathname.startsWith('/api/scriptures') &&
      !url.pathname.startsWith('/api/pujas') &&
      !url.pathname.startsWith('/api/festivals'))
  ) {
    return;
  }

  // Network-first with cache fallback for pages and public scripture APIs
  if (url.pathname.startsWith('/api/scriptures') || url.pathname.startsWith('/api/pujas') || url.pathname.startsWith('/api/festivals') || req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('/')))
    );
    return;
  }

  // Stale-while-revalidate for static assets
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
