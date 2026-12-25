import type { ItemCat, OpcionesItems, PaginaItems, VistaItem } from '@ecovita/shared';
import { totalItem } from '@ecovita/shared';
import type { RefObject } from 'react';
import { Boton, BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila, Icono, Interruptor, Marca, Tabla, Tarjeta, abrirMenu, nf, useFlip } from '@/kit';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { imgDe } from './api';
import { NivelStock } from './NivelStock';
import { ARRASTRABLE, ASA } from './arrastre/clases';
import { CASILLA, COLOR_TIPO, ROTULO, SUB } from './clases';
import { num, rd } from './util';

/**
 * Lista del catálogo con la tabla del kit: ítem, clasificación, unidad, precio con ITBIS, agenda o stock, estatus con
 * interruptor y acciones. Clic en la fila = ficha. En mosaico, tarjetas con la imagen. Con el arrastre activo, cada fila
 * lleva `data-arr` y su asa ⠿ (arrastre/controlador.ts).
 */
export interface AccionesItem { ver: (id: number) => void; editar: (id: number) => void; estatus: (it: ItemCat, e: 'activo' | 'inactivo') => void; eliminar: (ids: number[], nombre?: string) => void; codigo: (it: ItemCat) => void;
  pdf: (id: number, descargar: boolean) => void }
interface Props { d: PaginaItems; op: OpcionesItems | undefined; vista: VistaItem; modo: 'tabla' | 'mosaico'; sel: number[]; setSel: (v: number[]) => void; filtrado: boolean; limpiar: () => void; acc: AccionesItem; nuevo: () => void;
  contRef: RefObject<HTMLDivElement | null>; arr: boolean; paginacion: React.ReactNode }
const VACIOS: Partial<Record<VistaItem, [string, string, string]>> = {
  stock_bajo: ['package-check', 'Ningún producto con stock bajo', 'Todos los productos con inventario están por encima de su mínimo.'],
  sin_precio: ['badge-check', 'Todos los ítems tienen precio', 'Cuando un ítem quede en RD$ 0.00 aparecerá aquí.'],
};
const COLS = 'minmax(15rem, 2.3fr) minmax(8rem, 1.1fr) minmax(5.5rem, .7fr) minmax(8rem, 1fr) minmax(7rem, .9fr) minmax(6.5rem, .8fr) 5.5rem';
const AYUDA_ARR = 'Clic para ver la ficha · arrastra para cambiar el código o clasificar';

export function TablaItems({ d, op, vista, modo, sel, setSel, filtrado, limpiar, acc, nuevo, contRef, arr, paginacion }: Props) {
  useFlip(contRef, d.items.map((x) => x.id).join());
  const ids = d.items.map((a) => a.id), todos = ids.length > 0 && ids.every((x) => sel.includes(x));
  const alternar = (id: number) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  if (!d.items.length) {
    const v = VACIOS[vista];
    return filtrado ? <Vacio caso="sinResultados" titulo="Ningún ítem coincide" detalle="Cambia la búsqueda o quita algún filtro." onLimpiar={limpiar} />
      : <Vacio icono={v?.[0] ?? 'layers'} titulo={v?.[1] ?? 'El catálogo está vacío'} detalle={v?.[2] ?? 'Registra tu primer servicio médico o producto.'}
        accion={!v && op?.perm.crear && <Boton variante="primary" icono="plus" onClick={nuevo}>Nuevo ítem</Boton>} />;
  }
  const marcarPagina = () => setSel(todos ? sel.filter((x) => !ids.includes(x)) : [...new Set([...sel, ...ids])]);
  if (modo === 'mosaico') return <>
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
      <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-bold">
        <input type="checkbox" className={CASILLA} aria-label="Seleccionar página" checked={todos} ref={(el) => { if (el) el.indeterminate = !todos && ids.some((x) => sel.includes(x)); }} onChange={marcarPagina} />
        <span>{todos ? 'Quitar la selección de la página' : 'Seleccionar toda la página'}</span></label>
      <small className={SUB}>{nf(d.items.length)} en esta página{sel.length ? ` · ${nf(sel.length)} seleccionado(s)` : ''}</small></div>
    <div ref={contRef} className="grid grid-cols-it-mosaico gap-4 p-4">{d.items.map((it) => <Tile key={it.id} it={it} op={op} acc={acc} arr={arr} marcada={sel.includes(it.id)} alternar={() => alternar(it.id)} />)}</div>
    {paginacion}</>;
  return (
    <div ref={contRef} className="contents">
      <Tabla etiqueta="Catálogo de ítems" cols={COLS} paginacion={paginacion} cabeceras={['Ítem', 'Clasificación', 'Unidad', { texto: 'Precio', num: true }, 'Agenda / Stock', 'Estatus']}
        seleccion={{ todos, parcial: !todos && ids.some((x) => sel.includes(x)), alternar: marcarPagina }}>
        {d.items.map((it) => <FilaItem key={it.id} it={it} op={op} acc={acc} arr={arr} marcada={sel.includes(it.id)} alternar={() => alternar(it.id)} />)}
      </Tabla>
    </div>
  );
}

const menuDe = (b: HTMLElement, it: ItemCat, op: OpcionesItems | undefined, acc: AccionesItem) => abrirMenu(b, [
  { ico: 'eye', txt: 'Ver ficha', fn: () => acc.ver(it.id) },
  { ico: 'file-text', txt: 'Ficha en pantalla (imprimir)', fn: () => acc.pdf(it.id, false) }, { ico: 'download', txt: 'Descargar ficha PDF', fn: () => acc.pdf(it.id, true) },
  op?.perm.editar && '-', op?.perm.editar && { ico: 'pencil', txt: 'Editar', fn: () => acc.editar(it.id) },
  op?.perm.editar && { ico: 'list-ordered', txt: 'Cambiar código…', fn: () => acc.codigo(it) },
  op?.perm.editar && { ico: it.estatus === 'activo' ? 'eye-off' : 'eye', txt: it.estatus === 'activo' ? 'Desactivar' : 'Activar', fn: () => acc.estatus(it, it.estatus === 'activo' ? 'inactivo' : 'activo') },
  op?.perm.editar && '-', op?.perm.editar && { ico: 'trash-2', txt: 'Eliminar (papelera)', danger: true, fn: () => acc.eliminar([it.id], it.nombre) },
]);
const Asa = ({ it }: { it: ItemCat }) => <span data-asa className={ASA} role="button" tabIndex={-1} aria-label={`Arrastrar ${it.codigo}`} title="Arrastra para cambiar el código o clasificar"><Icono n="grip-vertical" /></span>;
/** La foto del ítem o el ícono de su tipo, con el color del tipo. */
function Ico({ it, grande }: { it: ItemCat; grande?: boolean }) {
  const src = imgDe(it.imagen);
  if (src) return <span className={cn('flex-none overflow-hidden rounded-lg border border-border', grande ? 'size-12' : 'size-10')}><img className="size-full object-cover" src={src} alt="" loading="lazy" /></span>;
  return <CajaIcono icono={it.tipo_item === 'producto' ? 'package' : 'stethoscope'} color={COLOR_TIPO[it.tipo_item === 'producto' ? 'producto' : 'servicio']} tamano="lg" />;
}
const Estatus = ({ it, op, acc }: { it: ItemCat; op: OpcionesItems | undefined; acc: AccionesItem }) => {
  const activo = it.estatus === 'activo';
  return op?.perm.editar ? <Interruptor checked={activo} onChange={() => acc.estatus(it, activo ? 'inactivo' : 'activo')} aria-label={`${activo ? 'Desactivar' : 'Activar'} ${it.nombre}`} etiqueta={<small>{activo ? 'Activo' : 'Inactivo'}</small>} />
    : <Insignia tono={activo ? 'ok' : 'neutro'}>{activo ? 'Activo' : 'Inactivo'}</Insignia>;
};
const SinPrecio = () => <Insignia tono="aviso" icono="badge-alert">Sin precio</Insignia>;

function FilaItem({ it, op, acc, arr, marcada, alternar }: { it: ItemCat; op: OpcionesItems | undefined; acc: AccionesItem; arr: boolean; marcada: boolean; alternar: () => void }) {
  const activo = it.estatus === 'activo';
  return (
    <Fila marcada={marcada} onAbrir={() => acc.ver(it.id)} clase={cn(!activo && 'opacity-70', arr && ARRASTRABLE)} titulo={arr ? AYUDA_ARR : undefined}
      datos={{ 'data-flip': it.id, 'data-arr': arr ? it.id : undefined }}>
      <Marca marcada={marcada} alternar={alternar} etiqueta={`Seleccionar ${it.codigo}`} />
      <CeldaPrincipal inicio={<>{arr && <Asa it={it} />}<Ico it={it} /></>} nombre={it.nombre} onAbrir={() => acc.ver(it.id)}
        detalle={<><Codigo>{it.codigo}</Codigo>{[it.sku && `SKU ${it.sku}`, it.marca].filter(Boolean).map((x) => ` · ${x}`).join('')}</>} />
      <Celda etiqueta="Clasificación"><b>{it.categoria || <span className="font-normal text-muted-foreground">Sin categoría</span>}</b>{it.subcategoria && <small className={SUB}>{it.subcategoria}</small>}</Celda>
      <Celda etiqueta="Unidad"><span>{it.unidad || '—'}</span></Celda>
      <Celda etiqueta="Precio" num>{it.precio > 0 ? <><b>{rd(it.precio)}</b>
        <small className={SUB}>{it.itbis_pct > 0 ? `+ ITBIS ${num(it.itbis_pct)}% = ${rd(totalItem(it.precio, it.itbis_pct))}` : 'Exento'}</small></> : <SinPrecio />}</Celda>
      <Celda etiqueta="Agenda / Stock"><NivelStock it={it} /></Celda>
      <Celda etiqueta="Estatus"><Estatus it={it} op={op} acc={acc} /></Celda>
      <CeldaAcciones>
        {op?.perm.editar && <BotonIcono icono="pencil" etiqueta={`Editar ${it.nombre}`} onClick={() => acc.editar(it.id)} />}
        <BotonIcono icono="ellipsis-vertical" etiqueta={`Más acciones de ${it.nombre}`} onClick={(ev) => menuDe(ev.currentTarget, it, op, acc)} />
      </CeldaAcciones>
    </Fila>
  );
}

function Tile({ it, op, acc, arr, marcada, alternar }: { it: ItemCat; op: OpcionesItems | undefined; acc: AccionesItem; arr: boolean; marcada: boolean; alternar: () => void }) {
  const activo = it.estatus === 'activo', prod = it.tipo_item === 'producto', clasif = [it.categoria, it.subcategoria].filter(Boolean).join(' › ');
  return (
    <Tarjeta libre como="article" data-flip={it.id} data-arr={arr ? it.id : undefined} data-tile=""
      clase={cn('relative flex cursor-pointer flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg', marcada && 'outline-2 outline-primary -outline-offset-2', !activo && 'opacity-70', arr && ARRASTRABLE)}
      onClick={(ev) => { if (!(ev.target as HTMLElement).closest('a, button, input, label')) acc.ver(it.id); }}>
      <div className="flex min-w-0 items-start gap-2 p-4 pb-2">{arr && <Asa it={it} />}
        <label className="grid h-12 w-5 flex-none place-items-center"><input type="checkbox" className={CASILLA} checked={marcada} onChange={alternar} aria-label={`Seleccionar ${it.codigo}`} /></label>
        <Ico it={it} grande />
        <div data-tile-t className="flex min-w-0 flex-1 flex-col gap-1"><b className="line-clamp-3 leading-tight wrap-anywhere">{it.nombre}</b>
          <span className={cn(SUB, 'flex flex-wrap items-center gap-x-2 gap-y-0.5')}><Codigo>{it.codigo}</Codigo>{[it.sku && `SKU ${it.sku}`, it.marca].filter(Boolean).map((x) => <span key={String(x)} className="whitespace-nowrap">{x}</span>)}</span></div></div>
      <div className="flex min-w-0 flex-wrap gap-1 px-4 pb-2"><Insignia color={COLOR_TIPO[prod ? 'producto' : 'servicio']} icono={prod ? 'package' : 'stethoscope'}>{prod ? 'Producto' : 'Servicio'}</Insignia>
        <span className="max-w-full truncate" title={clasif}><Insignia>{clasif || 'Sin categoría'}</Insignia></span></div>
      <div className="mx-4 grid grid-cols-2 gap-2 rounded-xl border border-dashed border-border bg-muted p-2 text-sm">
        <div className="flex min-w-0 flex-col gap-0.5 items-start"><span className={ROTULO}>Precio</span>{it.precio > 0 ? <><b className="tabular-nums">{rd(totalItem(it.precio, it.itbis_pct))}</b><small className={SUB}>{it.itbis_pct > 0 ? `ITBIS ${num(it.itbis_pct)} % incl.` : 'Exento'}</small></> : <SinPrecio />}</div>
        <div className="flex min-w-0 flex-col gap-0.5 border-l border-dashed border-border pl-2"><span className={ROTULO}>{prod ? 'Existencia' : 'Duración'}</span><NivelStock it={it} /></div></div>
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-dashed border-border px-4 py-2">
        <Estatus it={it} op={op} acc={acc} />
        <span className="flex items-center gap-1"><BotonIcono icono="eye" etiqueta={`Ver ficha de ${it.nombre}`} onClick={() => acc.ver(it.id)} />
          {op?.perm.editar && <BotonIcono icono="pencil" etiqueta={`Editar ${it.nombre}`} onClick={() => acc.editar(it.id)} />}
          <BotonIcono icono="ellipsis-vertical" etiqueta={`Más acciones de ${it.nombre}`} onClick={(ev) => menuDe(ev.currentTarget, it, op, acc)} /></span></div>
    </Tarjeta>
  );
}
