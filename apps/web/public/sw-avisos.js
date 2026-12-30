/*
 * Service worker de los avisos al celular (av-2, docs/plan-avisos-tiempo-real.md). Solo muestra las notificaciones y,
 * al tocarlas, abre Ecognia en la pantalla del aviso. No guarda nada ni atiende peticiones (su alcance es /en-vivo para
 * no pisar el del POS). El texto llega cifrado por Web Push y no queda en ningún lado.
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { titulo: 'Ecognia', cuerpo: e.data ? e.data.text() : '' }; }
  const url = typeof d.url === 'string' && d.url.startsWith('/') && !d.url.startsWith('//') && !d.url.startsWith('/\\') ? d.url : '/en-vivo';
  e.waitUntil(self.registration.showNotification(d.titulo || 'Ecognia', {
    body: d.cuerpo || '', icon: '/marca/icono-192.png', badge: '/marca/icono-192.png', data: { url },
    tag: d.etiqueta || undefined, renotify: !!d.etiqueta, lang: 'es-DO',
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/en-vivo', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    const w = ws.find((x) => x.url.startsWith(self.location.origin));
    if (w) return w.focus().then(() => ('navigate' in w ? w.navigate(url) : undefined)).catch(() => self.clients.openWindow(url));
    return self.clients.openWindow(url);
  }));
});
