import { memo, useCallback, useMemo } from 'react';
import { NOMBRE_REP_HON, TIPOS_REP_HON, reporteHonSchema, type FiltroRepHon, type ReporteHonorarios, type TipoRepHon } from '@ecovita/shared';
import { Apilado, Boton, Campo, CampoControl, Celda, Lista, money, nf, Tabla, toast, usePaleta, Vacio, Seleccion, CeldaTitulo, BarraHerramientas, Fila, CajaGrafica } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';
import { useConsulta, useVista } from '@/lib/consulta';
import { APOYO } from '../clases';
import { claveRepHon, exportarRepHon, reporteHon } from './api';

/**
 * Reportes de honorarios (hon-4c, P10 aprobada por Carlos el 17-dic-2026): por médico (bruto, retención, neto, pagado y
 * saldo, con barras 2D · 3D) y por estudio (veces, cobrado, honorario y % del cobrado). Salen de las liquidaciones
 * calculadas, aprobadas o pagadas. Va en Reportes › RR. HH. y en Nómina › Reportes; solo con «Ver honorarios médicos».
 */
const COLS_MED = 'minmax(13rem, 1.6fr) minmax(5rem, .5fr) minmax(8rem, .9fr) minmax(8rem, .9fr) minmax(8rem, .9fr) minmax(8rem, .9fr) minmax(8rem, .9fr)';
const COLS_EST = 'minmax(13rem, 1.8fr) minmax(5rem, .5fr) minmax(8rem, .9fr) minmax(8rem, .9fr) minmax(6rem, .6fr)';
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' }).slice(0, 7);
const pct = (v: number | null) => (v == null ? '—' : `${nf(v, 1)} %`);

const Barras = memo(function Barras({ r, color }: { r: ReporteHonorarios; color: string }) {
  const filas = useMemo(() => r.medicos.slice(0, 12), [r]);
  const de12 = r.medicos.length > 12 ? ' (los 12 primeros)' : '';
  const cfg = useCallback(() => ({ type: 'bar', data: { labels: filas.map((f) => f.medico),
    datasets: [{ label: 'Honorario bruto', data: filas.map((f) => f.bruto), backgroundColor: color }] } }), [filas, color]);
  return <GraficaBarras cfg={cfg} clave="honorarios:reporte-medicos" etiqueta={`Honorario bruto por médico${de12}`} etiquetaPico="El de más honorario" formato={money} />;
});

function PorMedico({ r }: { r: ReporteHonorarios }) {
  const pal = usePaleta(), t = r.total;
  return (
    <>
      <Apilado clase="p-6 max-sm:p-4">
        <p className={APOYO}>{nf(t.liquidaciones)} liquidación(es). Bruto {money(t.bruto)}, retención {money(t.retencion)}, neto {money(t.neto)}; pagado {money(t.pagado)}
          {' '}y saldo {money(t.saldo)} (incluye lo calculado que falta aprobar).</p>
        {r.medicos.length > 0 && <CajaGrafica><Barras r={r} color={pal.series[0]!} /></CajaGrafica>}
      </Apilado>
      <Tabla etiqueta="Honorarios por médico" acciones={false} cols={COLS_MED} cabeceras={['Médico', { texto: 'Liquidaciones', num: true }, { texto: 'Bruto', num: true },
        { texto: 'Retención', num: true }, { texto: 'Neto', num: true }, { texto: 'Pagado', num: true }, { texto: 'Saldo', num: true }]}>
        {[...r.medicos.map((f) => ({ ...f, clave: String(f.medico_id) })), { ...t, medico: 'Total', medico_id: 0, clave: 'total' }].map((f) => (
          <Fila key={f.clave}>
            <CeldaTitulo>{f.clave === 'total' ? <b>Total</b> : <span className="font-semibold">{f.medico}</span>}</CeldaTitulo>
            <Celda etiqueta="Liquidaciones" num><span className="tabular-nums">{nf(f.liquidaciones)}</span></Celda>
            <Celda etiqueta="Bruto" num><span className="tabular-nums">{money(f.bruto)}</span></Celda>
            <Celda etiqueta="Retención" num><span className="tabular-nums">{f.retencion ? `−${money(f.retencion)}` : '—'}</span></Celda>
            <Celda etiqueta="Neto" num><span className="tabular-nums">{money(f.neto)}</span></Celda>
            <Celda etiqueta="Pagado" num><span className="tabular-nums">{money(f.pagado)}</span></Celda>
            <Celda etiqueta="Saldo" num><b className="tabular-nums">{money(f.saldo)}</b></Celda>
          </Fila>))}
      </Tabla>
    </>
  );
}

function PorEstudio({ r }: { r: ReporteHonorarios }) {
  const t = r.total;
  return (
    <Tabla etiqueta="Honorarios por estudio" acciones={false} cols={COLS_EST} cabeceras={['Estudio', { texto: 'Veces', num: true }, { texto: 'Cobrado', num: true },
      { texto: 'Honorario', num: true }, { texto: '% del cobrado', num: true }]}>
      {[...r.estudios, { servicio: 'Total', veces: t.veces, cobrado: t.cobrado, honorario: t.honorario, pct: t.pct, total: true }].map((f) => (
        <Fila key={'total' in f ? '~total' : f.servicio}>
          <CeldaTitulo>{'total' in f ? <b>Total</b> : <span className="font-semibold">{f.servicio}</span>}</CeldaTitulo>
          <Celda etiqueta="Veces" num><span className="tabular-nums">{nf(f.veces)}</span></Celda>
          <Celda etiqueta="Cobrado" num><span className="tabular-nums">{money(f.cobrado)}</span></Celda>
          <Celda etiqueta="Honorario" num><b className="tabular-nums">{money(f.honorario)}</b></Celda>
          <Celda etiqueta="% del cobrado" num><span className="tabular-nums">{pct(f.pct)}</span></Celda>
        </Fila>))}
    </Tabla>
  );
}

export function ReportesHonorarios() {
  const [f, setF] = useVista<FiltroRepHon>('honorarios-reportes', { tipo: 'medicos', desde: `${hoy().slice(0, 4)}-01`, hasta: hoy() });
  const valido = reporteHonSchema.safeParse(f);
  const { datos: r, error } = useConsulta(claveRepHon(f), () => reporteHon(f), { activa: valido.success });
  const poner = (x: Partial<FiltroRepHon>) => setF((a) => ({ ...a, ...x }));
  const vacio = r && (r.tipo === 'medicos' ? !r.medicos.length : !r.estudios.length);
  return (
    <Lista>
      <BarraHerramientas clase="items-end">
        <h2 className="m-0 min-w-0 flex-1 text-base font-bold max-lg:basis-full">Honorarios médicos</h2>
        <CampoControl etiqueta="Reporte">
          <Seleccion valor={f.tipo} onCambiar={(v) => poner({ tipo: v as TipoRepHon })} opciones={[...TIPOS_REP_HON.map((t) => ({ valor: String(t), etiqueta: NOMBRE_REP_HON[t] }))]} />
        </CampoControl>
        <CampoControl etiqueta="Desde">
          <Campo type="month" value={f.desde} max={f.hasta} onChange={(x) => x.target.value && poner({ desde: x.target.value })} /></CampoControl>
        <CampoControl etiqueta="Hasta">
          <Campo type="month" value={f.hasta} max={hoy()} onChange={(x) => x.target.value && poner({ hasta: x.target.value, ...(x.target.value < f.desde ? { desde: x.target.value } : {}) })} /></CampoControl>
        <Boton icono="file-spreadsheet" disabled={!valido.success} onClick={() => void exportarRepHon(f).catch((e: Error) => toast('error', e.message))}>Exportar a Excel</Boton>
      </BarraHerramientas>
      {!valido.success ? <Vacio icono="calendar-x" titulo={valido.error.issues[0]!.message} />
        : error && !r ? <Vacio error icono="circle-x" titulo="No se pudo cargar el reporte" detalle={String(error)} />
        : !r ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : vacio ? <Vacio icono="chart-column" titulo="Sin liquidaciones en ese rango" detalle="Salen de las liquidaciones calculadas, aprobadas o pagadas." />
        : r.tipo === 'medicos' ? <PorMedico r={r} /> : <PorEstudio r={r} />}
    </Lista>
  );
}
