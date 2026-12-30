import { useSyncExternalStore } from 'react';
import { EVENTO_CAMBIO } from './encabezado/usePreferencias';

/**
 * Forma de navegar (map-1, docs/plan-modo-aplicaciones.md; Carlos 30-dic-2026): «lateral» = menú lateral de siempre;
 * «apps» = vista aplicaciones (en escritorio sin barra lateral; en el celular, la pestaña Apps). Vive en Personalizar
 * (preferencia `navegacion`) y en `data-nav` de <html>, que prepintado.ts pone antes de pintar: así no parpadea.
 */
export type Navegacion = 'lateral' | 'apps';

const leer = (): Navegacion => (document.documentElement.getAttribute('data-nav') === 'apps' ? 'apps' : 'lateral');
const suscribir = (fn: () => void) => {
  window.addEventListener('crm:preferencias', fn);
  return () => window.removeEventListener('crm:preferencias', fn);
};

export function useNavegacion(): Navegacion {
  return useSyncExternalStore(suscribir, leer, () => 'lateral');
}

/** Cambia la forma de navegar y la guarda en el usuario, igual que si se eligiera en Personalizar. */
export function ponerNavegacion(v: Navegacion) {
  window.dispatchEvent(new CustomEvent(EVENTO_CAMBIO, { detail: { k: 'navegacion', v } }));
}
