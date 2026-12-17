import { useEffect, useRef, useState, type ReactElement } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RANGOS_REP, TABS_REP, type DatosRep, type RangoRep, type TabRep } from '@ecovita/shared';
import { AccionesCabecera, type ItemMenu, Boton, BotonIcono, Contador, Icono, PestanasGoo, toast, Deslizable } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { excelReportes } from './excel';
import { PanelCitas, PanelResumen } from './PanelCitas';
import { PanelFinanzas, PanelMedicos, PanelPacientes } from './PanelOtros';
import { PanelComercial } from './PanelComercial';
import { PanelInventario } from './PanelInventario';
import { PanelProduccion } from './PanelProduccion';
import { PanelContables } from './PanelContables';
import { PanelRrhh } from './PanelRrhh';
import { rd } from './piezas';
import '@/kit/estilos/modulos/reportes.css';

/**
 * Finanzas › Reportes (R16 del CRM), migrado en rep-1 (`docs/plan-reportes.md`): encabezado con Excel, PDF y ⋯;
 * pulso de 4 cifras (lleva a su pestaña); período en fichas (o personalizado) que queda en la URL; pestañas Resumen,
 * Citas, Pacientes, Médicos y Finanzas según los permisos; hallazgos; PDF con todas las pestañas en la vista de impresión.
 * Los números vienen de una sola llamada (la misma del Excel). Ingresos = lo cobrado (igual que el recibo de cierre).
 */
const PANEL: Record<Exclude<TabRep, 'comercial' | 'inventario' | 'produccion' | 'contables' | 'rrhh'>, (p: { d: DatosRep }) => ReactElement> = { resumen: PanelResumen, citas: PanelCitas, pacientes: PanelPacientes, medicos: PanelMedicos, finanzas: PanelFinanzas };
const dmy = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

export default function PaginaReportes() {
  const { puede } = useAuth(), [sp, setSp] = useSearchParams();
  const f: api.FiltroRep = { rango: (RANGOS_REP.some(([k]) => k === sp.get('rango')) ? sp.get('rango') : 'mes') as RangoRep, desde: sp.get('desde') ?? '', hasta: sp.get('hasta') ?? '' };
  const clave = api.claveDatos(f), { datos: d, error, cargando, recargar } = useConsulta(clave, () => api.datos(clave), { mantener: true });
  const [custom, setCustom] = useState(f.rango === 'custom'), [cd, setCd] = useState(f.desde), [ch, setCh] = useState(f.hasta), [imprimir, setImprimir] = useState(false);
  const poner = (c: Record<string, string>) => { const n = new URLSearchParams(sp); for (const [k, v] of Object.entries(c)) { if (v) n.set(k, v); else n.delete(k); } setSp(n, { replace: true }); };
  const P = d?.permisos, verCom = puede('puede_ver_facturas') || puede('puede_ver_contabilidad');
  // rep-2: «Comerciales» con «Ver facturas» o «Ver contabilidad»; el resto, con el permiso de su bloque
  const tabs = TABS_REP.filter(([k]) => k === 'resumen' || (k === 'comercial' ? verCom : k === 'inventario' ? puede('puede_ver_inventario') : k === 'produccion' ? puede('puede_ver_facturas') || puede('puede_supervisar_caja') : k === 'contables' ? puede('puede_ver_contabilidad') : k === 'rrhh' ? puede('puede_ver_nomina') || puede('puede_ver_honorarios') : !P || P[k as keyof typeof P]));
  const tab = (tabs.some(([k]) => k === sp.get('tab')) ? sp.get('tab') : 'resumen') as TabRep;
  const pulsoRef = useRef<HTMLElement>(null);

  // PDF (como el CRM): se pintan todas las pestañas juntas y se abre «Imprimir / Guardar como PDF»
  useEffect(() => {
    if (!imprimir) return;
    const t = window.setTimeout(() => window.print(), 600), fin = () => setImprimir(false);
    window.addEventListener('afterprint', fin);
    return () => { window.clearTimeout(t); window.removeEventListener('afterprint', fin); };
  }, [imprimir]);
  const pdf = () => { if (!d) return; void api.pdfLog(d.rango.etiqueta).catch(() => undefined); setImprimir(true); };
  const excel = async () => { try { await excelReportes(await api.excel(f)); toast('ok', 'Excel generado.'); } catch (e) { toast('error', (e as Error).message); } };
  const menu: ItemMenu[] = [P?.excel && { txt: 'Exportar Excel', ico: 'file-spreadsheet', fn: () => void excel() }, P?.pdf && { txt: 'Exportar PDF', ico: 'file-down', fn: pdf },
    { txt: 'Actualizar datos', ico: 'refresh-cw', fn: recargar }, { txt: 'Imprimir esta pestaña', ico: 'printer', fn: () => window.print() },
    puede('puede_ver_contabilidad') && '-', puede('puede_ver_contabilidad') && { txt: 'Contabilidad', ico: 'calculator', href: '/contabilidad' }];
  const K = d?.kpis, pulso: [string, string, string, TabRep, number | undefined, boolean][] = [
    ['citas', 'calendar-days', 'Citas agendadas', 'citas', K?.citas?.v, false], ['completadas', 'circle-check-big', 'Pacientes atendidos', 'citas', K?.completadas?.v, false],
    P?.finanzas ? ['ingresos', 'hand-coins', 'Ingresos cobrados', 'finanzas', K?.ingresos?.v, true] : ['asistencia', 'activity', 'Asistencia', 'citas', K?.asistencia?.v, false],
    ['nuevos', 'user-plus', 'Pacientes nuevos', 'pacientes', K?.nuevos?.v, false]];

  return (
    <div className={`ck-page rp-page ck-apilado${imprimir ? ' rp-imprimiendo' : ''}${cargando ? ' is-cargando' : ''}`}>
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="chart-no-axes-combined" /></span> Reportes</h1>
          <p className="ck-sub">{d ? <>{d.rango.etiqueta} · comparado con {dmy(d.rango.prev_desde)} – {dmy(d.rango.prev_hasta)}</> : 'Cargando período…'}</p></div>
        <AccionesCabecera celular={[]} mas={menu}>
          <BotonIcono icono="refresh-cw" etiqueta="Actualizar datos" onClick={recargar} />
          {P?.excel && <Boton variante={P.pdf ? 'ghost' : 'primary'} icono="file-spreadsheet" className="rp-ocultar-sm" onClick={() => void excel()}>Excel</Boton>}
          {P?.pdf && <Boton variante="primary" icono="file-down" onClick={pdf}>Exportar PDF</Boton>}
        </AccionesCabecera>
      </header>
      <PestanasGoo etiqueta="Secciones del reporte" pestanas={tabs.map(([v, e, i]) => ({ valor: v, etiqueta: e, icono: i }))} activa={tab} onCambiar={(v) => poner({ tab: v })} />

      {/* RR. HH. tiene su propio rango de meses: el pulso del período no aplica (nom-9) */}
      {tab !== 'rrhh' && <section ref={pulsoRef} className="ck-card ck-pulse rp-pulso" aria-label="Pulso del período" aria-live="polite">
        {pulso.map(([k, ic, l, t, v, din]) => (
          <button key={k} type="button" className="ck-pulse__cell rp-pulso__c" onClick={() => poner({ tab: tabs.some(([x]) => x === t) ? t : 'resumen' })}>
            <span className="ck-lbl"><Icono n={ic} /> {l}</span>
            <span className={`ck-big${din ? ' is-dinero' : ''}`}>{v === undefined ? '—' : din ? rd(v) : k === 'asistencia' ? `${v} %` : <Contador valor={v} />}</span>
            {K?.[k as keyof typeof K]?.delta != null && <span className="ck-facts"><span className="ck-fact">{(K[k as keyof typeof K]!.delta ?? 0) > 0 ? '+' : ''}{K[k as keyof typeof K]!.delta}% vs. período anterior</span></span>}
          </button>))}
      </section>}

      {tab !== 'rrhh' && <div className="rp-barra" role="toolbar" aria-label="Período del reporte">
        <Deslizable className="ck-chips rp-rangos">{RANGOS_REP.map(([k, l]) => (
          <button key={k} type="button" className={`ck-chip${(k === 'custom' ? custom : f.rango === k && !custom) ? ' is-active' : ''}`} aria-pressed={k === 'custom' ? custom : f.rango === k}
            onClick={() => { if (k === 'custom') { setCustom(true); return; } setCustom(false); poner({ rango: k, desde: '', hasta: '' }); }}>
            {k === 'custom' && <Icono n="calendar-range" />} {l}</button>))}</Deslizable>
        {custom && <div className="rp-custom">
          <input type="date" className="ck-input" aria-label="Desde" value={cd} onChange={(e) => setCd(e.target.value)} /><span aria-hidden="true">—</span>
          <input type="date" className="ck-input" aria-label="Hasta" value={ch} onChange={(e) => setCh(e.target.value)} />
          <Boton variante="primary" tamano="sm" onClick={() => { if (!cd || !ch) { toast('warn', 'Elige las dos fechas del período personalizado.'); return; } poner({ rango: 'custom', desde: cd, hasta: ch }); }}>Aplicar</Boton>
        </div>}
        {d && <span className="rp-generado"><Icono n="clock" /> Actualizado {new Date(d.generado).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' })}</span>}
      </div>}

      {error && <div className="ck-card rp-error" role="alert"><Icono n="triangle-alert" /><span>{error}</span><Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={recargar}>Reintentar</Boton></div>}
      {!d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : imprimir ? tabs.map(([k, e]) => <section key={k} className="rp-panel rp-panel--imp"><h2 className="rp-imp-t">{e}</h2>{k === 'comercial' ? <PanelComercial f={f} /> : k === 'inventario' ? <PanelInventario /> : k === 'produccion' ? <PanelProduccion f={f} /> : k === 'contables' ? <PanelContables f={f} /> : k === 'rrhh' ? <PanelRrhh /> : (() => { const Pn = PANEL[k]; return <Pn d={d} />; })()}</section>)
          : <section className="rp-panel" role="tabpanel" aria-label={tabs.find(([k]) => k === tab)?.[1]}>{tab === 'comercial' ? <PanelComercial f={f} /> : tab === 'inventario' ? <PanelInventario /> : tab === 'produccion' ? <PanelProduccion f={f} /> : tab === 'contables' ? <PanelContables f={f} /> : tab === 'rrhh' ? <PanelRrhh /> : (() => { const Pn = PANEL[tab]; return <Pn d={d} />; })()}</section>}
    </div>
  );
}
