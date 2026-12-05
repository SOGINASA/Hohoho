/* Пуш-уведомления Hohoho. Страницы не кэширует — только показывает уведомления. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'Hohoho';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      icon: '/icon-192.png',
      badge: '/favicon-48.png',
      tag: data.tag || undefined,
      renotify: Boolean(data.tag),
      lang: 'ru',
      data: { url: data.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const same = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (same) {
        return same
          .focus()
          .then((client) => (client && 'navigate' in client ? client.navigate(target) : client));
      }
      return self.clients.openWindow(target);
    }),
  );
});

// Браузер сменил подписку — сообщаем серверу при следующем открытии сайта (resync на странице)
self.addEventListener('pushsubscriptionchange', () => {});
