import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FILTROS_NOTAS0, type FiltrosNotas, type NotaFila, type OrigenBusca, type PeriodoNotas } from '@ecovita/shared';
import { AccionesCabecera, BarraHerramientas, Boton, CabeceraPagina, Cargando, ConteoElegidos, EstadoCarga, FalloLinea, FranjaResumen, Lista, Pagina, Paginacion, PestanasGoo, hayCapaAbierta, nf, toast, useYaAbierto, type ItemMenu } from '@/kit';
import { usePapeleraDe } from '../papelera/enlace';
import { Actualizado } from '@/components/ecognia/Actualizado';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { rutaAtender } from '../historia/rutas';
import { eliminar, eliminarTodo } from './acciones';
import { FiltrosNotasBar, periodosNotas, type PonerNotas } from './Filtros';
import { ResumenNotas, cifrasNotas, type FiltrarKpi } from './Resumen';
import { TablaNotas } from './Tabla';
import { PESTANAS } from './util';

// M4: el panel y el modal se bajan la primera vez que se abren
const VistaRapida = lazy(() => import('./VistaRapida').then((m) => ({ default: m.VistaRapida })));
const ModalNueva = lazy(() => import('./ModalNueva').then((m) => ({ default: m.ModalNueva })));

/**
 * Notas de evolución · lista: pestañas por estado con conteo, cifras y «Resumen» con período, filtros en la URL, tabla que
 * pasa a tarjetas, vista rápida, CSV y ZIP del filtro, y papelera (una, la selección o todo el filtro con doble aviso).
 * «Nueva nota» busca una evaluación finalizada o una consulta cerrada (F1).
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
  const papelera = usePapeleraDe('notas');
  const [sp, setSp] = useSearchParams(), nav = useNavigate();
  const f = deUrl(sp), page = Number(sp.get('p')) || 1;
  const [q, setQ] = useState(f.q), [sel, setSel] = useState<number[]>([]), [periodo, setPeriodo] = useState<PeriodoNotas>('6m');
  const [rapida, setRapida] = useState<NotaFila | null>(null), [nueva, setNueva] = useState(sp.has('nueva_paciente'));
  const yaRapida = useYaAbierto(!!rapida), yaNueva = useYaAbierto(nueva);
  const pacNueva = Number(sp.get('nueva_paciente')) || 0;
  const { datos: op, error: opErr, recargar: opRe } = useConsulta(api.CLAVE_OPC, api.opciones);
  const ks = api.claveStats(periodo);
  const { datos: st, error: stErr, recargar: stRe } = useConsulta(ks, () => api.stats(ks), { mantener: true, cadaMs: 60_000 });
  const kl = api.claveLista(f, page);
  const lista = useConsulta(kl, () => api.lista(kl), { mantener: true, cadaMs: 60_000 });
  /** Cambia la URL con lo que hay ahora: la búsqueda llega 0,3 s después y no borra el filtro recién tocado (BTN-001). */
  const url = (c: Record<string, unknown>) => {
    const n = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(c)) { if (v === '' || v === 0 || v === false || v == null || (k === 'orden' && v === 'fecha_desc')) n.delete(k); else n.set(k, v === true ? '1' : String(v)); }
    setSp(n, { replace: true });
  };
  const poner: PonerNotas = (c) => { url({ p: '', ...c }); setSel([]); };
  const quitar = () => { setQ(''); setSp(new URLSearchParams(), { replace: true }); setSel([]); };
  const irLista = () => document.getElementById('ntLista')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const listo = useCallback(() => { api.refrescar(); setSel([]); }, []);

  const pedida = useRef(f.q);
  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.q) { pedida.current = q.trim(); poner({ q: q.trim() }); } }, 320); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  // Si la búsqueda cambia desde fuera de la caja (menú lateral, «Atrás»), la caja dice lo mismo que la lista (BTN-002)
  useEffect(() => { if (f.q !== pedida.current) { pedida.current = f.q; setQ(f.q); } }, [f.q]);
  useEffect(() => { // «/» enfoca la búsqueda (una casilla marcada no lo bloquea)
    const k = (e: KeyboardEvent) => {
      const ae = document.activeElement as HTMLInputElement | null;
      const escribiendo = ae?.isContentEditable || /TEXTAREA|SELECT/.test(ae?.tagName ?? '') || (ae?.tagName === 'INPUT' && !/checkbox|radio|button|submit/.test(ae.type));
      if (e.key === '/' && !escribiendo && !hayCapaAbierta()) { e.preventDefault(); document.getElementById('ntBuscar')?.focus(); }
    };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, []);

  if (!op && opErr) return <Pagina><EstadoCarga q={{ cargando: false, error: opErr, recargar: opRe }} titulo="No se pudo abrir Notas de evolución" /></Pagina>;
  if (!op) return <Pagina><Cargando /></Pagina>;
  const d = lista.datos, p = op.perm, hayFiltro = CLAVES.some((k) => k !== 'orden' && !!f[k]);
  const filtrar: FiltrarKpi = (c) => {
    const per = periodosNotas(), r = c.hoy ? per[0]! : c.mes ? per[2]! : null;
    poner({ ...(c.estado ? { estado: c.estado as FiltrosNotas['estado'] } : {}), ...(c.adj ? { adj: true } : {}), ...(r ? { desde: r[2], hasta: r[3] } : {}) });
    irLista();
  };
  const csv = () => void api.bajarCsv(f).catch((e: Error) => toast('error', e.message));
  const zip = () => api.zip({ todo: true, filtros: f });
  const masivas: ItemMenu[] = [
    { ico: 'file-down', txt: 'Exportar el filtro a CSV (Excel)', fn: csv },
    (!f.estado || f.estado === 'finalizado') && { ico: 'package', txt: 'Descargar las firmadas del filtro (ZIP)', fn: zip },
    p.evaluaciones && { ico: 'stethoscope', txt: 'Ir a Evaluación médica', href: '/evaluacion_medica' },
    papelera, p.eliminar && '-',
    p.eliminar && { ico: 'trash-2', txt: hayFiltro ? 'Eliminar todo el filtro…' : 'Enviar todas a la papelera…', danger: true, fn: () => void eliminarTodo(f, hayFiltro).then((ok) => ok && listo()) },
  ];
  const cerrarNueva = () => { setNueva(false); if (pacNueva) url({ nueva_paciente: '' }); };
  return (
    <Pagina>
      <CabeceraPagina icono="notebook-pen" titulo="Notas de evolución" sub="El seguimiento de cada evaluación o consulta, con sus signos vitales y su firma."
        acciones={<AccionesCabecera celular={[]} mas={masivas} etiquetaMas="Más opciones">
          {p.crear && <Boton variante="primary" icono="plus" onClick={() => setNueva(true)}>Nueva nota</Boton>}
        </AccionesCabecera>} />
      <FranjaResumen tarjetas titulo="Resumen de notas" cifras={cifrasNotas(st, filtrar)}
        pestanas={<PestanasGoo etiqueta="Estado de la nota" activa={f.estado || 'todas'} onCambiar={(v) => poner({ estado: v === 'todas' ? '' : v as FiltrosNotas['estado'] })}
          pestanas={PESTANAS.map((t) => ({ ...t, contador: d ? nf(d.conteo[t.valor === 'todas' ? 'todos' : t.valor]) : undefined }))} />}>
        {(cerrar) => <ResumenNotas s={st} periodo={periodo} setPeriodo={setPeriodo} filtrar={(c) => { cerrar(); poner(c); irLista(); }} />}
      </FranjaResumen>
      {stErr && !st && <FalloLinea mensaje="No se pudo cargar el resumen" onReintentar={stRe} />}
      <div id="ntLista" className="scroll-mt-20">
        <Lista etiqueta="Lista de notas de evolución">
          <FiltrosNotasBar f={f} op={op} conteo={d?.conteo_evol} q={q} setQ={setQ} poner={poner} quitar={quitar} />
          <BarraHerramientas clase="justify-between print:hidden">
            {sel.length > 0 ? <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Acciones de la selección">
              <ConteoElegidos n={sel.length} />
              <Boton variante="soft" tamano="sm" icono="download" onClick={() => api.zip({ ids: sel })}>Descargar (ZIP)</Boton>
              {p.eliminar && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void eliminar(sel).then((ok) => ok && listo())}>Eliminar</Boton>}
              <Boton variante="ghost" tamano="sm" onClick={() => setSel([])}>Quitar selección</Boton>
            </div> : <span className="text-sm text-muted-foreground"><b className="font-semibold text-foreground tabular-nums">{d ? nf(d.total) : '…'}</b> {d?.total === 1 ? 'nota' : 'notas'}</span>}
            <Actualizado en={lista.en} actualizando={lista.actualizando} onRefrescar={() => { void lista.recargar(); void stRe(); }} />
          </BarraHerramientas>
          {!d && lista.error ? <EstadoCarga q={lista} titulo="No se pudieron cargar las notas" /> : !d ? <Cargando />
            : <TablaNotas d={d} op={op} sel={sel} setSel={setSel} filtrado={hayFiltro} limpiar={quitar} nueva={() => setNueva(true)} rapida={setRapida} listo={listo} />}
          {d && d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={(n) => { url({ p: n > 1 ? n : '' }); irLista(); }} />}
        </Lista>
      </div>
      <Suspense fallback={null}>
        {yaRapida && <VistaRapida nota={rapida} op={op} cerrar={() => setRapida(null)} listo={listo} />}
        {yaNueva && <ModalNueva abierto={nueva} paciente={pacNueva} onCerrar={cerrarNueva} elegir={(o: OrigenBusca) => { setNueva(false); nav(o.origen === 'consulta' ? rutaAtender({ paciente: o.paciente_id }) : api.rutasNotas.nueva(o.origen, o.id)); }} />}
      </Suspense>
    </Pagina>
  );
}
