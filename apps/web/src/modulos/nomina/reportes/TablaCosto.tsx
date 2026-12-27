import { lazy, memo, Suspense, useCallback, useMemo } from 'react';
import { NOMBRE_AGRUPAR, type ReporteCosto } from '@ecovita/shared';
import { Apilado, Celda, money, nf, Tabla, usePaleta, CeldaTitulo, Fila, CajaGrafica } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';
import { APOYO } from '../clases';

/**
 * nom-9 · Costo de la nómina (D2, D3, D7): costo total = bruto + lo que pone la clínica (AFP, SFS, SRL e INFOTEP), de
 * las corridas aprobadas. La gráfica sigue la regla 2D · 3D con su burbuja.
 */
const COLS = 'minmax(13rem, 1.6fr) minmax(5rem, .5fr) minmax(8rem, .9fr) minmax(8rem, .9fr) minmax(8rem, .9fr) minmax(8rem, .9fr) minmax(5rem, .5fr)';
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const nombreMes = (m: string) => `${MES[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;

const AreaApilada = lazy(() => import('@/kit/graficas/AreaApilada').then((m) => ({ default: m.AreaApilada })));

/** M2 (plan-ui-por-modulo): el costo total mes a mes, con el salario bruto y los aportes de la clínica apilados. */
const PorMes = memo(function PorMes({ c }: { c: ReporteCosto }) {
  const etiquetas = useMemo(() => c.total.meses.map((m) => nombreMes(m.mes)), [c]);
  const series = useMemo(() => [{ nombre: 'Salario bruto', valores: c.total.meses.map((m) => m.bruto) },
    { nombre: 'Aportes de la clínica', valores: c.total.meses.map((m) => m.aportes) }], [c]);
  return <Suspense fallback={<div className="h-64 rounded-lg bg-foreground/7 animable:animate-pulse" aria-busy="true" />}>
    <AreaApilada etiquetas={etiquetas} series={series} etiqueta="Costo de la nómina por mes: salario bruto y aportes de la clínica" formato={money} /></Suspense>;
});

const Grafica = memo(function Grafica({ c, color }: { c: ReporteCosto; color: string }) {
  const filas = useMemo(() => c.filas.slice(0, 12), [c]);
  const de12 = c.filas.length > 12 ? ' (los 12 primeros)' : '';
  const cfg = useCallback(() => ({ type: 'bar', data: { labels: filas.map((f) => f.nombre),
    datasets: [{ label: 'Costo total', data: filas.map((f) => f.costo), backgroundColor: color }] } }), [filas, color]);
  return <GraficaBarras cfg={cfg} clave="nomina:reporte-costo" etiqueta={`Costo de la nómina por ${NOMBRE_AGRUPAR[c.por].toLowerCase()}${de12}`}
    etiquetaPico="El de más costo" formato={money} />;
});

export function TablaCosto({ c }: { c: ReporteCosto }) {
  const pal = usePaleta(), t = c.total;
  return (
    <>
      <Apilado clase="p-6 max-sm:p-4">
        <p className={APOYO}>{nf(c.recibos)} {c.recibos === 1 ? 'recibo' : 'recibos'} de nóminas aprobadas (quincenas, regalía, bonificación y liquidaciones). Costo total {money(t.costo)}: bruto {money(t.bruto)} y aportes de la clínica {money(t.aportes)}{' '}
          (AFP {money(t.afp)}, SFS {money(t.sfs)}, SRL {money(t.srl)}, INFOTEP {money(t.infotep)}).</p>
        {c.filas.length > 0 && (c.meses.length > 1 ? <CajaGrafica><PorMes c={c} /></CajaGrafica>
          : <p className={APOYO}>Elige dos o más meses para ver cómo cambia el costo mes a mes.</p>)}
        {c.filas.length > 0 && <CajaGrafica><Grafica c={c} color={pal.series[0]!} /></CajaGrafica>}
      </Apilado>
      <Tabla etiqueta={`Costo de la nómina por ${NOMBRE_AGRUPAR[c.por].toLowerCase()}`} acciones={false} cols={COLS} cabeceras={[NOMBRE_AGRUPAR[c.por],
        { texto: 'Personas', num: true }, { texto: 'Salario', num: true }, { texto: 'Otros pagos', num: true }, { texto: 'Aportes clínica', num: true },
        { texto: 'Costo total', num: true }, { texto: '%', num: true }]}>
        {[...c.filas, t].map((f) => (
          <Fila key={f.clave}>
            <CeldaTitulo>{f.clave === 'total' ? <b>Total</b> : <span className="font-semibold">{f.nombre}</span>}
              <small>{f.meses.filter((m) => m.costo).map((m) => `${nombreMes(m.mes)}: ${money(m.costo)}`).join(' · ') || 'Sin pagos en el rango'}</small></CeldaTitulo>
            <Celda etiqueta="Personas" num><span>{nf(f.personas)}</span></Celda>
            <Celda etiqueta="Salario" num><span>{money(f.salario)}</span></Celda>
            <Celda etiqueta="Otros pagos" num><span>{money(f.otros + f.especiales + f.prestaciones)}</span></Celda>
            <Celda etiqueta="Aportes clínica" num><span>{money(f.aportes)}</span></Celda>
            <Celda etiqueta="Costo total" num><b>{money(f.costo)}</b></Celda>
            <Celda etiqueta="%" num><span>{f.parte.toFixed(1)}</span></Celda>
          </Fila>))}
      </Tabla>
    </>
  );
}
