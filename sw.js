// Service worker de Producción (SPEC-019).
// Hace la app instalable y que abra rápido. NO la vuelve funcional sin
// conexión: el reporte se guarda en el equipo mientras no hay red (SPEC-006),
// pero enviarlo necesita alcanzar Firebase.

// Se sube la versión en cada cambio: al activarse, el service worker borra
// las copias guardadas con otro nombre y nadie se queda con la vieja. Debe
// coincidir con la versión de CHANGELOG.md y con VERSION en index.html.
const CACHE = 'produccion-v1.24.10';
const ESENCIALES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ESENCIALES)).catch(() => {}));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('produccion-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Red primero: así las correcciones llegan a todos en cuanto se publican.
// Solo los archivos de esta app; Firebase y las librerías pasan de largo.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(new URL('./', self.registration.scope).pathname)) return;
  e.respondWith(
    fetch(req).then(res => {
      const copia = res.clone();
      caches.open(CACHE).then(c => c.put(req, copia)).catch(() => {});
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
  );
});
