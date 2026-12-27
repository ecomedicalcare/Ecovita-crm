import { useMemo, useState, useCallback } from 'react';
import type { DatosRs } from '@ecovita/shared';
import { Boton, Icono, sinMovimiento, Tarjeta, chartTxt, usePaleta } from '@/kit';
import { cn } from '@/lib/utils';
import { CAJA_T, REJILLA, SIN_DATOS } from './clases';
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
    return g.cfg(chartTxt(), oscuro ? 'rgba(148,163,184,.12)' : 'rgba(100,116,139,.12)', !sinMovimiento());
  }, [g, pal]); // eslint-disable-line react-hooks/exhaustive-deps -- pal: rearmar con los colores del tema nuevo
  return <LienzoKit cfg={cfg} etiqueta={`${g.titulo}: ${g.filas.map(([k, v]) => `${k} ${v}`).join(', ') || 'sin datos'}`} />;
}

const TH = 'border-b border-border px-2 py-2 text-left';
const TD = 'border-b border-border px-2 py-2 text-right tabular-nums';

function TarjetaGrafica({ g, c }: { g: GraficaRs; c: ReturnType<typeof contador> }) {
  const [tabla, setTabla] = useState(false);
  const total = g.filas.reduce((s, [, v]) => s + v, 0);
  return (
    <Tarjeta como="figure" clase={cn('m-0 gap-2 p-4 max-sm:p-4', g.ancha && 'sm:col-span-2')}>
      <figcaption className="flex min-w-0 flex-wrap items-center gap-2">
        <span className={cn(CAJA_T, 'min-w-0 flex-1')}><Icono n={g.ico} /> {g.titulo}</span>
        {g.filas.length > 0 && <Boton variante="ghost" tamano="sm" icono={tabla ? 'chart-column' : 'table'} presionado={tabla} onClick={() => setTabla(!tabla)}>{tabla ? 'Ver gráfica' : 'Ver datos'}</Boton>}
      </figcaption>
      {!g.filas.length ? <p className={SIN_DATOS}>Sin datos suficientes para esta gráfica</p>
        : tabla ? <table className="w-full border-collapse text-sm"><thead className="text-2xs text-muted-foreground uppercase"><tr><th scope="col" className={TH}>Dato</th><th scope="col" className={TD}>Personas</th><th scope="col" className={TD}>%</th></tr></thead>
          <tbody>{g.filas.map(([k, v]) => <tr key={k}><th scope="row" className={cn(TH, 'font-normal')}>{k}</th><td className={TD}>{c.txt(v)}</td><td className={TD}>{c.oculto(v) ? '—' : `${total ? Math.round((v * 1000) / total) / 10 : 0}%`}</td></tr>)}</tbody></table>
          : <div className="relative h-60 min-w-0"><Lienzo g={g} /></div>}
    </Tarjeta>
  );
}

export function GraficasRs({ d }: { d: DatosRs }) {
  const gs = useMemo(() => graficasRs(d), [d]), c = contador(d);
  return <div className={REJILLA}>{gs.map((g) => <TarjetaGrafica key={g.id + d.total} g={g} c={c} />)}</div>;
}
