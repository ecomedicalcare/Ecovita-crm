import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController, Legend, LinearScale, Tooltip } from 'chart.js';
import type { DatosRs } from '@ecovita/shared';
import { Icono, REDUCIDO, aplicarTemaChart, chartTxt } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';
import { graficasRs, type GraficaRs } from './graficas';
import { contador } from './cuenta';

Chart.register(BarController, BarElement, DoughnutController, ArcElement, CategoryScale, LinearScale, Tooltip, Legend);
aplicarTemaChart(Chart as never);

/** «Análisis gráfico»: las 8 tarjetas con su gráfica y «Ver datos» (tabla accesible, M12). Se redibujan al cambiar el tema. */
/** dash-7 (§1i): las barras van con 2D · 3D y burbuja; las demás siguen en Chart.js. */
function Lienzo({ g }: { g: GraficaRs }) {
  const fija = useCallback(() => g.cfg(chartTxt(), 'rgba(100,116,139,.12)', false), [g]);
  if (fija()?.type === 'bar') return <GraficaBarras cfg={fija} clave={`rs:${g.id}`} etiqueta={g.titulo} />;
  return <LienzoCanvas g={g} />;
}
function LienzoCanvas({ g }: { g: GraficaRs }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [tema, setTema] = useState(document.documentElement.getAttribute('data-theme'));
  useEffect(() => { const o = new MutationObserver(() => setTema(document.documentElement.getAttribute('data-theme'))); o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); return () => o.disconnect(); }, []);
  useEffect(() => {
    const grid = tema === 'dark' ? 'rgba(148,163,184,.12)' : 'rgba(100,116,139,.12)', cfg = g.cfg(chartTxt(), grid, !REDUCIDO);
    if (!ref.current || !cfg) return;
    const c = new Chart(ref.current, cfg);
    return () => c.destroy();
  }, [g, tema]);
  return <canvas ref={ref} role="img" aria-label={`${g.titulo}: ${g.filas.map(([k, v]) => `${k} ${v}`).join(', ') || 'sin datos'}`} />;
}

function Tarjeta({ g, i, c }: { g: GraficaRs; i: number; c: ReturnType<typeof contador> }) {
  const [tabla, setTabla] = useState(false);
  const total = g.filas.reduce((s, [, v]) => s + v, 0);
  return (
    <figure className={`ck-card rs-chart${g.ancha ? ' rs-chart--ancha' : ''}`} style={{ ['--i' as string]: i }}>
      <figcaption className="rs-chart__t"><Icono n={g.ico} /> {g.titulo}
        {g.filas.length > 0 && <button type="button" className="rs-chart__ver" aria-pressed={tabla} onClick={() => setTabla(!tabla)}><Icono n={tabla ? 'chart-column' : 'table'} /> {tabla ? 'Ver gráfica' : 'Ver datos'}</button>}
      </figcaption>
      {!g.filas.length ? <div className="rs-chart__vacio">Sin datos suficientes para esta gráfica</div>
        : tabla ? <table className="rs-chart__tabla"><thead><tr><th scope="col">Dato</th><th scope="col">Personas</th><th scope="col">%</th></tr></thead>
          <tbody>{g.filas.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{c.txt(v)}</td><td>{c.oculto(v) ? '—' : `${total ? Math.round((v * 1000) / total) / 10 : 0}%`}</td></tr>)}</tbody></table>
          : <div className="rs-chart__box"><Lienzo g={g} /></div>}
    </figure>
  );
}

export function GraficasRs({ d }: { d: DatosRs }) {
  const gs = useMemo(() => graficasRs(d), [d]), c = contador(d);
  return <div className="rs-charts">{gs.map((g, i) => <Tarjeta key={g.id + d.total} g={g} i={i} c={c} />)}</div>;
}
