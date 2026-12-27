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
  event.waitUntil((async () => {
    let message = {};
    try {
      message = event.data?.json?.() || {};
    } catch {
      message = { body: event.data?.text?.() || 'A wicket has fallen in the live match.' };
    }
    const title = message.title || 'Wicket!';
    let error = null;
    try {
      await self.registration.showNotification(title, {
        body: message.body || 'A wicket has fallen in the live match.',
        icon: '/icon.svg',
        badge: '/icon.svg',
        tag: message.tag || `wicket-${Date.now()}`,
        renotify: message.kind !== 'test',
        silent: false,
        requireInteraction: true,
        vibrate: [180, 90, 180],
        data: { url: message.url || '/' },
      });
    } catch (reason) {
      error = reason?.message || String(reason);
      console.error('Could not display Krikbuzz push notification:', error);
    }
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const windowClient of windows) {
      windowClient.postMessage({ type: 'wicket-push-status', kind: message.kind || 'wicket', shown: !error, error });
    }
  })());
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
    const appWindow = windows.find((windowClient) => new URL(windowClient.url).origin === self.location.origin);
    return appWindow ? appWindow.focus() : self.clients.openWindow(url);
  }));
});
