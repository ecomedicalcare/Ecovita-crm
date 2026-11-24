import type { ItemCat, OpcionesItems, PaginaItems, VistaItem } from '@ecovita/shared';
import { totalItem } from '@ecovita/shared';
import type { RefObject } from 'react';
import { Boton, BotonIcono, Icono, Interruptor, abrirMenu, nf, useFlip } from '@/kit';
import { imgDe } from './api';
import { NivelStock } from './NivelStock';
import { num, rd } from './util';

/**
 * Lista del catálogo (renderRows / renderMosaico de item.js) con la tabla del kit: ítem, clasificación, unidad, precio con
 * ITBIS, agenda o stock, estatus con interruptor y acciones. Clic en la fila = ficha. En mosaico, tarjetas con la imagen.
 */
export interface AccionesItem { ver: (id: number) => void; editar: (id: number) => void; estatus: (it: ItemCat, e: 'activo' | 'inactivo') => void; eliminar: (ids: number[], nombre?: string) => void; codigo: (it: ItemCat) => void;
  pdf: (id: number, descargar: boolean) => void }
interface Props { d: PaginaItems; op: OpcionesItems | undefined; vista: VistaItem; modo: 'tabla' | 'mosaico'; sel: number[]; setSel: (v: number[]) => void; filtrado: boolean; limpiar: () => void; acc: AccionesItem; nuevo: () => void;
  contRef: RefObject<HTMLDivElement | null>; arr: boolean }
const VACIOS: Partial<Record<VistaItem, [string, string, string]>> = {
  stock_bajo: ['package-check', 'Ningún producto con stock bajo', 'Todos los productos con inventario están por encima de su mínimo.'],
  sin_precio: ['badge-check', 'Todos los ítems tienen precio', 'Cuando un ítem quede en RD$ 0.00 aparecerá aquí.'],
};

export function TablaItems({ d, op, vista, modo, sel, setSel, filtrado, limpiar, acc, nuevo, contRef, arr }: Props) {
  useFlip(contRef, d.items.map((x) => x.id).join());
  const ids = d.items.map((a) => a.id), todos = ids.length > 0 && ids.every((x) => sel.includes(x));
  const alternar = (id: number) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  if (!d.items.length) {
    const v = VACIOS[vista];
    return (
      <div className="ck-empty"><div className="ck-empty__ico"><Icono n={filtrado ? 'search-x' : v?.[0] ?? 'layers'} /></div>
        <div className="ck-empty__t">{filtrado ? 'Ningún ítem coincide' : v?.[1] ?? 'El catálogo está vacío'}</div>
        <div className="ck-empty__s">{filtrado ? 'Cambia la búsqueda o quita algún filtro.' : v?.[2] ?? 'Registra tu primer servicio médico o producto.'}</div>
        {filtrado ? <Boton variante="ghost" tamano="sm" icono="filter-x" onClick={limpiar}>Quitar filtros</Boton>
          : !v && op?.perm.crear && <Boton variante="primary" icono="plus" onClick={nuevo}>Nuevo ítem</Boton>}
      </div>);
  }
  const marcarPagina = () => setSel(todos ? sel.filter((x) => !ids.includes(x)) : [...new Set([...sel, ...ids])]);
  const casilla = <input type="checkbox" aria-label="Seleccionar página" checked={todos} ref={(el) => { if (el) el.indeterminate = !todos && ids.some((x) => sel.includes(x)); }} onChange={marcarPagina} />;
  if (modo === 'mosaico') return <>
    <div className="it-mos-cab"><label className="it-mos-cab__todo">{casilla}<span>{todos ? 'Quitar la selección de la página' : 'Seleccionar toda la página'}</span></label>
      <small className="ck-muted">{nf(d.items.length)} en esta página{sel.length ? ` · ${nf(sel.length)} seleccionado(s)` : ''}</small></div>
    <div ref={contRef} className={`it-mosaico${arr ? ' is-arr' : ''}`}>{d.items.map((it, i) => <Tile key={it.id} it={it} i={i} op={op} acc={acc} arr={arr} marcada={sel.includes(it.id)} alternar={() => alternar(it.id)} />)}</div></>;
  return (
    <div className="ck-filas-cont"><div ref={contRef} className={`ck-filas it-filas${arr ? ' is-arr' : ''}`} role="table" aria-label="Catálogo de ítems">
      <div className="ck-fila is-cab" role="row">
        <label className="ck-fila__chk">{casilla}</label>
        <span className="ck-fila__cab-tarj">Seleccionar página</span>
        <span role="columnheader">Ítem</span><span role="columnheader">Clasificación</span><span role="columnheader">Unidad</span><span role="columnheader">Precio</span>
        <span role="columnheader">Agenda / Stock</span><span role="columnheader">Estatus</span><span role="columnheader" className="ck-fila__acts">Acciones</span>
      </div>
      {d.items.map((it, i) => <Fila key={it.id} it={it} i={i} op={op} acc={acc} arr={arr} marcada={sel.includes(it.id)} alternar={() => alternar(it.id)} />)}
    </div></div>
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
const Asa = ({ it }: { it: ItemCat }) => <span className="it-asa" role="button" tabIndex={-1} aria-label={`Arrastrar ${it.codigo}`} title="Arrastra para cambiar el código o clasificar"><Icono n="grip-vertical" /></span>;
const Ico = ({ it }: { it: ItemCat }) => { const src = imgDe(it.imagen);
  return <span className={`ck-rec__ico it-ico is-${it.tipo_item}`}>{src ? <img src={src} alt="" loading="lazy" /> : <Icono n={it.tipo_item === 'producto' ? 'package' : 'stethoscope'} />}</span>; };
function Fila({ it, i, op, acc, arr, marcada, alternar }: { it: ItemCat; i: number; op: OpcionesItems | undefined; acc: AccionesItem; arr: boolean; marcada: boolean; alternar: () => void }) {
  const activo = it.estatus === 'activo';
  return (
    <div role="row" className={`ck-fila is-click it-fila${marcada ? ' is-sel' : ''}${activo ? '' : ' is-off'}`} style={{ ['--i' as string]: Math.min(i, 12) }} data-flip={it.id} data-arr={arr ? it.id : undefined}
      title={arr ? 'Clic para ver la ficha · arrastra para cambiar el código o clasificar' : 'Clic para ver la ficha'} onClick={(ev) => { if (!(ev.target as HTMLElement).closest('a, button, input, label')) acc.ver(it.id); }}>
      <label className="ck-fila__chk"><input type="checkbox" checked={marcada} onChange={alternar} aria-label={`Seleccionar ${it.codigo}`} /></label>
      <div className="ck-fila__main ck-rec">{arr && <Asa it={it} />}<Ico it={it} />
        <div className="ck-rec__t"><b className="ck-rec__name">{it.nombre}</b>
          <span className="ck-rec__sub"><span className="ck-code">{it.codigo}</span>{[it.sku && `SKU ${it.sku}`, it.marca].filter(Boolean).map((x) => ` · ${x}`).join('')}</span></div></div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Clasificación</span><b>{it.categoria || <span className="ck-muted">Sin categoría</span>}</b>{it.subcategoria && <small>{it.subcategoria}</small>}</div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Unidad</span><span>{it.unidad || '—'}</span></div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Precio</span>{it.precio > 0 ? <><b>{rd(it.precio)}</b>
        <small>{it.itbis_pct > 0 ? `+ ITBIS ${num(it.itbis_pct)}% = ${rd(totalItem(it.precio, it.itbis_pct))}` : 'Exento'}</small></> : <span className="ck-tag ck-tag--warn">Sin precio</span>}</div>
      <div className="ck-fila__t it-ag"><span className="ck-fila__lbl">Agenda / Stock</span><NivelStock it={it} /></div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Estatus</span>
        {op?.perm.editar ? <Interruptor checked={activo} onChange={() => acc.estatus(it, activo ? 'inactivo' : 'activo')} aria-label={activo ? 'Desactivar' : 'Activar'} etiqueta={<small>{activo ? 'Activo' : 'Inactivo'}</small>} />
          : <span className={`ck-tag${activo ? ' ck-tag--ok' : ''}`}>{activo ? 'Activo' : 'Inactivo'}</span>}</div>
      <div className="ck-fila__acts">
        {op?.perm.editar && <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => acc.editar(it.id)} />}
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(ev) => menuDe(ev.currentTarget, it, op, acc)} />
      </div>
    </div>
  );
}

function Tile({ it, i, op, acc, arr, marcada, alternar }: { it: ItemCat; i: number; op: OpcionesItems | undefined; acc: AccionesItem; arr: boolean; marcada: boolean; alternar: () => void }) {
  const activo = it.estatus === 'activo', prod = it.tipo_item === 'producto';
  return (
    <article className={`ck-card it-tile${marcada ? ' is-sel' : ''}${activo ? '' : ' is-off'}`} style={{ ['--i' as string]: Math.min(i, 12) }} data-flip={it.id} data-arr={arr ? it.id : undefined}
      onClick={(ev) => { if (!(ev.target as HTMLElement).closest('a, button, input, label')) acc.ver(it.id); }}>
      <div className="it-tile__top">{arr && <Asa it={it} />}
        <label className="it-tile__chk"><input type="checkbox" checked={marcada} onChange={alternar} aria-label={`Seleccionar ${it.codigo}`} /></label>
        <Ico it={it} />
        <div className="it-tile__t"><b>{it.nombre}</b><span><span className="ck-code">{it.codigo}</span>{[it.sku && `SKU ${it.sku}`, it.marca].filter(Boolean).map((x) => <i key={String(x)}>{x}</i>)}</span></div></div>
      <div className="it-tile__tags"><span className={`ck-tag it-tipo-tag is-${it.tipo_item}`}><Icono n={prod ? 'package' : 'stethoscope'} /> {prod ? 'Producto' : 'Servicio'}</span>
        <span className="ck-tag it-tile__cat" title={[it.categoria, it.subcategoria].filter(Boolean).join(' › ')}>{[it.categoria, it.subcategoria].filter(Boolean).join(' › ') || 'Sin categoría'}</span></div>
      <div className="it-tile__mid">
        <div><span className="it-tile__lbl">Precio</span>{it.precio > 0 ? <><b>{rd(totalItem(it.precio, it.itbis_pct))}</b><small>{it.itbis_pct > 0 ? `ITBIS ${num(it.itbis_pct)} % incl.` : 'Exento'}</small></> : <span className="ck-tag ck-tag--warn">Sin precio</span>}</div>
        <div><span className="it-tile__lbl">{prod ? 'Existencia' : 'Duración'}</span><NivelStock it={it} /></div></div>
      <div className="it-tile__foot">
        {op?.perm.editar ? <Interruptor checked={activo} onChange={() => acc.estatus(it, activo ? 'inactivo' : 'activo')} aria-label={activo ? 'Desactivar' : 'Activar'} etiqueta={<small>{activo ? 'Activo' : 'Inactivo'}</small>} />
          : <span className={`ck-tag${activo ? ' ck-tag--ok' : ''}`}>{activo ? 'Activo' : 'Inactivo'}</span>}
        <span className="it-tile__acts"><BotonIcono icono="eye" etiqueta="Ver ficha" onClick={() => acc.ver(it.id)} />
          {op?.perm.editar && <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => acc.editar(it.id)} />}
          <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(ev) => menuDe(ev.currentTarget, it, op, acc)} /></span></div>
    </article>
  );
}
