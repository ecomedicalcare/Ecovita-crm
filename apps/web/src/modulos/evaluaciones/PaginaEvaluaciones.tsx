import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useNavegacion } from '@/marco/navegacion';
import type { EvalFila } from '@ecovita/shared';
import { AccionesCabecera, BarraHerramientas, Boton, CabeceraPagina, Cargando, ConteoElegidos, EstadoCarga, FalloLinea, FranjaResumen, Lista, Pagina, Paginacion, PestanasGoo, hayCapaAbierta, nf, useYaAbierto, type ItemMenu } from '@/kit';
import { usePapeleraDe } from '../papelera/enlace';
import { Actualizado } from '@/components/ecognia/Actualizado';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { eliminarSeleccion, eliminarTodo } from './acciones';
import type { PedidoHistoria } from './historia/PanelHistoria';
import { FiltrosEval } from './Filtros';
import { Pulso, cifrasEval } from './Pulso';
import { TablaEval } from './Tabla';
import { PESTANAS, nombre } from './util';
import { bajarPdf } from './pdf/acciones';
import { pedirEnvio } from './envios/estado';
import { EnviosEval } from './envios/Envios';

// M4: el panel y los modales se bajan la primera vez que se abren
const PanelHistoria = lazy(() => import('./historia/PanelHistoria').then((m) => ({ default: m.PanelHistoria })));
const ModalNueva = lazy(() => import('./ModalNueva').then((m) => ({ default: m.ModalNueva })));
const ModalAgenda = lazy(() => import('./ModalAgenda').then((m) => ({ default: m.ModalAgenda })));

/**
 * Evaluación médica · lista: cifras y «Resumen», pestañas por estado con conteo, filtros en la URL
 * (?tab= ?estado= ?empresa= ?medico= y los demás), tabla que pasa a tarjetas, selección que se mantiene al paginar y se
 * reinicia al cambiar filtros o pestaña, papelera (uno, selección o todo el filtro) y el panel con la historia del paciente.
 */
const CLAVES = ['q', 'tab', 'desde', 'hasta', 'medico', 'empresa', 'evolucion', 'consentimiento'] as const;
const TABS = PESTANAS.map((t) => t.valor) as string[];

export default function PaginaEvaluaciones() {
  const papelera = usePapeleraDe('evaluacion');
  const [sp, setSp] = useSearchParams();
  const tab0 = sp.get('tab') || sp.get('estado') || '';
  const f: api.FiltrosEval = { ...api.FILTROS0, ...Object.fromEntries(CLAVES.map((k) => [k, sp.get(k) ?? ''])),
    tab: TABS.includes(tab0) && tab0 !== 'todas' ? tab0 : '', medico: Number(sp.get('medico')) || 0, empresa: Number(sp.get('empresa')) || 0 };
  const page = Number(sp.get('p')) || 1;
  const [q, setQ] = useState(f.q);
  const [sel, setSel] = useState<number[]>([]);
  const [hist, setHist] = useState<PedidoHistoria | null>(null);
  const [nueva, setNueva] = useState(false);
  const [agenda, setAgenda] = useState(false);
  // map-4: «Nueva evaluación» del menú propio llega como ?nueva=1
  const { key } = useLocation(), enApps = useNavegacion() === 'apps';
  useEffect(() => { if (sp.has('nueva')) { setNueva(true); setSp((s) => { s.delete('nueva'); return s; }, { replace: true }); } }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const yaHist = useYaAbierto(!!hist), yaNueva = useYaAbierto(nueva), yaAgenda = useYaAbierto(agenda);
  const { datos: op, error: opErr, recargar: opRe } = useConsulta(api.CLAVE_OPC, api.opciones);
  const kp = api.clavePulso(f);
  const { datos: pul, error: pulErr, recargar: pulRe } = useConsulta(kp, () => api.pulso(kp), { mantener: true, cadaMs: 60_000 });
  const kl = api.claveLista(f, page);
  const lista = useConsulta(kl, () => api.lista(kl), { mantener: true, cadaMs: 60_000 });
  const poner = (c: Partial<Record<(typeof CLAVES)[number] | 'p', string | number>>, limpiarSel = true) => {
    const n = new URLSearchParams(window.location.search); // lo que hay ahora: la búsqueda llega 0,3 s después y no borra el filtro recién tocado (BTN-001)
    n.delete('estado');
    for (const [k, v] of Object.entries({ p: '', ...c })) { if (v === '' || v === 0 || v == null || (k === 'tab' && v === 'todas')) n.delete(k); else n.set(k, String(v)); }
    setSp(n, { replace: true });
    if (limpiarSel) setSel([]);
  };
  const quitar = () => { setQ(''); poner({ q: '', desde: '', hasta: '', medico: 0, empresa: 0, evolucion: '', consentimiento: '', tab: '' }); };
  const irLista = () => document.getElementById('emLista')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const pedida = useRef(f.q);
  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.q) { pedida.current = q.trim(); poner({ q: q.trim() }); } }, 320); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  // Si la búsqueda cambia desde fuera de la caja (menú lateral, «Atrás»), la caja dice lo mismo que la lista (BTN-002)
  useEffect(() => { if (f.q !== pedida.current) { pedida.current = f.q; setQ(f.q); } }, [f.q]);
  useEffect(() => { // «/» enfoca la búsqueda (una casilla marcada no lo bloquea)
    const k = (e: KeyboardEvent) => {
      const ae = document.activeElement as HTMLInputElement | null;
      const escribiendo = ae?.isContentEditable || /TEXTAREA|SELECT/.test(ae?.tagName ?? '') || (ae?.tagName === 'INPUT' && !/checkbox|radio|button|submit/.test(ae.type));
      if (e.key === '/' && !escribiendo && !hayCapaAbierta()) { e.preventDefault(); document.getElementById('emBuscar')?.focus(); }
    };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, []);

  if (!op && opErr) return <Pagina><EstadoCarga q={{ cargando: false, error: opErr, recargar: opRe }} titulo="No se pudo abrir Evaluación médica" /></Pagina>;
  if (!op) return <Pagina><Cargando /></Pagina>;
  const d = lista.datos, p = op.perm;
  const hayFiltro = CLAVES.some((k) => k !== 'tab' && !!f[k]);
  const historia = (e: EvalFila) => setHist({ pid: e.paciente.id, evalId: e.id, nombre: nombre(e.paciente) });
  const todoFiltro = { todo: true as const, f: f as unknown as Record<string, string | null> };
  const zip = () => pedirEnvio({ tipo: 'zip', origen: todoFiltro });
  const masivas: ItemMenu[] = [
    { ico: 'package', txt: 'Descargar todo el filtro (ZIP)', fn: zip },
    p.empresas && p.entregar && { ico: 'mail', txt: 'Enviar a empresas (todo el filtro)', fn: () => pedirEnvio({ tipo: 'empresas', origen: todoFiltro }) },
    { ico: 'calendar-plus', txt: 'Evaluaciones desde la Agenda…', fn: () => setAgenda(true) },
    papelera, p.eliminar && '-',
    p.eliminar && { ico: 'trash-2', txt: 'Eliminar todo el filtro…', danger: true, fn: () => void eliminarTodo(f, d?.total ?? 0).then((ok) => ok && poner({}, true)) },
  ];
  const irTab = (t: string) => { poner({ tab: t }); irLista(); };
  return (
    <Pagina>
      <CabeceraPagina icono="stethoscope" titulo="Evaluación médica" sub="Evaluaciones generales y de salud ocupacional, con su vigencia y su envío a pacientes y empresas."
        acciones={<AccionesCabecera celular={[]} mas={masivas} etiquetaMas="Más opciones">
          {p.crear && !enApps && <Boton variante="primary" icono="plus" onClick={() => setNueva(true)}>Nueva evaluación</Boton>}
        </AccionesCabecera>} />
      <FranjaResumen tarjetas titulo="Resumen de evaluaciones" cifras={cifrasEval(pul, irTab)}
        pestanas={<PestanasGoo etiqueta="Estado de la evaluación" activa={f.tab || 'todas'} onCambiar={(v) => poner({ tab: v })}
          pestanas={PESTANAS.map((t) => ({ ...t, contador: pul?.tabs[t.valor] ? nf(pul.tabs[t.valor]) : undefined, aviso: t.valor === 'vencida' && pul?.tabs.vencida ? 'danger' as const : undefined }))} />}>
        {(cerrar) => <Pulso d={pul} hayEmpresas={op.empresas.length > 0} irTab={(t) => { cerrar(); irTab(t); }} irEmpresa={(id) => { cerrar(); poner({ empresa: id }); irLista(); }} />}
      </FranjaResumen>
      {pulErr && !pul && <FalloLinea mensaje="No se pudo cargar el resumen" onReintentar={pulRe} />}
      <div id="emLista" className="scroll-mt-20">
        <Lista etiqueta="Lista de evaluaciones">
          <FiltrosEval f={f} op={op} q={q} setQ={setQ} poner={poner} quitar={quitar} />
          <BarraHerramientas clase="justify-between print:hidden">
            {sel.length > 0 ? <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Acciones de la selección">
              <ConteoElegidos n={sel.length} />
              <Boton variante="soft" tamano="sm" icono="download" onClick={() => (sel.length === 1 ? void bajarPdf(sel[0]!) : pedirEnvio({ tipo: 'zip', origen: { ids: sel } }))}>{sel.length > 1 ? `${nf(sel.length)} PDF (ZIP)` : 'PDF'}</Boton>
              {p.empresas && p.entregar && <Boton variante="ghost" tamano="sm" icono="building-2" onClick={() => pedirEnvio({ tipo: 'empresas', origen: { ids: sel } })}>Enviar a empresas</Boton>}
              {p.eliminar && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void eliminarSeleccion(sel).then((ok) => ok && setSel([]))}>Eliminar</Boton>}
              <Boton variante="ghost" tamano="sm" onClick={() => setSel([])}>Quitar selección</Boton>
            </div> : <span className="text-sm text-muted-foreground"><b className="font-semibold text-foreground tabular-nums">{d ? nf(d.total) : '…'}</b> {d?.total === 1 ? 'evaluación' : 'evaluaciones'}</span>}
            <Actualizado en={lista.en} actualizando={lista.actualizando} onRefrescar={() => { void lista.recargar(); void pulRe(); }} />
          </BarraHerramientas>
          {!d && lista.error ? <EstadoCarga q={lista} titulo="No se pudo cargar la lista" /> : !d ? <Cargando />
            : <TablaEval d={d} op={op} sel={sel} setSel={setSel} filtrado={hayFiltro || !!f.tab} limpiar={quitar} nueva={() => setNueva(true)} historia={historia}
              borrado={(id) => setSel((s) => s.filter((x) => x !== id))} />}
          {d && d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={(n) => { poner({ p: n > 1 ? n : '' }, false); irLista(); }} />}
        </Lista>
      </div>
      <Suspense fallback={null}>
        {yaHist && <PanelHistoria pedido={hist} op={op} onCerrar={() => setHist(null)} />}
        {yaNueva && <ModalNueva registrar={p.crearPaciente} abierto={nueva} onCerrar={() => setNueva(false)} />}
        {yaAgenda && <ModalAgenda abierto={agenda} cerrar={() => setAgenda(false)} />}
      </Suspense>
      <EnviosEval />
    </Pagina>
  );
}
