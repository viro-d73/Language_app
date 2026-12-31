// Works offline. Online, the newest files are used, so updates need no extra step.
const CACHE = 'espanol-1';
const FILES = ['./', 'index.html', 'styles.css', 'lib.js', 'data.js', 'app.js', 'manifest.json', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('espanol-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const old = await cache.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) cache.put(e.request, r.clone()); return r; });
    if (!old) return net;
    net.catch(() => {});
    const slow = new Promise(res => setTimeout(() => res(old), 2500));
    return Promise.race([net.then(r => r.ok ? r : old).catch(() => old), slow]);
  })());
});
