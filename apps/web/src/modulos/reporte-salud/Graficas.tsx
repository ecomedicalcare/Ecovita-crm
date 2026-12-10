import { useMemo, useState, useCallback } from 'react';
import type { DatosRs } from '@ecovita/shared';
import { Icono, REDUCIDO, chartTxt, usePaleta } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';
import { Lienzo as LienzoKit } from '@/kit/graficas/Lienzo';
import { graficasRs, type GraficaRs } from './graficas';
import { contador } from './cuenta';


/** «Análisis gráfico»: las 8 tarjetas con su gráfica y «Ver datos» (tabla accesible, M12). Se redibujan al cambiar el tema. */
/** dash-7 (§1i): las barras van con 2D · 3D y burbuja; las demás siguen en Chart.js. */
function Lienzo({ g }: { g: GraficaRs }) {
  const fija = useCallback(() => g.cfg(chartTxt(), 'rgba(100,116,139,.12)', false), [g]);
  if (fija()?.type === 'bar') return <GraficaBarras cfg={fija} clave={`rs:${g.id}`} etiqueta={g.titulo} />;
  return <LienzoCanvas g={g} />;
}
// arq-1: el lienzo del kit actualiza en su lugar y sigue el tema con usePaleta (sin observador propio)
function LienzoCanvas({ g }: { g: GraficaRs }) {
  const pal = usePaleta();
  const cfg = useCallback(() => {
    const oscuro = document.documentElement.getAttribute('data-theme') === 'dark';
    return g.cfg(chartTxt(), oscuro ? 'rgba(148,163,184,.12)' : 'rgba(100,116,139,.12)', !REDUCIDO);
  }, [g, pal]); // eslint-disable-line react-hooks/exhaustive-deps -- pal: rearmar con los colores del tema nuevo
  return <LienzoKit cfg={cfg} etiqueta={`${g.titulo}: ${g.filas.map(([k, v]) => `${k} ${v}`).join(', ') || 'sin datos'}`} />;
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
