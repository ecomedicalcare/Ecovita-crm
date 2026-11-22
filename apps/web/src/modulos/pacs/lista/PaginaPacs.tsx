import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FILTROS_PACS0, MODALIDADES_PACS, PESTANAS_PACS, type FilaPacs, type FiltrosPacs, type ModalidadPacs, type PestanaPacs } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Icono, Paginacion, PestanasGoo, abrirMenu, nf, toast, type ItemMenu } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { descargar, eliminarEstudios } from '../acciones';
import { PanelHistoria, type PedidoHistoria } from '../historia/PanelHistoria';
import { nombrePac } from '../comun/piezas';
import { FiltrosPacsUI, type PonerPacs } from './Filtros';
import { PulsoPacs } from './Pulso';
import { TablaPacs } from './Tabla';
import { VistaRapida } from './VistaRapida';
import { Estadisticas } from './Estadisticas';
import { PESTANAS } from './util';
import '../pacs.css';
import '../pacs-tabla.css';
import * as pdf from '../pdf';
import { EnvioHost } from '../envio/host';
import { AjustesPacs } from '../retencion/Ajustes';
import { purgaAuto } from '../retencion/auto';
import { EnviarLote } from '../envio/EnviarLote';

/**
 * PACS · lista (pacs.php modo lista): pulso en vivo, pestañas por estado con conteo, filtros en la URL, «Por paciente |
 * Por estudio» (URL › lo último que eligió esta persona › Configuraciones), selección que se mantiene al paginar,
 * menú ⋯, vista rápida, historia de imágenes y estadísticas. «/» enfoca la búsqueda.
 */
const CLAVES = ['q', 'tab', 'modalidad', 'medico', 'urgente', 'desde', 'hasta', 'vigencia', 'vista'] as const;
const leerVista = () => { try { return localStorage.getItem('pacs_vista') ?? ''; } catch { return ''; } };

export default function PaginaPacs() {
  const [sp, setSp] = useSearchParams(), ir = useNavigate();
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones);
  const tab0 = sp.get('tab') || sp.get('estado') || '', vista0 = sp.get('vista') || leerVista() || op?.vistaDefecto || 'paciente';
  const f: FiltrosPacs = { ...FILTROS_PACS0, q: sp.get('q') ?? '', tab: (PESTANAS_PACS as readonly string[]).includes(tab0) && tab0 !== 'todos' ? (tab0 as PestanaPacs) : '',
    modalidad: (MODALIDADES_PACS as readonly string[]).includes((sp.get('modalidad') ?? '').toUpperCase()) ? (sp.get('modalidad')!.toUpperCase() as ModalidadPacs) : '',
    medico: Number(sp.get('medico')) || 0, urgente: sp.get('urgente') === '1', desde: sp.get('desde') ?? '', hasta: sp.get('hasta') ?? '',
    vigencia: sp.get('vigencia') || (sp.get('vencido') === '1' ? 'vencido' : ''), vista: vista0 === 'estudio' ? 'estudio' : 'paciente' };
  const page = Number(sp.get('p')) || 1;
  const [q, setQ] = useState(f.q), [sel, setSel] = useState<number[]>([]);
  const [rapida, setRapida] = useState<FilaPacs | null>(null), [hist, setHist] = useState<PedidoHistoria | null>(null), [stats, setStats] = useState(false), [lote, setLote] = useState<number[] | null>(null), [ajustes, setAjustes] = useState(false);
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
  const quitar = () => { setQ(''); poner({ q: '', modalidad: '', medico: 0, urgente: false, desde: '', hasta: '', vigencia: '', tab: '' }); };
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
      if (e.key === '/' && !escribiendo && !document.querySelector('.swal2-container, .ck-modal, .ck-drawer')) { e.preventDefault(); document.getElementById('pxBuscar')?.focus(); }
    };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, []);

  if (!op) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  const d = lista.datos, p = op.perm, hayFiltro = CLAVES.some((c) => c !== 'tab' && c !== 'vista' && !!f[c]);
  const cambio = () => { void lista.recargar(); api.refrescar(); };
  const verHistoria = (e: FilaPacs) => { setRapida(null); setHist({ pid: e.paciente_id, estudioId: e.id, nombre: nombrePac(e.paciente) }); };
  const csv = (ids: number[] = []) => void descargar(api.urlCsv(f, ids), `PACS_listado_${new Date().toISOString().slice(0, 10)}.csv`).then((ok) => ok && toast('ok', ids.length ? `CSV con ${nf(ids.length)} estudio(s) exportado` : 'CSV del listado exportado'));
  /** ZIP con los PDF de los informes firmados de la selección (los demás se omiten). */
  const zip = (ids: number[]) => {
    const fin = (d?.items ?? []).filter((e) => ids.includes(e.id) && e.informe?.estado === 'final').map((e) => e.id);
    if (!fin.length) { toast('warn', 'Ninguno de los elegidos tiene el informe firmado.'); return; }
    if (fin.length > 50) { toast('warn', 'Máximo 50 informes por ZIP.'); return; }
    toast('info', `Preparando el ZIP con ${fin.length} informe(s)${fin.length < ids.length ? ` (${ids.length - fin.length} sin firmar se omiten)` : ''}…`);
    void import('../pdf/archivo').then((m) => m.zipInformes(fin)).then(() => toast('ok', 'ZIP descargado')).catch((x) => toast('error', (x as Error).message));
  };
  const masivas: ItemMenu[] = [
    { ico: 'chart-column', txt: 'Estadísticas', fn: () => setStats(true) },
    p.editar && { ico: 'layout-template', txt: 'Plantillas de informe', href: api.rutas.plantillas },
    p.config && { ico: 'archive', txt: 'Retención, recordatorios e IA', fn: () => setAjustes(true) },
    '-',
    { ico: 'sheet', txt: 'Exportar CSV del filtro', fn: () => csv() },
    { ico: 'rotate-ccw', txt: 'Actualizar ahora', fn: cambio },
  ];
  return (
    <div className="ck-page ck-apilado px-page" style={{ ['--ck-acc' as string]: '#0891b2', ['--ck-acc2' as string]: '#67e8f9' }}>
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="monitor" /></span> PACS · Imágenes médicas</h1>
          <p className="ck-sub">Estudios de imagen: solicitud, imágenes, informe radiológico con su vigencia y entrega al paciente.</p></div>
        <div className="ck-actions">
          {p.crear && <Boton variante="primary" icono="plus" onClick={() => ir(api.rutas.nuevo())}>Nuevo estudio</Boton>}
          <BotonIcono icono="ellipsis-vertical" etiqueta="Más opciones" onClick={(e) => abrirMenu(e.currentTarget, masivas)} />
        </div>
      </header>
      <section className="ck-sec">
        <div className="ck-sec__head"><span className="ck-sec__ico"><Icono n="activity" /></span><h2>Pulso del servicio</h2>
          <span className="ck-live" title="Se actualiza solo cada minuto"><span className="ck-live__dot" /><span>En vivo</span></span></div>
        <PulsoPacs d={pul} irTab={(t) => filtrar({ tab: t })} urgentes={() => filtrar({ urgente: true })} vigencia={(v) => filtrar({ vigencia: v })} medico={(id) => filtrar({ medico: id })} />
      </section>
      <PestanasGoo className="px-tabs" etiqueta="Estado del estudio" activa={f.tab || 'todos'} onCambiar={(v) => poner({ tab: v })}
        pestanas={PESTANAS.map((t) => ({ ...t, contador: pul?.tabs[t.valor as PestanaPacs] ? nf(pul.tabs[t.valor as PestanaPacs]) : undefined,
          aviso: t.valor === 'completado' && pul?.kpi.por_informar ? 'warn' as const : undefined }))} />
      <section className="ck-apilado" id="pxLista">
        <FiltrosPacsUI f={f} op={op} q={q} setQ={setQ} poner={poner} quitar={quitar} />
        <div className="ck-card ck-lista px-lista">
          <div className="ck-lista__tools">
            <div>{sel.length > 0 ? <div className="ck-bulk">
              <span className="ck-bulk__count">{nf(sel.length)} seleccionado(s)</span>
              {sel.length === 1 && <Boton variante="soft" tamano="sm" icono="download" onClick={() => pdf.descargarPdf(sel[0]!)}>PDF</Boton>}
              {sel.length > 1 && <Boton variante="soft" tamano="sm" icono="archive" onClick={() => zip(sel)}>ZIP</Boton>}
              {p.informar && <Boton variante="soft" tamano="sm" icono="send" onClick={() => setLote(sel)}>Enviar</Boton>}
              <Boton variante="ghost" tamano="sm" icono="sheet" onClick={() => csv(sel)}>CSV</Boton>
              {p.eliminar && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void eliminarEstudios(sel).then((ok) => ok && setSel([]))}>Eliminar</Boton>}
              <Boton variante="ghost" tamano="sm" onClick={() => setSel([])}>Quitar selección</Boton>
            </div> : <span className="ck-count px-hint">Marca estudios para exportarlos o eliminarlos juntos</span>}</div>
            <div className="ck-lista__der">
              <Alternar etiqueta="Agrupar la lista" valor={f.vista} onCambiar={ponerVista}
                opciones={[{ valor: 'paciente', etiqueta: 'Por paciente', icono: 'users' }, { valor: 'estudio', etiqueta: 'Por estudio', icono: 'list' }]} />
              <span className="ck-count">{d ? (d.vista === 'paciente' ? <><b>{nf(d.total)}</b> paciente(s) · {nf(d.total_estudios)} estudio(s)</> : <><b>{nf(d.total)}</b> estudio(s)</>) : ''}</span>
              <Boton variante="ghost" tamano="sm" icono="sheet" onClick={() => csv()} title="Exportar a CSV el listado con los filtros actuales">CSV</Boton>
            </div>
          </div>
          {!d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
            : <TablaPacs d={d} op={op} sel={sel} setSel={setSel} filtrado={hayFiltro || !!f.tab} limpiar={quitar} a={{ rapida: setRapida, historia: verHistoria, cambio }} />}
          {d && d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={(n) => { poner({ p: n > 1 ? n : '' }); irLista(); }} />}
        </div>
      </section>
      <VistaRapida fila={rapida} op={op} onCerrar={() => setRapida(null)} historia={verHistoria} />
      <PanelHistoria pedido={hist} op={op} onCerrar={() => setHist(null)} sel={sel} setSel={setSel} />
      <Estadisticas abierto={stats} onCerrar={() => setStats(false)} />
      <EnvioHost />{ajustes && <AjustesPacs puedeEliminar={p.eliminar} onCerrar={() => setAjustes(false)} />}{lote && <EnviarLote ids={lote} onCerrar={() => setLote(null)} cambio={cambio} />}
    </div>
  );
}
