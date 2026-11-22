import type { ProveedorInv } from '@ecovita/shared';
import { sel, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { err, exigir, log, n, s, texto, type Quien } from './comun';

/**
 * Proveedores = finanzas.contactos (tipo proveedor o ambos), el maestro de contactos del plan de Finanzas (M5, E11): el
 * mismo proveedor ya no se escribe de tres formas. Al guardar un artículo con un proveedor nuevo, se crea el contacto.
 */
const FILA = `c.id::int, c.nombre, coalesce(c.nombre_comercial, '') AS nombre_comercial, coalesce(c.rnc, '') AS rnc, coalesce(c.telefono, '') AS telefono,
  coalesce(c.correo, '') AS correo, coalesce(c.direccion, '') AS direccion, coalesce(c.persona_contacto, '') AS persona_contacto, c.dias_credito, coalesce(c.notas, '') AS notas, c.activo,
  (SELECT count(*)::int FROM inventario.articulos a WHERE a.proveedor_id = c.id AND a.deleted_at IS NULL) AS articulos,
  (SELECT count(*)::int FROM compras.ordenes o WHERE o.proveedor_id = c.id AND o.deleted_at IS NULL) AS ordenes`;
const ES_PROV = "c.tipo IN ('proveedor', 'ambos') AND c.deleted_at IS NULL";

export async function proveedoresInv(todos = false): Promise<ProveedorInv[]> {
  return sel<ProveedorInv>(`SELECT ${FILA} FROM finanzas.contactos c WHERE ${ES_PROV}${todos ? '' : ' AND c.activo'} ORDER BY c.nombre LIMIT 500`);
}
export const catalogoProveedores = () => sel<{ id: number; nombre: string }>(`SELECT c.id::int, c.nombre FROM finanzas.contactos c WHERE ${ES_PROV} AND c.activo ORDER BY c.nombre LIMIT 500`);

/** El contacto del nombre escrito (sin importar mayúsculas, tildes ni espacios); si no existe, se crea. '' → null. */
export async function proveedorId(c: Cliente, nombre: string, uid: number): Promise<number | null> {
  const t = texto(nombre, 150);
  if (!t) return null;
  const ya = await uno<{ id: number }>(`SELECT id::int FROM finanzas.contactos WHERE deleted_at IS NULL AND lower(sistema.sin_tildes(btrim(nombre))) = lower(sistema.sin_tildes(btrim(:t))) LIMIT 1`, { t }, c);
  if (ya) return ya.id;
  return (await uno<{ id: number }>(`INSERT INTO finanzas.contactos (tipo, nombre, creado_por) VALUES ('proveedor', :t, :u) RETURNING id::int`, { t, u: uid }, c))!.id;
}

export async function guardarProveedor(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_inventario');
  const id = Number(i.id) || 0, nombre = texto(i.nombre, 150);
  if (!nombre) throw err('Escribe el nombre del proveedor.');
  const correo = texto(i.correo, 150);
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) throw err('El correo no es válido.');
  const rnc = s(i.rnc).replace(/[^\d-]/g, '').slice(0, 13);
  if (rnc && ![9, 11].includes(rnc.replace(/\D/g, '').length)) throw err('El RNC tiene 9 dígitos (u 11 si es una cédula).');
  const v = { nombre, nc: texto(i.nombre_comercial, 150), rnc, tel: texto(i.telefono, 40), correo, dir: texto(i.direccion, 300), pc: texto(i.persona_contacto, 120),
    dias: Math.max(0, Math.min(365, Math.round(n(i.dias_credito)))), notas: texto(i.notas, 1000), activo: i.activo !== false };
  const dup = await uno<{ id: number }>(`SELECT id::int FROM finanzas.contactos WHERE deleted_at IS NULL AND id <> :id AND lower(sistema.sin_tildes(btrim(nombre))) = lower(sistema.sin_tildes(btrim(:nombre))) LIMIT 1`, { id, nombre });
  if (dup) throw err(`Ya existe un contacto llamado «${nombre}».`, 409, 'duplicado');
  const r = id
    ? await uno<{ id: number }>(`UPDATE finanzas.contactos SET nombre = :nombre, nombre_comercial = :nc, rnc = :rnc, telefono = :tel, correo = :correo, direccion = :dir,
        persona_contacto = :pc, dias_credito = :dias, notas = :notas, activo = :activo, tipo = CASE WHEN tipo = 'cliente' THEN 'ambos' ELSE tipo END WHERE id = :id AND deleted_at IS NULL RETURNING id::int`, { ...v, id })
    : await uno<{ id: number }>(`INSERT INTO finanzas.contactos (tipo, nombre, nombre_comercial, rnc, telefono, correo, direccion, persona_contacto, dias_credito, notas, activo, creado_por)
        VALUES ('proveedor', :nombre, :nc, :rnc, :tel, :correo, :dir, :pc, :dias, :notas, :activo, :u) RETURNING id::int`, { ...v, u: q.uid });
  if (!r) throw err('Proveedor no encontrado.', 404, 'no_encontrado');
  // El nombre escrito en los artículos sigue al del contacto (compatibilidad con el CRM, que lee el texto)
  await sel('UPDATE inventario.articulos SET proveedor = :nombre WHERE proveedor_id = :id RETURNING id', { nombre, id: r.id });
  await log(q, id ? 'editar_proveedor' : 'crear_proveedor', `Proveedor «${nombre}» ${id ? 'actualizado' : 'creado'}`, p, r.id);
  return { ok: true, id: r.id, msg: id ? 'Proveedor actualizado.' : `Proveedor «${nombre}» creado.` };
}
