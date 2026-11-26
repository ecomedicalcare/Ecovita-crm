/**
 * El POS como app instalable (pos-3): cambia el manifest de la página al del POS (se instala abriendo /pos) y registra el
 * service worker que lo deja abrir sin internet. Lo que ya se cargó se le pasa al worker para guardarlo de una vez.
 */
export function prepararPwa() {
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]'), antes = link?.getAttribute('href') ?? null;
  link?.setAttribute('href', '/marca/pos.webmanifest');
  if ('serviceWorker' in navigator && window.isSecureContext) {
    void navigator.serviceWorker.register('/sw-pos.js').then(() => navigator.serviceWorker.ready).then((reg) => {
      const urls = ['/pos', ...performance.getEntriesByType('resource').map((x) => x.name)];
      reg.active?.postMessage({ tipo: 'precargar', urls });
    }).catch(() => undefined); // sin service worker el POS funciona igual con internet
  }
  return () => { if (link && antes) link.setAttribute('href', antes); };
}
