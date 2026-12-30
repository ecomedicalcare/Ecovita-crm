import { useEffect, useState } from 'react';
import { EVENTO_TELON_ABRE, telonAbriendo, telonActivo } from '@/lib/telon';

/** Lo que dura la entrada más larga (el 9.º bloque a 8 × 100 ms + sus gráficas): después se quita data-entrada. */
const FIN = 8 * 100 + 1000;
/**
 * El círculo del telón dura 440 ms y descubre primero la esquina del logo: el panel empieza a armarse a los 280 ms,
 * cuando el círculo ya destapó casi todo, para que la entrada se vea y empalme con el final del círculo.
 */
const TRAS_CIRCULO = 280;

/**
 * Director de la entrada del Dashboard (prueba del 30-dic-2026): con los datos listos y el telón empezando a abrirse, el panel
 * se arma en orden de lectura (estilos en tokens-dashboard.css, utilidad entrada-dash). Solo la primera vez que se abre
 * en la pestaña; al volver o al cambiar de período, el panel se ve enseguida.
 */
let yaEntro = false;
const quieto = () => typeof matchMedia === 'function' && (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off');
export function useEntrada(listo: boolean) {
  const [fase, setFase] = useState<'espera' | 'va' | undefined>(yaEntro || quieto() ? undefined : 'espera');
  useEffect(() => {
    if (!listo || yaEntro) return;
    if (quieto()) { yaEntro = true; setFase(undefined); return; }
    let fin = 0, cuadro = 0;
    const arrancar = () => {
      yaEntro = true;
      // Un cuadro después, para que el navegador pinte la espera y la animación arranque desde cero
      cuadro = requestAnimationFrame(() => { setFase('va'); fin = window.setTimeout(() => setFase(undefined), FIN); });
    };
    // Arranca cuando el telón EMPIEZA a abrirse: el panel se arma mientras el círculo crece (un solo movimiento)
    let empalme = 0;
    const alAbrir = () => { empalme = window.setTimeout(arrancar, TRAS_CIRCULO); };
    if (telonActivo() && !telonAbriendo()) window.addEventListener(EVENTO_TELON_ABRE, alAbrir, { once: true });
    else arrancar();
    // Por si el aviso del telón no llega
    const seguro = window.setTimeout(() => { if (!yaEntro) arrancar(); }, 3000);
    return () => { window.removeEventListener(EVENTO_TELON_ABRE, alAbrir); window.clearTimeout(empalme); window.clearTimeout(seguro); window.clearTimeout(fin); cancelAnimationFrame(cuadro); };
  }, [listo]);
  return fase;
}
