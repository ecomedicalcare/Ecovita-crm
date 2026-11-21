import type { ArticuloInv, OpcionesInv, PaginaArtInv, VistaInv } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, abrirMenu } from '@/kit';
import { ICO_EST, TONO, cant, cobertura, est, rd, vence } from './util';

/**
 * Existencias (renderRow de inventario.js) con la tabla de Órdenes: artículo, existencia con su nivel (contra el máximo o
 * 2× el mínimo), cobertura al ritmo de consumo real, valor, vencimiento, estado y acciones. Clic en la fila = kardex.
 */
export interface AccionesArt { ver: (id: number) => void; editar: (a: ArticuloInv) => void; duplicar: (a: ArticuloInv) => void; mover: (tipo: 'entrada' | 'salida', a: ArticuloInv[]) => void;
  estatus: (a: ArticuloInv, e: string) => void; eliminar: (ids: number[]) => void }
interface Props { d: PaginaArtInv; op: OpcionesInv; vista: VistaInv; sel: number[]; setSel: (v: number[]) => void; filtrado: boolean; limpiar: () => void; acc: AccionesArt; nuevo: () => void; catalogo: () => void }
const VACIOS: Partial<Record<VistaInv, [string, string, string]>> = {
  reponer: ['shopping-cart', 'Nada por reponer', 'Todos los artículos están por encima de su mínimo.'], agotados: ['package-check', 'No hay agotados', 'Todo lo que se ha registrado tiene existencias.'],
  vencer: ['calendar-check', 'Nada por vencer', 'Ningún artículo con existencias vence pronto.'], sin_registro: ['circle-check', 'Todo tiene existencias registradas', 'Cada artículo ya tuvo una entrada o un conteo.'],
  inactivos: ['eye', 'No hay artículos inactivos', 'Los que desactives o descontinúes aparecen aquí.'],
};

export function TablaArt({ d, op, vista, sel, setSel, filtrado, limpiar, acc, nuevo, catalogo }: Props) {
  const ids = d.items.map((a) => a.id), todos = ids.length > 0 && ids.every((x) => sel.includes(x));
  if (!d.items.length) {
    const v = VACIOS[vista];
    return (
      <div className="ck-empty"><div className="ck-empty__ico"><Icono n={filtrado ? 'search-x' : v?.[0] ?? 'package'} /></div>
        <div className="ck-empty__t">{filtrado ? 'Ningún artículo coincide' : v?.[1] ?? 'El inventario está vacío'}</div>
        <div className="ck-empty__s">{filtrado ? 'Cambia la búsqueda o quita algún filtro.' : v?.[2] ?? 'Agrega tu primer artículo o carga el catálogo sugerido de un centro de imágenes.'}</div>
        {filtrado ? <Boton variante="ghost" tamano="sm" icono="filter-x" onClick={limpiar}>Quitar filtros</Boton>
          : !v && op.perm.editar && <div className="iv-vacio-acc"><Boton variante="primary" icono="plus" onClick={nuevo}>Nuevo artículo</Boton><Boton variante="soft" icono="library-big" onClick={catalogo}>Cargar catálogo sugerido</Boton></div>}
      </div>);
  }
  return (
    <div className="ck-filas-cont"><div className="ck-filas iv-filas" role="table" aria-label="Existencias">
      <div className="ck-fila is-cab" role="row">
        <label className="ck-fila__chk"><input type="checkbox" aria-label="Seleccionar página" checked={todos} ref={(el) => { if (el) el.indeterminate = !todos && ids.some((x) => sel.includes(x)); }}
          onChange={() => setSel(todos ? sel.filter((x) => !ids.includes(x)) : [...new Set([...sel, ...ids])])} /></label>
        <span className="ck-fila__cab-tarj">Seleccionar página</span>
        <span role="columnheader">Artículo</span><span role="columnheader">Existencia</span><span role="columnheader">Cobertura</span><span role="columnheader">Valor</span>
        <span role="columnheader">Vence</span><span role="columnheader">Estado</span><span role="columnheader" className="ck-fila__acts">Acciones</span>
      </div>
      {d.items.map((a, i) => <Fila key={a.id} a={a} i={i} op={op} acc={acc} marcada={sel.includes(a.id)} alternar={() => setSel(sel.includes(a.id) ? sel.filter((x) => x !== a.id) : [...sel, a.id])} />)}
    </div></div>
  );
}

function Fila({ a, i, op, acc, marcada, alternar }: { a: ArticuloInv; i: number; op: OpcionesInv; acc: AccionesArt; marcada: boolean; alternar: () => void }) {
  const e = est(a.estado), cob = cobertura(a), v = vence(a.dias_vence), p = op.perm, activo = a.estatus === 'activo';
  const menu = (b: HTMLElement) => abrirMenu(b, [
    { ico: 'history', txt: 'Ver kardex', fn: () => acc.ver(a.id) },
    p.mover && activo && { ico: 'package-plus', txt: 'Registrar entrada', fn: () => acc.mover('entrada', [a]) },
    p.mover && activo && a.stock_actual > 0 && { ico: 'package-minus', txt: 'Registrar salida', fn: () => acc.mover('salida', [a]) },
    p.editar && '-', p.editar && { ico: 'pencil', txt: 'Editar', fn: () => acc.editar(a) }, p.editar && { ico: 'copy', txt: 'Duplicar', fn: () => acc.duplicar(a) },
    p.editar && (activo ? { ico: 'eye-off', txt: 'Desactivar', fn: () => acc.estatus(a, 'inactivo') } : { ico: 'rotate-ccw', txt: 'Reactivar', fn: () => acc.estatus(a, 'activo') }),
    p.eliminar && '-', p.eliminar && { ico: 'trash-2', txt: a.stock_actual > 0 ? 'Eliminar (primero llévalo a cero)' : 'Enviar a la papelera', danger: true, fn: () => acc.eliminar([a.id]) },
  ]);
  return (
    <div role="row" className={`ck-fila is-click iv-fila${marcada ? ' is-sel' : ''}${activo ? '' : ' is-off'}`} style={{ ['--i' as string]: Math.min(i, 12), ['--k' as string]: e.c }}
      title="Clic para ver el kardex" onClick={(ev) => { if (!(ev.target as HTMLElement).closest('a, button, input, label')) acc.ver(a.id); }}>
      <label className="ck-fila__chk"><input type="checkbox" checked={marcada} onChange={alternar} aria-label={`Seleccionar ${a.codigo}`} /></label>
      <div className="ck-fila__main ck-rec">
        <span className="ck-rec__ico" style={{ ['--k' as string]: a.cat_color }}><Icono n={a.cat_ico} /></span>
        <div className="ck-rec__t"><b className="ck-rec__name">{a.nombre}</b>
          <span className="ck-rec__sub"><span className="ck-code">{a.codigo}</span>{[a.presentacion, a.marca].filter(Boolean).map((x) => ` · ${x}`).join('')}</span>
          <span className="ck-rec__sub">{[a.categoria, a.area, a.ubicacion && !a.ubicacion.includes(a.area) ? a.ubicacion : ''].filter(Boolean).join(' · ')}</span></div>
      </div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Existencia</span>
        <b>{cant(a.stock_actual)} <small className="iv-uni">{a.unidad}</small></b>
        <span className="iv-nivel" title={`Nivel ${a.nivel}%`}><i style={{ width: `${a.nivel}%`, background: e.c }} /></span>
        <small>Mín. {cant(a.stock_minimo)}{a.stock_maximo ? ` · Máx. ${cant(a.stock_maximo)}` : ''}</small></div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Cobertura</span>
        <span className={`iv-cob${cob.tono ? ` is-${cob.tono}` : ''}`}><Icono n="hourglass" /> {cob.t}</span>
        {a.consumo_dia > 0 && <small>{cant(a.consumo_dia)} {a.unidad}/día</small>}</div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Valor</span><b>{rd(a.valor)}</b><small>{rd(a.costo_unitario)} c/u</small></div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Vence</span>
        {v ? <><span className={`iv-vence is-${v.tono}`}>{v.t}</span>{a.lote && <small>Lote {a.lote}</small>}</> : <span className="ck-muted">—</span>}</div>
      <div className="iv-tags"><span className={`ck-tag${TONO[a.estado] ? ` ck-tag--${TONO[a.estado]}` : ''}`}><Icono n={ICO_EST[a.estado]} /> {e.l}</span>
        {!activo && <span className="ck-tag"><Icono n="eye-off" /> {a.estatus === 'descontinuado' ? 'Descontinuado' : 'Inactivo'}</span>}</div>
      <div className="ck-fila__acts">
        {p.mover && activo && <BotonIcono icono="package-plus" etiqueta="Entrada" onClick={() => acc.mover('entrada', [a])} />}
        {p.mover && activo && a.stock_actual > 0 && <BotonIcono icono="package-minus" etiqueta="Salida" onClick={() => acc.mover('salida', [a])} />}
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(ev) => menu(ev.currentTarget)} />
      </div>
    </div>
  );
}
