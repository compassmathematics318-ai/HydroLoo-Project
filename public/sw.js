// Cache only connection help, never application records or offline mutations.
const CACHE = 'hydroloo-offline-v6';
const OFFLINE_KEY = '/offline-help';
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const response = await fetch('/offline.html', { cache: 'reload' });
      if (!response.ok) throw new Error('Offline help could not be downloaded');
      // Pages redirects .html URLs. Store a fresh response so offline navigation
      // never receives a redirected response with an incompatible redirect mode.
      const html = await response.text();
      const cache = await caches.open(CACHE);
      await cache.put(
        OFFLINE_KEY,
        new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
      );
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('hydroloo-') && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (event) => {
  if (
    event.request.mode === 'navigate' &&
    new URL(event.request.url).origin === self.location.origin
  ) {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' }).catch(async () => {
        const help = await caches.match(OFFLINE_KEY);
        return (
          help ||
          new Response('Hydroloo is offline. Reconnect to load and save shared records.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          })
        );
      }),
    );
  }
});
