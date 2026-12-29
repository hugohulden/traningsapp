/* Notiser från familjen. Laddas in i appens service worker (se vite.config.ts). Samma fil i alla familjens appar. */
self.addEventListener('push', (event) => {
  let d = {};
  try {
    d = event.data ? event.data.json() : {};
  } catch (e) {
    d = {};
  }
  event.waitUntil(
    self.registration.showNotification(d.title || 'Familjen', { body: d.body || 'Något nytt har hänt', tag: d.tag, icon: 'icon-192.png', badge: 'icon-192.png', data: { tab: 'familj' } }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const c = list.find((x) => x.url.startsWith(self.registration.scope));
      if (c) {
        c.postMessage({ open: 'familj' });
        return c.focus();
      }
      return self.clients.openWindow(self.registration.scope + '?flik=familj');
    }),
  );
});
