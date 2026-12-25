import { memo, useCallback } from 'react';
import type { PulsoEval } from '@ecovita/shared';
import { CajaGrafica, CeldaResumen, ListaBarras, Resumen, chartTxt, corta, nf, usePaleta, type Cifra, Cargando } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';
import { COLOR_TONO } from './util';

/**
 * Cifras y panel «Resumen» de Evaluación médica (plantilla de página; M1, 25-dic-2026). Arriba: las de hoy, las del mes
 * con su cambio, los borradores y las que están por vencer (estas dos filtran la lista). En el panel: 30 días en barras
 * (2D · 3D), la vigencia de las finalizadas y las empresas con más evaluaciones en 90 días.
 */
export function cifrasEval(d: PulsoEval | undefined, irTab: (t: string) => void): Cifra[] {
  const k = d?.kpi, v = d?.vigencia;
  const tend = k?.mes_ant ? Math.round(((k.mes - k.mes_ant) / k.mes_ant) * 100) : null;
  return [
    { icono: 'stethoscope', etiqueta: 'Evaluaciones de hoy', valor: k ? nf(k.hoy) : '…', nota: k ? `${nf(k.hoy_fin)} finalizada${k.hoy_fin === 1 ? '' : 's'}` : undefined,
      grafico: d ? { tipo: 'barras', v: d.serie.slice(-7).map((x) => x.f + x.b) } : undefined },
    { icono: 'calendar-days', etiqueta: 'Este mes', valor: k ? nf(k.mes) : '…', nota: k ? `${nf(k.total)} en total` : undefined,
      cambio: tend === null ? undefined : { texto: `${tend > 0 ? '+' : ''}${tend} %`, tono: tend > 0 ? 'sube' : tend < 0 ? 'baja' : 'neutro' } },
    { icono: 'hourglass', etiqueta: 'Borradores', valor: k ? nf(k.borradores) : '…', onClick: () => irTab('borrador'), titulo: 'Ver los borradores',
      nota: k?.borradores ? 'Sin firmar todavía' : 'Todo firmado' },
    { icono: 'calendar-clock', etiqueta: 'Por vencer', valor: v ? nf(v.por_vencer) : '…', onClick: () => irTab('por_vencer'), titulo: 'Ver las que están por vencer',
      cambio: v?.vencida ? { texto: `${nf(v.vencida)} vencida${v.vencida === 1 ? '' : 's'}`, tono: 'baja' } : undefined, nota: v ? `${nf(v.vigente)} vigente${v.vigente === 1 ? '' : 's'}` : undefined },
  ];
}

const Grafica = memo(function Grafica({ serie }: { serie: PulsoEval['serie'] }) {
  const pal = usePaleta();
  const cfg = useCallback(() => {
    const tc = chartTxt();
    return {
      type: 'bar',
      data: { labels: serie.map((x) => corta(x.d)), datasets: [
        { label: 'Finalizadas', data: serie.map((x) => x.f), backgroundColor: pal.series[0], stack: 's' },
        { label: 'Borradores', data: serie.map((x) => x.b), backgroundColor: pal.series[3], stack: 's' },
      ] },
      options: { scales: { x: { stacked: true, ticks: { color: tc, maxTicksLimit: 8 } }, y: { stacked: true, beginAtZero: true, ticks: { color: tc, precision: 0 } } } },
    };
  }, [serie, pal]);
  return <GraficaBarras cfg={cfg} clave="ev:pulso" etiqueta="Evaluaciones por día, últimos 30 días" />;
});

const SEG = [['vigente', 'Vigentes', 'ok', ''], ['por_vencer', 'Por vencer', 'aviso', 'por_vencer'], ['vencida', 'Vencidas', 'peligro', 'vencida'], ['sin', 'Sin vigencia', 'neutro', '']] as const;

interface Props { d: PulsoEval | undefined; hayEmpresas: boolean; irTab: (t: string) => void; irEmpresa: (id: number) => void }
export function Pulso({ d, hayEmpresas, irTab, irEmpresa }: Props) {
  if (!d) return <Resumen ocupado><Cargando /></Resumen>;
  const v = d.vigencia, hayFin = SEG.some(([c]) => v[c] > 0);
  return (
    <Resumen>
      <CeldaResumen ancha titulo="Evaluaciones por día · últimos 30 días">
        <CajaGrafica vacia={!d.serie.some((x) => x.f || x.b)} textoVacio="Sin evaluaciones en estos días"><Grafica serie={d.serie} /></CajaGrafica>
      </CeldaResumen>
      <CeldaResumen titulo="Vigencia de las finalizadas">
        <ListaBarras etiqueta="Evaluaciones finalizadas por estado de vigencia" vacio="Aún no hay evaluaciones finalizadas."
          filas={hayFin ? SEG.map(([c, l, tono, t]) => ({ clave: c, etiqueta: l, n: v[c], texto: nf(v[c]), color: COLOR_TONO[tono], onClick: t && v[c] ? () => irTab(t) : undefined })) : []} />
      </CeldaResumen>
      {hayEmpresas && <CeldaResumen titulo="Empresas con más evaluaciones · 90 días">
        <ListaBarras etiqueta="Empresas con más evaluaciones en 90 días" vacio="Sin evaluaciones de empresas en 90 días."
          filas={d.top_empresas.map((t) => ({ clave: t.id, etiqueta: t.nombre, n: t.n, texto: nf(t.n), titulo: `Ver evaluaciones de ${t.nombre}`, onClick: () => irEmpresa(t.id) }))} />
      </CeldaResumen>}
    </Resumen>
  );
}
