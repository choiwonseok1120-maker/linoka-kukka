// プッシュ通知を受け取って表示する（Service Worker）。public/sw.js に書き出す
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let msg = {};
  try { msg = e.data.json(); } catch { msg = { data: { title: e.data?.text() || '' } }; }
  const d = msg.data || msg.notification || {};
  e.waitUntil(self.registration.showNotification(d.title || 'QR', {
    body: d.body || '',
    icon: d.image || '/img/icon-192.png',
    badge: '/img/icon-192.png',
    tag: d.tag || undefined,
    data: { link: d.link || '/' },
    vibrate: [200, 100, 200],
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const link = e.notification.data?.link || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.endsWith(link) && 'focus' in c) return c.focus();
    return self.clients.openWindow(link);
  }));
});
