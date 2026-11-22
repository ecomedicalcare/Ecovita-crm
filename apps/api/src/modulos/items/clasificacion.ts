import { ej, tx, uno } from '@/lib/pg';
import { recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { VIVO, err, exigir, log, n, puede, s, texto, type Quien } from './comun';

/**
 * Árbol de clasificación e Item Unidad (categoria_*, subcategoria_*, unidad_* de item-actions.php) y las preferencias del
 * catálogo (guardar_items de Configuraciones › Ítems). Borrar deja `deleted_at` (el CRM borraba la fila); solo se permite
 * si nada lo usa, como el CRM.
 */
const ed = (q: Quien) => exigir(q, 'puede_editar_items', 'No tienes permiso para cambiar la clasificación.');
const b = (v: unknown) => v === true || v === 1 || v === '1';

export async function guardarCategoria(q: Quien, i: Record<string, unknown>, p: Peticion) {
  ed(q);
  const id = Number(i.id) || 0, nombre = texto(i.nombre, 80), tipo = s(i.tipo_item) === 'producto' ? 'producto' : 'servicio', activo = i.activo === undefined ? true : b(i.activo);
  if (nombre.length < 2) throw err('El nombre debe tener al menos 2 caracteres.');
  if (await uno('SELECT 1 FROM finanzas.item_categorias WHERE lower(nombre) = lower(:nombre) AND id <> :id AND deleted_at IS NULL', { nombre, id })) throw err('Ya existe una categoría con ese nombre.');
  const r = id ? await uno<{ id: number }>('UPDATE finanzas.item_categorias SET nombre = :nombre, tipo_item = :tipo, activo = :activo WHERE id = :id AND deleted_at IS NULL RETURNING id::int', { nombre, tipo, activo, id })
    : await uno<{ id: number }>(`INSERT INTO finanzas.item_categorias (nombre, tipo_item, orden, activo) VALUES (:nombre, :tipo,
        (SELECT coalesce(max(orden), 0) + 1 FROM finanzas.item_categorias), :activo) RETURNING id::int`, { nombre, tipo, activo });
  if (!r) throw err('Categoría no encontrada.', 404, 'no_encontrado');
  await log(q, 'item_categoria', `Categoría «${nombre}» ${id ? 'actualizada' : 'creada'}`, p, r.id);
  return { id: r.id, msg: id ? 'Categoría actualizada.' : 'Categoría creada.' };
}

export async function eliminarCategoria(q: Quien, i: Record<string, unknown>, p: Peticion) {
  ed(q);
  const id = Number(i.id) || 0;
  const usa = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n FROM finanzas.items i WHERE i.categoria_id = :id AND ${VIVO}`, { id }))?.n ?? 0);
  if (usa) throw err(`No se puede eliminar: ${usa} ítem(s) usan esta categoría. Desactívala en su lugar.`);
  const subs = Number((await uno<{ n: number }>('SELECT count(*)::int AS n FROM finanzas.item_subcategorias WHERE categoria_id = :id AND deleted_at IS NULL', { id }))?.n ?? 0);
  if (subs) throw err(`No se puede eliminar: tiene ${subs} subcategoría(s) asociadas. Elimínalas primero.`);
  const r = await uno<{ nombre: string }>('UPDATE finanzas.item_categorias SET deleted_at = now(), deleted_by = :u WHERE id = :id AND deleted_at IS NULL RETURNING nombre', { id, u: q.uid });
  if (!r) throw err('Categoría no encontrada.', 404, 'no_encontrado');
  await log(q, 'item_categoria_eliminar', `Categoría «${r.nombre}» eliminada`, p, id);
  return { msg: 'Categoría eliminada.' };
}

export async function reordenarCategorias(q: Quien, i: Record<string, unknown>, p: Peticion) {
  ed(q);
  const ids = (Array.isArray(i.orden) ? i.orden : []).map(Number).filter((x) => x > 0).slice(0, 500);
  if (!ids.length) throw err('No se recibió el nuevo orden.');
  await tx(async (c) => { for (const [k, id] of ids.entries()) await ej('UPDATE finanzas.item_categorias SET orden = :k WHERE id = :id', { k, id }, c); });
  await log(q, 'item_categorias_orden', 'Orden de las categorías actualizado', p);
  return { msg: 'Orden actualizado.' };
}

export async function guardarSubcategoria(q: Quien, i: Record<string, unknown>, p: Peticion) {
  ed(q);
  const id = Number(i.id) || 0, nombre = texto(i.nombre, 80), cat = Number(i.categoria_id) || 0, mod = texto(i.pacs_modalidad, 10).toUpperCase() || null;
  const activo = i.activo === undefined ? true : b(i.activo);
  if (nombre.length < 2) throw err('El nombre debe tener al menos 2 caracteres.');
  if (!cat || !(await uno('SELECT 1 FROM finanzas.item_categorias WHERE id = :cat AND deleted_at IS NULL', { cat }))) throw err('La categoría seleccionada no existe.');
  if (await uno('SELECT 1 FROM finanzas.item_subcategorias WHERE lower(nombre) = lower(:nombre) AND categoria_id = :cat AND id <> :id AND deleted_at IS NULL', { nombre, cat, id })) throw err('Ya existe esa subcategoría en la categoría seleccionada.');
  const r = await tx(async (c) => {
    const x = id ? await uno<{ id: number }>('UPDATE finanzas.item_subcategorias SET nombre = :nombre, categoria_id = :cat, pacs_modalidad = :mod, activo = :activo WHERE id = :id AND deleted_at IS NULL RETURNING id::int', { nombre, cat, mod, activo, id }, c)
      : await uno<{ id: number }>('INSERT INTO finanzas.item_subcategorias (nombre, categoria_id, pacs_modalidad, activo) VALUES (:nombre, :cat, :mod, :activo) RETURNING id::int', { nombre, cat, mod, activo }, c);
    if (x && id) await ej('UPDATE finanzas.items SET categoria_id = :cat WHERE subcategoria_id = :id', { cat, id }, c); // sus ítems la acompañan
    return x;
  });
  if (!r) throw err('Subcategoría no encontrada.', 404, 'no_encontrado');
  await log(q, 'item_subcategoria', `Subcategoría «${nombre}» ${id ? 'actualizada' : 'creada'}`, p, r.id);
  return { id: r.id, msg: id ? 'Subcategoría actualizada.' : 'Subcategoría creada.' };
}

export async function moverSubcategoria(q: Quien, i: Record<string, unknown>, p: Peticion) {
  ed(q);
  const id = Number(i.id) || 0, cat = Number(i.categoria_id) || 0;
  const sx = await uno<{ nombre: string; cat: number; catn: string }>(`SELECT s.nombre, s.categoria_id::int AS cat, coalesce(c.nombre, '') AS catn FROM finanzas.item_subcategorias s
    LEFT JOIN finanzas.item_categorias c ON c.id = s.categoria_id WHERE s.id = :id AND s.deleted_at IS NULL`, { id });
  if (!sx) throw err('Esa subcategoría ya no existe. Recarga la página.', 404, 'no_encontrado');
  if (sx.cat === cat) return { msg: 'La subcategoría ya estaba en esa categoría.', items: 0 };
  const c2 = await uno<{ nombre: string }>('SELECT nombre FROM finanzas.item_categorias WHERE id = :cat AND deleted_at IS NULL', { cat });
  if (!c2) throw err('Esa categoría ya no existe. Recarga la página.', 404, 'no_encontrado');
  if (await uno('SELECT 1 FROM finanzas.item_subcategorias WHERE lower(nombre) = lower(:n) AND categoria_id = :cat AND id <> :id AND deleted_at IS NULL', { n: sx.nombre, cat, id })) throw err(`«${c2.nombre}» ya tiene una subcategoría llamada «${sx.nombre}».`);
  const k = await tx(async (c) => {
    await ej('UPDATE finanzas.item_subcategorias SET categoria_id = :cat WHERE id = :id', { cat, id }, c);
    return Number((await uno<{ n: number }>('WITH u AS (UPDATE finanzas.items SET categoria_id = :cat WHERE subcategoria_id = :id RETURNING 1) SELECT count(*)::int AS n FROM u', { cat, id }, c))?.n ?? 0);
  });
  await log(q, 'item_subcategoria_mover', `Subcategoría «${sx.nombre}»: «${sx.catn}» → «${c2.nombre}» (${k} ítem(s))`, p, id);
  return { msg: `«${sx.nombre}» ahora está en «${c2.nombre}»${k ? ` junto con sus ${k} ítem(s).` : '.'}`, items: k, antes: sx.cat };
}

export async function eliminarSubcategoria(q: Quien, i: Record<string, unknown>, p: Peticion) {
  ed(q);
  const id = Number(i.id) || 0;
  const usa = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n FROM finanzas.items i WHERE i.subcategoria_id = :id AND ${VIVO}`, { id }))?.n ?? 0);
  if (usa) throw err(`No se puede eliminar: ${usa} ítem(s) usan esta subcategoría. Desactívala en su lugar.`);
  const r = await uno<{ nombre: string }>('UPDATE finanzas.item_subcategorias SET deleted_at = now(), deleted_by = :u WHERE id = :id AND deleted_at IS NULL RETURNING nombre', { id, u: q.uid });
  if (!r) throw err('Subcategoría no encontrada.', 404, 'no_encontrado');
  await log(q, 'item_subcategoria_eliminar', `Subcategoría «${r.nombre}» eliminada`, p, id);
  return { msg: 'Subcategoría eliminada.' };
}

export async function guardarUnidad(q: Quien, i: Record<string, unknown>, p: Peticion) {
  ed(q);
  const id = Number(i.id) || 0, nombre = texto(i.nombre, 60), abrev = texto(i.abreviatura, 12), inv = b(i.es_inventariable), activo = i.activo === undefined ? true : b(i.activo);
  if (nombre.length < 2) throw err('El nombre debe tener al menos 2 caracteres.');
  if (await uno('SELECT 1 FROM finanzas.item_unidades WHERE lower(nombre) = lower(:nombre) AND id <> :id AND deleted_at IS NULL', { nombre, id })) throw err('Ya existe un Item Unidad con ese nombre.');
  const r = id ? await uno<{ id: number }>('UPDATE finanzas.item_unidades SET nombre = :nombre, abreviatura = :abrev, es_inventariable = :inv, activo = :activo WHERE id = :id AND deleted_at IS NULL RETURNING id::int', { nombre, abrev, inv, activo, id })
    : await uno<{ id: number }>('INSERT INTO finanzas.item_unidades (nombre, abreviatura, es_inventariable, activo) VALUES (:nombre, :abrev, :inv, :activo) RETURNING id::int', { nombre, abrev, inv, activo });
  if (!r) throw err('Item Unidad no encontrado.', 404, 'no_encontrado');
  await log(q, 'item_unidad', `Item Unidad «${nombre}» ${id ? 'actualizado' : 'creado'}`, p, r.id);
  return { id: r.id, msg: id ? 'Item Unidad actualizado.' : 'Item Unidad creado.' };
}

export async function eliminarUnidad(q: Quien, i: Record<string, unknown>, p: Peticion) {
  ed(q);
  const id = Number(i.id) || 0;
  const usa = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n FROM finanzas.items i WHERE i.unidad_id = :id AND ${VIVO}`, { id }))?.n ?? 0);
  if (usa) throw err(`No se puede eliminar: ${usa} ítem(s) usan este Item Unidad. Desactívalo en su lugar.`);
  const r = await uno<{ nombre: string }>('UPDATE finanzas.item_unidades SET deleted_at = now(), deleted_by = :u WHERE id = :id AND deleted_at IS NULL RETURNING nombre', { id, u: q.uid });
  if (!r) throw err('Item Unidad no encontrado.', 404, 'no_encontrado');
  await log(q, 'item_unidad_eliminar', `Item Unidad «${r.nombre}» eliminado`, p, id);
  return { msg: 'Item Unidad eliminado.' };
}

/** Activar / desactivar categoría, subcategoría o unidad. */
export async function alternarClasif(q: Quien, i: Record<string, unknown>, p: Peticion) {
  ed(q);
  const tabla = ({ categoria: 'item_categorias', subcategoria: 'item_subcategorias', unidad: 'item_unidades' } as Record<string, string>)[s(i.tipo)];
  if (!tabla) throw err('Tipo no válido.');
  const r = await uno<{ nombre: string; activo: boolean }>(`UPDATE finanzas.${tabla} SET activo = NOT coalesce(activo, true) WHERE id = :id AND deleted_at IS NULL RETURNING nombre, activo`, { id: Number(i.id) || 0 });
  if (!r) throw err('No encontrado.', 404, 'no_encontrado');
  await log(q, 'item_clasif_estado', `«${r.nombre}» ${r.activo ? 'activado' : 'desactivado'}`, p);
  return { msg: r.activo ? `«${r.nombre}» activado.` : `«${r.nombre}» desactivado.` };
}

/** Preferencias del catálogo (Configuraciones › Ítems): pide el permiso de esa sección, como el CRM. */
export async function guardarPrefs(q: Quien, i: Record<string, unknown>, p: Peticion) {
  if (!puede(q, 'puede_cfg_estudios')) throw err('Necesitas el permiso de Configuraciones › Ítems.', 403, 'sin_permiso');
  const ordenes = ['codigo', 'nombre', 'categoria', 'precio_d', 'precio_a', 'stock', 'recientes'], nv = (i.nuevo ?? {}) as Record<string, unknown>;
  const v: Record<string, string> = {
    item_vista_defecto: s(i.vista) === 'mosaico' ? 'mosaico' : 'tabla', item_por_pagina: String([12, 24, 48, 96].includes(n(i.per)) ? n(i.per) : 24),
    item_orden_defecto: ordenes.includes(s(i.orden)) ? s(i.orden) : 'codigo', item_orden_modo: s(i.modo) === 'correr' ? 'correr' : 'intercambiar',
    item_arrastre: b(i.arrastre) ? '1' : '0', item_arrastre_confirmar: b(i.confirmar) ? '1' : '0',
    item_tipo_defecto: s(nv.tipo_item) === 'producto' ? 'producto' : 'servicio', item_itbis_defecto: String(Math.max(0, Math.min(100, n(nv.itbis_pct)))),
    item_duracion_defecto: String(Math.max(0, Math.trunc(n(nv.duracion_minutos)))), item_categoria_defecto: String(Math.max(0, Math.trunc(n(nv.categoria_id)))),
    item_unidad_defecto: String(Math.max(0, Math.trunc(n(nv.unidad_id)))),
  };
  await tx(async (c) => { for (const [k, val] of Object.entries(v)) await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por)
    VALUES (:k, :v, 'string', 'items', now(), :u) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`, { k, v: val, u: q.uid }, c); });
  recargarConfig();
  await log(q, 'item_preferencias', 'Preferencias del catálogo de ítems guardadas', p);
  return { msg: 'Preferencias guardadas.' };
}
