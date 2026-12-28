import { memo, useCallback } from 'react';
import * as C from './clases';
import type { ChartConfiguration } from 'chart.js';
import { sinMovimiento, chartTxt } from '../formato';
import { Lienzo } from './Lienzo';

/**
 * Gráfica del kit (Chart.js, como el CRM; antes vivía en Reportes, dash-1 la subió a kit/graficas): tendencia, barras apiladas, dona, área polar, barras horizontales y mixta.
 * Toma los colores del tema (claro u oscuro y Personalizar) y se vuelve a pintar al cambiar; sin animación con
 * «reducir movimiento». `alto` en px; la etiqueta va en `aria-label`.
 * Barras y mapas de calor van con BarrasEstado / MapaCalor (vista 3D y burbuja, §1i); esta es para líneas, donas y áreas.
 * Se importa de '@/kit/graficas/Grafica' (no del índice) para que Chart.js no entre en la carga inicial.
 * arq-1 (9-dic-2026): crea y actualiza con `Lienzo` (actualiza en su lugar, sin destruir); `cfg` va con useCallback.
 */
/** Configuración de Chart.js (se arma en cada panel; aquí se completa con el tema y la animación). */
export interface Cfg { type: 'line' | 'bar' | 'doughnut' | 'polarArea'; data: unknown; options?: Record<string, unknown> }
export const Grafica = memo(function Grafica({ cfg, alto = 260, etiqueta }: { cfg: () => Cfg; alto?: number; etiqueta: string }) {
  const completa = useCallback((): ChartConfiguration => {
    const c = cfg(), tc = chartTxt();
    // La animación la pone el tema (temaChart): 700 ms o ninguna según Personalizar › Gráficos y Movimiento (MOT-006)
    c.options = { responsive: true, maintainAspectRatio: false, ...(sinMovimiento() ? { animation: false } : {}), ...c.options };
    const esc = c.options.scales as Record<string, { ticks?: Record<string, unknown> }> | undefined;
    // conteos sin decimales en los ejes (0.2 citas no existe); los montos traen su propio formato
    if (esc) for (const k of Object.keys(esc)) esc[k]!.ticks = { color: tc, font: { size: 11 }, precision: 0, ...esc[k]!.ticks };
    return c as ChartConfiguration;
  }, [cfg]);
  return <div className={C.CHART} style={{ height: alto }}><Lienzo cfg={completa} etiqueta={etiqueta} /></div>;
});
