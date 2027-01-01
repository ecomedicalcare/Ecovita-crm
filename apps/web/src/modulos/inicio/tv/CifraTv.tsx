import { useEffect, useState } from 'react';
import { sinMovimiento } from './useRotacion';

/**
 * Cifra grande de la TV que cuenta desde cero hasta su valor al aparecer la tarjeta (~0,9 s, frenando al final), como
 * los paneles modernos. Sin movimiento (sistema o Personalizar), sale quieta. El lector de pantalla lee el valor final.
 */
export function CifraTv({ v, decimales = 0, sufijo = '' }: { v: number; decimales?: number; sufijo?: string }) {
  const [n, setN] = useState(() => (sinMovimiento() ? v : 0));
  useEffect(() => {
    if (sinMovimiento()) { setN(v); return; }
    let cuadro = 0;
    const t0 = performance.now(), dura = 900;
    const paso = (t: number) => {
      const p = Math.min(1, (t - t0) / dura);
      setN(v * (1 - (1 - p) ** 3));
      if (p < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [v]);
  const texto = (x: number) => `${x.toLocaleString('es-DO', { minimumFractionDigits: decimales, maximumFractionDigits: decimales })}${sufijo}`;
  return <><span aria-hidden="true">{texto(n)}</span><span className="sr-only">{texto(v)}</span></>;
}
