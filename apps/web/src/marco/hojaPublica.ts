import { useEffect } from 'react';
import { restaurarTema } from '@/kit';
import { telonAbrir } from '@/lib/telon';
import { aplicarColoresCorriente, montarCorriente } from '@/marco/corriente';
import { leerPreferencias } from '@/marco/prepintado';

/**
 * Pantallas públicas: las de acceso (login, recuperar, 2FA, elegir empresa) y, desde id-6, las validaciones por QR.
 * Las de acceso son de la plataforma, así que mientras se ven llevan la
 * paleta Ecognia y la red neuronal Ecognia de fondo (docs/marca-ecognia.md §2 y §7b; Carlos, 8-dic-2026), con su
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
    // Todo conectado (Carlos, 8-dic-2026): la red neuronal Ecognia de fondo, aunque el usuario haya elegido otra.
    // res-1 (plan-documentos-acceso §3, Carlos 18-dic-2026): también en la reserva, que antes iba sin red (res-5 V2).
    // No gasta de más: dibuja en un worker, con menos nodos en el celular, y se detiene con movimiento reducido,
    // con la pestaña oculta o con «Sin movimiento» (corriente-neuronal.ts).
    html.setAttribute('data-current', 'on');
    aplicarColoresCorriente(undefined);
    montarCorriente('neuronal');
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
      const pz = leerPreferencias().corriente_fx;
      aplicarColoresCorriente(pz);
      montarCorriente(pz?.estilo);
      document.title = tituloAntes;
      restaurarTema();
    };
  }, [titulo]);
}
