import { Suspense, lazy, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FILTROS_EMP0, filtrosEmpSchema, type FiltrosEmp } from '@ecovita/shared';
import { AccionesCabecera, BarraHerramientas, BarraLista, Boton, BotonEnlace, Buscador, CabeceraPagina, Cargando, ConteoElegidos, EstadoCarga, FranjaResumen, Pagina, Paginacion, PestanasGoo, Seleccion, Tarjeta as TarjetaKit, Vacio, confirmar, hayCapaAbierta, nf, toast, useYaAbierto } from '@/kit';
import { Actualizado } from '@/components/ecognia/Actualizado';
import { Checkbox } from '@/components/ui/checkbox';
import { useConsulta } from '@/lib/consulta';
import { EnviosEval } from '../evaluaciones/envios/Envios';
import { aPapelera } from './acciones';
import * as api from './api';
import { Jornadas, Pulso, cifrasEmp } from './Pulso';
import { Tarjeta } from './Tarjeta';
import { CUADRICULA } from './clases';

// M4: el formulario y los modales se bajan la primera vez que se abren
const FormEmpresa = lazy(() => import('./FormEmpresa').then((m) => ({ default: m.FormEmpresa })));
const ModalPapelera = lazy(() => import('./ModalPapelera').then((m) => ({ default: m.ModalPapelera })));
const ModalPlantillas = lazy(() => import('./ModalPlantillas').then((m) => ({ default: m.ModalPlantillas })));
/** «Todos» como valor propio: la lista desplegable no admite el valor vacío. */
const TODOS = '_todos';

/**
 * Empresas · Salud ocupacional: tarjetas de cifra con su «Resumen» (plantilla de página), pestañas por estado, filtros
 * en la dirección (búsqueda con «/», sector, correo, orden), selección y «Eliminar todo» del filtro, tarjetas de
 * empresa, paginación de 12 y el formulario en modal.
 */
const ESTADOS = [['', 'Todas', 'building-2'], ['1', 'Activas', 'circle-check'], ['0', 'Inactivas', 'circle-pause']] as const;
export function PaginaEmpresas() {
  const [sp, setSp] = useSearchParams();
  const f: FiltrosEmp = filtrosEmpSchema.parse(Object.fromEntries(sp));
  const poner = (c: Partial<FiltrosEmp>) => {
    const n = { ...f, p: 1, ...c };
    const s = new URLSearchParams();
    for (const [k, v] of Object.entries(n)) if (v !== '' && v !== (FILTROS_EMP0 as Record<string, unknown>)[k]) s.set(k, String(v));
    setSp(s, { replace: true });
  };
  const [q, setQ] = useState(f.q);
  useEffect(() => { const t = window.setTimeout(() => q !== f.q && poner({ q }), 350); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // «/» enfoca la búsqueda
    const t = (e: KeyboardEvent) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName) && !(e.target as HTMLElement).isContentEditable && !hayCapaAbierta()) (e.preventDefault(), document.getElementById('empBuscar')?.focus()); };
    document.addEventListener('keydown', t); return () => document.removeEventListener('keydown', t);
  }, []);
  const { datos: d, error, cargando, actualizando, en, recargar } = useConsulta(api.claveLista(f), () => api.listar(f), { mantener: true, cadaMs: 120_000 });
  const [sel, setSel] = useState<number[]>([]);
  useEffect(() => setSel([]), [sp]);
  const [form, setForm] = useState<{ id: number } | null>(null);
  const [modal, setModal] = useState<'' | 'plantillas' | 'papelera'>('');
  const perm = d?.perm;
  const yaForm = useYaAbierto(!!form), yaPl = useYaAbierto(modal === 'plantillas'), yaPap = useYaAbierto(modal === 'papelera');
  // ?nuevo=1 (hoja «Crear», app-3): abre «Nueva empresa» cuando llegan los permisos (o falla la consulta) y se quita de la URL
  useEffect(() => {
    if ((!perm && !error) || !sp.get('nuevo')) return;
    if (perm?.crear) setForm({ id: 0 });
    const n = new URLSearchParams(sp);
    n.delete('nuevo');
    setSp(n, { replace: true });
  }, [perm, error, sp, setSp]);
  const hayFiltros = !!(f.q || f.sector || f.correo);
  const paginas = d ? Math.max(1, Math.ceil(d.total / d.porPagina)) : 1;
  const ids = d?.filas.map((x) => x.id) ?? [];
  const todasSel = ids.length > 0 && ids.every((x) => sel.includes(x));

  const eliminarTodo = async () => {
    if (!d?.total) return;
    const r = await confirmar({ title: '¿Mover TODAS las empresas del filtro a la papelera?', icon: 'warning', input: 'text', inputPlaceholder: 'Motivo (opcional)',
      html: `Se moverán las <b>${d.total}</b> empresas que coinciden con el filtro actual (todas las páginas). Sus pacientes y evaluaciones no se borran.`,
      confirmButtonText: `Mover ${d.total} a la papelera` });
    if (!r.isConfirmed) return;
    try { toast('ok', (await api.eliminar({ todo: { q: f.q, sector: f.sector, activo: f.activo, correo: f.correo }, motivo: String(r.value ?? '') })).mensaje); api.refrescar(); }
    catch (e) { toast('error', (e as Error).message); }
  };

  const limpiar = () => { setQ(''); poner({ q: '', sector: '', correo: '' }); };
  return (
    <Pagina>
      <CabeceraPagina icono="building-2" titulo="Empresas" sub="Salud ocupacional: empresas, su personal vinculado, las jornadas de evaluación y los reportes que se les envían."
        acciones={<AccionesCabecera etiquetaMas="Plantillas de correo y papelera" celular={[perm?.reporte && { ico: 'chart-column', txt: 'Reporte de salud', href: api.reporteRuta() }]} mas={[
          perm?.plantillas && { ico: 'mail', txt: 'Plantillas de correo', fn: () => setModal('plantillas') },
          perm?.eliminar && { ico: 'trash-2', txt: 'Papelera de empresas', fn: () => setModal('papelera') }]}>
          {perm?.reporte && <BotonEnlace variante="ghost" icono="chart-column" href={api.reporteRuta()}>Reporte de salud</BotonEnlace>}
          {perm?.crear && <Boton variante="primary" icono="plus" onClick={() => setForm({ id: 0 })}>Nueva empresa</Boton>}
        </AccionesCabecera>} />

      <FranjaResumen tarjetas titulo="Pulso de salud ocupacional" cifras={cifrasEmp(d?.pulso, poner)}
        cabecera={(cerrar) => <Jornadas d={d?.pulso} filtrar={poner} cerrar={cerrar} />}
        pestanas={<PestanasGoo etiqueta="Estado de las empresas" activa={f.activo} onCambiar={(v) => poner({ activo: v as FiltrosEmp['activo'] })}
          pestanas={ESTADOS.map(([v, l, ico]) => ({ valor: v, etiqueta: l, icono: ico,
            contador: d ? (v === '' ? d.pulso.total : v === '1' ? d.pulso.activas : d.pulso.total - d.pulso.activas) : undefined }))} />}>
        <Pulso d={d?.pulso} filtrar={poner} />
      </FranjaResumen>

      <TarjetaKit libre clase="print:hidden" role="search" aria-label="Buscar y filtrar empresas">
        <BarraLista>
          <Buscador id="empBuscar" tecla="/" valor={q} onCambiar={setQ} placeholder="Nombre, nombre comercial o RNC…" etiqueta="Buscar empresa" />
          <Seleccion className="min-w-0 sm:w-52" aria-label="Sector" valor={f.sector || TODOS} onCambiar={(v) => poner({ sector: v === TODOS ? '' : v })}
            opciones={[{ valor: TODOS, etiqueta: 'Todos los sectores' }, ...(d?.sectores ?? []).map((x) => ({ valor: x, etiqueta: x }))]} />
          <Seleccion className="min-w-0 sm:w-44" aria-label="Correo" valor={f.correo || TODOS} onCambiar={(v) => poner({ correo: (v === TODOS ? '' : v) as FiltrosEmp['correo'] })}
            opciones={[{ valor: TODOS, etiqueta: 'Con o sin correo' }, { valor: 'si', etiqueta: 'Con correo' }, { valor: 'no', etiqueta: 'Sin correo' }]} />
          <Seleccion className="min-w-0 sm:w-56" aria-label="Ordenar" valor={f.orden} onCambiar={(v) => poner({ orden: v as FiltrosEmp['orden'] })}
            opciones={[{ valor: 'nombre', etiqueta: 'Nombre A → Z' }, { valor: 'evaluaciones', etiqueta: 'Más evaluaciones' }, { valor: 'empleados', etiqueta: 'Más empleados vinculados' }, { valor: 'recientes', etiqueta: 'Registradas recientemente' }]} />
          {hayFiltros && <Boton variante="ghost" icono="filter-x" onClick={limpiar}>Limpiar</Boton>}
        </BarraLista>
      </TarjetaKit>

      {error && !d ? <EstadoCarga q={{ cargando: false, error: String(error), recargar }} titulo="No se pudieron cargar las empresas" />
        : d && !d.filas.length ? <Vacio icono={hayFiltros ? 'search-x' : 'building-2'} titulo={hayFiltros ? 'Sin resultados para ese filtro' : 'No hay empresas registradas aún'}
            detalle={hayFiltros ? 'Prueba con otra búsqueda o quita los filtros.' : 'Registra las empresas a las que les haces jornadas de evaluación médica.'}
            extra={hayFiltros ? <Boton variante="ghost" tamano="sm" icono="filter-x" onClick={limpiar}>Quitar filtros</Boton>
              : perm?.crear ? <Boton variante="primary" tamano="sm" icono="plus" onClick={() => setForm({ id: 0 })}>Registrar la primera empresa</Boton> : undefined} />
        : <>
          <TarjetaKit libre clase="print:hidden">
            <BarraHerramientas clase="justify-between">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Selección">
                {perm?.eliminar && <label className="flex min-h-12 cursor-pointer items-center gap-2 text-sm font-semibold md:min-h-9">
                  <Checkbox checked={todasSel} onCheckedChange={(v) => setSel(v === true ? ids : [])} aria-label="Seleccionar todas las de esta página" /> Seleccionar todas</label>}
                {sel.length > 0 && <><ConteoElegidos n={sel.length} texto="seleccionada(s)" />
                  <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void aPapelera(sel, sel.length === 1 ? d?.filas.find((x) => x.id === sel[0])?.nombre ?? null : null, () => setSel([]))}>Eliminar selección</Boton></>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted-foreground"><b className="font-semibold text-foreground tabular-nums">{d ? nf(d.total) : '…'}</b> empresa{d?.total === 1 ? '' : 's'}{hayFiltros ? ' con este filtro' : ''}</span>
                {perm?.eliminar && !!d?.total && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" title="Mueve a la papelera todas las empresas del filtro actual" onClick={() => void eliminarTodo()}>Eliminar todo</Boton>}
                <Actualizado en={en} actualizando={actualizando} onRefrescar={() => void recargar()} />
              </div>
            </BarraHerramientas>
          </TarjetaKit>
          <div className={CUADRICULA} aria-busy={cargando}>
            {!d ? <Cargando clase="col-span-full" /> : d.filas.map((e) => (
              <Tarjeta key={e.id} e={e} perm={d.perm} sel={sel.includes(e.id)} editar={() => setForm({ id: e.id })}
                alSel={(v) => setSel((a) => (v ? [...a, e.id] : a.filter((x) => x !== e.id)))} />
            ))}
          </div>
          {d && paginas > 1 && <TarjetaKit libre><Paginacion pagina={f.p} paginas={paginas} total={d.total} desde={(f.p - 1) * d.porPagina + 1}
            hasta={Math.min(f.p * d.porPagina, d.total)} onIr={(p) => poner({ p })} /></TarjetaKit>}
        </>}
      <Suspense fallback={null}>
        {yaPl && <ModalPlantillas abierto={modal === 'plantillas'} onCerrar={() => setModal('')} />}
        {yaPap && <ModalPapelera abierto={modal === 'papelera'} onCerrar={() => setModal('')} />}
        {yaForm && <FormEmpresa abierto={!!form} id={form?.id ?? 0} sectores={d?.sectores ?? []} onCerrar={() => setForm(null)} onGuardado={() => setForm(null)} />}
      </Suspense>
      <EnviosEval />
    </Pagina>
  );
}
