import { Component, memo, useEffect, useRef, type ReactNode } from 'react';
import { ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController, Filler, Legend, LineController, LineElement, LinearScale,
  PointElement, PolarAreaController, RadialLinearScale, Tooltip, type ChartConfiguration } from 'chart.js';
import { reportarError } from '@/lib/reportarError';
import { FalloLinea } from '../EstadoCarga';
import { aplicarTemaChart } from '../temaChart';
import { usePaleta } from '../usePaleta';

Chart.register(ArcElement, BarController, BarElement, CategoryScale, DoughnutController, Filler, Legend, LineController, LineElement, LinearScale,
  PointElement, PolarAreaController, RadialLinearScale, Tooltip);
aplicarTemaChart(Chart as never);

/**
 * Lienzo de Chart.js del kit (arq-1, Carlos 9-dic-2026, docs/plan-auditoria-arquitectura.md): el único lugar del CRM que
 * crea, actualiza y destruye una gráfica. Registra Chart.js una vez y sigue el tema y la paleta con `usePaleta()`.
 * - Si cambian los datos o el tema y el tipo es el mismo, actualiza en su lugar (`update()`): sin parpadeo al filtrar.
 * - Solo recrea si cambia el tipo, y destruye al desmontar.
 * `cfg` debe ser estable (useMemo o useCallback en quien la usa): si cambia en cada render, se actualiza en cada render.
 * Se importa de '@/kit/graficas/Lienzo' (no del índice) para que Chart.js no entre en la carga inicial.
 */
/** Una función que devuelve null deja el lienzo vacío (sin datos todavía). */
export type CfgLienzo = ChartConfiguration | (() => ChartConfiguration | null);

const LienzoCrudo = memo(function LienzoCrudo({ cfg, etiqueta, className }: { cfg: CfgLienzo; etiqueta: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), g = useRef<Chart | null>(null), pal = usePaleta();
  useEffect(() => {
    if (!ref.current) return;
    const c = typeof cfg === 'function' ? cfg() : cfg, previa = g.current;
    if (!c) { previa?.destroy(); g.current = null; return; }
    // previa.config puede venir sin «type» (tipos por dataset): se compara con lo que se creó
    if (previa && (previa.config as { type?: string }).type === c.type) {
      previa.data = c.data;
      if (c.options) previa.options = c.options;
      previa.update();
      return;
    }
    previa?.destroy();
    g.current = new Chart(ref.current, c);
  }, [cfg, pal]);
  useEffect(() => () => { g.current?.destroy(); g.current = null; }, []);
  return <canvas ref={ref} role="img" aria-label={etiqueta} className={className} />;
});

/** arq-1: si una gráfica falla al dibujarse, cae solo esa tarjeta (con «Reintentar»), no la pantalla entera. */
class AtrapaGrafica extends Component<{ children: ReactNode }, { error: boolean }> {
  override state = { error: false };
  static getDerivedStateFromError() { return { error: true }; }
  override componentDidCatch(error: Error) { reportarError('pantalla', error); }
  override render() {
    return this.state.error ? <FalloLinea mensaje="No se pudo dibujar la gráfica" onReintentar={() => this.setState({ error: false })} /> : this.props.children;
  }
}

export const Lienzo = memo(function Lienzo(p: { cfg: CfgLienzo; etiqueta: string; className?: string }) {
  return <AtrapaGrafica><LienzoCrudo {...p} /></AtrapaGrafica>;
});

/** Chart.js ya registrado y con el tema: para dibujar fuera de pantalla (PDF) sin registrar otra vez. */
export { Chart };
