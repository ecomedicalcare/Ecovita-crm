import { CabeceraPagina, Cargando, FalloLinea, Pagina, useYaAbierto } from '@/kit';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { useNavegacion } from '@/marco/navegacion';
import type { CitaAgenda } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, PestanasGoo, abrirMenu, useMedia, hayCapaAbierta, usePaleta } from '@/kit';
import { useConsulta, useVista } from '@/lib/consulta';
import * as api from './api';
import { sembrarAgenda } from './pantalla';
import { ejecutar, moverCita } from './acciones';
import { Filtros, Franja } from './Cabecera';
import { Pie, type ClaveLg } from './Pie';
import { SIN_FAB, Zafacon, useBorradas } from './Zafacon';
import { Detalle } from './Detalle';
import type { PedidoCita } from './cita/ModalCita';
import { separar } from './cita/estado';
import { Tarjeta, type Rapida } from './Tarjeta';
import type { PedidoCobro } from './cobro/ModalCobro';
import { imprimirCierreDirecto, useCierreAuto } from './cierre/auto';
import { ResumenVista } from './ResumenVista';
import { TotalesDia } from './TotalesDia';
import { DiaCitas } from './DiaCitas';
import { exportarAnual } from './reporte/exportar';
import { AvisoTareas } from '../tareas/AvisoTareas';
import { useTareasAgenda } from './tareas/useTareasAgenda';
import { TareasDia, TareasPeriodo } from './tareas/ChipTarea';
import { columnasDe } from './columnas';
import { GRUPO, SEPARADOR } from './clases';
import { cn } from '@/lib/utils';
import { periodoDe, useFilasBarra } from './barra';
import { useEnlaces } from './enlaces';
import { AvisoInsumos } from './AvisoInsumos';
import { AvisoFacturas } from './AvisoFacturas';
import { diaCorto, etiquetaPeriodo, fechaLargaHoy, horarioDe, mover } from './util';
import { Mes } from './vistas/Mes';
import { Anio } from './vistas/Anio';
import { marcasMedicos } from './vistas/Bloque';
import { Lista, Sala } from './vistas/Lista';
import { Rejilla } from './vistas/Rejilla';

// M4 (rapidez): modales y paneles en su propio archivo; se bajan la primera vez que se abren
const CompartirTv = lazy(() => import('./tv/CompartirTv').then((m) => ({ default: m.CompartirTv })));
const ModalExportar = lazy(() => import('./reporte/ModalExportar').then((m) => ({ default: m.ModalExportar })));
const ModalCita = lazy(() => import('./cita/ModalCita').then((m) => ({ default: m.ModalCita })));
const ListaEspera = lazy(() => import('./ListaEspera').then((m) => ({ default: m.ListaEspera })));
const ModalCobro = lazy(() => import('./cobro/ModalCobro').then((m) => ({ default: m.ModalCobro })));
const PanelCierre = lazy(() => import('./cierre/PanelCierre').then((m) => ({ default: m.PanelCierre })));
const PanelAvisos = lazy(() => import('./avisos/PanelAvisos').then((m) => ({ default: m.PanelAvisos })));

/**
 * Agenda = agenda.php, rediseñada a todo el ancho (sin panel lateral): franja de hoy, una barra de mando (vistas,
 * período, buscador y filtros), el calendario y el detalle de la cita en un panel que se desliza. Las herramientas
 * de uso ocasional viven en «Más». Atajos: 1–7 vistas · ← → período · T hoy · / buscar.
 * Auditoría y decisiones de diseño: docs/modulos/agenda.md.
 */
const VISTAS: [string, string, string][] = [
  ['day', 'Día', 'calendar-clock'], ['week', 'Semana', 'calendar-range'], ['month', 'Mes', 'calendar'], ['year', 'Año', 'calendar-days'],
  ['list', 'Lista', 'list'], ['medicos', 'Médicos', 'stethoscope'], ['sala', 'Sala', 'armchair'],
];

export function PaginaAgenda() {
  const navegar = useNavigate();
  const { puede } = useAuth();
  const enApps = useNavegacion() === 'apps'; // map-4: «Nueva cita» ya está en el menú propio de arriba
  const { datos: op, error: errOp, recargar: recargarOp } = useConsulta(api.CLAVE_OPCIONES, api.opciones, { frescoMs: 120_000 });
  const hoy = op?.hoy ?? new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
  // ?vista= de la URL manda al cargar o al abrir un enlace (PestanasGoo la escribe al cambiar)
  // map-4: también al cambiar la URL sin salir de la Agenda (el menú propio de la vista aplicaciones enlaza cada vista)
  const { search, key } = useLocation(); // key: PestanasGoo cambia ?vista con replaceState, sin que el enrutador lo vea
  const vUrl = new URLSearchParams(search).get('vista');
  const deUrl = VISTAS.some((x) => x[0] === vUrl) ? vUrl! : null;
  const [vista, setVista] = useVista('agenda:vista', deUrl ?? 'day');
  useEffect(() => { if (deUrl && deUrl !== vista) setVista(deUrl); }, [deUrl, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const [fecha, setFecha] = useVista('agenda:fecha', '');
  const [f, setF] = useVista('agenda:filtros', api.FILTROS_INICIO);
  const [rango, setRango] = useVista<[string, string]>('agenda:lista', ['', '']);
  const [filtradas, setFiltradas] = useState<CitaAgenda[] | null>(null);
  const [foco, setFoco] = useState<ClaveLg | null>(null);
  const [fijo, setFijo] = useState<ClaveLg | null>(null);
  const [sel, setSel] = useState<CitaAgenda | null>(null);
  const [borradasAb, setBorradasAb] = useState(false);
  const sinFab = useMedia(SIN_FAB), nBorradas = useBorradas().rows.length;
  const [rapida, setRapida] = useState<Rapida | null>(null);
  const verRapida = useCallback((c: CitaAgenda, el?: HTMLElement | null) => setRapida({ c, el: el ?? null }), []);
  const cerrarRapida = useCallback(() => setRapida(null), []);
  const [nueva, setNueva] = useState<PedidoCita | null>(null);
  // map-4: «Nueva cita» del menú propio llega como ?nueva=1; abre el formulario y quita el parámetro
  useEffect(() => {
    if (!op?.perm.crear || !new URLSearchParams(search).has('nueva')) return;
    setNueva({ fecha: vista === 'sala' ? hoy : fecha || hoy });
    const n = new URLSearchParams(search); n.delete('nueva');
    navegar({ search: n.toString() }, { replace: true });
  }, [search, op?.perm.crear]); // eslint-disable-line react-hooks/exhaustive-deps
  const [espera, setEspera] = useState(false);
  const fe = fecha || hoy;
  const fechaVista = vista === 'sala' ? hoy : fe;
  const clave = api.claveEventos(vista, fechaVista, f, vista === 'list' ? rango[0] || undefined : undefined, vista === 'list' ? rango[1] || undefined : undefined);
  // cap-2 (LAT-005): al abrir o cambiar de vista, todo lo de la Agenda en una sola petición (pantalla.ts)
  useMemo(() => vista !== 'year' && sembrarAgenda({ eventos: clave, insumos: puede('puede_ver_inventario') ? fechaVista : null,
    tareas: puede('puede_ver_tareas') && ['day', 'week', 'month', 'list'].includes(vista) }), [clave]); // eslint-disable-line react-hooks/exhaustive-deps
  const ev = useConsulta(clave, () => api.eventos(clave), { mantener: true, activa: vista !== 'year', cadaMs: ['sala', 'day', 'medicos'].includes(vista) ? 20_000 : 60_000 });
  /** Tareas del período visible (agenda-tareas.js): fila «Tareas» en Día y Semana, chips en Mes y bloque en Lista. */
  const ta = useTareasAgenda(ev.datos?.desde, ev.datos?.hasta, !!op?.perm.tareas && ['day', 'week', 'month', 'list'].includes(vista), () => navegar('/tareas'));
  const y = fe.slice(0, 4);
  const an = useConsulta(api.claveAnio(Number(y)), () => api.anio(Number(y)), { activa: vista === 'year', mantener: true, cadaMs: 60_000 });
  const claveRes = api.claveResumen(`${y}-01-01`, `${y}-12-31`);
  const resAnio = useConsulta(claveRes, () => api.resumen(claveRes), { activa: vista === 'year', mantener: true, cadaMs: 60_000 });
  const { series } = usePaleta();
  const marcas = useMemo(() => marcasMedicos(op?.medicos ?? [], series), [op, series]);
  const { datos: k } = useConsulta(api.CLAVE_KPIS, api.kpis, { cadaMs: 30_000, mantener: true });
  // pon-4b (A12): quién de los médicos ya está en el centro (solo en «Médicos» y hoy)
  const { datos: enC } = useConsulta(api.CLAVE_EN_CENTRO, api.enCentro, { activa: vista === 'medicos' && fe === hoy, cadaMs: 60_000, mantener: true });
  const presentes = useMemo(() => new Map((enC ?? []).map((x) => [x.medico_id, x.desde])), [enC]);
  const citas = useMemo(() => ev.datos?.citas ?? [], [ev.datos]);
  const fest = ev.datos?.festivos ?? {};
  const poner = useCallback((c: Partial<api.FiltrosAgenda>) => setF((a) => ({ ...a, ...c })), [setF]);
  const [cobro, setCobro] = useState<PedidoCobro | null>(null);
  const [cierreAb, setCierreAb] = useState(false);
  const [cierreDe, setCierreDe] = useState<{ p: api.PeriodoCierre; f: string; medico?: number } | undefined>();
  const abrirCierre = useCallback((p: api.PeriodoCierre, f: string, medico?: number) => { setCierreDe({ p, f, medico }); setCierreAb(true); }, []);
  const imprimirMedico = useCallback((m: number) => void imprimirCierreDirecto(fe, m, () => abrirCierre('dia', fe, m)), [fe, abrirCierre]);
  useCierreAuto(useCallback((f: string) => abrirCierre('dia', f), [abrirCierre]));
  /** Impresora de la vista (Día, Semana, Mes y «Atendidas» de la Sala): el cierre de ese período, directo a la impresora. */
  const imprimirVista = () => {
    const p = periodoDe(vista), f0 = vista === 'sala' ? hoy : fe;
    const [d, h] = p === 'dia' ? [f0, f0] : [ev.datos?.desde ?? f0, ev.datos?.hasta ?? f0];
    void imprimirCierreDirecto(f0, 0, () => abrirCierre(p, f0), { p, desde: d, hasta: h, nombre: vista === 'sala' ? 'hoy' : etiquetaPeriodo(vista, fe, d, h) });
  };
  useEnlaces(op, setSel, setNueva, setFecha);
  const barra = useRef<HTMLDivElement>(null);
  useFilasBarra(barra);
  const [avisosAb, setAvisosAb] = useState(false);
  const [tvAb, setTvAb] = useState(false);
  const [expAb, setExpAb] = useState(false);
  const ya = { cita: useYaAbierto(!!nueva), espera: useYaAbierto(espera), cobro: useYaAbierto(!!cobro), cierre: useYaAbierto(cierreAb), avisos: useYaAbierto(avisosAb), tv: useYaAbierto(tvAb), exp: useYaAbierto(expAb) };
  const accion = useCallback((c: CitaAgenda, a: Parameters<typeof ejecutar>[1]) => void ejecutar(c, a, {
    irRegistro: (id) => navegar(`/pacientes/nuevo?cita=${id}`), editar: (id) => { setSel(null); setNueva({ id }); }, cerrar: () => setSel(null), cobrar: setCobro,
    sinFactura: puede('puede_atender_sin_factura'), // fin-13e
  }), [navegar, puede]);
  const cambiarVista = useCallback((v: string) => { setVista(v); setFoco(null); setFijo(null); }, [setVista]);
  const irDia = (d: string) => { setFecha(d); cambiarVista('day'); };
  const [diaVer, setDiaVer] = useState<string | null>(null); // ventana con las citas del día (Semana, Mes, Año)
  /** Arrastrar una cita en la rejilla: nueva hora (y médico en «Médicos»); si choca, pregunta. */
  const arrastrar = useCallback((c: CitaAgenda, d: string, h: string, m: number | null, dur?: number) => moverCita(c, d, h, m, { duracion: dur, sobrecupo: !!op?.perm.sobrecupo }), [op]);

  // Atajos de teclado (los del CRM): 1–7 vistas, ← → período, T hoy, / buscar
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(t.tagName) || t.isContentEditable || hayCapaAbierta()) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 7) cambiarVista(VISTAS[n - 1]![0]);
      else if (e.key === 'ArrowLeft' && vista !== 'sala' && vista !== 'list') setFecha(mover(vista, fe, -1));
      else if (e.key === 'ArrowRight' && vista !== 'sala' && vista !== 'list') setFecha(mover(vista, fe, 1));
      else if (e.key.toLowerCase() === 't') setFecha(hoy);
      else if (e.key === '/') { e.preventDefault(); document.querySelector<HTMLInputElement>('.ag-busca input')?.focus(); }
      else return;
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [vista, fe, hoy, cambiarVista, setFecha]);

  const mas = (b: HTMLElement) => abrirMenu(b, [
    op?.perm.tareas && { ico: 'list-todo', txt: 'Tareas', fn: () => navegar('/tareas') },
    op?.perm.eliminar && sinFab && { ico: 'trash-2', txt: `Zafacón${nBorradas ? ` (${nBorradas})` : ''}`, fn: () => setBorradasAb(true) },
    '-',
    puede('puede_ver_facturas') && { ico: 'calendar-range', txt: 'Reporte anual sin conexión', fn: () => void exportarAnual(Number(fe.slice(0, 4))) },
    { ico: 'download', txt: 'Exportar o imprimir', fn: () => setExpAb(true) },
  ]);

  const cuerpo = () => {
    // M4: si las opciones no cargan, se dice y se puede reintentar (antes el esqueleto quedaba para siempre)
    if (!op) return errOp ? <FalloLinea mensaje={errOp} onReintentar={recargarOp} /> : <Cargando />;
    if (vista === 'month') return <Mes fecha={fe} hoy={hoy} citas={citas} festivos={fest} horarios={op.horarios} marcas={marcas} abrir={verRapida} irDia={setDiaVer}
      mover={op.perm.editar ? arrastrar : undefined} papelera={op.perm.eliminar ? (c) => accion(c, 'papelera') : undefined} tareas={ta ? (d, n) => <TareasDia ta={ta} fecha={d} max={n} /> : undefined} />;
    if (vista === 'year') return <Anio fecha={fe} hoy={hoy} d={an.datos} r={resAnio.datos} horarios={op.horarios} irDia={setDiaVer} irMes={(m) => { setFecha(m); cambiarVista('month'); }} cambiarAnio={(dir) => setFecha(mover('year', fe, dir))} />;
    if (vista === 'list') return <>{ta && <TareasPeriodo ta={ta} />}<Lista citas={citas} hoy={hoy} abrir={setSel} desde={ev.datos?.desde ?? ''} hasta={ev.datos?.hasta ?? ''} rango={(d, h) => setRango([d, h])} alFiltrar={setFiltradas} centro="Agenda" /></>;
    if (vista === 'sala') return <Sala citas={citas} abrir={setSel} accion={(c, p) => accion(c, p)} puede={op.perm.cambiarEstado} imprimir={imprimirVista} />;
    const h = horarioDe(fe, op.horarios);
    return <Rejilla columnas={columnasDe(vista, fe, hoy, citas, fest, op, f.medico, setDiaVer, imprimirMedico, presentes)} inicio={h.inicio} fin={h.fin} slot={op.slot} abrir={verRapida} clase={`is-${vista}`} verDia={setDiaVer}
      crear={op.perm.crear ? (d, h, m, dur) => setNueva({ fecha: d, hora: h, medico: m, prefill: dur ? { duracion_manual: String(dur) } : undefined }) : undefined}
      mover={op.perm.editar ? arrastrar : undefined} papelera={op.perm.eliminar ? (c) => accion(c, 'papelera') : undefined} marcas={marcas} detalle={vista === 'day' || vista === 'medicos'}
      tareas={ta && (vista === 'day' || vista === 'week') ? { hay: ta.todas.length > 0, dia: (d) => <TareasDia ta={ta} fecha={d} max={vista === 'week' ? 3 : undefined} /> } : undefined} />;
  };

  return (
    <Pagina clase="ag-page min-h-0 p-0 [&_b]:tabular-nums [&_small]:tabular-nums print:overflow-visible print:border-border print:bg-white print:shadow-none print:color-exacto">
      {/* Título, fecha de hoy y «Nueva cita» siempre en la misma línea; los KPIs debajo. Encabezado del kit (S7, HOM-015, RES-006) */}
      <header className="flex flex-col gap-2">
        <CabeceraPagina icono="calendar" titulo="Agenda" sub={fechaLargaHoy(hoy)} clase="mb-0 gap-x-4 gap-y-2" claseTexto="min-w-0" claseSub="mt-2"
          claseAcciones="flex-none print:hidden max-sm:w-full max-sm:*:flex-auto max-sm:*:justify-center"
          acciones={op?.perm.crear && !enApps && <Boton variante="primary" icono="calendar-plus" onClick={() => setNueva({ fecha: vista === 'sala' ? hoy : fe })}>Nueva cita</Boton>} />
        <Franja k={k} sigue={k?.sigue ?? null} />
        <AvisoInsumos fecha={vista === 'sala' ? hoy : fe} />
        <AvisoFacturas />
      </header>
      {/* Orden del CRM (Carlos, 7-dic): pestañas de vista → filtros y herramientas → calendario. */}
      <PestanasGoo className="relative z-1 print:hidden" pestanas={VISTAS.map(([v, l, ico]) => ({ valor: v, etiqueta: l, icono: ico, contador: v === 'sala' && k ? k.hoy.en_sala + k.hoy.en_atencion || undefined : undefined }))}
        activa={vista} onCambiar={cambiarVista} etiqueta="Vista del calendario" url="vista" />
      {/* Revisión impecable (Carlos, 2-dic): el buscador va primero y ocupa el espacio libre (su fila
          en pantallas medianas; una sola fila en las grandes); en el celular, herramientas → resumen → buscador. Las vistas van a todo el ancho debajo. */}
      <div className="ag-herr @container relative z-45 flex flex-wrap items-center justify-between gap-y-2 rounded-2xl border border-border bg-card p-2 shadow-sm print:hidden" ref={barra}>
        <nav className={cn(GRUPO, 'flex-initial @2xl:pl-0 @7xl:pl-3 @7xl:before:absolute @7xl:before:inset-y-1.5 @7xl:before:left-0 @7xl:before:w-px @7xl:before:bg-border @max-2xl:grid @max-2xl:grid-cols-2 @max-2xl:pt-0 @max-3xs:grid-cols-1 [&_[data-slot=button]]:font-semibold max-sm:[&_[data-slot=button]]:text-xs @max-2xl:[&_[data-slot=button]]:min-w-0 @max-2xl:[&_[data-slot=button]]:justify-center @max-2xl:[&_[data-slot=button]]:h-auto @max-2xl:[&_[data-slot=button]]:min-h-9 pointer-coarse:[&_[data-slot=button]]:min-h-12 @max-2xl:[&_[data-slot=button]]:whitespace-normal @max-2xl:[&_[data-slot=button]]:text-center @max-2xl:[&_[data-slot=button]]:leading-tight')} aria-label="Herramientas de la agenda">
          <Boton variante="ghost" tamano="sm" icono="hourglass" onClick={() => setEspera(true)}>Lista de espera</Boton>
          <Boton variante="ghost" tamano="sm" icono="receipt" onClick={() => abrirCierre(periodoDe(vista), vista === 'sala' ? hoy : fe)}>Cierre de caja</Boton>
          <Boton variante="ghost" tamano="sm" icono="send" onClick={() => setAvisosAb(true)}>Avisos y recordatorios</Boton>
          {(op?.perm.cambiarEstado || op?.perm.configurar) && <Boton variante="ghost" tamano="sm" icono="monitor" onClick={() => setTvAb(true)}>Pantalla TV</Boton>}{/* ag-5 R1 */}
        </nav>
        <div className={cn(GRUPO, SEPARADOR, '@max-2xl:justify-between')}>
          <ResumenVista vista={vista} fecha={vista === 'sala' ? hoy : fe} desde={ev.datos?.desde} hasta={ev.datos?.hasta} medico={f.medico} />
          <BotonIcono icono="ellipsis" etiqueta="Más herramientas" onClick={(e) => mas(e.currentTarget)} />
        </div>
        <div className={cn(GRUPO, SEPARADOR, 'flex-1 basis-72 @2xl:order-first @2xl:basis-full @2xl:pl-0 @2xl:before:hidden @7xl:basis-72 @max-2xl:max-w-none')}><Filtros f={f} poner={poner} op={op} /></div>
      </div>
      <section className="ag-cal leyenda relative z-1 overflow-hidden rounded-2xl border border-border bg-card print:overflow-visible print:border-border print:bg-white print:shadow-none" data-lg={foco ?? fijo ?? undefined} aria-busy={ev.actualizando}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border p-4">
          {/* La Lista tiene su propio rango con su «Hoy»: las flechas movían la fecha a escondidas (BTN-002) */}
          {vista !== 'sala' && vista !== 'list' && (
            <div className="flex items-center gap-2 print:hidden">
              <BotonIcono icono="chevron-left" etiqueta="Período anterior (←)" onClick={() => setFecha(mover(vista, fe, -1))} />
              <Boton variante="ghost" tamano="sm" disabled={fe === hoy} onClick={() => setFecha(hoy)}>Hoy</Boton>
              <BotonIcono icono="chevron-right" etiqueta="Período siguiente (→)" onClick={() => setFecha(mover(vista, fe, 1))} />
            </div>
          )}
          <h2 className="m-0 text-lg font-extrabold text-balance" aria-live="polite" hidden={vista === 'year'}>{vista === 'sala' ? `Sala de espera · ${diaCorto(hoy)}` : etiquetaPeriodo(vista, fe, ev.datos?.desde, ev.datos?.hasta)}</h2>
          {vista === 'list' && filtradas && <TotalesDia citas={filtradas} desde="0000-00-00" hasta="9999-12-31" etiqueta="de la lista" general />}
          {(vista === 'day' || vista === 'week' || vista === 'month') && (() => {
            const [d, h] = vista === 'day' ? [fe, fe] : vista === 'month' ? [`${fe.slice(0, 7)}-01`, `${fe.slice(0, 7)}-31`] : [ev.datos?.desde ?? fe, ev.datos?.hasta ?? fe];
            const impr = <BotonIcono className="print:hidden" icono="printer" etiqueta={`Imprimir el cierre de caja de ${vista === 'day' ? 'este día' : vista === 'week' ? 'esta semana' : 'este mes'}`} onClick={imprimirVista} />;
            return <TotalesDia citas={ev.datos?.citas ?? []} desde={d} hasta={h} etiqueta={vista === 'day' ? 'del día' : vista === 'week' ? 'de la semana' : 'del mes'} accion={impr} />;
          })()}
        </div>
        {ev.error && !ev.datos ? <FalloLinea mensaje={ev.error} onReintentar={ev.recargar} /> : cuerpo()}
        {vista !== 'year' && <Pie citas={citas} festivos={Object.keys(fest).length} foco={foco} fijo={fijo} setFoco={setFoco} setFijo={setFijo} cargando={ev.actualizando} />}
      </section>
      {op && <Tarjeta r={rapida && { ...rapida, c: ev.datos?.citas.find((x) => x.id === rapida.c.id) ?? rapida.c }} op={op} hoy={hoy} onCerrar={cerrarRapida} accion={accion} detalle={setSel} />}
      {op && <DiaCitas fecha={diaVer} filtros={f} marcas={marcas} onCerrar={() => setDiaVer(null)} abrirCita={setSel} irDia={irDia} />}
      {op && <Detalle base={sel} op={op} hoy={hoy} onCerrar={() => setSel(null)} accion={accion} />}
      <Suspense fallback={null}>
      {op && ya.espera && <ListaEspera abierto={espera} op={op} onCerrar={() => setEspera(false)} agendar={(e) => {
        const [n, a] = separar(e.nombre);
        setEspera(false);
        setNueva({ fecha: hoy, medico: e.medico_id, esperaId: e.id, prefill: { paciente_id: e.paciente_id, nombre: n, apellido: a, telefono: e.telefono ?? '', email: e.email ?? '',
          estudios: [{ item_id: op.estudios.find((x) => x.nombre === e.estudio)?.id ?? null, estudio: e.estudio ?? '', costo: '', medico_id: null, descuento_tipo: 'ninguno', descuento_valor: '', cobertura: '' }] } });
      }} />}
      {ya.cobro && <ModalCobro pedido={cobro} onCerrar={() => setCobro(null)} />}
      {op && ya.cierre && <PanelCierre abierto={cierreAb} op={op} inicio={cierreDe} onCerrar={() => setCierreAb(false)} />}
      {op?.perm.eliminar && <Zafacon lista={borradasAb} onLista={setBorradasAb} />}
      {op?.perm.tareas && <AvisoTareas enAgenda />}
      {ya.exp && <ModalExportar abierto={expAb} onCerrar={() => setExpAb(false)} f={f} op={op} vista={VISTAS.find((x) => x[0] === vista)?.[1] ?? ''}
        desde={vista === 'sala' ? hoy : ev.datos?.desde ?? fe} hasta={vista === 'sala' ? hoy : ev.datos?.hasta ?? fe} />}
      {ya.tv && <CompartirTv abierto={tvAb} onCerrar={() => setTvAb(false)} puedeLlamar={!!op && (op.perm.cambiarEstado || op.perm.configurar)} />}
      {op && ya.avisos && <PanelAvisos abierto={avisosAb} op={op} onCerrar={() => setAvisosAb(false)} />}
      {op && ya.cita && <ModalCita pedido={nueva} op={op} onCerrar={() => setNueva(null)} alGuardar={() => undefined} />}
      </Suspense>
    </Pagina>
  );
}
