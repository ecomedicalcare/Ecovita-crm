import { useRef, type ReactNode } from 'react';
import { useAlVer } from './useAlVer';

/**
 * Un bloque de abajo del Dashboard se arma recién cuando está a media pantalla de verse (R2, 30-dic-2026, como Figma
 * carga solo lo que se ve): mientras, no existe y no entra en cada recálculo de estilos (cambio de tema, menú, recarga).
 * Medido a CPU 4×: el cambio de tema pasa de ~320 ms a ~180 ms con los bloques de abajo sin armar. El hueco guarda
 * un alto para que la barra de scroll no salte; al imprimir se arma todo (useAlVer). Sin aria-busy: no está
 * cargando, y Eco (recorridos) y la aparición del módulo esperan a que no quede nada «ocupado» en la página.
 */
export function AlAcercarse({ children }: { children: ReactNode }) {
  const [ref, visto] = useAlVer<HTMLDivElement>('50% 0px');
  // Entra con su propio movimiento solo si se armó al bajar (más de 2 s después de montar); si no, ya entró con el panel
  const montado = useRef(performance.now()), tarde = useRef<boolean | null>(null);
  if (visto && tarde.current === null) tarde.current = performance.now() - montado.current > 2000;
  return <div ref={ref} className="max-w-full min-w-0" data-llega={tarde.current || undefined}>{visto ? children : <div className="min-h-96" aria-hidden="true" />}</div>;
}
