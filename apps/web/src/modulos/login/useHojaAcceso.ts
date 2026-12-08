import { useEffect } from 'react';
import { restaurarTema } from '@/kit';
import { telonAbrir } from '@/lib/telon';

/**
 * Pantallas de acceso (login, recuperar, 2FA, elegir empresa): son de la plataforma, así que mientras se ven llevan la
 * paleta Ecognia y el fondo liso, sin la red detrás del formulario (docs/marca-ecognia.md §2 y §7b, L7 de id-4), con su
 * propio tema (localStorage «theme»; si no hay, el del sistema). Al salir se devuelve todo como estaba. Desde id-5 ya no
 * cargan hojas propias: son Tailwind con los tokens de estilos/tokens-acceso.css.
 */
/** Dónde está el logo en las pantallas de acceso (login y tarjetas): ahí llega y de ahí sale la E del telón. */
export const LOGO_ACCESO = '[data-logo-acceso]';

/** Tema de las pantallas de acceso (el script corto del <head> de login.php). */
export function temaAcceso(): 'dark' | 'light' {
  try {
    const t = localStorage.getItem('theme');
    if (t === 'dark' || t === 'light') return t;
  } catch {
    /* modo privado */
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function aplicarTemaAcceso(t: 'dark' | 'light') {
  if (t === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
}

export function useHojaAcceso(titulo: string) {
  useEffect(() => {
    const html = document.documentElement;
    const antes = { pal: html.getAttribute('data-pal'), cur: html.getAttribute('data-current') };
    html.setAttribute('data-pal', 'ecognia');
    html.setAttribute('data-current', 'off');
    aplicarTemaAcceso(temaAcceso());
    const tituloAntes = document.title;
    document.title = titulo;
    // Si venía el telón (al salir del sistema), lleva la E al logo de la pantalla y la descubre
    const cuadro = requestAnimationFrame(() => void telonAbrir(LOGO_ACCESO));
    return () => {
      cancelAnimationFrame(cuadro);
      const poner = (k: string, v: string | null) => (v === null ? html.removeAttribute(k) : html.setAttribute(k, v));
      poner('data-pal', antes.pal);
      poner('data-current', antes.cur);
      document.title = tituloAntes;
      restaurarTema();
    };
  }, [titulo]);
}
