// Guarda la app en la tablet para que funcione sin internet.
// Con conexión siempre busca la versión nueva; sin conexión usa la guardada.
const CACHE = 'levantamiento-v1';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './lib/jspdf.umd.min.js', './lib/jspdf.plugin.autotable.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const isLib = req.url.includes('/lib/') || req.url.endsWith('.png');
  if (isLib) {   // librerías e íconos: primero lo guardado
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); return res; })));
    return;
  }
  // la app: primero internet (para recibir mejoras), si no hay o tarda mucho, la guardada
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await Promise.race([fetch(req, {cache: 'no-cache'}), new Promise((_, rej) => setTimeout(() => rej(new Error('lento')), 4000))]);
      if (res && res.ok) { cache.put(req, res.clone()); return res; }
      return (await cache.match(req, {ignoreSearch: true})) || res;
    } catch (err) {
      return (await cache.match(req, {ignoreSearch: true})) || (await cache.match('./index.html')) || Response.error();
    }
  })());
});
