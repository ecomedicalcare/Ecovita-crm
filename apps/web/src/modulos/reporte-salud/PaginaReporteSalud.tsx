import { Suspense, lazy, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FILTROS_RS0, type FiltrosRs } from '@ecovita/shared';
import { AccionesCabecera, Alternar, Boton, BotonEnlace, CabeceraPagina, Cargando, EstadoCarga, Icono, Pagina, Seccion, Tarjeta, Vacio, nf, toast, useYaAbierto } from '@/kit';
import { Actualizado } from '@/components/ecognia/Actualizado';
import { Conteo } from '@/components/ecognia/Insignias';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { APOYO } from './clases';
import { EmitidosRs } from './Emitidos';
import { excelRs } from './excel';
import { FiltrosRsBar } from './Filtros';
import { HabitosDetRs } from './HabitosDet';
import { TendenciaRs } from './Tendencia';
import { ListadoRs } from './Listado';
import { PrioritariosRs } from './Prioritarios';
import { PulsoRs } from './Pulso';
import { ResumenRs } from './Resumen';
import { descargarPdfRs } from './pdf/descargar';
import '@/estilos/modulos-propios.css';

// M4: las gráficas (Chart.js) y los modales se bajan aparte: la página pinta sus cifras sin esperarlos
const GraficasRs = lazy(() => import('./Graficas').then((m) => ({ default: m.GraficasRs })));
const ModalEmitir = lazy(() => import('./ModalEmitir').then((m) => ({ default: m.ModalEmitir })));
const ModalEnviarRs = lazy(() => import('./ModalEnviarRs').then((m) => ({ default: m.ModalEnviarRs })));
const ModalUmbrales = lazy(() => import('./ModalUmbrales').then((m) => ({ default: m.ModalUmbrales })));
const ModalComparar = lazy(() => import('./ModalComparar').then((m) => ({ default: m.ModalComparar })));

/**
 * Reporte de salud · salud ocupacional (reporte-salud-1): filtros en la URL, estado de salud del
 * personal, análisis gráfico, pacientes prioritarios, recomendaciones, enfermedades (antecedentes y CIE-10),
 * medicamentos y el listado. Descargar PDF (carta) se arma en el navegador y queda en la bitácora. reporte-salud-3: tendencia
 * por trimestre y «vs. período anterior», comparar empresas, prioritarios accionables y el detalle de los hábitos.
 */
const CLAVES = ['empresa', 'desde', 'hasta', 'sexo', 'edad_desde', 'edad_hasta', 'estado', 'todas', 'modo'] as const;

function deUrl(sp: URLSearchParams): FiltrosRs {
  const n = (k: string) => Math.max(0, Math.trunc(Number(sp.get(k)) || 0)), est = sp.get('estado');
  return { ...FILTROS_RS0, empresa: n('empresa'), desde: sp.get('desde') ?? '', hasta: sp.get('hasta') ?? '', sexo: sp.get('sexo') === 'M' || sp.get('sexo') === 'F' ? sp.get('sexo') as 'M' : '',
    edad_desde: n('edad_desde'), edad_hasta: n('edad_hasta'), estado: est === 'borrador' || est === 'todos' ? est : 'finalizado', todas: sp.get('todas') === '1',
    modo: sp.get('modo') === 'empresa' ? 'empresa' : 'interno' };
}

export default function PaginaReporteSalud() {
  const [sp, setSp] = useSearchParams();
  const f = useMemo(() => deUrl(sp), [sp]);
  const [clas, setClas] = useState('');
  const [bajando, setBajando] = useState(false);
  const [umbrales, setUmbrales] = useState(false);
  const [emitir, setEmitir] = useState(false);
  const [envio, setEnvio] = useState<{ id: number; codigo: string } | null>(null);
  const [comparar, setComparar] = useState(false);
  const { datos: op, error: opErr, recargar: opRe } = useConsulta(api.CLAVE_OPC, api.opciones);
  const kd = api.claveDatos(f);
  const datosQ = useConsulta(kd, () => api.datos(kd), { mantener: true, cadaMs: 120_000 }), r = datosQ.datos;
  const kt = api.claveTendencia(f);
  const { datos: tend } = useConsulta(kt, () => api.tendencia(kt), { mantener: true });
  const poner = (c: Partial<FiltrosRs>) => {
    const n = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(c)) { if (v === '' || v === 0 || v === false || (k === 'estado' && v === 'finalizado') || (k === 'modo' && v === 'interno')) n.delete(k); else n.set(k, v === true ? '1' : String(v)); }
    setSp(n, { replace: true });
  };
  const quitar = () => setSp(new URLSearchParams(), { replace: true });
  const ir = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const pdf = async () => {
    setBajando(true);
    try { await descargarPdfRs(f); toast('ok', 'Reporte de salud descargado.'); } catch (e) { toast('error', (e as Error).message); } finally { setBajando(false); }
  };

  const excel = () => excelRs(f).then(() => toast('ok', 'Excel descargado.'), (e: Error) => toast('error', e.message));
  const yaEmitir = useYaAbierto(emitir), yaEnvio = useYaAbierto(!!envio), yaComparar = useYaAbierto(comparar), yaUmbrales = useYaAbierto(umbrales);

  if (!op && opErr) return <Pagina><EstadoCarga q={{ cargando: false, error: opErr, recargar: opRe }} titulo="No se pudo abrir el Reporte de salud" /></Pagina>;
  if (!op) return <Pagina><Cargando /></Pagina>;
  const d = r?.datos, emp = r?.empresa ?? null, hayFiltro = CLAVES.some((k) => sp.has(k));
  const puedeSalir = !!d?.total && (f.modo !== 'empresa' || d.total >= op.umbrales.minimo);
  return (
    <Pagina>
      <CabeceraPagina icono="chart-column" titulo="Reporte de salud"
        sub={<>Estadísticas de las evaluaciones médicas ya firmadas{emp ? <> de <b>{emp.nombre}</b></> : ''}. Cada persona cuenta una vez, con su última evaluación.</>}
        acciones={<AccionesCabecera celular={[
          op.perm.empresas && { ico: 'building-2', txt: emp ? 'Ficha de la empresa' : 'Empresas', href: emp ? api.rutas.empresa(emp.id) : api.rutas.empresas },
          op.perm.pdf && puedeSalir && { ico: 'download', txt: 'Descargar PDF', fn: () => void pdf() }]} mas={[
          op.perm.pdf && { ico: 'file-spreadsheet', txt: 'Exportar el listado a Excel', fn: () => void excel() },
          op.perm.comparar && f.modo === 'interno' && { ico: 'git-compare-arrows', txt: 'Comparar empresas', fn: () => setComparar(true) },
          op.perm.umbrales && { ico: 'sliders-horizontal', txt: 'Umbrales y pesos del reporte', fn: () => setUmbrales(true) }]} etiquetaMas="Más opciones">
          {op.perm.empresas && <BotonEnlace variante="ghost" icono="building-2" href={emp ? api.rutas.empresa(emp.id) : api.rutas.empresas}>{emp ? 'Ficha de la empresa' : 'Empresas'}</BotonEnlace>}
          {op.perm.pdf && <Boton icono="download" ocupado={bajando} disabled={!puedeSalir} title="El PDF de trabajo, sin firma ni código" onClick={() => void pdf()}>Descargar PDF</Boton>}
          {op.perm.pdf && <Boton variante="primary" icono="file-badge" disabled={!puedeSalir} onClick={() => setEmitir(true)}>Emitir reporte</Boton>}
        </AccionesCabecera>} />
      <FiltrosRsBar f={f} op={op} poner={poner} quitar={quitar} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Alternar etiqueta="Modo del reporte" valor={f.modo} onCambiar={(v) => poner({ modo: v as FiltrosRs['modo'] })}
          opciones={[{ valor: 'interno', etiqueta: 'Interno', icono: 'lock' }, { valor: 'empresa', etiqueta: 'Para la empresa', icono: 'building-2' }]} />
        <p className={`${APOYO} min-w-0 flex-1 basis-72`}>{f.modo === 'empresa'
          ? <><Icono n="shield-check" /> Lo que se puede compartir con la empresa: quien no autorizó sale como «Empleado N» y los grupos de menos de {op.umbrales.minimo} personas se muestran «&lt; {op.umbrales.minimo}».</>
          : <><Icono n="lock" /> Vista interna del centro: nombres y diagnósticos de todos. No se comparte con la empresa.</>}</p>
        <Actualizado en={datosQ.en} actualizando={datosQ.actualizando} onRefrescar={() => void datosQ.recargar()} />
      </div>
      {datosQ.error && !d ? <EstadoCarga q={datosQ} titulo="No se pudo calcular el reporte" />
        : !d ? <Cargando />
        : f.modo === 'empresa' && d.total > 0 && d.total < op.umbrales.minimo ? <Tarjeta><Vacio icono="shield-alert" titulo={`Se necesitan al menos ${op.umbrales.minimo} evaluados para el reporte a la empresa`}
            detalle={`Con ${d.total} se podría identificar a cada persona. Amplía el período o usa la vista interna.`} /></Tarjeta>
        : !d.total ? <Tarjeta><Vacio icono="folder-open" titulo="Sin evaluaciones para este filtro"
            detalle="Ajusta los filtros o verifica que existan evaluaciones médicas firmadas en este rango."
            extra={hayFiltro ? <Boton variante="ghost" tamano="sm" icono="filter-x" onClick={quitar}>Quitar filtros</Boton> : undefined} /></Tarjeta>
        : <>
          <Seccion ico="heart-pulse" titulo="Estado de salud del personal">
            <PulsoRs d={d} empresa={emp} anterior={tend?.anterior} irPrioritarios={() => ir('rsPrioritarios')} irPendientes={() => { setClas('pendientes'); ir('rsListado'); }} />
          </Seccion>
          {tend && <Seccion ico="trending-up" titulo="Tendencia del índice por trimestre"><TendenciaRs puntos={tend.puntos} /></Seccion>}
          <Seccion ico="chart-pie" titulo="Análisis gráfico">
            <Suspense fallback={<Cargando n={2} />}><GraficasRs d={d} /></Suspense>
          </Seccion>
          <Seccion ico="cigarette" titulo="Hábitos y actividad física"><HabitosDetRs d={d} /></Seccion>
          {(d.prioritarios.length > 0 || !!d.ocultos) && <div id="rsPrioritarios" className="scroll-mt-20">
            <Seccion ico="siren" titulo="Pacientes prioritarios" extra={<Conteo tono={d.urgentes ? 'peligro' : 'neutro'}>{nf(d.prioritarios.length)}</Conteo>}>
              <PrioritariosRs lista={d.prioritarios} verEval={op.perm.evaluaciones} ocultos={d.ocultos} perm={f.modo === 'interno' ? op.perm : undefined} />
            </Seccion></div>}
          <ResumenRs d={d} editar={op.perm.pdf ? () => setEmitir(true) : undefined} />
          <div id="rsListado" className="scroll-mt-20">
            <Seccion ico="clipboard-list" titulo="Listado de pacientes evaluados">
              <ListadoRs f={f} d={d} clas={clas} setClas={setClas} verEval={op.perm.evaluaciones} />
            </Seccion></div>
        </>}
      {op.perm.pdf && <EmitidosRs empresa={f.empresa} titulo={`Reportes emitidos${emp ? ` · ${emp.nombre}` : ''}`} puedeCorreo={op.perm.correo} enviar={(id, codigo) => setEnvio({ id, codigo })} />}
      <Suspense fallback={null}>
        {d && op.perm.pdf && yaEmitir && <ModalEmitir abierto={emitir} f={f} d={d} op={op} onCerrar={() => setEmitir(false)} onEmitido={() => setEmitir(false)} />}
        {yaEnvio && <ModalEnviarRs emitido={envio} onCerrar={() => setEnvio(null)} />}
        {op.perm.comparar && yaComparar && <ModalComparar abierto={comparar} f={f} onCerrar={() => setComparar(false)} elegir={(id) => { setComparar(false); poner({ empresa: id }); }} />}
        {op.perm.umbrales && yaUmbrales && <ModalUmbrales abierto={umbrales} actual={op.umbrales} onCerrar={() => setUmbrales(false)} />}
      </Suspense>
    </Pagina>
  );
}
