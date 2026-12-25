import { memo, useCallback, useMemo, useState } from 'react';
import type { EvolNota, FiltrosNotas, PeriodoNotas, StatsNotas } from '@ecovita/shared';
import { Alternar, Boton, CajaGrafica, Cargando, CeldaResumen, ListaBarras, Resumen, chartTxt, nf, usePaleta, type Cifra } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';
import { COLOR_TONO, EVOL } from './util';

/**
 * Cifras y panel «Resumen» de Notas de evolución (plantilla de página; M1 y M2, 25-dic-2026). Arriba: hoy, el mes con su
 * cambio, los borradores (con los de más de 3 días, F5) y las que tienen estudios; todas filtran la lista. En el panel, con
 * su período: actividad y evolución en barras (2D · 3D) con «Ver datos», la evolución clínica y los médicos que firman.
 */
export type FiltrarKpi = (c: { estado?: string; adj?: boolean; hoy?: boolean; mes?: boolean; evol?: EvolNota }) => void;

export function cifrasNotas(s: StatsNotas | undefined, filtrar: FiltrarKpi): Cifra[] {
  const k = s?.kpi, tend = k?.mes_ant ? Math.round(((k.mes - k.mes_ant) / k.mes_ant) * 100) : null;
  return [
    { icono: 'notebook-pen', etiqueta: 'Notas de hoy', valor: k ? nf(k.hoy) : '…', nota: k ? `${nf(k.ayer)} ayer` : undefined, onClick: () => filtrar({ hoy: true }), titulo: 'Ver las notas de hoy',
      grafico: s ? { tipo: 'barras', v: s.spark.slice(-7) } : undefined },
    { icono: 'calendar-days', etiqueta: 'Este mes', valor: k ? nf(k.mes) : '…', nota: k ? `${nf(k.pacientes)} paciente${k.pacientes === 1 ? '' : 's'} con seguimiento` : undefined, onClick: () => filtrar({ mes: true }), titulo: 'Ver las notas de este mes',
      cambio: tend === null ? undefined : { texto: `${tend > 0 ? '+' : ''}${tend} %`, tono: 'neutro' } },
    { icono: 'hourglass', etiqueta: 'Borradores', valor: s ? nf(s.estados.borrador) : '…', onClick: () => filtrar({ estado: 'borrador' }), titulo: 'Ver los borradores',
      cambio: k?.viejos ? { texto: `${nf(k.viejos)} con más de 3 días`, tono: 'aviso' } : undefined, nota: s ? (s.estados.borrador ? 'Sin firmar todavía' : 'Todo firmado') : undefined },
    { icono: 'paperclip', etiqueta: 'Con estudios', valor: k ? nf(k.con_adj) : '…', onClick: () => filtrar({ adj: true }), titulo: 'Ver las que tienen análisis o imágenes', nota: s ? `de ${nf(s.total)} en total` : undefined },
  ];
}

type Serie = { nombre: string; v: number[]; tono: number | string };
/** Barras apiladas por período con su tabla de datos («Ver datos»), que también sirve al lector de pantalla. */
const Apiladas = memo(function Apiladas({ titulo, clave, labels, series }: { titulo: string; clave: string; labels: string[]; series: Serie[] }) {
  const [tabla, setTabla] = useState(false), pal = usePaleta();
  const vacia = !series.some((s) => s.v.some(Boolean));
  const cfg = useCallback(() => {
    const tc = chartTxt();
    return {
      type: 'bar',
      data: { labels, datasets: series.map((s) => ({ label: s.nombre, data: s.v, backgroundColor: typeof s.tono === 'number' ? pal.series[s.tono] : getComputedStyle(document.documentElement).getPropertyValue(s.tono).trim(), stack: 's' })) },
      options: { scales: { x: { stacked: true, ticks: { color: tc, maxTicksLimit: 8 } }, y: { stacked: true, beginAtZero: true, ticks: { color: tc, precision: 0 } } } },
    };
  }, [labels, series, pal]);
  return (
    <CeldaResumen ancha titulo={<span className="flex flex-wrap items-center justify-between gap-2">{titulo}
      {!vacia && <Boton variante="ghost" tamano="sm" icono={tabla ? 'chart-column' : 'table'} aria-pressed={tabla} onClick={() => setTabla(!tabla)}>{tabla ? 'Ver gráfica' : 'Ver datos'}</Boton>}</span>}>
      {tabla ? <div className="scroll-sutil max-h-72 overflow-auto"><table className="w-full border-collapse text-sm tabular-nums">
        <thead><tr className="border-b border-border text-muted-foreground"><th scope="col" className="py-2 text-left font-medium">Período</th>{series.map((s) => <th key={s.nombre} scope="col" className="py-2 text-right font-medium">{s.nombre}</th>)}</tr></thead>
        <tbody>{labels.map((l, i) => <tr key={l} className="border-b border-border last:border-b-0"><th scope="row" className="py-2 text-left font-normal">{l}</th>{series.map((s) => <td key={s.nombre} className="py-2 text-right">{nf(s.v[i] ?? 0)}</td>)}</tr>)}</tbody>
      </table></div>
        : <CajaGrafica vacia={vacia} textoVacio="Sin notas en este período"><GraficaBarras cfg={cfg} clave={clave} etiqueta={titulo} /></CajaGrafica>}
    </CeldaResumen>
  );
});

/** Las fechas del período del resumen: la lista que se abre cuadra con la cifra tocada. */
const rango = (p: PeriodoNotas) => {
  const h = new Date(), ini = p === '30d' ? new Date(h.getFullYear(), h.getMonth(), h.getDate() - 29) : new Date(h.getFullYear(), h.getMonth() - (p === '6m' ? 5 : 11), 1);
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { desde: iso(ini), hasta: iso(h) };
};

interface Props { s: StatsNotas | undefined; periodo: PeriodoNotas; setPeriodo: (p: PeriodoNotas) => void; filtrar: (c: Partial<FiltrosNotas>) => void }
export function ResumenNotas({ s, periodo, setPeriodo, filtrar }: Props) {
  if (!s) return <Resumen ocupado><Cargando /></Resumen>;
  const ev = s.por_evol, hay = ev.mejora + ev.estable + ev.empeora + ev.sin_dato > 0;
  return (
    <>
      <div className="flex justify-start"><Alternar etiqueta="Período del resumen" valor={periodo} onCambiar={(v) => setPeriodo(v as PeriodoNotas)}
        opciones={[{ valor: '30d', etiqueta: '30 días' }, { valor: '6m', etiqueta: '6 meses' }, { valor: '12m', etiqueta: '12 meses' }]} /></div>
      <Resumen>
        <Actividad s={s} />
        <CeldaResumen titulo="Evolución clínica">
          <ListaBarras etiqueta="Notas por evolución clínica" vacio="Sin notas en este período."
            filas={hay ? [...(Object.keys(EVOL) as EvolNota[]).map((k) => ({ clave: k as string, etiqueta: EVOL[k][0], n: ev[k], texto: nf(ev[k]), color: COLOR_TONO[EVOL[k][1]], titulo: `Ver las notas con evolución ${EVOL[k][0].toLowerCase()}`, onClick: ev[k] ? () => filtrar({ evol: k, ...rango(periodo) }) : undefined })),
              { clave: 'sin', etiqueta: 'Sin definir', n: ev.sin_dato, texto: nf(ev.sin_dato), color: COLOR_TONO.neutro }] : []} />
        </CeldaResumen>
        <CeldaResumen titulo="Médicos que más firman">
          <ListaBarras etiqueta="Notas por médico" vacio="Sin notas firmadas en este período." filas={s.por_medico.map((m) => ({ clave: m.nombre, etiqueta: m.nombre, n: m.c, texto: nf(m.c) }))} />
        </CeldaResumen>
      </Resumen>
    </>
  );
}

const Actividad = memo(function Actividad({ s }: { s: StatsNotas }) {
  const [act, evo] = useMemo((): [Serie[], Serie[]] => [
    [{ nombre: 'Firmadas', v: s.serie.finalizado, tono: 0 }, { nombre: 'Borradores', v: s.serie.borrador, tono: 3 }, { nombre: 'Anuladas', v: s.serie.anulado, tono: '--ck-muted' }],
    [{ nombre: 'Mejora', v: s.evol_serie.mejora, tono: '--ck-ok' }, { nombre: 'Estable', v: s.evol_serie.estable, tono: '--ck-info' }, { nombre: 'Empeora', v: s.evol_serie.empeora, tono: '--ck-danger' }],
  ], [s]);
  return <>
    <Apiladas titulo="Notas por período" clave="ne:actividad" labels={s.serie.labels} series={act} />
    <Apiladas titulo="Evolución clínica por período" clave="ne:evolucion" labels={s.evol_serie.labels} series={evo} />
  </>;
});
