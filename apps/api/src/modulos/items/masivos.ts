import type { FiltrosItem, ItemDet } from '@ecovita/shared';
import { sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { pdfCtx } from '../evaluaciones/pdf';
import { itemDet } from './leer';
import { COLS, JOINS, ORDEN_SQL, err, exigir, filaItem, idsDe, log, n, s, texto, whereItems, type Quien } from './comun';

/**
 * Cambios masivos, Excel y fichas (item-masivos-actions.php, item-masivos-export.php, item-masivos-import.php y
 * generar_zip_items del CRM). Cada fila se valida sola: las que fallan se informan y las demás se guardan, como el CRM.
 */
interface Fila { id: number; nombre: string; categoria_id: number; subcategoria_id: number | null; unidad_id: number; precio: number; estatus: string; fila: number }
interface Resultado { actualizados: number; errores: number; detalle_errores: string[]; msg: string }

async function aplicar(q: Quien, filas: Fila[], c: Cliente): Promise<Omit<Resultado, 'msg'>> {
  let act = 0;
  const det: string[] = [];
  const mal = (f: Fila, t: string) => { det.push(`Fila ${f.fila}${f.id ? ` (ID ${f.id})` : ''}: ${t}`); };
  for (const f of filas) {
    if (!f.id) { mal(f, 'no se pudo identificar el ítem (columna id/código inválida o ya no existe).'); continue; }
    if (f.nombre.length < 2) { mal(f, 'el nombre debe tener al menos 2 caracteres.'); continue; }
    if (!f.categoria_id) { mal(f, 'la categoría es obligatoria o no existe.'); continue; }
    if (!f.unidad_id) { mal(f, 'el Item Unidad es obligatorio o no existe.'); continue; }
    if (!(f.precio >= 0)) { mal(f, 'el precio no es válido.'); continue; }
    if (!['activo', 'inactivo'].includes(f.estatus)) { mal(f, "el estatus debe ser 'activo' o 'inactivo'."); continue; }
    if (!(await uno('SELECT 1 FROM finanzas.item_categorias WHERE id = :id AND deleted_at IS NULL AND coalesce(activo, true)', { id: f.categoria_id }, c))) { mal(f, 'categoría no válida.'); continue; }
    if (f.subcategoria_id && !(await uno('SELECT 1 FROM finanzas.item_subcategorias WHERE id = :id AND categoria_id = :c AND deleted_at IS NULL AND coalesce(activo, true)', { id: f.subcategoria_id, c: f.categoria_id }, c))) {
      mal(f, 'la subcategoría no corresponde a la categoría.'); continue; }
    if (!(await uno('SELECT 1 FROM finanzas.item_unidades WHERE id = :id AND deleted_at IS NULL AND coalesce(activo, true)', { id: f.unidad_id }, c))) { mal(f, 'Item Unidad no válido.'); continue; }
    const r = await uno(`UPDATE finanzas.items SET nombre = :nombre, categoria_id = :cat, subcategoria_id = :sub, unidad_id = :uni, precio = :precio, estatus = :est, activo = :act,
        actualizado_por = :u, actualizado_en = now() WHERE id = :id AND deleted_at IS NULL RETURNING id`,
      { nombre: f.nombre, cat: f.categoria_id, sub: f.subcategoria_id, uni: f.unidad_id, precio: Math.round(f.precio * 100) / 100, est: f.estatus, act: f.estatus === 'activo', u: q.uid, id: f.id }, c);
    if (r) act++; else mal(f, 'el ítem ya no existe.');
  }
  return { actualizados: act, errores: det.length, detalle_errores: det.slice(0, 20) };
}

/** guardar_masivo: las filas cambiadas de la tabla (ids ya resueltos). */
export async function guardarMasivo(q: Quien, i: Record<string, unknown>, p: Peticion): Promise<Resultado> {
  exigir(q, 'puede_editar_items', 'No tienes permiso para editar ítems.');
  const cambios = (Array.isArray(i.cambios) ? i.cambios : []) as Record<string, unknown>[];
  if (!cambios.length) throw err('No se recibieron cambios para guardar.');
  if (cambios.length > 500) throw err('Demasiadas filas en un solo guardado (máx. 500). Filtra en grupos más pequeños.');
  const filas = cambios.map((x, k) => ({ id: Number(x.id) || 0, nombre: texto(x.nombre, 100), categoria_id: Number(x.categoria_id) || 0, subcategoria_id: Number(x.subcategoria_id) || null,
    unidad_id: Number(x.unidad_id) || 0, precio: x.precio === '' || x.precio == null ? -1 : n(x.precio), estatus: s(x.estatus).toLowerCase(), fila: k + 1 }));
  const r = await tx((c) => aplicar(q, filas, c));
  if (r.actualizados) await log(q, 'item_cambios_masivos', `Cambios masivos: ${r.actualizados} ítem(s) actualizado(s)`, p);
  return { ...r, msg: `${r.actualizados} ítem(s) actualizado(s)${r.errores ? `, ${r.errores} con errores.` : '.'}` };
}

/** importar: filas leídas del Excel o CSV en el navegador; se identifican por id o por código ITM y los nombres se buscan en el catálogo. */
export async function importarItems(q: Quien, i: Record<string, unknown>, p: Peticion): Promise<Resultado> {
  exigir(q, 'puede_editar_items', 'No tienes permiso para importar cambios.');
  const raw = (Array.isArray(i.filas) ? i.filas : []).slice(0, 5000) as Record<string, unknown>[];
  if (!raw.length) throw err('El archivo no contiene datos válidos.');
  const cats = await sel<{ id: number; k: string }>("SELECT id::int, lower(trim(nombre)) AS k FROM finanzas.item_categorias WHERE deleted_at IS NULL AND coalesce(activo, true)");
  const subs = await sel<{ id: number; c: number; k: string }>("SELECT id::int, categoria_id::int AS c, lower(trim(nombre)) AS k FROM finanzas.item_subcategorias WHERE deleted_at IS NULL AND coalesce(activo, true)");
  const unis = await sel<{ id: number; k: string }>("SELECT id::int, lower(trim(nombre)) AS k FROM finanzas.item_unidades WHERE deleted_at IS NULL AND coalesce(activo, true)");
  const vivos = await sel<{ id: number; num: number }>('SELECT id::int, numero_secuencial::int AS num FROM finanzas.items WHERE deleted_at IS NULL');
  const porId = new Set(vivos.map((x) => x.id)), porNum = new Map(vivos.map((x) => [x.num, x.id]));
  const det0: string[] = [];
  const filas: Fila[] = raw.map((x, k) => {
    const fila = Number(x.fila) || k + 4, id0 = Number(x.id) || 0, cod = /(\d+)/.exec(s(x.codigo))?.[1];
    const id = porId.has(id0) ? id0 : cod ? porNum.get(Number(cod)) ?? 0 : 0;
    const catN = s(x.categoria).trim().toLowerCase(), cat = cats.find((c) => c.k === catN)?.id ?? 0, subN = s(x.subcategoria).trim().toLowerCase();
    const sub = subN ? subs.find((c) => c.k === subN && c.c === cat)?.id ?? -1 : null;
    if (catN && !cat) det0.push(`Fila ${fila}: la categoría «${s(x.categoria)}» no existe en el catálogo.`);
    if (sub === -1) det0.push(`Fila ${fila}: la subcategoría «${s(x.subcategoria)}» no corresponde a «${s(x.categoria)}».`);
    return { id, nombre: texto(x.nombre, 100), categoria_id: cat, subcategoria_id: sub === -1 ? -1 : sub, unidad_id: unis.find((u) => u.k === s(x.unidad).trim().toLowerCase())?.id ?? 0,
      precio: s(x.precio).trim() === '' || !Number.isFinite(Number(s(x.precio).replace(/,/g, ''))) ? -1 : Number(s(x.precio).replace(/,/g, '')), estatus: s(x.estatus).trim().toLowerCase(), fila };
  });
  const validas = filas.filter((f) => f.subcategoria_id !== -1 && !(f.categoria_id === 0 && det0.some((d) => d.startsWith(`Fila ${f.fila}:`))));
  const r = await tx((c) => aplicar(q, validas, c));
  const errores = r.errores + (filas.length - validas.length);
  if (r.actualizados) await log(q, 'item_import_masivo', `Importación masiva: ${r.actualizados} ítem(s) actualizado(s)`, p);
  return { actualizados: r.actualizados, errores, detalle_errores: [...det0, ...r.detalle_errores].slice(0, 20),
    msg: `Importación completa: ${r.actualizados} ítem(s) actualizado(s)${errores ? `, ${errores} con errores.` : '.'}` };
}

/** Filas para el Excel del filtro actual (item-masivos-export.php), con el nombre del centro; queda en la bitácora. */
export async function exportarItems(q: Quien, f: FiltrosItem, p: Peticion) {
  const { where, p: prm } = whereItems(f);
  const rows = await sel(`SELECT ${COLS} ${JOINS} WHERE ${where} ORDER BY ${ORDEN_SQL[f.orden] ?? ORDEN_SQL.codigo} LIMIT 5000`, prm);
  const items = await Promise.all(rows.map((r) => filaItem({ ...r, imagen_path: null })));
  await log(q, 'exportar', `Ítems en Excel: ${items.length} ítem(s)`, p);
  return { centro: (await pdfCtx(q, 0, 0)).centro.nombre, items };
}

/** Fichas para el PDF o el ZIP (máx. 200): por ids o por el filtro actual (generar_zip_items). */
export async function fichasItems(q: Quien, ids0: unknown, f: FiltrosItem | null, p: Peticion): Promise<{ centro: unknown; items: ItemDet[] }> {
  let ids = idsDe(ids0, 200);
  if (!ids.length && f) { const { where, p: prm } = whereItems(f); ids = (await sel<{ id: number }>(`SELECT i.id::int FROM finanzas.items i WHERE ${where} ORDER BY i.numero_secuencial LIMIT 200`, prm)).map((x) => x.id); }
  if (!ids.length) throw err('No hay ítems que coincidan con los filtros activos.');
  const items = (await Promise.all(ids.map((id) => itemDet(id).catch(() => null)))).filter((x): x is ItemDet => !!x);
  if (ids.length > 1) await log(q, 'exportar', `Fichas de ítems en PDF/ZIP: ${items.length}`, p);
  return { centro: (await pdfCtx(q, 0, 0)).centro, items };
}
