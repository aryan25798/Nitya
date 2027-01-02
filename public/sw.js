const CACHE_VERSION = 'nityadham-v4';
const STATIC_ASSETS = ['/manifest.webmanifest', '/icons/diya.svg', '/offline'];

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

  // Strict privacy: NEVER cache Superadmin or ANY API endpoint in Cache Storage
  if (url.pathname.startsWith('/superadmin') || url.pathname.startsWith('/api/')) {
    return;
  }

  // Network-first navigation with zero-PII /offline sanctuary shell fallback
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(async () => {
        const cachedShell = await caches.match('/offline');
        return cachedShell || new Response('Offline — please reconnect.', { status: 503 });
      })
    );
    return;
  }

  // Cache static immutable assets
  if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.webmanifest'
  ) {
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
  }
});

// Web Push notification handler (tickle fetch from authenticated /api/push/subscribe)
self.addEventListener('push', (event) => {
  event.waitUntil(
    (async () => {
      let title = 'NityaDham Sadhana Reminder';
      let body = 'Take a peaceful moment for your daily prayer.';
      let href = '/nitya';
      try {
        const res = await fetch('/api/push/subscribe', { credentials: 'include' });
        if (res.ok) {
          const data = await res.json();
          const latest = Array.isArray(data.notifications) ? data.notifications[0] : null;
          if (latest) {
            title = latest.title || title;
            body = latest.body || body;
            href = latest.href || href;
          }
        }
      } catch {
        // Use serene default text when offline
      }
      await self.registration.showNotification(title, {
        body,
        icon: '/icons/diya.svg',
        badge: '/icons/diya.svg',
        data: { href },
      });
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetHref = (event.notification.data && event.notification.data.href) || '/nitya';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(targetHref);
          return client.focus();
        }
      }
      return self.clients.openWindow(targetHref);
    })
  );
});
