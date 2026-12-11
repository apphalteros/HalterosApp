// Halteros · service worker: permite instalar la app y abrirla sin internet (muestra la última versión guardada).
const CACHE = 'halteros-v4';
const EXT = 'halteros-ext-v1';   // fotos de planis (Drive) y fuentes, para verlas sin internet
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable-512.png']).catch(() => {}))); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== EXT).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request;
  const u = new URL(r.url);
  if (r.method === 'GET' && /(^|\.)(drive\.google\.com|googleusercontent\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname) && !/script\.google/.test(u.hostname) && (r.destination === 'image' || r.destination === 'font' || r.destination === 'style')) {
    e.respondWith(fetch(r).then(res => { if (res && (res.ok || res.type === 'opaque')) { const cp = res.clone(); caches.open(EXT).then(c => c.put(r, cp)); } return res; })
      .catch(() => caches.open(EXT).then(c => c.match(r)).then(m => m || Response.error())));
    return;
  }
  if (r.method !== 'GET' || u.origin !== location.origin) return;   // el servidor (Apps Script) va directo
  e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); return res; }).catch(() => caches.match(r).then(m => m || caches.match('./'))));
});

// Notificaciones push (Firebase Cloud Messaging): llegan aunque la app esté cerrada.
self.addEventListener('push', e => {
  let j = {}; try { j = e.data ? e.data.json() : {}; } catch (x) { j = { data: { body: e.data && e.data.text() } }; }
  const d = j.data || j.notification || j;
  const title = d.title || 'Halteros', body = d.body || 'Tienes un aviso nuevo';
  e.waitUntil(self.registration.showNotification(title, { body: body, icon: './icon-192.png', badge: './icon-192.png', tag: 'halteros-' + Date.now(), data: { url: d.url || './' }, vibrate: [120, 60, 120] }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const w = ws.find(c => c.url.startsWith(self.registration.scope));
    if (w) { w.focus(); return w.postMessage && w.postMessage({ t: 'notifs' }); }
    return self.clients.openWindow(url);
  }));
});
