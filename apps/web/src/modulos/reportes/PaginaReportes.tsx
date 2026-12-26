import { useEffect, useState, type ReactElement } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RANGOS_REP, TABS_REP, type DatosRep, type RangoRep, type TabRep } from '@ecovita/shared';
import { Chip } from '@/components/ecognia/Chips';
import { AccionesCabecera, type ItemMenu, Boton, BotonIcono, CabeceraPagina, Cargando, Fecha, Icono, Pagina, PestanasGoo, TarjetaCifra, cambioCifra, nf, toast, Deslizable } from '@/kit';
import { cn } from '@/lib/utils';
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
import { ErrorRep, rd } from './piezas';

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

  const panel = (k: TabRep) => (k === 'comercial' ? <PanelComercial f={f} /> : k === 'inventario' ? <PanelInventario /> : k === 'produccion' ? <PanelProduccion f={f} />
    : k === 'contables' ? <PanelContables f={f} /> : k === 'rrhh' ? <PanelRrhh /> : (() => { const Pn = PANEL[k]; return <Pn d={d!} />; })());
  const PANEL_CLASE = cn('flex min-w-0 flex-col gap-4', cargando && 'opacity-60 transition-opacity');

  return (
    <Pagina>
      <CabeceraPagina icono="chart-no-axes-combined" titulo="Reportes"
        sub={d ? <>{d.rango.etiqueta} · comparado con {dmy(d.rango.prev_desde)} – {dmy(d.rango.prev_hasta)}</> : 'Cargando período…'}
        acciones={<AccionesCabecera className="print:hidden" celular={[]} mas={menu}>
          <BotonIcono icono="refresh-cw" etiqueta="Actualizar datos" onClick={recargar} />
          {P?.excel && <Boton variante={P.pdf ? 'ghost' : 'primary'} icono="file-spreadsheet" className="max-md:hidden" onClick={() => void excel()}>Excel</Boton>}
          {P?.pdf && <Boton variante="primary" icono="file-down" onClick={pdf}>Exportar PDF</Boton>}
        </AccionesCabecera>} />
      <div className="print:hidden"><PestanasGoo etiqueta="Secciones del reporte" pestanas={tabs.map(([v, e, i]) => ({ valor: v, etiqueta: e, icono: i }))} activa={tab} onCambiar={(v) => poner({ tab: v })} /></div>

      {/* RR. HH. tiene su propio rango de meses: el pulso del período no aplica (nom-9) */}
      {tab !== 'rrhh' && <section className="grid grid-cols-2 gap-2 xl:grid-cols-4" aria-label="Pulso del período" aria-live="polite">
        {pulso.map(([k, ic, l, t, v, din]) => {
          const delta = K?.[k as keyof typeof K]?.delta;
          return <TarjetaCifra key={k} c={{ icono: ic, etiqueta: l, valor: v === undefined ? '—' : din ? rd(v) : k === 'asistencia' ? `${v} %` : nf(v),
            titulo: `Ver ${l.toLowerCase()}`, onClick: () => poner({ tab: tabs.some(([x]) => x === t) ? t : 'resumen' }),
            cambio: delta != null ? cambioCifra(delta, { sufijo: ' vs. período anterior' }) : undefined }} />;
        })}
      </section>}

      {tab !== 'rrhh' && <div className="flex flex-wrap items-center gap-x-4 gap-y-2 print:hidden" role="toolbar" aria-label="Período del reporte">
        <Deslizable className="flex min-w-0 flex-1 gap-2 overflow-x-auto *:flex-none">{RANGOS_REP.map(([k, l]) => {
          const activo = k === 'custom' ? custom : f.rango === k && !custom;
          return <Chip key={k} seleccionado={activo} aria-pressed={activo} icono={k === 'custom' ? 'calendar-range' : undefined}
            onClick={() => { if (k === 'custom') { setCustom(true); return; } setCustom(false); poner({ rango: k, desde: '', hasta: '' }); }}>{l}</Chip>;
        })}</Deslizable>
        {custom && <div className="flex flex-wrap items-end gap-2">
          <Fecha aria-label="Desde" className="w-44" valor={cd} onCambiar={setCd} /><span aria-hidden="true" className="pb-2">—</span>
          <Fecha aria-label="Hasta" className="w-44" valor={ch} onCambiar={setCh} />
          <Boton variante="primary" onClick={() => { if (!cd || !ch) { toast('warn', 'Elige las dos fechas del período personalizado.'); return; } poner({ rango: 'custom', desde: cd, hasta: ch }); }}>Aplicar</Boton>
        </div>}
        {d && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground [&_svg]:size-3.5"><Icono n="clock" /> Actualizado {new Date(d.generado).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' })}</span>}
      </div>}

      {error && <div className="print:hidden"><ErrorRep txt={error} reintentar={recargar} /></div>}
      {!d ? <Cargando n={3} />
        : imprimir ? tabs.map(([k, e]) => <section key={k} className={cn(PANEL_CLASE, 'print:break-before-page print:first-of-type:break-before-auto')}><h2 className="m-0 hidden text-lg print:block">{e}</h2>{panel(k)}</section>)
          : <section className={PANEL_CLASE} role="tabpanel" aria-label={tabs.find(([k]) => k === tab)?.[1]}>{panel(tab)}</section>}
    </Pagina>
  );
}
