// CubLife offline cache (GDD section 15): the game keeps working if school Wi-Fi drops after it loads.
const CACHE = 'cublife-v3';
const FILES = ['./', 'index.html', 'config.js', 'styles.css', 'engine.js', 'store.js', 'ui.js',
  'content/careers.js', 'content/housing.js', 'content/lessons.js', 'content/events.js', 'content/quiz.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first, so updates show up; fall back to the cache when offline.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    // no-cache: always check the server for a newer file (the browser cache could hand back an old one).
    fetch(e.request, { cache: 'no-cache' }).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(e.request))
  );
});
