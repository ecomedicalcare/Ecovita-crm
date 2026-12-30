import type { MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { sinMovimiento } from '@/kit/formato';
import { yaVista } from './Aparicion';

/**
 * Fundido corto entre módulos (mov-8, T4; 30-dic-2026). Carlos quitó el 27-dic el fundido con View Transitions porque
 * frenaba el cambio (400–1000 ms: esperaba a que bajara la pantalla). Vuelve SOLO donde no puede frenar: al regresar a un
 * módulo ya abierto en la sesión (su pantalla y sus datos están en memoria), con 150 ms y sin moverse. La primera visita
 * sigue con la entrada escalonada de Aparicion.tsx.
 *
 * Para quitarlo: CRUCE = false (o borrar este archivo y sus dos usos en ItemMenu y BarraInferior).
 */
export const CRUCE = true;
/** Clase mientras dura el fundido: el CSS (estilos/tokens-linea.css) le da 150 ms y Aparicion no repite su fundido. */
export const CLASE_CRUCE = 'eco-cruce';

type ConTransicion = Document & { startViewTransition?: unknown };

/** ¿El cambio a `ruta` puede llevar el fundido? Solo si la pantalla ya se vio y el navegador lo admite. */
export function cruceListo(ruta: string) {
  if (!CRUCE || sinMovimiento() || !(document as ConTransicion).startViewTransition) return false;
  const destino = ruta.split(/[?#]/)[0] || '/';
  return destino !== location.pathname && yaVista(destino);
}

/** onClick para un enlace de módulo: con el fundido si se puede; si no, el enlace navega como siempre. */
export function useCruce() {
  const navegar = useNavigate();
  return (e: MouseEvent<HTMLAnchorElement>, ruta: string) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !cruceListo(ruta)) return;
    e.preventDefault();
    const raiz = document.documentElement;
    raiz.classList.add(CLASE_CRUCE);
    window.setTimeout(() => raiz.classList.remove(CLASE_CRUCE), 400);
    void navegar(ruta, { viewTransition: true });
  };
}
