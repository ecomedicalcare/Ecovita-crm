/**
 * El POS como app instalable (pos-3): cambia el manifest de la página al del POS (se instala abriendo /pos) y registra el
 * service worker que lo deja abrir sin internet. Antes de pasarle al worker lo ya cargado, se cargan las piezas que el POS
 * pide solo al usarlas. Hoy no queda ninguna: la ventana de confirmar es parte del kit (antes era SweetAlert, diferido).
 */
const piezasDiferidas = () => Promise.resolve();

export function prepararPwa() {
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]'), antes = link?.getAttribute('href') ?? null;
  link?.setAttribute('href', '/marca/pos.webmanifest');
  if ('serviceWorker' in navigator && window.isSecureContext && navigator.onLine) {
    void Promise.all([navigator.serviceWorker.register('/sw-pos.js').then(() => navigator.serviceWorker.ready), piezasDiferidas()]).then(([reg]) => {
      const urls = ['/pos', ...performance.getEntriesByType('resource').map((x) => x.name)];
      reg.active?.postMessage({ tipo: 'precargar', urls });
    }).catch(() => undefined); // sin service worker el POS funciona igual con internet
  }
  return () => { if (link && antes) link.setAttribute('href', antes); };
}
