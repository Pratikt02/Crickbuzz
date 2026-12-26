// Caches the app shell. Score data is saved by the app itself.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api')) return;
  event.respondWith(caches.open('shell').then(async (cache) => {
    try {
      const response = await fetch(event.request);
      if (response.ok) cache.put(event.request, response.clone());
      return response;
    } catch {
      return (await cache.match(event.request)) || (await cache.match('/')) || Response.error();
    }
  }));
});
self.addEventListener('push', (event) => {
  const message = event.data?.json?.() || {};
  const title = message.title || 'Wicket!';
  const options = {
    body: message.body || 'A wicket has fallen in the live match.',
    icon: '/icon.svg',
    tag: message.tag || `wicket-${Date.now()}`,
    renotify: true,
    vibrate: [180, 90, 180],
  };
  event.waitUntil(self.registration.showNotification(title, options));
});
