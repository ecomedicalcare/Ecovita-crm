import { useEffect, useRef } from 'react';
import { CategoryScale, Chart, Filler, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip, type ChartConfiguration } from 'chart.js';
import { REDUCIDO, aplicarTemaChart, chartTxt, usePaleta } from '@/kit';

Chart.register(LineController, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Legend, Filler);
aplicarTemaChart(Chart as never);

const SIN: NonNullable<ChartConfiguration<'line'>['plugins']> = [];
/** Gráfica de líneas del expediente (tendencia de presión y peso, evolución de un signo). Se rehace con el tema. */
export function GraficaLinea({ cfg, etiqueta, plugins = SIN }: { cfg: (tc: string, acc: string) => ChartConfiguration<'line'>; etiqueta: string; plugins?: ChartConfiguration<'line'>['plugins'] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pal = usePaleta();
  useEffect(() => {
    if (!ref.current) return;
    const c = cfg(chartTxt(), pal.acc);
    c.options = { responsive: true, maintainAspectRatio: false, animation: REDUCIDO ? false : { duration: 600 }, interaction: { mode: 'index', intersect: false }, ...c.options };
    const g = new Chart(ref.current, { ...c, plugins });
    return () => g.destroy();
  }, [cfg, pal, plugins]);
  return <canvas ref={ref} aria-label={etiqueta} />;
}
