// Service worker: tiene in cache i file dell'app per usarla offline. Non tocca mai i dati.
// VERSIONE e FILE vengono riempiti alla build (vedi vite.config.ts).
const VERSIONE = '__VERSIONE__';
const FILE = ['__FILE__'];

self.addEventListener('install', (e) => {
  // cache: 'reload' scavalca la cache HTTP, così non si mescolano file di due versioni.
  e.waitUntil(caches.open(VERSIONE)
    .then((c) => c.addAll(FILE.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((chiavi) => Promise.all(chiavi.filter((k) => k !== VERSIONE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  if (r.mode === 'navigate') {
    e.respondWith(caches.match('./', { ignoreSearch: true }).then((c) => c || fetch(r)));
    return;
  }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then((c) => c || fetch(r)));
});
