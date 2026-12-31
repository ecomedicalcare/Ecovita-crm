import { sistemaVascular } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { guardarArchivo } from '@/lib/archivos';
import { ej, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { conPrefijo, err, exigir, idsDe, log, n, s, texto, type Quien } from './comun';

/**
 * guardar_item, cambiar_estatus y cambiar_estatus_seleccion del CRM. El número ITM nuevo es el siguiente sin contar la
 * papelera (como la Ronda 33); nombre repetido (sin contar la papelera) no se permite.
 */
const idOnull = (v: unknown) => (Number(v) > 0 ? Number(v) : null);

export async function guardarItem(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const id = Number(i.id) || 0;
  exigir(q, id ? 'puede_editar_items' : 'puede_crear_items', id ? 'No tienes permiso para editar ítems.' : 'No tienes permiso para crear ítems.');
  const nombre = texto(i.nombre, 100), tipo = s(i.tipo_item) === 'producto' ? 'producto' : 'servicio', estatus = s(i.estatus) === 'inactivo' ? 'inactivo' : 'activo';
  const cat = idOnull(i.categoria_id), sub = idOnull(i.subcategoria_id), uni = idOnull(i.unidad_id), precio = Math.round(n(i.precio) * 100) / 100;
  if (nombre.length < 2) throw err('El nombre debe tener al menos 2 caracteres.');
  if (!cat) throw err('La categoría es obligatoria.');
  if (!uni) throw err('El Item Unidad es obligatorio.');
  if (precio < 0) throw err('El precio no puede ser negativo.');
  const itbis = Math.max(0, Math.min(100, n(i.itbis_pct)));
  const d = { nombre, tipo, desc: texto(i.descripcion, 2000), cat, sub, uni, marca: texto(i.marca, 80), sku: texto(i.sku, 64), barra: texto(i.codigo_barra, 64), ref: texto(i.referencia, 64),
    precio, itbis, dur: Math.max(0, Math.trunc(n(i.duracion_minutos))), st: Math.max(0, n(i.stock_actual)), min: Math.max(0, n(i.stock_minimo)), costo: Math.max(0, n(i.costo_promedio)),
    cc: idOnull(i.cuenta_compra_id), cv: idOnull(i.cuenta_venta_id), cs: idOnull(i.cuenta_costo_id), estatus, activo: estatus === 'activo', u: q.uid,
    // ag-4 / D-A1: «Se agenda (crea cita)»; si no viene, se respeta el que tenía (nuevo: encendido en los servicios)
    cita: typeof i.requiere_cita === 'boolean' ? i.requiere_cita : null };
  if (await uno("SELECT 1 FROM finanzas.items WHERE lower(trim(nombre)) = lower(:nombre) AND deleted_at IS NULL AND id <> :id", { nombre, id })) throw err('Ya existe un ítem activo con ese nombre.');
  if (sub && !(await uno('SELECT 1 FROM finanzas.item_subcategorias WHERE id = :sub AND categoria_id = :cat', { sub, cat }))) throw err('La subcategoría no pertenece a esa categoría.');
  const img = await imagenDe(i.imagen_b64);
  const nuevoId = await tx(async (c) => {
    if (id) {
      const r = await uno<{ id: number }>(`UPDATE finanzas.items SET nombre = :nombre, tipo_item = :tipo, descripcion = :desc, categoria_id = :cat, subcategoria_id = :sub, unidad_id = :uni,
          marca = :marca, sku = :sku, codigo_barra = :barra, referencia = :ref, precio = :precio, itbis_pct = :itbis, duracion_minutos = :dur, stock_actual = :st, stock_minimo = :min,
          costo_promedio = :costo, cuenta_compra_id = :cc, cuenta_venta_id = :cv, cuenta_costo_id = :cs, estatus = :estatus, activo = :activo, requiere_cita = coalesce(:cita::boolean, requiere_cita), actualizado_por = :u, actualizado_en = now()
        WHERE id = :id AND deleted_at IS NULL RETURNING id::int`, { ...d, id }, c);
      if (!r) throw err('Ítem no encontrado.', 404, 'no_encontrado');
    } else {
      await ej("SELECT pg_advisory_xact_lock(hashtext('items_numero'))", {}, c);
      const r = await uno<{ id: number }>(`INSERT INTO finanzas.items (nombre, tipo_item, descripcion, categoria_id, subcategoria_id, unidad_id, marca, sku, codigo_barra, referencia,
          precio, itbis_pct, duracion_minutos, stock_actual, stock_minimo, costo_promedio, cuenta_compra_id, cuenta_venta_id, cuenta_costo_id, estatus, activo, requiere_cita, numero_secuencial,
          creado_por, actualizado_por, actualizado_en, fecha_creacion)
        VALUES (:nombre, :tipo, :desc, :cat, :sub, :uni, :marca, :sku, :barra, :ref, :precio, :itbis, :dur, :st, :min, :costo, :cc, :cv, :cs, :estatus, :activo, coalesce(:cita::boolean, :tipo = 'servicio'),
          (SELECT coalesce(max(numero_secuencial), 0) + 1 FROM finanzas.items WHERE deleted_at IS NULL), :u, :u, now(), now()) RETURNING id::int`, d, c);
      return r!.id;
    }
    return id;
  });
  // ag-1c parte 2: la sala o el equipo que usa (solo si llega; uno inactivo o borrado no se acepta)
  if ('recurso_id' in i) {
    const rec = Number(i.recurso_id) || null;
    if (rec && !(await uno('SELECT 1 FROM agenda.recursos WHERE id = :r AND activo AND deleted_at IS NULL', { r: rec }))) throw err('Esa sala o equipo no existe o está inactivo.');
    await ej('UPDATE finanzas.items SET recurso_id = :r WHERE id = :id', { r: rec, id: nuevoId });
  }
  // res-1: reserva en línea (solo si llega; un producto nunca se ofrece en línea)
  if ('web_visible' in i) {
    await ej(`UPDATE finanzas.items SET web_visible = :v AND tipo_item = 'servicio', web_categoria = nullif(:c, ''), web_preparacion = nullif(:p, ''), web_destacado = :d
      WHERE id = :id`, { v: i.web_visible === true, c: texto(i.web_categoria, 60), p: texto(i.web_preparacion, 500), d: i.web_destacado === true, id: nuevoId });
  }
  // map-1: «Mapeo vascular» (solo servicios); va con el estudio, así que no crea su propia cita
  if ('mapeo_region' in i) {
    const reg = ['mi', 'cuello', 'ms', 'abdomen'].includes(s(i.mapeo_region)) ? s(i.mapeo_region) : null;
    await ej(`UPDATE finanzas.items SET mapeo_region = CASE WHEN tipo_item = 'servicio' THEN :r END, requiere_cita = CASE WHEN :r::text IS NOT NULL AND tipo_item = 'servicio' THEN false ELSE requiere_cita END
      WHERE id = :id`, { r: reg, id: nuevoId });
  }
  // map-6: el Doppler dice su región y su sistema; el mapeo, su sistema (su región es mapeo_region): así cada mapeo va con su Doppler
  if ('vascular_sistema' in i || 'vascular_region' in i) {
    const reg = ['mi', 'cuello', 'ms', 'abdomen'].includes(s(i.vascular_region)) ? s(i.vascular_region) : null, sis = sistemaVascular(i.vascular_sistema);
    await ej(`UPDATE finanzas.items SET vascular_sistema = CASE WHEN tipo_item = 'servicio' AND (mapeo_region IS NOT NULL OR :r::text IS NOT NULL) THEN :s END,
        vascular_region = CASE WHEN tipo_item <> 'servicio' THEN NULL WHEN mapeo_region IS NOT NULL THEN mapeo_region ELSE :r END WHERE id = :id`, { r: reg, s: sis, id: nuevoId });
  }
  if (img) await ej('UPDATE finanzas.items SET imagen_path = :img WHERE id = :id', { img, id: nuevoId });
  else if (i.quitar_imagen === true) await ej('UPDATE finanzas.items SET imagen_path = NULL WHERE id = :id', { id: nuevoId });
  await log(q, id ? 'item_editar' : 'item_crear', `Ítem: ${nombre} (id=${nuevoId})`, p, nuevoId);
  return { id: nuevoId, msg: id ? 'Ítem actualizado correctamente.' : 'Ítem creado correctamente.' };
}

/** Imagen JPG/PNG/WEBP de hasta 4 MB (el navegador la achica antes) en la carpeta privada `items/imagenes`. */
async function imagenDe(b64: unknown): Promise<string | null> {
  const t = s(b64);
  if (!t) return null;
  if (!/^[A-Za-z0-9+/=]+$/.test(t) || t.length > 5_600_000) throw new HttpError(400, 'La imagen no debe superar 4 MB (JPG, PNG o WEBP).', 'imagen');
  const g = await guardarArchivo('items/imagenes', Buffer.from(t, 'base64'));
  if (!['jpg', 'png', 'webp'].includes(g.ext)) throw new HttpError(415, 'Formato de imagen no soportado (usa JPG, PNG o WEBP).', 'imagen');
  return conPrefijo(g.ruta);
}

export async function estatusItems(q: Quien, i: Record<string, unknown>, p: Peticion, c?: Cliente) {
  exigir(q, 'puede_editar_items', 'No tienes permiso para editar ítems.');
  const ids = idsDe(i.ids ?? i.id), est = s(i.estatus) === 'inactivo' ? 'inactivo' : 'activo';
  if (!ids.length) throw err('No se recibieron ítems.');
  const r = await uno<{ n: number }>(`WITH u AS (UPDATE finanzas.items SET estatus = :est, activo = :act, actualizado_por = :u, actualizado_en = now()
    WHERE id = ANY(:ids::bigint[]) AND deleted_at IS NULL RETURNING 1) SELECT count(*)::int AS n FROM u`, { est, act: est === 'activo', u: q.uid, ids }, c);
  const k = r?.n ?? 0;
  if (!k) throw err('Ítem no encontrado.', 404, 'no_encontrado');
  if (ids.length > 1) await log(q, 'item_estatus_masivo', `${k} ítem(s) → ${est}`, p);
  return { n: k, msg: ids.length === 1 ? (est === 'activo' ? 'Ítem activado.' : 'Ítem desactivado.') : est === 'activo' ? `${k} ítem(s) activado(s).` : `${k} ítem(s) desactivado(s).` };
}
