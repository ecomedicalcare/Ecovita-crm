import { useLayoutEffect, type RefObject } from 'react';
import type { PeriodoCierre } from './api';

/** Período del cierre de caja que corresponde a cada vista (Sala, Día, Médicos y Lista = el día). */
export const periodoDe = (vista: string): PeriodoCierre => (({ week: 'semana', month: 'mes', year: 'anio' } as Record<string, PeriodoCierre>)[vista] ?? 'dia');

/**
 * Barra de herramientas en grupos separados por una línea fina (como el CRM). Cuando no caben en una línea, los grupos
 * bajan alineados a la DERECHA; el grupo que empieza una fila nueva no lleva línea a su izquierda (`is-inicio`).
 */
export function useFilasBarra(barra: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = barra.current;
    if (!el) return;
    const marcar = () => {
      let top = -1;
      for (const g of Array.from(el.children) as HTMLElement[]) {
        g.classList.toggle('is-inicio', Math.abs(g.offsetTop - top) > 4);
        top = g.offsetTop;
      }
    };
    marcar();
    const ro = new ResizeObserver(marcar);
    ro.observe(el);
    return () => ro.disconnect();
  }, [barra]);
}
