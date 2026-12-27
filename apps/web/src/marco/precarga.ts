import { traerPantalla } from '@/modulos/cargarPantalla';
import { moduloDe } from './arranque';

/** Precarga la pantalla del módulo al que lleva una ruta (si aún no bajó en la cola) y los datos que declara. */
export function precargarRuta(pathname: string) {
  const m = moduloDe(pathname.replace(/\/+$/, '') || '/');
  if (!m) return;
  traerPantalla(m.Pagina);
  m.datos?.();
}

/**
 * Precarga inteligente: al pasar el cursor, enfocar con el teclado o tocar cualquier enlace interno (menú lateral, menú
 * de la cuenta, pie, migas…) se piden por adelantado los datos de esa pantalla. Al hacer clic ya están en memoria y el
 * módulo aparece completo. Si su pantalla todavía no estaba en la cola de cargarPantalla.ts, también se descarga. Un solo escucha para toda la app; cada módulo declara qué precargar en registro.ts.
 */
export function escucharPrecarga() {
  const al = (e: Event) => {
    const a = (e.target as Element | null)?.closest?.('a[href]');
    if (!(a instanceof HTMLAnchorElement) || a.origin !== location.origin || a.target === '_blank') return;
    if (a.pathname === location.pathname) return;
    precargarRuta(a.pathname);
  };
  document.addEventListener('mouseover', al, { passive: true });
  document.addEventListener('focusin', al);
  document.addEventListener('touchstart', al, { passive: true });
  return () => {
    document.removeEventListener('mouseover', al);
    document.removeEventListener('focusin', al);
    document.removeEventListener('touchstart', al);
  };
}
