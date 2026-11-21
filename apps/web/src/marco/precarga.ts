import { MODULOS } from '@/modulos/registro';

/** Precarga de datos del módulo al que lleva una ruta (si lo declara). La pantalla ya está descargada (precargarModulos). */
function precargarDatos(pathname: string) {
  const limpia = pathname.replace(/\/+$/, '') || '/';
  MODULOS.find((m) => m.ruta === limpia)?.datos?.();
}

/**
 * Precarga inteligente: al pasar el cursor, enfocar con el teclado o tocar cualquier enlace interno (menú lateral, menú
 * de la cuenta, pie, migas…) se piden por adelantado los datos de esa pantalla. Al hacer clic ya están en memoria y el
 * módulo aparece completo. Un solo escucha para toda la app; cada módulo declara qué precargar en registro.ts.
 */
export function escucharPrecarga() {
  const al = (e: Event) => {
    const a = (e.target as Element | null)?.closest?.('a[href]');
    if (!(a instanceof HTMLAnchorElement) || a.origin !== location.origin || a.target === '_blank') return;
    if (a.pathname === location.pathname) return;
    precargarDatos(a.pathname);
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
