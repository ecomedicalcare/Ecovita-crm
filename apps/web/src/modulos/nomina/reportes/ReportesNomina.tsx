import { AGRUPAR_COSTO, AGRUPAR_PERSONAL, NOMBRE_AGRUPAR, type AgruparCosto, type TipoReporteNom } from '@ecovita/shared';
import { Boton, Campo, CampoControl, Lista, toast, Vacio, Seleccion, BarraHerramientas } from '@/kit';
import { useConsulta, useVista } from '@/lib/consulta';
import { exportarReporteNom, reporteNom, claveReporteNom, type FiltroRepNom } from '../api';
import { imprimirReporteNom } from './imprimirReporteNom';
import { TablaCosto } from './TablaCosto';
import { TablaProvisiones, TablaVacaciones, TablaVencimientos } from './TablasPersonas';

/**
 * nom-9 · Reportes de Nómina (docs/propuesta-nom-reportes.md, aprobada por Carlos el 15-dic-2026). La misma pieza va en
 * la pestaña Reportes de Nómina y en el módulo Reportes (D1). D5: lo de cada persona, solo quien calcula o aprueba.
 */
const TIPOS: { valor: TipoReporteNom; texto: string; personal: boolean }[] = [
  { valor: 'costo', texto: 'Costo de la nómina', personal: false }, { valor: 'provisiones', texto: 'Provisiones', personal: false },
  { valor: 'vacaciones', texto: 'Vacaciones', personal: true }, { valor: 'vencimientos', texto: 'Vencimientos', personal: true },
];
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' }).slice(0, 7);

export function ReportesNomina({ detalle, abrirFicha }: { detalle: boolean; abrirFicha?: (id: number) => void }) {
  const [f, setF] = useVista<FiltroRepNom>('nomina-reportes', { tipo: 'costo', desde: `${hoy().slice(0, 4)}-01`, hasta: hoy(), por: 'departamento' });
  const tipos = TIPOS.filter((t) => detalle || !t.personal), grupos = AGRUPAR_COSTO.filter((g) => detalle || !AGRUPAR_PERSONAL.includes(g));
  const v: FiltroRepNom = { ...f, tipo: tipos.some((t) => t.valor === f.tipo) ? f.tipo : 'costo', por: grupos.includes(f.por) ? f.por : 'departamento' };
  const { datos: r, error } = useConsulta(claveReporteNom(v), () => reporteNom(v));
  const poner = (x: Partial<FiltroRepNom>) => setF((a) => ({ ...a, ...x }));
  const fallo = (x: Error) => toast('error', x.message);
  const conRango = v.tipo === 'costo', conCorte = v.tipo === 'provisiones' || v.tipo === 'vacaciones';
  return (
    <Lista>
      <BarraHerramientas clase="items-end">
        <h2 className="m-0 min-w-0 flex-1 text-base font-bold max-lg:basis-full">Reportes de la nómina</h2>
        <CampoControl etiqueta="Reporte">
          <Seleccion valor={v.tipo} onCambiar={(v) => poner({ tipo: v as TipoReporteNom })} opciones={[...tipos.map((t) => ({ valor: String(t.valor), etiqueta: t.texto }))]} />
        </CampoControl>
        {conRango && <CampoControl etiqueta="Desde">
          <Campo type="month" value={v.desde} max={v.hasta} onChange={(x) => x.target.value && poner({ desde: x.target.value })} /></CampoControl>}
        {(conRango || conCorte) && <CampoControl etiqueta={conRango ? 'Hasta' : 'Al cierre de'}>
          <Campo type="month" value={v.hasta} max={hoy()} onChange={(x) => x.target.value && poner({ hasta: x.target.value, ...(x.target.value < v.desde ? { desde: x.target.value } : {}) })} /></CampoControl>}
        {conRango && <CampoControl etiqueta="Agrupar por">
          <Seleccion valor={v.por} onCambiar={(v) => poner({ por: v as AgruparCosto })} opciones={[...grupos.map((g) => ({ valor: String(g), etiqueta: NOMBRE_AGRUPAR[g] }))]} />
        </CampoControl>}
        <Boton icono="file-spreadsheet" onClick={() => void exportarReporteNom(v).catch(fallo)}>Exportar a Excel</Boton>
        <Boton icono="printer" onClick={() => void imprimirReporteNom(v).catch(fallo)}>Imprimir</Boton>
      </BarraHerramientas>
      {error && !r ? <Vacio error icono="wifi-off" titulo="No se pudo cargar el reporte" detalle={String(error)} />
        : !r ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : r.tipo === 'costo' ? (r.costo.filas.length ? <TablaCosto c={r.costo} />
          : <Vacio icono="chart-column" titulo="Sin corridas aprobadas en ese rango" detalle="El costo sale de las quincenas, regalías, bonificaciones y liquidaciones aprobadas." />)
        : r.tipo === 'provisiones' ? <TablaProvisiones p={r.provisiones} abrir={abrirFicha} />
        : r.tipo === 'vacaciones' ? <TablaVacaciones v={r.vacaciones} abrir={abrirFicha} />
        : <TablaVencimientos v={r.vencimientos} abrir={abrirFicha} />}
    </Lista>
  );
}
