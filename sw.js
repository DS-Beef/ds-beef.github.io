// Offline shell. Caches the app program files only (never records; records live in the database). A new version waits until the owner taps Update.
const CACHE = 'dsbeef-bc3c70d92b26';
const FILES = ['./', 'index.html', 'app.js', 'app.css', 'pdf-lib.min.js', 'pdf.min.mjs', 'pdf.worker.min.mjs', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('dsbeef-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', (e) => { const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return; e.respondWith(caches.match(r, { ignoreSearch: true }).then((hit) => hit || fetch(r))); });
