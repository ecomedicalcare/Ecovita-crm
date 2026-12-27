import { useCallback } from 'react';
import type { ChartConfiguration } from 'chart.js';
import { sinMovimiento, chartTxt, usePaleta } from '@/kit';
import { Lienzo } from '@/kit/graficas/Lienzo';

const SIN: NonNullable<ChartConfiguration<'line'>['plugins']> = [];
/**
 * Gráfica de líneas del expediente (tendencia de presión y peso, evolución de un signo). Sigue el tema y la paleta.
 * arq-1: la crea y actualiza el Lienzo del kit (en su lugar, sin destruir). Los `plugins` se toman al crearla.
 */
export function GraficaLinea({ cfg, etiqueta, plugins = SIN }: { cfg: (tc: string, acc: string) => ChartConfiguration<'line'>; etiqueta: string; plugins?: ChartConfiguration<'line'>['plugins'] }) {
  const pal = usePaleta();
  const completa = useCallback(() => {
    const c = cfg(chartTxt(), pal.acc);
    c.options = { responsive: true, maintainAspectRatio: false, animation: sinMovimiento() ? false : { duration: 600 }, interaction: { mode: 'index', intersect: false }, ...c.options };
    return { ...c, plugins } as ChartConfiguration;
  }, [cfg, pal, plugins]);
  return <Lienzo cfg={completa} etiqueta={etiqueta} />;
}
