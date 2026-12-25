import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FILTROS_RS0, type FiltrosRs } from '@ecovita/shared';
import { abrirMenu, AccionesCabecera, Alternar, Boton, BotonIcono, Icono, nf, toast, Vacio } from '@/kit';
import { EmitidosRs } from './Emitidos';
import { excelRs } from './excel';
import { ModalEmitir } from './ModalEmitir';
import { ModalEnviarRs } from './ModalEnviarRs';
import { ModalUmbrales } from './ModalUmbrales';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { FiltrosRsBar } from './Filtros';
import { GraficasRs } from './Graficas';
import { HabitosDetRs } from './HabitosDet';
import { ModalComparar } from './ModalComparar';
import { TendenciaRs } from './Tendencia';
import { ListadoRs } from './Listado';
import { PrioritariosRs } from './Prioritarios';
import { PulsoRs } from './Pulso';
import { ResumenRs } from './Resumen';
import { descargarPdfRs } from './pdf/descargar';
import './reporte-salud.css';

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
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones);
  const kd = api.claveDatos(f);
  const { datos: r, error, actualizando } = useConsulta(kd, () => api.datos(kd), { mantener: true });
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

  if (!op) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  const d = r?.datos, emp = r?.empresa ?? null, hayFiltro = CLAVES.some((k) => sp.has(k));
  const puedeSalir = !!d?.total && (f.modo !== 'empresa' || d.total >= op.umbrales.minimo);
  return (
    <div className="ck-page ck-apilado rs-page">
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="chart-column" /></span> Reporte de salud</h1>
          <p className="ck-sub">Estadísticas de las evaluaciones médicas ya firmadas{emp ? <> — <b>{emp.nombre}</b></> : ''}. Cada persona cuenta una vez, con su última evaluación.</p></div>
        <AccionesCabecera celular={[
          op.perm.empresas && { ico: 'building-2', txt: emp ? 'Ficha de la empresa' : 'Empresas', href: emp ? api.rutas.empresa(emp.id) : api.rutas.empresas },
          op.perm.pdf && puedeSalir && { ico: 'download', txt: 'Descargar PDF', fn: () => void pdf() }]} mas={[
          op.perm.pdf && { ico: 'file-spreadsheet', txt: 'Exportar el listado a Excel', fn: () => void excel() },
          op.perm.comparar && f.modo === 'interno' && { ico: 'git-compare-arrows', txt: 'Comparar empresas', fn: () => setComparar(true) },
          op.perm.umbrales && { ico: 'sliders-horizontal', txt: 'Umbrales y pesos del reporte', fn: () => setUmbrales(true) }]}>
          {op.perm.empresas && <Link className="ck-btn ck-btn--ghost" to={emp ? api.rutas.empresa(emp.id) : api.rutas.empresas}><Icono n="building-2" /> {emp ? 'Ficha de la empresa' : 'Empresas'}</Link>}
          {op.perm.pdf && <Boton icono="download" ocupado={bajando} disabled={!puedeSalir} title="El PDF de trabajo, sin firma ni código" onClick={() => void pdf()}>Descargar PDF</Boton>}
          {op.perm.pdf && <Boton variante="primary" icono="file-badge" disabled={!puedeSalir} onClick={() => setEmitir(true)}>Emitir reporte</Boton>}
        </AccionesCabecera>
      </header>
      <FiltrosRsBar f={f} op={op} poner={poner} quitar={quitar} />
      <div className="rs-modo">
        <Alternar etiqueta="Modo del reporte" valor={f.modo} onCambiar={(v) => poner({ modo: v as FiltrosRs['modo'] })}
          opciones={[{ valor: 'interno', etiqueta: 'Interno', icono: 'lock' }, { valor: 'empresa', etiqueta: 'Para la empresa', icono: 'building-2' }]} />
        <p className="ck-hint">{f.modo === 'empresa'
          ? <><Icono n="shield-check" /> Lo que se puede compartir con la empresa: quien no autorizó sale como «Empleado N» y los grupos de menos de {op.umbrales.minimo} personas se muestran «&lt; {op.umbrales.minimo}».</>
          : <><Icono n="lock" /> Vista interna del centro: nombres y diagnósticos de todos. No se comparte con la empresa.</>}</p>
      </div>
      {error ? <Vacio icono="triangle-alert" error titulo="No se pudo calcular el reporte" detalle={error} />
        : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : f.modo === 'empresa' && d.total > 0 && d.total < op.umbrales.minimo ? <div className="ck-card"><Vacio icono="shield-alert" titulo={`Se necesitan al menos ${op.umbrales.minimo} evaluados para el reporte a la empresa`}
            detalle={`Con ${d.total} se podría identificar a cada persona. Amplía el período o usa la vista interna.`} /></div>
        : !d.total ? <div className="ck-card"><Vacio icono="folder-open" titulo="Sin evaluaciones para este filtro"
            detalle="Ajusta los filtros o verifica que existan evaluaciones médicas firmadas en este rango."
            extra={hayFiltro ? <Boton variante="ghost" tamano="sm" icono="filter-x" onClick={quitar}>Quitar filtros</Boton> : undefined} /></div>
        : <>
          <section className="ck-sec" aria-labelledby="rsPulsoT">
            <div className="ck-sec__head"><span className="ck-sec__ico"><Icono n="heart-pulse" /></span><h2 id="rsPulsoT">Estado de salud del personal</h2>
              {actualizando && <span className="em-vivo" aria-label="Actualizando" />}</div>
            <PulsoRs d={d} empresa={emp} anterior={tend?.anterior} irPrioritarios={() => ir('rsPrioritarios')} irPendientes={() => { setClas('pendientes'); ir('rsListado'); }} />
          </section>
          {tend && <section className="ck-sec" aria-labelledby="rsTendT">
            <div className="ck-sec__head"><span className="ck-sec__ico"><Icono n="trending-up" /></span><h2 id="rsTendT">Tendencia del índice por trimestre</h2></div>
            <TendenciaRs puntos={tend.puntos} />
          </section>}
          <section className="ck-sec" aria-labelledby="rsGrafT">
            <div className="ck-sec__head"><span className="ck-sec__ico"><Icono n="chart-pie" /></span><h2 id="rsGrafT">Análisis gráfico</h2></div>
            <GraficasRs d={d} />
          </section>
          <section className="ck-sec" aria-labelledby="rsHabT">
            <div className="ck-sec__head"><span className="ck-sec__ico"><Icono n="cigarette" /></span><h2 id="rsHabT">Hábitos y actividad física</h2></div>
            <HabitosDetRs d={d} />
          </section>
          {(d.prioritarios.length > 0 || !!d.ocultos) && <section className="ck-sec" id="rsPrioritarios" aria-labelledby="rsPrioT">
            <div className="ck-sec__head"><span className="ck-sec__ico rs-ico-alerta"><Icono n="siren" /></span><h2 id="rsPrioT">Pacientes prioritarios</h2><span className="rs-count">{nf(d.prioritarios.length)}</span></div>
            <PrioritariosRs lista={d.prioritarios} verEval={op.perm.evaluaciones} ocultos={d.ocultos} perm={f.modo === 'interno' ? op.perm : undefined} />
          </section>}
          <ResumenRs d={d} editar={op.perm.pdf ? () => setEmitir(true) : undefined} />
          <section className="ck-sec" id="rsListado" aria-labelledby="rsListT">
            <div className="ck-sec__head"><span className="ck-sec__ico"><Icono n="clipboard-list" /></span><h2 id="rsListT">Listado de pacientes evaluados</h2></div>
            <ListadoRs f={f} d={d} clas={clas} setClas={setClas} verEval={op.perm.evaluaciones} />
          </section>
        </>}
      {op.perm.pdf && <EmitidosRs empresa={f.empresa} titulo={`Reportes emitidos${emp ? ` · ${emp.nombre}` : ''}`} puedeCorreo={op.perm.correo} enviar={(id, codigo) => setEnvio({ id, codigo })} />}
      {d && op.perm.pdf && <ModalEmitir abierto={emitir} f={f} d={d} op={op} onCerrar={() => setEmitir(false)}
        onEmitido={() => setEmitir(false)} />}
      <ModalEnviarRs emitido={envio} onCerrar={() => setEnvio(null)} />
      {op.perm.comparar && <ModalComparar abierto={comparar} f={f} onCerrar={() => setComparar(false)} elegir={(id) => { setComparar(false); poner({ empresa: id }); }} />}
      {op.perm.umbrales && <ModalUmbrales abierto={umbrales} actual={op.umbrales} onCerrar={() => setUmbrales(false)} />}
    </div>
  );
}
