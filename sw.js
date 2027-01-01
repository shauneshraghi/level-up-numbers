// Service worker: network first, so an update shows at the next start; the cached copy when offline.
const CACHE = 'lun-runtime';
const FILES = ['./', 'style.css', 'vendor/three.min.js', 'question-bank.js', 'voice.js', 'homework.js', 'app.js', 'music.js', 'worlds.js', 'slide.js', 'game.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'reload' })).catch(() => {}))); // a missing file must not stop the install
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.status === 200 && res.type === 'basic') { const copy = res.clone(); e.waitUntil(c.put(req, copy).catch(() => {})); }
      return res;
    } catch (err) {
      return await c.match(req) || await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' && await c.match('./')) || Response.error();
    }
  })());
});
