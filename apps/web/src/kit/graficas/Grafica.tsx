import { memo, useEffect, useRef } from 'react';
import { ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController, Filler, LineController, LineElement, LinearScale, PointElement,
  PolarAreaController, RadialLinearScale, Tooltip } from 'chart.js';
import { REDUCIDO, chartTxt } from '../formato';
import { aplicarTemaChart } from '../temaChart';
import { usePaleta } from '../usePaleta';

Chart.register(ArcElement, BarController, BarElement, CategoryScale, DoughnutController, Filler, LineController, LineElement, LinearScale, PointElement,
  PolarAreaController, RadialLinearScale, Tooltip);
aplicarTemaChart(Chart as never);

/**
 * Gráfica del kit (Chart.js, como el CRM; antes vivía en Reportes, dash-1 la subió a kit/graficas): tendencia, barras apiladas, dona, área polar, barras horizontales y mixta.
 * Toma los colores del tema (claro u oscuro y Personalizar) y se vuelve a pintar al cambiar; sin animación con
 * «reducir movimiento». `alto` en px; la etiqueta va en `aria-label`.
 * Barras y mapas de calor van con BarrasEstado / MapaCalor (vista 3D y burbuja, §1i); esta es para líneas, donas y áreas.
 * Se importa de '@/kit/graficas/Grafica' (no del índice) para que Chart.js no entre en la carga inicial.
 */
/** Configuración de Chart.js (se arma en cada panel; aquí se completa con el tema y la animación). */
export interface Cfg { type: 'line' | 'bar' | 'doughnut' | 'polarArea'; data: unknown; options?: Record<string, unknown> }
export const Grafica = memo(function Grafica({ cfg, alto = 260, etiqueta }: { cfg: () => Cfg; alto?: number; etiqueta: string }) {
  const ref = useRef<HTMLCanvasElement>(null), g = useRef<Chart | null>(null), pal = usePaleta();
  useEffect(() => {
    if (!ref.current) return;
    const c = cfg(), tc = chartTxt();
    c.options = { responsive: true, maintainAspectRatio: false, animation: REDUCIDO ? false : { duration: 700 }, ...c.options };
    const esc = c.options.scales as Record<string, { ticks?: Record<string, unknown> }> | undefined;
    // conteos sin decimales en los ejes (0.2 citas no existe); los montos traen su propio formato
    if (esc) for (const k of Object.keys(esc)) esc[k]!.ticks = { color: tc, font: { size: 11 }, precision: 0, ...esc[k]!.ticks };
    g.current?.destroy();
    g.current = new Chart(ref.current, c as never);
    return () => { g.current?.destroy(); g.current = null; };
  }, [cfg, pal]);
  return <div className="ck-chart" style={{ height: alto }}><canvas ref={ref} role="img" aria-label={etiqueta} /></div>;
});
