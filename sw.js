const cacheName = 'mod-report-pwa-7';
const files = ['./', './index.html', './version.js', './reports.js', './install-hint.js', './manifest.webmanifest', './mod-logo.png', './icon-512.png', './tru-logo.png', './jszip.min.js', './template-data.js'];
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  await cache.addAll(files.map(path => new Request(path, {cache: 'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('mod-report-pwa-') && key !== cacheName) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const saved = await cache.match(event.request.mode === 'navigate' ? './index.html' : event.request);
    return saved || fetch(event.request);
  })());
});
