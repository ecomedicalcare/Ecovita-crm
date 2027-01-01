import { useEffect, useState } from 'react';

/**
 * Entrada de «En vivo» en orden (Carlos, 1-ene-2027: «que aparezca con transición suave, como en los CRM modernos»): con
 * los datos listos, cada bloque sube 100 ms después del anterior y sus gráficas crecen cuando el bloque ya aterrizó.
 * Usa la utilidad `entrada-dash` del Dashboard (estilos/tokens-dashboard.css). Solo al abrir la pantalla: las
 * actualizaciones de cada 30 s no la repiten. Sin movimiento (sistema o Personalizar), todo aparece junto.
 */
const FIN = 8 * 100 + 1000;
const quieto = () => typeof matchMedia === 'function' && (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off');

export function useEntradaVivo(listo: boolean) {
  const [fase, setFase] = useState<'espera' | 'va' | undefined>(quieto() ? undefined : 'espera');
  useEffect(() => {
    if (!listo || fase !== 'espera') return;
    // Un cuadro después, para que el navegador pinte la espera y la animación arranque desde cero
    const cuadro = requestAnimationFrame(() => setFase('va'));
    return () => cancelAnimationFrame(cuadro);
  }, [listo, fase]);
  useEffect(() => {
    if (fase !== 'va') return;
    const fin = window.setTimeout(() => setFase(undefined), FIN);
    return () => window.clearTimeout(fin);
  }, [fase]);
  return fase;
}
