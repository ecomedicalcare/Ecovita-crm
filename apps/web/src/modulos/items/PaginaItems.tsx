import { filasPreferidas } from '@/lib/filasPreferidas';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useNavegacion } from '@/marco/navegacion';
import { FILTROS_ITEM0, ORDENES_ITEM, VISTAS_ITEM, type FiltrosItem, type ItemCat, type VistaItem } from '@ecovita/shared';
import { AccionesCabecera, Alternar, Apilado, BarraHerramientas, Boton, CabeceraPagina, Cargando, ConteoElegidos, FranjaResumen, Icono, Lista, nf, Pagina, Paginacion, PestanasGoo, Seleccion, confirmar, hayCapaAbierta, toast } from '@/kit';
import { Conteo } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { FiltrosItems, type PonerItem } from './Filtros';
import { ModalPapelera } from './ModalPapelera';
import { PanelItem } from './PanelItem';
import { PulsoItemsCard, cifrasItems } from './Pulso';
import { TablaItems, type AccionesItem } from './TablaItems';
import { err } from './util';
import { DockCategorias } from './arrastre/Dock';
import { ModalCodigo } from './arrastre/ModalCodigo';
import { useArrastre } from './arrastre/useArrastre';

/**
 * Ítems · catálogo de servicios y productos (item.php del CRM, ficha en docs/modulos/item.md): pulso, pestañas con contador,
 * filtros en la URL, tabla o mosaico, selección múltiple, ficha en panel y papelera. Vista, orden y tamaño de página se
 * recuerdan en este navegador (como el CRM); la primera vez salen de Configuraciones › Ítems.
 */
const leer = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };

export default function PaginaItems() {
  const [sp, setSp] = useSearchParams(), nav = useNavigate();
  const enApps = useNavegacion() === 'apps'; // map-4: «Nuevo ítem» ya está en el menú propio de arriba
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones, { mantener: true });
  const { datos: pul } = useConsulta(api.CLAVE_PULSO, api.pulso, { mantener: true, cadaMs: 60_000 });
  const n = (k: string) => Number(sp.get(k)) || 0, v = sp.get('vista') ?? '';
  const per0 = Number(leer('itemPorPagina')) || filasPreferidas([12, 24, 48, 96]) || op?.prefs.per || 24, orden0 = leer('itemOrden') || op?.prefs.orden || 'codigo';
  const f: FiltrosItem = { ...FILTROS_ITEM0, vista: VISTAS_ITEM.some((x) => x[0] === v) ? (v as VistaItem) : 'todos', q: sp.get('q') ?? '', categoria: n('categoria'), subcategoria: n('subcategoria'),
    unidad: n('unidad'), estado: (['activo', 'inactivo'].includes(sp.get('estado') ?? '') ? sp.get('estado') : '') as FiltrosItem['estado'],
    orden: (ORDENES_ITEM.some((x) => x[0] === orden0) ? orden0 : 'codigo') as FiltrosItem['orden'], per: [12, 24, 48, 96].includes(per0) ? per0 : 24 };
  const page = n('p') || 1, id = n('id') || null;
  const [modo, setModo] = useState<'tabla' | 'mosaico'>(() => (leer('itemModoVista') === 'mosaico' ? 'mosaico' : 'tabla'));
  useEffect(() => { if (op && !leer('itemModoVista')) setModo(op.prefs.vista); }, [op]);
  const [q, setQ] = useState(f.q), [sel, setSel] = useState<number[]>([]), [pap, setPap] = useState(false), [, setTick] = useState(0);
  const [cod, setCod] = useState<ItemCat | null>(null), contRef = useRef<HTMLDivElement>(null);
  const urlSet = useCallback((c: Record<string, string | number | null>) => setSp((s) => {
    const x = new URLSearchParams(s);
    for (const [k, val] of Object.entries(c)) { if (val === null || val === '' || val === 0) x.delete(k); else x.set(k, String(val)); }
    return x;
  }, { replace: true }), [setSp]);
  const poner: PonerItem = (c) => {
    if (c.orden) guardar('itemOrden', c.orden);
    if (c.per) guardar('itemPorPagina', String(c.per));
    urlSet({ ...('vista' in c ? { vista: c.vista === 'todos' ? null : c.vista! } : {}), ...('categoria' in c ? { categoria: c.categoria! } : {}), ...('subcategoria' in c ? { subcategoria: c.subcategoria! } : {}),
      ...('unidad' in c ? { unidad: c.unidad! } : {}), ...('estado' in c ? { estado: c.estado! } : {}), ...('q' in c ? { q: c.q! } : {}), p: null });
    setTick((t) => t + 1);
  };
  const quitar = () => { setQ(''); urlSet({ q: null, categoria: null, subcategoria: null, unidad: null, estado: null, p: null }); };
  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.q) poner({ q: q.trim() }); }, 300); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === '/' && !hayCapaAbierta() && !(e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) { e.preventDefault(); document.getElementById('itBuscar')?.focus(); } };
    window.addEventListener('keydown', tecla); return () => window.removeEventListener('keydown', tecla);
  }, []);
  const k = api.claveLista(f, page), lista = useConsulta(k, () => api.lista(k), { mantener: true }), d = lista.datos;
  const arr = useArrastre(contRef, d, op, f.orden === 'codigo', sel, modo);
  const p = op?.perm, hayFiltro = !!(f.q || f.categoria || f.subcategoria || f.unidad || f.estado);
  const ver = (x: number | null) => urlSet({ id: x });
  // Al elegir una vista desde las cifras o el pulso se baja hasta las pestañas, para ver cuál quedó activa
  const irVista = () => document.querySelector('main [data-it-vistas]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const estatus = async (it: Pick<ItemCat, 'id'>, e: 'activo' | 'inactivo', deshacer = true) => {
    try { const r = await api.enviar<{ msg: string }>('estatus', { ids: [it.id], estatus: e });
      toast('ok', r.msg, deshacer ? { accion: { txt: 'Deshacer', fn: () => void estatus(it, e === 'activo' ? 'inactivo' : 'activo', false) } } : {}); } catch (x) { toast('error', err(x)); }
  };
  const eliminar = async (ids: number[], nombre?: string) => {
    if (!(await confirmar({ title: ids.length === 1 ? `¿Eliminar «${nombre ?? 'el ítem'}»?` : `¿Eliminar ${ids.length} ítems?`, text: 'Se moverán a la papelera.', icon: 'warning', confirmButtonText: 'Sí, mover a la papelera' })).isConfirmed) return false;
    try { const r = await api.enviar<{ msg: string }>('eliminar', { ids }); setSel((s) => s.filter((x) => !ids.includes(x)));
      toast('ok', r.msg, { accion: { txt: 'Deshacer', fn: () => void api.enviar<{ msg: string }>('restaurar', { ids }).then((x) => toast('ok', x.msg)).catch((x) => toast('error', err(x))) } }); return true;
    } catch (x) { toast('error', err(x)); return false; }
  };
  const masivo = async (e: 'activo' | 'inactivo') => { try { const r = await api.enviar<{ msg: string }>('estatus', { ids: sel, estatus: e }); toast('ok', r.msg); } catch (x) { toast('error', err(x)); } };
  const acc: AccionesItem = { ver, editar: (x) => nav(`/item/${x}/editar`), estatus: (it, e) => void estatus(it, e), eliminar: (ids, nom) => void eliminar(ids, nom), codigo: setCod,
    pdf: (x, bajar) => void import('./pdf/ficha').then((m) => (bajar ? m.descargarFicha(x) : m.verFicha(x))).catch((e: Error) => toast('error', e.message)) };
  const zip = (ids: number[]) => { toast('info', 'Preparando las fichas…');
    void import('./pdf/ficha').then((m) => m.zipFichas(ids, ids.length ? null : f, () => undefined)).then((n) => toast('ok', `ZIP con ${n} ficha(s).`)).catch((e: Error) => toast('error', e.message)); };
  const mas = [{ ico: 'file-spreadsheet', txt: 'Exportar a Excel (filtro actual)', fn: () => void import('./masivos/excel').then((m) => m.exportarExcel(f)).then((n) => toast('ok', `Excel con ${n} ítem(s).`)).catch((e: Error) => toast('error', e.message)) },
    { ico: 'package', txt: 'Fichas PDF del filtro actual (ZIP)', fn: () => zip([]) }, '-' as const,
    { ico: 'folder-tree', txt: 'Clasificación, numeración y preferencias', fn: () => nav('/configuracion/maestros?s=items') }, p?.editar && { ico: 'trash-2', txt: 'Abrir la papelera de ítems', fn: () => setPap(true) }, { ico: 'rotate-ccw', txt: 'Actualizar ahora', fn: () => api.refrescar() }];
  const vistas = VISTAS_ITEM.map(([val, l, ico, c, kc]) => ({ valor: val, etiqueta: l, icono: ico, color: c, contador: pul?.n[kc] as number | undefined || undefined,
    aviso: val === 'stock_bajo' && pul?.n.stock_bajo ? 'danger' as const : val === 'sin_precio' && pul?.n.sin_precio ? 'warn' as const : undefined }));
  const pag = d && d.total > 0 ? <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={(x) => urlSet({ p: x > 1 ? x : null })} /> : null;
  return (
    <Pagina>
      <CabeceraPagina icono="layers" titulo="Ítems" sub="Catálogo maestro de servicios médicos e inventario facturable: precios, ITBIS, duración en la agenda y stock."
        acciones={<AccionesCabecera mas={mas} etiquetaMas="Más opciones" celular={[{ ico: 'repeat', txt: 'Cambios masivos', fn: () => nav('/item/masivos') }]}>
          {p?.editar && <Boton variante="ghost" icono="trash-2" onClick={() => setPap(true)}>Papelera{pul?.n.papelera ? <Conteo tono="acento">{nf(pul.n.papelera)}</Conteo> : null}</Boton>}
          <Boton variante="ghost" icono="repeat" onClick={() => nav('/item/masivos')}>Cambios masivos</Boton>
          {p?.crear && !enApps && <Boton variante="primary" icono="plus" onClick={() => nav('/item/nuevo')}>Nuevo ítem</Boton>}
        </AccionesCabecera>} />
      <div data-it-vistas><PestanasGoo controla="itLista" etiqueta="Vista del catálogo" activa={f.vista} onCambiar={(x) => poner({ vista: x as VistaItem })} pestanas={vistas} /></div>
      <FranjaResumen titulo="Pulso del catálogo" cifras={cifrasItems(pul, (x) => { poner({ vista: x }); irVista(); })}>
        {(cerrar) => <PulsoItemsCard d={pul} vista={(x) => { cerrar(); poner({ vista: x }); irVista(); }} estado={(e) => { cerrar(); poner({ estado: e }); }} categoria={(c) => { cerrar(); poner({ categoria: c, subcategoria: 0 }); }} />}
      </FranjaResumen>
      <Apilado como="section" id="itLista">
        <FiltrosItems f={f} op={op} q={q} setQ={setQ} poner={poner} quitar={quitar} />
        <Lista etiqueta="Catálogo">
          <BarraHerramientas>
            <div className="flex min-w-0 flex-wrap items-center gap-2">{sel.length > 0 ? <>
              <ConteoElegidos n={sel.length} texto="seleccionado(s)" />
              <Boton variante="soft" tamano="sm" icono="download" onClick={() => zip(sel)}>Fichas PDF</Boton>
              {p?.editar && <><Boton variante="ghost" tamano="sm" icono="eye" onClick={() => void masivo('activo')}>Activar</Boton>
                <Boton variante="ghost" tamano="sm" icono="eye-off" onClick={() => void masivo('inactivo')}>Desactivar</Boton>
                <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void eliminar(sel, d?.items.find((x) => x.id === sel[0])?.nombre)}>Eliminar</Boton></>}
              <Boton variante="ghost" tamano="sm" onClick={() => setSel([])}>Quitar selección</Boton></>
              : <span className="text-sm">{d ? <><b>{nf(d.total)}</b> ítem(s)</> : 'Cargando…'}{arr.activo && d?.items.length ? <span className="ml-2 inline-flex items-center gap-1 text-xs text-muted-foreground [&>svg]:size-3.5"><Icono n="grip-vertical" />
                {f.orden === 'codigo' ? `Arrastra para ${op?.prefs.modo === 'correr' ? 'mover' : 'intercambiar'} el código o clasificar` : 'Arrastra para clasificar · ordena por Código para cambiar la numeración'}</span> : null}</span>}</div>
            <div className="ml-auto flex flex-wrap items-center gap-2 max-sm:w-full max-sm:*:flex-1 lg:flex-nowrap">
              <Seleccion aria-label="Ordenar" className="min-w-0 basis-44" valor={f.orden} onCambiar={(x) => poner({ orden: x as FiltrosItem['orden'] })} opciones={ORDENES_ITEM.map(([val, l]) => ({ valor: val, etiqueta: l }))} />
              <Seleccion aria-label="Ítems por página" className="min-w-0 basis-36" valor={String(f.per)} onCambiar={(x) => poner({ per: Number(x) })} opciones={[12, 24, 48, 96].map((x) => ({ valor: String(x), etiqueta: `${x} por página` }))} />
              <Alternar etiqueta="Forma de ver la lista" valor={modo} onCambiar={(m) => { setModo(m as typeof modo); guardar('itemModoVista', m); }}
                opciones={[{ valor: 'tabla', etiqueta: 'Tabla', icono: 'rows-3' }, { valor: 'mosaico', etiqueta: 'Mosaico', icono: 'layout-grid' }]} />
            </div>
          </BarraHerramientas>
          {lista.error && !d ? <Vacio caso="error" titulo="No se pudo cargar el catálogo" detalle={lista.error} onReintentar={() => void lista.recargar()} />
            : !d ? <Cargando n={3} clase="p-4" />
            : <TablaItems d={d} op={op} vista={f.vista} modo={modo} sel={sel} setSel={setSel} filtrado={hayFiltro} limpiar={quitar} acc={acc} nuevo={() => nav('/item/nuevo')} contRef={contRef} arr={arr.activo} paginacion={pag} />}
        </Lista>
      </Apilado>
      <PanelItem id={id} op={op} onCerrar={() => ver(null)} editar={acc.editar} estatus={(it) => void estatus(it, it.estatus === 'activo' ? 'inactivo' : 'activo')}
        eliminar={(it) => void eliminar([it.id], it.nombre).then((ok) => ok && ver(null))} pdf={acc.pdf} />
      <ModalPapelera abierto={pap} editar={!!p?.editar} onCerrar={() => setPap(false)} />
      <ModalCodigo it={cod} max={pul?.n.total ?? 99999} modo0={op?.prefs.modo ?? 'intercambiar'} onCerrar={() => setCod(null)} cambiar={(x) => arr.codigo(x)} />
      <DockCategorias e={arr.dock} op={op} conteo={new Map((pul?.categorias ?? []).map((c) => [c.id, c.n]))} />
    </Pagina>
  );
}
