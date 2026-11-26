/*
 * Service worker del POS (pos-3, docs/plan-pos.md §3): deja el punto de venta abierto y usable sin internet.
 * - La pantalla /pos: primero la red y, si no hay, la copia guardada (la app es una sola página).
 * - Los archivos de /assets/ (con huella en el nombre, no cambian): primero la copia guardada.
 * - Nunca guarda /api/ ni nada de otro sitio: los datos del POS viven cifrados en IndexedDB, no aquí.
 * Al publicar una versión nueva cambia CACHE y la copia vieja se borra.
 */
const CACHE = 'ecognia-pos-v2';
// La copia se guarda sin cabecera Origin y los módulos la piden con ella: sin ignoreVary no coincidirían (Vary: Origin)
const BUSCAR = { ignoreVary: true };

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('ecognia-pos-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// La página manda lo que ya cargó (antes de que este worker la controlara) para guardarlo de una vez
self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.tipo !== 'precargar' || !Array.isArray(d.urls)) return;
  const propias = d.urls.filter((u) => { try { const x = new URL(u, self.location.origin); return x.origin === self.location.origin && (x.pathname.startsWith('/assets/') || x.pathname.startsWith('/marca/') || x.pathname === '/pos'); } catch { return false; } });
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(propias.map((u) => c.add(u).catch(() => undefined)))));
});

self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin || u.pathname.startsWith('/api/')) return;
  if (r.mode === 'navigate') {
    if (!u.pathname.startsWith('/pos')) return;
    e.respondWith(fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then((x) => x.put('/pos', c)); } return res; })
      .catch(() => caches.match('/pos', BUSCAR).then((m) => m || Response.error())));
    return;
  }
  if (u.pathname.startsWith('/assets/') || u.pathname.startsWith('/marca/')) {
    e.respondWith(caches.match(r, BUSCAR).then((m) => m || fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then((x) => x.put(r, c)); } return res; })));
  }
});
