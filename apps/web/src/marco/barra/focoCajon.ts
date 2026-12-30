/**
 * Foco del cajón del menú en el celular (NAV-003, map-final 30-dic-2026): al abrirlo, el foco entra al módulo abierto
 * (o al primer enlace); mientras está abierto, Tab da vueltas dentro; al cerrarlo, vuelve a quien lo abrió.
 * Se carga con import() al abrir el cajón: la carga inicial está en su tope de 300 KB.
 */
const ENFOCABLES = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function atraparFoco(el: HTMLElement): () => void {
  const antes = document.activeElement as HTMLElement | null;
  const visibles = () => [...el.querySelectorAll<HTMLElement>(ENFOCABLES)].filter((x) => x.offsetParent !== null);
  (el.querySelector<HTMLElement>('[aria-current="page"]') ?? visibles()[0])?.focus({ preventScroll: true });
  const tab = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const xs = visibles();
    if (!xs.length) return;
    const primero = xs[0]!, ultimo = xs[xs.length - 1]!, dentro = el.contains(document.activeElement);
    if (e.shiftKey && (document.activeElement === primero || !dentro)) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && (document.activeElement === ultimo || !dentro)) {
      e.preventDefault();
      primero.focus();
    }
  };
  document.addEventListener('keydown', tab);
  return () => {
    document.removeEventListener('keydown', tab);
    if (antes?.isConnected) antes.focus({ preventScroll: true });
  };
}
