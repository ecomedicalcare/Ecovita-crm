import type { ReactNode } from 'react';
import type { ArticuloInv, OpcionesInv, PaginaArtInv, VistaInv } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila, Marca, Tabla, abrirMenu } from '@/kit';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { TEXTO } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { NIVEL, SUB, UNI } from './clases';
import { ICO_EST, TONO, cant, cobertura, est, rd, vence } from './util';

/**
 * Existencias con la tabla del kit: artículo, existencia con su nivel (contra el máximo o 2× el mínimo), cobertura al
 * ritmo de consumo real, valor, vencimiento, estado y acciones. Clic en la fila = kardex.
 */
export interface AccionesArt { ver: (id: number) => void; editar: (a: ArticuloInv) => void; duplicar: (a: ArticuloInv) => void; mover: (tipo: 'entrada' | 'salida', a: ArticuloInv[]) => void;
  estatus: (a: ArticuloInv, e: string) => void; eliminar: (ids: number[]) => void }
interface Props { d: PaginaArtInv; op: OpcionesInv; vista: VistaInv; sel: number[]; setSel: (v: number[]) => void; filtrado: boolean; limpiar: () => void; acc: AccionesArt; nuevo: () => void; catalogo: () => void; paginacion: ReactNode }
const VACIOS: Partial<Record<VistaInv, [string, string, string]>> = {
  reponer: ['shopping-cart', 'Nada por reponer', 'Todos los artículos están por encima de su mínimo.'], agotados: ['package-check', 'No hay agotados', 'Todo lo que se ha registrado tiene existencias.'],
  vencer: ['calendar-check', 'Nada por vencer', 'Ningún artículo con existencias vence pronto.'], sin_registro: ['circle-check', 'Todo tiene existencias registradas', 'Cada artículo ya tuvo una entrada o un conteo.'],
  inactivos: ['eye', 'No hay artículos inactivos', 'Los que desactives o descontinúes aparecen aquí.'],
};
const COLS = 'minmax(15rem, 2.2fr) minmax(8rem, 1fr) minmax(6.5rem, .8fr) minmax(7rem, .9fr) minmax(7rem, .9fr) minmax(7rem, .8fr) 7.5rem';

export function TablaArt({ d, op, vista, sel, setSel, filtrado, limpiar, acc, nuevo, catalogo, paginacion }: Props) {
  const ids = d.items.map((a) => a.id), todos = ids.length > 0 && ids.every((x) => sel.includes(x));
  if (!d.items.length) {
    const v = VACIOS[vista];
    return filtrado ? <Vacio caso="sinResultados" titulo="Ningún artículo coincide" detalle="Cambia la búsqueda o quita algún filtro." onLimpiar={limpiar} />
      : <Vacio icono={v?.[0] ?? 'package'} titulo={v?.[1] ?? 'El inventario está vacío'} detalle={v?.[2] ?? 'Agrega tu primer artículo o carga el catálogo sugerido de un centro de imágenes.'}
        accion={!v && op.perm.editar && <div className="flex flex-wrap justify-center gap-2"><Boton variante="primary" icono="plus" onClick={nuevo}>Nuevo artículo</Boton><Boton variante="ghost" icono="library-big" onClick={catalogo}>Cargar catálogo sugerido</Boton></div>} />;
  }
  return (
    <Tabla etiqueta="Existencias" cols={COLS} paginacion={paginacion}
      cabeceras={['Artículo', 'Existencia', 'Cobertura', { texto: 'Valor', num: true }, 'Vence', 'Estado']}
      seleccion={{ todos, parcial: !todos && ids.some((x) => sel.includes(x)), alternar: () => setSel(todos ? sel.filter((x) => !ids.includes(x)) : [...new Set([...sel, ...ids])]) }}>
      {d.items.map((a) => <FilaArt key={a.id} a={a} op={op} acc={acc} marcada={sel.includes(a.id)} alternar={() => setSel(sel.includes(a.id) ? sel.filter((x) => x !== a.id) : [...sel, a.id])} />)}
    </Tabla>
  );
}

function FilaArt({ a, op, acc, marcada, alternar }: { a: ArticuloInv; op: OpcionesInv; acc: AccionesArt; marcada: boolean; alternar: () => void }) {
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
    <Fila marcada={marcada} color={e.c} onAbrir={() => acc.ver(a.id)} clase={cn(!activo && 'opacity-70')}>
      <Marca marcada={marcada} alternar={alternar} etiqueta={`Seleccionar ${a.codigo}`} />
      <CeldaPrincipal inicio={<CajaIcono icono={a.cat_ico} color={a.cat_color} tamano="lg" />} nombre={a.nombre} onAbrir={() => acc.ver(a.id)}
        detalle={<><Codigo>{a.codigo}</Codigo>{[a.presentacion, a.marca].filter(Boolean).map((x) => ` · ${x}`).join('')}
          <span className="block">{[a.categoria, a.area, a.ubicacion && !a.ubicacion.includes(a.area) ? a.ubicacion : ''].filter(Boolean).join(' · ')}</span></>} />
      <Celda etiqueta="Existencia">
        <b>{cant(a.stock_actual)} <small className={UNI}>{a.unidad}</small></b>
        <span className={NIVEL} style={{ ['--k' as string]: e.c }} title={`Nivel ${a.nivel}%`}><i style={{ width: `${a.nivel}%` }} /></span>
        <small className={SUB}>Mín. {cant(a.stock_minimo)}{a.stock_maximo ? ` · Máx. ${cant(a.stock_maximo)}` : ''}</small></Celda>
      <Celda etiqueta="Cobertura">
        <span className={cn('inline-flex items-center gap-1 text-sm font-bold', TEXTO[cob.tono])}>{cob.t}</span>
        {a.consumo_dia > 0 && <small className={SUB}>{cant(a.consumo_dia)} {a.unidad}/día</small>}</Celda>
      <Celda etiqueta="Valor" num><b>{rd(a.valor)}</b><small className={SUB}>{rd(a.costo_unitario)} c/u</small></Celda>
      <Celda etiqueta="Vence">
        {v ? <><span className={cn('text-sm font-bold', TEXTO[v.tono])}>{v.t}</span>{a.lote && <small className={SUB}>Lote {a.lote}</small>}</> : <span className={SUB}>—</span>}</Celda>
      <Celda etiqueta="Estado"><span className="flex flex-wrap gap-1"><Insignia tono={TONO[a.estado]} icono={ICO_EST[a.estado]}>{e.l}</Insignia>
        {!activo && <Insignia icono="eye-off">{a.estatus === 'descontinuado' ? 'Descontinuado' : 'Inactivo'}</Insignia>}</span></Celda>
      <CeldaAcciones>
        {p.mover && activo && <BotonIcono icono="package-plus" etiqueta={`Entrada de ${a.nombre}`} onClick={() => acc.mover('entrada', [a])} />}
        {p.mover && activo && a.stock_actual > 0 && <BotonIcono icono="package-minus" etiqueta={`Salida de ${a.nombre}`} onClick={() => acc.mover('salida', [a])} />}
        <BotonIcono icono="ellipsis-vertical" etiqueta={`Más acciones de ${a.nombre}`} onClick={(ev) => menu(ev.currentTarget)} />
      </CeldaAcciones>
    </Fila>
  );
}
