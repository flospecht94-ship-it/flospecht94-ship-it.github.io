/* Treffervorschau: startet auch ohne Internet. Speichert nur die Seite selbst, keine Kamerabilder. */
const CACHE = 'treffervorschau-1';
const DATEIEN = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('treffervorschau-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), basis = new URL('./', self.location);
  if (e.request.method !== 'GET' || u.search || !DATEIEN.some(d => new URL(d, basis).href === u.href)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
