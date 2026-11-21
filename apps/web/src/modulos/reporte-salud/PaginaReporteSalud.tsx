import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FILTROS_RS0, type FiltrosRs } from '@ecovita/shared';
import { Alternar, Boton, Icono, Vacio, nf, toast } from '@/kit';
import { ModalUmbrales } from './ModalUmbrales';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { FiltrosRsBar } from './Filtros';
import { GraficasRs } from './Graficas';
import { ListadoRs } from './Listado';
import { PrioritariosRs } from './Prioritarios';
import { PulsoRs } from './Pulso';
import { ResumenRs } from './Resumen';
import { descargarPdfRs } from './pdf/descargar';
import './reporte-salud.css';

/**
 * Reporte de salud · salud ocupacional (reporte-salud.php, reporte-salud-1): filtros en la URL, estado de salud del
 * personal, análisis gráfico, pacientes prioritarios, recomendaciones, enfermedades (antecedentes y CIE-10),
 * medicamentos y el listado. Descargar PDF (carta) se arma en el navegador y queda en la bitácora.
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
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones);
  const kd = api.claveDatos(f);
  const { datos: r, error, actualizando } = useConsulta(kd, () => api.datos(kd), { mantener: true });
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

  if (!op) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  const d = r?.datos, emp = r?.empresa ?? null, hayFiltro = CLAVES.some((k) => sp.has(k));
  return (
    <div className="ck-page ck-apilado rs-page" style={{ ['--ck-acc' as string]: '#0284c7', ['--ck-acc2' as string]: '#7dd3fc' }}>
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="chart-column" /></span> Reporte de salud</h1>
          <p className="ck-sub">Estadísticas de las evaluaciones médicas ya firmadas{emp ? <> — <b>{emp.nombre}</b></> : ''}. Cada persona cuenta una vez, con su última evaluación.</p></div>
        <div className="ck-actions">
          {op.perm.empresas && <Link className="ck-btn ck-btn--ghost" to={emp ? api.rutas.empresa(emp.id) : api.rutas.empresas}><Icono n="building-2" /> {emp ? 'Ficha de la empresa' : 'Empresas'}</Link>}
          {op.perm.umbrales && <Boton icono="sliders-horizontal" onClick={() => setUmbrales(true)}>Umbrales</Boton>}
          {op.perm.pdf && <Boton variante="primary" icono="download" ocupado={bajando} disabled={!d?.total} onClick={() => void pdf()}>Descargar PDF</Boton>}
        </div>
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
            <PulsoRs d={d} empresa={emp} irPrioritarios={() => ir('rsPrioritarios')} irPendientes={() => { setClas('pendientes'); ir('rsListado'); }} />
          </section>
          <section className="ck-sec" aria-labelledby="rsGrafT">
            <div className="ck-sec__head"><span className="ck-sec__ico"><Icono n="trending-up" /></span><h2 id="rsGrafT">Análisis gráfico</h2></div>
            <GraficasRs d={d} />
          </section>
          {(d.prioritarios.length > 0 || !!d.ocultos) && <section className="ck-sec" id="rsPrioritarios" aria-labelledby="rsPrioT">
            <div className="ck-sec__head"><span className="ck-sec__ico rs-ico-alerta"><Icono n="siren" /></span><h2 id="rsPrioT">Pacientes prioritarios</h2><span className="rs-count">{nf(d.prioritarios.length)}</span></div>
            <PrioritariosRs lista={d.prioritarios} verEval={op.perm.evaluaciones} ocultos={d.ocultos} />
          </section>}
          <ResumenRs d={d} />
          <section className="ck-sec" id="rsListado" aria-labelledby="rsListT">
            <div className="ck-sec__head"><span className="ck-sec__ico"><Icono n="clipboard-list" /></span><h2 id="rsListT">Listado de pacientes evaluados</h2></div>
            <ListadoRs f={f} d={d} clas={clas} setClas={setClas} verEval={op.perm.evaluaciones} />
          </section>
        </>}
      {op.perm.umbrales && <ModalUmbrales abierto={umbrales} actual={op.umbrales} onCerrar={() => setUmbrales(false)} />}
    </div>
  );
}
