// BigBroker 2 - Modern Service Worker (Network-First HTML & Instant Cache Purge)
const CACHE_NAME = 'bigbroker2-pwa-v6';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // Exclude API, videos, Firebase, and navigation requests (HTML & MP4 must never be cached statically)
  if (
    url.pathname.startsWith('/api') ||
    url.pathname.startsWith('/videos/') ||
    url.pathname.endsWith('.mp4') ||
    url.pathname === '/' ||
    url.pathname === '/index.html' ||
    event.request.mode === 'navigate' ||
    url.hostname.includes('firebase') ||
    url.hostname.includes('googleapis')
  ) {
    return;
  }

  // Assets (images, fonts, css, js) - network first, fallback to cache
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const ct = networkResponse.headers.get('content-type') || '';
          // Si una petición de JS o CSS devuelve text/html, es un 404 del SPA: NUNCA guardarlo en caché
          if ((url.pathname.endsWith('.js') || url.pathname.endsWith('.css')) && ct.includes('text/html')) {
            return caches.match(event.request);
          }
          const resClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, resClone));
        }
        return networkResponse;
      })
      .catch(() => caches.match(event.request))
  );
});
