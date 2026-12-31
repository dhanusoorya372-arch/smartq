self.addEventListener('push', (event) => {
  let data = {
    title: 'SmartQ Queue Alert',
    body: 'Your token queue has been updated.',
    url: '/live-queue',
    tag: 'smartq-alert',
    stage: 'one_away',
  };

  if (event.data) {
    try {
      data = { ...data, ...event.data.json() };
    } catch {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: '/icon.svg',
    badge: '/icon.svg',
    tag: data.tag || 'smartq-alert',
    renotify: true,
    requireInteraction: data.stage === 'your_turn',
    vibrate: data.stage === 'your_turn' ? [250, 100, 250, 100, 250] : [200, 100, 200],
    data: { url: data.url || '/live-queue' },
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/live-queue';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(targetUrl).catch(() => {});
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
