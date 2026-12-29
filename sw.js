// V меняй при каждом выпуске
const V = 'pet-3';
const FILES = ['./', 'index.html', 'style.css', 'data.js', 'app.js', 'music.js', 'gdata.js', 'guitar.js', 'knit3d.js', 'neck3d.js', 'cdata.js', 'crochet.js', 'hook3d.js', 'manifest.json', 'vendor/three.module.min.js', 'vendor/OrbitControls.js', 'icons/180.png', 'icons/192.png', 'icons/512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('pet-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
