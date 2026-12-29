const CACHE = 'nb-dev';
const SCOPE = self.registration.scope;
const ASSETS = [
  './',
  './index.html',
  './app.js',
  './model.js',
  './alerts.js',
  './style.css',
  './data.js',
  './manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
].map((path) => new URL(path, SCOPE).href);
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith('nb-') && key !== CACHE).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== 'GET' ||
    url.origin !== location.origin ||
    !url.href.startsWith(SCOPE) ||
    url.pathname.startsWith('/.netlify/')
  )
    return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(() => caches.match(SCOPE)));
    return;
  }
  if (ASSETS.includes(url.href))
    event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request)));
});

self.addEventListener('push', (event) => {
  let data;
  try {
    data = event.data.json() || {};
  } catch {
    data = {};
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Na bieżąco', {
      body: data.body || 'Nowe wiadomości',
      icon: new URL('./icon-192.png', SCOPE).href,
      tag: 'nb-topics',
    }),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const url = SCOPE + '#obserwowane';
      const clients = await self.clients.matchAll({ type: 'window' });
      const client = clients.find((c) => c.url.startsWith(SCOPE));
      if (client) {
        await client.focus();
        client.postMessage('watch');
        return;
      }
      await self.clients.openWindow(url);
    })(),
  );
});
