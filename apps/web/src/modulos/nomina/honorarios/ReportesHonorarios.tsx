import { memo, useCallback } from 'react';
import { NOMBRE_REP_HON, TIPOS_REP_HON, reporteHonSchema, type FiltroRepHon, type ReporteHonorarios, type TipoRepHon } from '@ecovita/shared';
import { Boton, Celda, CampoControl, Tabla, Vacio, money, nf, toast, usePaleta } from '@/kit';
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
  const filas = r.medicos.slice(0, 12);
  const cfg = useCallback(() => ({ type: 'bar', data: { labels: filas.map((f) => f.medico),
    datasets: [{ label: 'Honorario bruto', data: filas.map((f) => f.bruto), backgroundColor: color }] } }), [filas, color]);
  return <GraficaBarras cfg={cfg} clave="honorarios:reporte-medicos" etiqueta="Honorario bruto por médico" etiquetaPico="El de más honorario" formato={money} />;
});

function PorMedico({ r }: { r: ReporteHonorarios }) {
  const pal = usePaleta(), t = r.total;
  return (
    <>
      <div className="ck-apilado p-6 max-sm:p-4">
        <p className={APOYO}>{nf(t.liquidaciones)} liquidación(es). Bruto {money(t.bruto)}, retención {money(t.retencion)}, neto {money(t.neto)}; pagado {money(t.pagado)}
          {' '}y saldo {money(t.saldo)} (incluye lo calculado que falta aprobar).</p>
        {r.medicos.length > 0 && <div className="ck-chartbox"><Barras r={r} color={pal.series[0]!} /></div>}
      </div>
      <Tabla etiqueta="Honorarios por médico" acciones={false} cols={COLS_MED} cabeceras={['Médico', { texto: 'Liquidaciones', num: true }, { texto: 'Bruto', num: true },
        { texto: 'Retención', num: true }, { texto: 'Neto', num: true }, { texto: 'Pagado', num: true }, { texto: 'Saldo', num: true }]}>
        {[...r.medicos.map((f) => ({ ...f, clave: String(f.medico_id) })), { ...t, medico: 'Total', medico_id: 0, clave: 'total' }].map((f) => (
          <div key={f.clave} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell">{f.clave === 'total' ? <b>Total</b> : <span className="font-semibold">{f.medico}</span>}</div>
            <Celda etiqueta="Liquidaciones" num><span className="tabular-nums">{nf(f.liquidaciones)}</span></Celda>
            <Celda etiqueta="Bruto" num><span className="tabular-nums">{money(f.bruto)}</span></Celda>
            <Celda etiqueta="Retención" num><span className="tabular-nums">{f.retencion ? `−${money(f.retencion)}` : '—'}</span></Celda>
            <Celda etiqueta="Neto" num><span className="tabular-nums">{money(f.neto)}</span></Celda>
            <Celda etiqueta="Pagado" num><span className="tabular-nums">{money(f.pagado)}</span></Celda>
            <Celda etiqueta="Saldo" num><b className="tabular-nums">{money(f.saldo)}</b></Celda>
          </div>))}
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
        <div key={'total' in f ? '~total' : f.servicio} role="row" className="ck-fila">
          <div className="ck-fila__main ck-fila__t" role="cell">{'total' in f ? <b>Total</b> : <span className="font-semibold">{f.servicio}</span>}</div>
          <Celda etiqueta="Veces" num><span className="tabular-nums">{nf(f.veces)}</span></Celda>
          <Celda etiqueta="Cobrado" num><span className="tabular-nums">{money(f.cobrado)}</span></Celda>
          <Celda etiqueta="Honorario" num><b className="tabular-nums">{money(f.honorario)}</b></Celda>
          <Celda etiqueta="% del cobrado" num><span className="tabular-nums">{pct(f.pct)}</span></Celda>
        </div>))}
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
    <section className="ck-card ck-lista">
      <div className="ck-lista__tools items-end">
        <h2 className="m-0 min-w-0 flex-1 text-base font-bold max-lg:basis-full">Honorarios médicos</h2>
        <CampoControl etiqueta="Reporte">
          <select className="ck-select" value={f.tipo} onChange={(x) => poner({ tipo: x.target.value as TipoRepHon })}>
            {TIPOS_REP_HON.map((t) => <option key={t} value={t}>{NOMBRE_REP_HON[t]}</option>)}</select>
        </CampoControl>
        <CampoControl etiqueta="Desde">
          <input className="ck-input" type="month" value={f.desde} max={f.hasta} onChange={(x) => x.target.value && poner({ desde: x.target.value })} /></CampoControl>
        <CampoControl etiqueta="Hasta">
          <input className="ck-input" type="month" value={f.hasta} max={hoy()} onChange={(x) => x.target.value && poner({ hasta: x.target.value, ...(x.target.value < f.desde ? { desde: x.target.value } : {}) })} /></CampoControl>
        <Boton icono="file-spreadsheet" disabled={!valido.success} onClick={() => void exportarRepHon(f).catch((e: Error) => toast('error', e.message))}>Exportar a Excel</Boton>
      </div>
      {!valido.success ? <Vacio icono="calendar-x" titulo={valido.error.issues[0]!.message} />
        : error && !r ? <Vacio error icono="circle-x" titulo="No se pudo cargar el reporte" detalle={String(error)} />
        : !r ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : vacio ? <Vacio icono="chart-column" titulo="Sin liquidaciones en ese rango" detalle="Salen de las liquidaciones calculadas, aprobadas o pagadas." />
        : r.tipo === 'medicos' ? <PorMedico r={r} /> : <PorEstudio r={r} />}
    </section>
  );
}
