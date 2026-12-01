/* Страница клиента (/my/): push чата + офлайн-копия страницы. Своя регистрация, чтобы уведомление говорило «от мастерской» и вело на эту страницу. */
const C = 'my-chat-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-store' }).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
self.addEventListener('push', e => e.waitUntil(self.registration.showNotification('Сообщение от мастерской', { body: 'Откройте чат, чтобы прочитать', tag: 'chat', renotify: true, icon: '../icon-180.png' })));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { const c = cs.find(x => x.url.startsWith(self.registration.scope)) || cs[0]; if (c) { c.postMessage({ chat: 1 }); return c.focus(); } return self.clients.openWindow(self.registration.scope + '?chat=1'); })); });
