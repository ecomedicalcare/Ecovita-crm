import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FILTROS_NOTAS0, type FiltrosNotas, type NotaFila, type OrigenBusca, type PeriodoNotas } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Paginacion, abrirMenu, nf, toast, type ItemMenu } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { eliminar, eliminarTodo } from './acciones';
import { Analisis } from './Analisis';
import { FiltrosNotasBar, periodosNotas, type PonerNotas } from './Filtros';
import { Indicadores } from './Indicadores';
import { ModalNueva } from './ModalNueva';
import { TablaNotas } from './Tabla';
import { VistaRapida } from './VistaRapida';
import './notas.css';
import './notas-2.css';

/**
 * Notas de evolución · inicio del módulo (notas-evolucion-lista.php, notas-1): indicadores, análisis con período,
 * filtros en la URL, tabla de 10 por página con selección, menú ⋯ y vista rápida, CSV del filtro y papelera (una,
 * selección o el filtro con doble aviso). «Nueva nota» busca una evaluación finalizada o una consulta (F1).
 */
const CLAVES = ['q', 'estado', 'evol', 'medico', 'desde', 'hasta', 'orden', 'adj', 'origen'] as const;

function deUrl(sp: URLSearchParams): FiltrosNotas {
  const g = (k: string) => sp.get(k) ?? '';
  const est = g('estado'), ev = g('evol'), or = g('orden'), og = g('origen');
  return { ...FILTROS_NOTAS0, q: g('q'), estado: ['borrador', 'finalizado', 'anulado'].includes(est) ? est as FiltrosNotas['estado'] : '',
    evol: ['mejora', 'estable', 'empeora'].includes(ev) ? ev as FiltrosNotas['evol'] : '', medico: Number(g('medico')) || 0, desde: g('desde'), hasta: g('hasta'),
    orden: (['fecha_asc', 'paciente_asc', 'codigo_asc'].includes(or) ? or : 'fecha_desc') as FiltrosNotas['orden'], adj: g('adj') === '1',
    origen: og === 'evaluacion' || og === 'consulta' ? og : '' };
}

export default function PaginaNotas() {
  const [sp, setSp] = useSearchParams(), nav = useNavigate();
  const f = deUrl(sp), page = Number(sp.get('p')) || 1;
  const [q, setQ] = useState(f.q), [sel, setSel] = useState<number[]>([]), [periodo, setPeriodo] = useState<PeriodoNotas>('6m');
  const [rapida, setRapida] = useState<NotaFila | null>(null), [nueva, setNueva] = useState(sp.has('nueva_paciente'));
  const pacNueva = Number(sp.get('nueva_paciente')) || 0;
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones);
  const ks = api.claveStats(periodo);
  const { datos: st } = useConsulta(ks, () => api.stats(ks), { mantener: true, cadaMs: 60_000 });
  const kl = api.claveLista(f, page);
  const lista = useConsulta(kl, () => api.lista(kl), { mantener: true, cadaMs: 60_000 });
  const poner: PonerNotas = (c) => {
    const n = new URLSearchParams(sp);
    n.delete('p');
    for (const [k, v] of Object.entries(c)) { if (v === '' || v === 0 || v === false || v == null || (k === 'orden' && v === 'fecha_desc')) n.delete(k); else n.set(k, v === true ? '1' : String(v)); }
    setSp(n, { replace: true }); setSel([]);
  };
  const quitar = () => { setQ(''); setSp(new URLSearchParams(), { replace: true }); setSel([]); };
  const irLista = () => document.getElementById('ntLista')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const listo = useCallback(() => { api.refrescar(); setSel([]); }, []);

  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.q) poner({ q: q.trim() }); }, 320); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // «/» enfoca la búsqueda
    const k = (e: KeyboardEvent) => {
      const ae = document.activeElement as HTMLInputElement | null;
      const escribiendo = ae?.isContentEditable || /TEXTAREA|SELECT/.test(ae?.tagName ?? '') || (ae?.tagName === 'INPUT' && !/checkbox|radio|button/.test(ae.type));
      if (e.key === '/' && !escribiendo && !document.querySelector('.swal2-container, .ck-modal-ov.is-open')) { e.preventDefault(); document.getElementById('ntBuscar')?.focus(); }
    };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, []);

  if (!op) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  const d = lista.datos, p = op.perm, hayFiltro = CLAVES.some((k) => k !== 'orden' && !!f[k]);
  const filtrarKpi = (c: { estado?: string; adj?: boolean; hoy?: boolean; mes?: boolean }) => {
    const per = periodosNotas(), r = c.hoy ? per[0]! : c.mes ? per[2]! : null;
    poner({ ...(c.estado ? { estado: c.estado as FiltrosNotas['estado'] } : {}), ...(c.adj ? { adj: true } : {}), ...(r ? { desde: r[2], hasta: r[3] } : {}) });
    irLista();
  };
  const elegir = (o: OrigenBusca) => {
    setNueva(false); nav(api.rutasNotas.nueva(o.origen, o.id));
  };
  const masivas: ItemMenu[] = [
    { ico: 'file-down', txt: 'Exportar el filtro a CSV (Excel)', fn: () => void api.bajarCsv(f).catch((e: Error) => toast('error', e.message)) },
    { ico: 'package', txt: 'Descargar todas las firmadas (ZIP)', fn: () => api.abrir(api.crm.zip()) },
    { ico: 'stethoscope', txt: 'Ir a Evaluación médica', href: '/evaluacion_medica' },
    { ico: 'rotate-ccw', txt: 'Actualizar ahora', fn: () => { void lista.recargar(); api.refrescar(); } },
    p.eliminar && '-',
    p.eliminar && { ico: 'trash-2', txt: hayFiltro ? 'Vaciar el filtro…' : 'Enviar todas a la papelera…', danger: true, fn: () => void eliminarTodo(f, d?.total ?? 0, hayFiltro).then((ok) => ok && listo()) },
  ];
  return (
    <div className="ck-page ck-apilado nt-page" style={{ ['--ck-acc' as string]: '#0891b2', ['--ck-acc2' as string]: '#67e8f9' }}>
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="notebook-pen" /></span> Notas de evolución</h1>
          <p className="ck-sub">Seguimiento clínico en formato SOAP de cada evaluación o consulta: signos vitales, evolución, estudios, firma y trazabilidad por médico.</p></div>
        <div className="ck-actions">
          {p.crear && <Boton variante="primary" icono="plus" onClick={() => setNueva(true)}>Nueva nota</Boton>}
          <BotonIcono icono="ellipsis-vertical" etiqueta="Más opciones" onClick={(e) => abrirMenu(e.currentTarget, masivas)} />
        </div>
      </header>
      <section className="ck-sec">
        <div className="ck-sec__head"><span className="ck-sec__ico"><Icono n="activity" /></span><h2>Indicadores</h2>
          <span className="ck-live" title="Se actualizan solos cada minuto"><span className="ck-live__dot" /><span>En vivo</span></span></div>
        <Indicadores s={st} filtrar={filtrarKpi} />
      </section>
      <Analisis s={st} periodo={periodo} setPeriodo={setPeriodo} />
      <section className="ck-apilado" id="ntLista">
        <FiltrosNotasBar f={f} op={op} d={d} q={q} setQ={setQ} poner={poner} quitar={quitar} />
        <div className="ck-card ck-lista nt-lista">
          <div className="ck-lista__tools">
            <div>{sel.length > 0 ? <div className="ck-bulk">
              <span className="ck-bulk__count">{nf(sel.length)} seleccionada(s)</span>
              <Boton variante="soft" tamano="sm" icono="download" onClick={() => { const l = (d?.items ?? []).filter((x) => sel.includes(x.id) && api.conPdf(x)).map((x) => x.legacy_id!); if (l.length) api.abrir(api.crm.zip(l)); else toast('info', 'Las notas elegidas todavía no tienen PDF (llega en notas-3).'); }}>ZIP de la selección</Boton>
              {p.eliminar && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void eliminar(sel).then((ok) => ok && listo())}>Eliminar</Boton>}
              <Boton variante="ghost" tamano="sm" onClick={() => setSel([])}>Quitar selección</Boton>
            </div> : <span className="ck-count nt-hint">Marca notas para descargarlas o eliminarlas juntas · 10 por página</span>}</div>
            <div className="ck-lista__der">
              {lista.actualizando && <span className="nt-vivo" aria-label="Actualizando" />}
              <span className="ck-count"><b>{nf(d?.total ?? 0)}</b> nota(s)</span>
              <Boton variante="ghost" tamano="sm" icono="file-down" onClick={() => void api.bajarCsv(f).catch((e: Error) => toast('error', e.message))}>CSV</Boton>
            </div>
          </div>
          {lista.error && !d ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="triangle-alert" /></div><div className="ck-empty__t">No se pudieron cargar las notas</div>
              <div className="ck-empty__s">{lista.error}</div><Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={() => void lista.recargar()}>Reintentar</Boton></div>
            : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
            : <TablaNotas d={d} op={op} sel={sel} setSel={setSel} filtrado={hayFiltro} limpiar={quitar} nueva={() => setNueva(true)} rapida={setRapida} listo={listo} />}
          {d && d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n}
            onIr={(n) => { const x = new URLSearchParams(sp); if (n > 1) x.set('p', String(n)); else x.delete('p'); setSp(x, { replace: true }); irLista(); }} />}
        </div>
      </section>
      <VistaRapida nota={rapida} op={op} cerrar={() => setRapida(null)} listo={listo} />
      <ModalNueva abierto={nueva} paciente={pacNueva} onCerrar={() => { setNueva(false); if (pacNueva) { const x = new URLSearchParams(sp); x.delete('nueva_paciente'); setSp(x, { replace: true }); } }} elegir={elegir} />
    </div>
  );
}
