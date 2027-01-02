import { CATALOGO_INV, catCanon, catInfo } from '@ecovita/shared';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import { volverDeLaPapelera } from '@/lib/borrado';
import type { Peticion } from '../acceso/registro';
import { err, exigir, fecha, log, n, nn, s, texto, type Quien } from './comun';
import { proveedorId } from './proveedores';
import { registrarEn } from './registrar';

/** Alta, edición, estatus, papelera (solo en cero, E5) y catálogo sugerido (crear_articulo … cargar_catalogo del CRM). */
const ESTATUS = ['activo', 'inactivo', 'descontinuado'];

/** Código por categoría (CON-001) con la misma secuencia con candado de los comprobantes (E2). */
export async function siguienteCodigo(c: Cliente, categoria: string, reservar = true): Promise<string> {
  const pre = catInfo(categoria).pre;
  await ej(`INSERT INTO inventario.secuencias (prefijo, anio, ultimo) SELECT :pre, 0, coalesce(max(substring(codigo FROM length(:pre) + 2)::int), 0)
    FROM inventario.articulos WHERE upper(codigo) ~ ('^' || :pre || '-[0-9]+$') ON CONFLICT DO NOTHING`, { pre }, c);
  const r = reservar ? await uno<{ u: number }>('UPDATE inventario.secuencias SET ultimo = ultimo + 1 WHERE prefijo = :pre AND anio = 0 RETURNING ultimo AS u', { pre }, c)
    : await uno<{ u: number }>('SELECT ultimo + 1 AS u FROM inventario.secuencias WHERE prefijo = :pre AND anio = 0', { pre }, c);
  return `${pre}-${String(r!.u).padStart(3, '0')}`;
}
export const codigoSugerido = (cat: string) => tx((c) => siguienteCodigo(c, cat, false));

async function existentes(c?: Cliente) {
  return (await sel<{ c: string }>("SELECT DISTINCT categoria AS c FROM inventario.articulos WHERE deleted_at IS NULL AND coalesce(categoria, '') <> ''", {}, c)).map((r) => r.c);
}

function campos(i: Record<string, unknown>, cats: string[]) {
  // FRM-012 (28-dic-2026): un número negativo se rechaza con su motivo (antes se guardaba 0 sin avisar)
  for (const [k, t] of [['stock_minimo', 'El stock mínimo'], ['stock_maximo', 'El stock máximo'], ['costo_unitario', 'El costo unitario']] as const)
    if (nn(i[k]) != null && n(i[k]) < 0) throw err(`${t} no puede ser negativo.`, 400, k);
  const f = {
    codigo: texto(i.codigo, 30).toUpperCase(), nombre: texto(i.nombre, 200), descripcion: s(i.descripcion).replace(/<[^>]*>/g, '').trim().slice(0, 2000),
    categoria: catCanon(texto(i.categoria, 60), cats) || 'Material Gastable', area: texto(i.area, 60), unidad: texto(i.unidad, 30) || 'unidad',
    presentacion: texto(i.presentacion, 100), marca: texto(i.marca, 100), stock_minimo: Math.max(0, n(i.stock_minimo)),
    stock_maximo: nn(i.stock_maximo) == null ? null : Math.max(0, n(i.stock_maximo)), ubicacion: texto(i.ubicacion, 100), proveedor: texto(i.proveedor, 150),
    costo_unitario: Math.max(0, n(i.costo_unitario)), notas: s(i.notas).replace(/<[^>]*>/g, '').trim().slice(0, 2000),
    estatus: ESTATUS.includes(s(i.estatus)) ? s(i.estatus) : 'activo', lote: texto(i.lote, 60) || null, fecha_vencimiento: fecha(i.fecha_vencimiento), codigo_barras: texto(i.codigo_barras, 60) || null,
  };
  if (!f.nombre) throw err('Escribe el nombre del artículo.');
  if (f.stock_maximo != null && f.stock_maximo > 0 && f.stock_maximo < f.stock_minimo) throw err('El stock máximo no puede ser menor que el mínimo.');
  return f;
}
const SETS = ['codigo', 'nombre', 'descripcion', 'categoria', 'area', 'unidad', 'presentacion', 'marca', 'stock_minimo', 'stock_maximo', 'ubicacion', 'proveedor', 'costo_unitario',
  'notas', 'estatus', 'lote', 'fecha_vencimiento', 'codigo_barras'] as const;

export async function guardarArticulo(q: Quien, i: Record<string, unknown>, p: Peticion, autor: { uid: number; nombre: string }) {
  exigir(q, 'puede_editar_inventario');
  const id = Number(i.id) || 0;
  const r = await tx(async (c) => {
    const f = campos(i, await existentes(c));
    if (!f.codigo) f.codigo = await siguienteCodigo(c, f.categoria);
    const dup = await uno('SELECT nombre, deleted_at FROM inventario.articulos WHERE upper(codigo) = :c AND id <> :id LIMIT 1', { c: f.codigo, id }, c);
    if (dup) throw err(`El código ${f.codigo} ya lo usa «${s(dup.nombre)}»${dup.deleted_at ? ' (en la papelera)' : ''}. Usa otro código.`, 409, 'duplicado');
    if (f.codigo_barras) {
      const db = await uno('SELECT nombre FROM inventario.articulos WHERE codigo_barras = :b AND id <> :id AND deleted_at IS NULL LIMIT 1', { b: f.codigo_barras, id }, c);
      if (db) throw err(`Ese código de barras ya es de «${s(db.nombre)}».`, 409, 'duplicado');
    }
    if (id) {
      // El costo no se cambia a mano si hay existencias: lo fija el promedio de las entradas (E6/E12).
      const n0 = await ej(`UPDATE inventario.articulos SET ${SETS.map((k) => (k === 'lote' || k === 'fecha_vencimiento' ? `${k} = CASE WHEN stock_actual > 0 THEN ${k} ELSE :${k} END` : `${k} = :${k}`)).join(', ')}, costo_unitario = CASE WHEN stock_actual > 0 THEN costo_unitario ELSE :costo_unitario END,
        valor_total = round(stock_actual * CASE WHEN stock_actual > 0 THEN costo_unitario ELSE :costo_unitario END, 2) WHERE id = :id AND deleted_at IS NULL`, { ...f, id }, c);
      if (!n0) throw err('Artículo no encontrado.', 404, 'no_encontrado');
      await ej('UPDATE inventario.articulos SET proveedor_id = :pid WHERE id = :id', { pid: await proveedorId(c, f.proveedor, q.uid), id }, c);
      return { id, codigo: f.codigo, nombre: f.nombre, doc: null as null | { numero: string } };
    }
    const nuevo = await uno<{ id: number }>(`INSERT INTO inventario.articulos (${SETS.join(', ')}, stock_inicial, stock_actual, creado_por)
      VALUES (${SETS.map((k) => `:${k}`).join(', ')}, 0, 0, :uid) RETURNING id::int`, { ...f, uid: q.uid }, c);
    await ej('UPDATE inventario.articulos SET proveedor_id = :pid WHERE id = :id', { pid: await proveedorId(c, f.proveedor, q.uid), id: nuevo!.id }, c);
    const ini = Math.max(0, n(i.stock_inicial));
    let doc = null;
    if (ini > 0) { // la existencia inicial entra como movimiento: queda en el kardex
      doc = await registrarEn(c, { tipo: 'entrada', subtipo: 'inicial', referencia: 'Alta del artículo', prefijo: 'ENT' },
        [{ articulo_id: nuevo!.id, cantidad: ini, costo_unitario: f.costo_unitario, lote: f.lote ?? '', vencimiento: f.fecha_vencimiento ?? '' }], autor);
      await ej('UPDATE inventario.articulos SET stock_inicial = :ini WHERE id = :id', { ini, id: nuevo!.id }, c);
    }
    return { id: nuevo!.id, codigo: f.codigo, nombre: f.nombre, doc };
  });
  await log(q, id ? 'editar' : 'crear', `Artículo ${r.codigo} «${r.nombre}» ${id ? 'actualizado' : 'creado'}`, p, r.id);
  return { ...r, msg: id ? 'Artículo actualizado.' : `Artículo «${r.nombre}» creado con el código ${r.codigo}.` };
}

export async function estatusArticulo(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_inventario');
  const id = Number(i.id) || 0, e = ESTATUS.includes(s(i.estatus)) ? s(i.estatus) : 'activo';
  if (!(await ej('UPDATE inventario.articulos SET estatus = :e WHERE id = :id AND deleted_at IS NULL', { e, id }))) throw err('Artículo no encontrado.', 404, 'no_encontrado');
  await log(q, 'editar', `Artículo #${id} marcado como ${e}`, p, id);
  return { msg: e === 'activo' ? 'Artículo reactivado.' : `Artículo marcado como ${e}.` };
}

/** E5: solo se envían a la papelera los que están en cero; los demás se informan para ajustarlos primero. */
export async function eliminarArticulos(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_eliminar_inventario');
  const ids = [...new Set((Array.isArray(i.ids) ? i.ids : [i.id]).map(Number).filter((x) => x > 0))].slice(0, 500);
  if (!ids.length) throw err('No hay artículos seleccionados.');
  const conStock = await sel<{ nombre: string }>('SELECT nombre FROM inventario.articulos WHERE id = ANY(:ids::bigint[]) AND deleted_at IS NULL AND stock_actual > 0', { ids });
  const fuera = (await sel<{ id: number }>(`UPDATE inventario.articulos SET deleted_at = now(), deleted_by = :uid, motivo_borrado = 'Eliminado desde Inventario'
    WHERE id = ANY(:ids::bigint[]) AND deleted_at IS NULL AND coalesce(stock_actual, 0) <= 0 RETURNING id::int`, { ids, uid: q.uid })).map((x) => x.id), borrados = fuera.length;
  if (borrados) await log(q, 'eliminar', `${borrados} artículo(s) a la papelera: ${fuera.join(',')}`, p);
  const aviso = conStock.length ? ` ${conStock.length} con existencias no se eliminaron (${conStock.slice(0, 3).map((x) => `«${x.nombre}»`).join(', ')}${conStock.length > 3 ? '…' : ''}): primero regístrales una salida por merma, vencido o ajuste.` : '';
  if (!borrados && conStock.length) throw err(`No se eliminó nada.${aviso}`, 409, 'con_stock');
  return { eliminados: borrados, ids: fuera, con_stock: conStock.length, msg: `${borrados === 1 ? 'Artículo enviado' : `${borrados} artículos enviados`} a la papelera (su historial se conserva).${aviso}` };
}

/** Restaurar desde la Papelera general (pap-2): vuelve en cero, como se fue. Sin revisar permisos: los revisa quien llama. */
export async function devolverArticulo(q: Quien, id: number, p: Peticion) {
  if (!(await volverDeLaPapelera('inventario.articulos', id))) return false;
  await log(q, 'restaurar', `Artículo #${id} de vuelta de la papelera`, p, id);
  return true;
}

/** Catálogo sugerido: todo o nada, sin repetir nombres, con códigos de la secuencia. */
export async function cargarCatalogo(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_inventario');
  const quiere = (Array.isArray(i.categorias) ? i.categorias : []).map((x) => s(x).trim().toLowerCase()).filter(Boolean);
  const r = await tx(async (c) => {
    let nuevos = 0, omitidos = 0;
    const porCat: Record<string, number> = {};
    for (const [cat, filas] of Object.entries(CATALOGO_INV)) {
      if (quiere.length && !quiere.includes(cat.toLowerCase())) continue;
      porCat[cat] = 0;
      for (const [nombre, unidad, pres, min, max, costo, area] of filas) {
        if (await uno('SELECT 1 FROM inventario.articulos WHERE lower(nombre) = lower(:n) AND deleted_at IS NULL LIMIT 1', { n: nombre }, c)) { omitidos++; continue; }
        const codigo = await siguienteCodigo(c, cat);
        await ej(`INSERT INTO inventario.articulos (codigo, nombre, categoria, area, unidad, presentacion, stock_minimo, stock_maximo, costo_unitario, ubicacion, estatus, creado_por)
          VALUES (:codigo, :nombre, :cat, :area, :unidad, :pres, :min, :max, :costo, :ubi, 'activo', :uid)`,
        { codigo, nombre, cat, area, unidad, pres, min, max, costo, ubi: area === 'Almacén general' ? 'Almacén general' : `Almacén · ${area}`, uid: q.uid }, c);
        nuevos++; porCat[cat]!++;
      }
    }
    return { nuevos, omitidos, porCat };
  });
  await log(q, 'crear', `Catálogo sugerido: ${r.nuevos} artículos agregados`, p);
  const det = Object.entries(r.porCat).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(' · ');
  return { nuevos: r.nuevos, omitidos: r.omitidos, por_categoria: r.porCat,
    msg: `Catálogo cargado: ${r.nuevos} artículos nuevos${r.omitidos ? ` (${r.omitidos} ya existían)` : ''}.${det ? ` ${det}.` : ''} Ahora registra las existencias con un conteo físico.` };
}
