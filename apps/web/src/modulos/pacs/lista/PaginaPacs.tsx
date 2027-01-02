import { useEffect, useState } from 'react';
import { Vacio } from '@/components/ecognia/Vacio';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useNavegacion } from '@/marco/navegacion';
import { FILTROS_PACS0, MODALIDADES_PACS, PESTANAS_PACS, type FilaPacs, type FiltrosPacs, type ModalidadPacs, type PestanaPacs } from '@ecovita/shared';
import { Alternar, Apilado, BarraHerramientas, Boton, BotonIcono, CabeceraPagina, ConteoElegidos, EnVivoFijo, FranjaResumen, Lista, Pagina, Paginacion, PestanasGoo, abrirMenu, hayCapaAbierta, nf, plural, toast, type ItemMenu } from '@/kit';
import { usePapeleraDe } from '../../papelera/enlace';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { descargar, eliminarEstudios } from '../acciones';
import { PanelHistoria, type PedidoHistoria } from '../historia/PanelHistoria';
import { nombrePac } from '../comun/piezas';
import { FiltrosPacsUI, type PonerPacs } from './Filtros';
import { PanelPulso, cifrasPacs, type IrPulso } from './Pulso';
import { AvisoPuente } from './AvisoPuente';
import { TablaPacs } from './Tabla';
import { VistaRapida } from './VistaRapida';
import { Estadisticas } from './Estadisticas';
import { PESTANAS } from './util';
import * as pdf from '../pdf';
import { EnvioHost } from '../envio/host';
import { purgaAuto } from '../retencion/auto';
import { EnviarLote } from '../envio/EnviarLote';

/**
 * PACS · bandeja: encabezado → pestañas por estado con conteo → cifras con su «Resumen» (el pulso en vivo) → filtros en
 * la URL → lista («Por paciente | Por estudio»: URL › lo último que eligió esta persona › Configuraciones), con la
 * selección que se mantiene al paginar, menú ⋯, vista rápida, historia de imágenes y estadísticas. «/» enfoca la búsqueda.
 */
const CLAVES = ['q', 'tab', 'modalidad', 'medico', 'urgente', 'critico', 'desde', 'hasta', 'vigencia', 'vista'] as const;
const leerVista = () => { try { return localStorage.getItem('pacs_vista') ?? ''; } catch { return ''; } };

export default function PaginaPacs() {
  const papelera = usePapeleraDe('pacs');
  const [sp, setSp] = useSearchParams(), ir = useNavigate();
  const enApps = useNavegacion() === 'apps'; // map-4: «Nuevo estudio» ya está en el menú propio de arriba
  const { datos: op, error: eOp, recargar: rOp } = useConsulta(api.CLAVE_OPC, api.opciones);
  const tab0 = sp.get('tab') || sp.get('estado') || '', vista0 = sp.get('vista') || leerVista() || op?.vistaDefecto || 'paciente';
  const f: FiltrosPacs = { ...FILTROS_PACS0, q: sp.get('q') ?? '', tab: (PESTANAS_PACS as readonly string[]).includes(tab0) && tab0 !== 'todos' ? (tab0 as PestanaPacs) : '',
    modalidad: (MODALIDADES_PACS as readonly string[]).includes((sp.get('modalidad') ?? '').toUpperCase()) ? (sp.get('modalidad')!.toUpperCase() as ModalidadPacs) : '',
    medico: Number(sp.get('medico')) || 0, urgente: sp.get('urgente') === '1', critico: sp.get('critico') === '1', desde: sp.get('desde') ?? '', hasta: sp.get('hasta') ?? '',
    vigencia: sp.get('vigencia') || (sp.get('vencido') === '1' ? 'vencido' : ''), vista: vista0 === 'estudio' ? 'estudio' : 'paciente' };
  const page = Number(sp.get('p')) || 1;
  const [q, setQ] = useState(f.q), [sel, setSel] = useState<number[]>([]);
  const [rapida, setRapida] = useState<FilaPacs | null>(null), [hist, setHist] = useState<PedidoHistoria | null>(null), [stats, setStats] = useState(false), [lote, setLote] = useState<number[] | null>(null);
  const kp = api.clavePulso(f);
  const { datos: pul } = useConsulta(kp, () => api.pulso(kp), { mantener: true, cadaMs: 60_000, activa: !!op });
  const kl = api.claveLista(f, page);
  const lista = useConsulta(kl, () => api.lista(kl), { mantener: true, cadaMs: 60_000, activa: !!op });
  const poner: PonerPacs = (c) => {
    const n = new URLSearchParams(sp);
    n.delete('estado'); n.delete('vencido');
    for (const [k, v] of Object.entries({ p: '', ...c })) { if (v === '' || v === 0 || v === false || v == null || (k === 'tab' && v === 'todos')) n.delete(k); else n.set(k, v === true ? '1' : String(v)); }
    setSp(n, { replace: true });
    if (!('p' in c)) setSel([]);
  };
  const quitar = () => { setQ(''); poner({ q: '', modalidad: '', medico: 0, urgente: false, critico: false, desde: '', hasta: '', vigencia: '', tab: '' }); };
  const irLista = () => document.getElementById('pxLista')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const filtrar = (c: Parameters<PonerPacs>[0]) => { poner(c); irLista(); };
  const ponerVista = (v: string) => { try { localStorage.setItem('pacs_vista', v); } catch { /* sin almacenamiento */ } poner({ vista: v }); };

  useEffect(() => { purgaAuto(() => { api.refrescar(); }); }, []);
  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.q) poner({ q: q.trim() }); }, 320); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // ?historia=PACIENTE&est=ESTUDIO abre la historia (lo usan el visor y otros módulos)
    const h = Number(sp.get('historia')); if (h) setHist({ pid: h, estudioId: Number(sp.get('est')) || null, nombre: 'Paciente' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const ae = document.activeElement as HTMLInputElement | null;
      const escribiendo = ae?.isContentEditable || /TEXTAREA|SELECT/.test(ae?.tagName ?? '') || (ae?.tagName === 'INPUT' && !/checkbox|radio|button|submit/.test(ae.type));
      if (e.key === '/' && !escribiendo && !hayCapaAbierta()) { e.preventDefault(); document.getElementById('pxBuscar')?.focus(); }
    };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, []);

  if (!op && eOp) return <Pagina><Vacio caso="error" titulo="No se pudo abrir PACS" detalle={eOp} onReintentar={() => void rOp()} /></Pagina>;
  if (!op) return <Pagina><div className="contents" aria-busy="true"><Skeleton className="h-16" /><Skeleton className="h-12" /><Skeleton className="h-96" /></div></Pagina>;
  const d = lista.datos, p = op.perm, hayFiltro = CLAVES.some((c) => c !== 'tab' && c !== 'vista' && !!f[c]);
  const cambio = () => { void lista.recargar(); api.refrescar(); };
  const verHistoria = (e: FilaPacs) => { setRapida(null); setHist({ pid: e.paciente_id, estudioId: e.id, nombre: nombrePac(e.paciente) }); };
  const csv = (ids: number[] = []) => void descargar(api.urlCsv(f, ids), `PACS_listado_${new Date().toISOString().slice(0, 10)}.csv`).then((ok) => ok && toast('ok', ids.length ? `CSV con ${plural(ids.length, 'estudio')} exportado` : 'CSV del listado exportado'));
  /** ZIP con los PDF de los informes firmados de la selección (los demás se omiten). */
  const zip = (ids: number[]) => {
    const fin = (d?.items ?? []).filter((e) => ids.includes(e.id) && e.informe?.estado === 'final').map((e) => e.id);
    if (!fin.length) { toast('warn', 'Ninguno de los elegidos tiene el informe firmado.'); return; }
    if (fin.length > 50) { toast('warn', 'Máximo 50 informes por ZIP.'); return; }
    toast('info', `Preparando el ZIP con ${plural(fin.length, 'informe')}${fin.length < ids.length ? ` (${ids.length - fin.length} sin firmar se omiten)` : ''}…`);
    void import('../pdf/archivo').then((m) => m.zipInformes(fin)).then(() => toast('ok', 'ZIP descargado')).catch((x) => toast('error', (x as Error).message));
  };
  const irPulso: IrPulso = { irTab: (t) => filtrar({ tab: t }), urgentes: () => filtrar({ urgente: true }), vigencia: (v) => filtrar({ vigencia: v }), medico: (id) => filtrar({ medico: id }) };
  const masivas: ItemMenu[] = [
    { ico: 'chart-column', txt: 'Estadísticas', fn: () => setStats(true) },
    p.editar && { ico: 'layout-template', txt: 'Plantillas de informe', href: api.rutas.plantillas },
    p.editar && { ico: 'inbox', txt: 'Imágenes sin asignar (de los equipos)', href: api.rutas.sinAsignar },
    p.config && { ico: 'settings', txt: 'Configuración de PACS (retención, correo, IA…)', fn: () => ir('/configuracion/servicios?s=pacs') },
    papelera, '-',
    { ico: 'rotate-ccw', txt: 'Actualizar ahora', fn: cambio },
  ];
  return (
    <Pagina>
      <CabeceraPagina icono="monitor" titulo="PACS · Imágenes médicas" sub="Estudios de imagen: solicitud, imágenes, informe médico con su vigencia y entrega al paciente."
        acciones={<>{p.crear && !enApps && <Boton variante="primary" icono="plus" onClick={() => ir(api.rutas.nuevo())}>Nuevo estudio</Boton>}
          <BotonIcono icono="ellipsis-vertical" etiqueta="Más opciones" onClick={(e) => abrirMenu(e.currentTarget, masivas)} /></>} />
      <AvisoPuente activa={p.editar || p.config} />
      <FranjaResumen titulo="Pulso del servicio" cifras={cifrasPacs(pul, irPulso)}
        meta={<EnVivoFijo titulo="Se actualiza solo cada minuto" />}
        pestanas={<PestanasGoo className="print:hidden" controla="pxLista" etiqueta="Estado del estudio" activa={f.tab || 'todos'} onCambiar={(v) => poner({ tab: v })}
          pestanas={PESTANAS.map((t) => ({ ...t, contador: pul?.tabs[t.valor as PestanaPacs] ? nf(pul.tabs[t.valor as PestanaPacs]) : undefined,
            aviso: t.valor === 'completado' && pul?.kpi.por_informar ? 'warn' as const : undefined }))} />}>
        {(cerrar) => <PanelPulso d={pul} ir={{ irTab: (t) => { cerrar(); irPulso.irTab(t); }, urgentes: () => { cerrar(); irPulso.urgentes(); },
          vigencia: (v) => { cerrar(); irPulso.vigencia(v); }, medico: (id) => { cerrar(); irPulso.medico(id); } }} />}
      </FranjaResumen>
      <Apilado como="section" id="pxLista">
        <FiltrosPacsUI f={f} op={op} q={q} setQ={setQ} poner={poner} quitar={quitar} />
        <Lista etiqueta="Estudios">
          <BarraHerramientas clase="justify-between">
            <div>{sel.length > 0 ? <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Acciones con la selección">
              <ConteoElegidos n={sel.length} texto={sel.length === 1 ? 'elegido' : 'elegidos'} />
              {sel.length === 1 && <Boton variante="soft" tamano="sm" icono="download" onClick={() => pdf.descargarPdf(sel[0]!)}>Descargar PDF</Boton>}
              {sel.length > 1 && <Boton variante="soft" tamano="sm" icono="archive" onClick={() => zip(sel)}>Descargar ZIP</Boton>}
              {p.informar && <Boton variante="soft" tamano="sm" icono="send" onClick={() => setLote(sel)}>Enviar informes</Boton>}
              <Boton variante="ghost" tamano="sm" icono="sheet" onClick={() => csv(sel)}>Exportar CSV</Boton>
              {p.eliminar && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void eliminarEstudios(sel).then((ok) => ok && setSel([]))}>Eliminar</Boton>}
              <Boton variante="ghost" tamano="sm" onClick={() => setSel([])}>Quitar selección</Boton>
            </div> : <span className="text-sm text-muted-foreground">Marca estudios para exportarlos o eliminarlos juntos</span>}</div>
            <div className="flex flex-wrap items-center gap-2">
              <Alternar etiqueta="Agrupar la lista" valor={f.vista} onCambiar={ponerVista}
                opciones={[{ valor: 'paciente', etiqueta: 'Por paciente', icono: 'users' }, { valor: 'estudio', etiqueta: 'Por estudio', icono: 'list' }]} />
              <span className="text-sm text-muted-foreground tabular-nums [&_b]:text-foreground">{d ? (d.vista === 'paciente' ? <><b>{nf(d.total)}</b> {d.total === 1 ? 'paciente' : 'pacientes'} · {plural(d.total_estudios, 'estudio')}</> : <><b>{nf(d.total)}</b> {d.total === 1 ? 'estudio' : 'estudios'}</>) : ''}</span>
              <Boton variante="ghost" tamano="sm" icono="sheet" onClick={() => csv()} title="Exportar a CSV el listado con los filtros actuales">Exportar CSV</Boton>
            </div>
          </BarraHerramientas>
          {!d ? <div className="grid gap-2" aria-busy="true"><Skeleton className="h-14" /><Skeleton className="h-14" /><Skeleton className="h-14" /></div>
            : <TablaPacs d={d} op={op} sel={sel} setSel={setSel} filtrado={hayFiltro || !!f.tab} limpiar={quitar} a={{ rapida: setRapida, historia: verHistoria, cambio }} />}
          {d && d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={(n) => { poner({ p: n > 1 ? n : '' }); irLista(); }} />}
        </Lista>
      </Apilado>
      <VistaRapida fila={rapida} op={op} onCerrar={() => setRapida(null)} historia={verHistoria} />
      <PanelHistoria pedido={hist} op={op} onCerrar={() => setHist(null)} sel={sel} setSel={setSel} />
      <Estadisticas abierto={stats} onCerrar={() => setStats(false)} />
      <EnvioHost />{lote && <EnviarLote ids={lote} onCerrar={() => setLote(null)} cambio={cambio} />}
    </Pagina>
  );
}
