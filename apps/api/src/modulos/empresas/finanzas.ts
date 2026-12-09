import type { CotizacionEmpresa, DatosTarifa, FinanzasEmpresa, TarifaFila } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import type { Quien } from './acceso';
import { pj } from './jornadas';

/**
 * Finanzas de una empresa (empresas-5, plan-empresas §7): su tarifario (precio pactado por servicio, tipo de examen y
 * volumen) y sus cotizaciones de Ventas. Ver pide ver facturas; cambiar el tarifario y cotizar, crear facturas.
 */
export function permisosFin(q: Quien) {
  return { ver: pj(q, 'puede_ver_facturas'), tarifario: pj(q, 'puede_crear_facturas'), cotizar: pj(q, 'puede_crear_facturas') };
}
const exigir = (ok: boolean, msg: string) => { if (!ok) throw new HttpError(403, msg, 'sin_permiso'); };

export async function finanzasEmpresa(q: Quien, empresa: number): Promise<FinanzasEmpresa> {
  const perm = permisosFin(q);
  exigir(perm.ver, 'Para ver el tarifario y las cotizaciones necesitas ver facturas.');
  if (!(await uno('SELECT 1 FROM ocupacional.empresas WHERE id = :e AND deleted_at IS NULL', { e: empresa }))) throw new HttpError(404, 'La empresa no existe.', 'no_encontrado');
  const tarifas = await sel<TarifaFila>(`SELECT t.id::int, t.item_id::int, i.nombre AS servicio, coalesce(t.tipo_examen, '') AS tipo_examen,
      coalesce(x.nombre, '') AS tipo_nombre, t.desde, t.precio::float AS precio, coalesce(i.precio, 0)::float AS precio_catalogo, coalesce(t.notas, '') AS notas
    FROM ocupacional.tarifario t JOIN finanzas.items i ON i.id = t.item_id LEFT JOIN ocupacional.tipos_examen x ON x.clave = t.tipo_examen
   WHERE t.empresa_id = :e AND t.deleted_at IS NULL ORDER BY i.nombre, x.orden NULLS FIRST, t.desde`, { e: empresa });
  const cotizaciones = await sel<CotizacionEmpresa>(`SELECT d.id::int, coalesce(d.numero, '') AS numero, to_char(d.fecha, 'YYYY-MM-DD') AS fecha,
      to_char(d.vence, 'YYYY-MM-DD') AS vence, d.total::float AS total, d.moneda,
      CASE WHEN d.estado = 'anulada' THEN 'anulada' WHEN d.estado = 'aceptada' THEN 'facturada' WHEN d.aceptada_en IS NOT NULL THEN 'aceptada'
           WHEN d.vence < (now() AT TIME ZONE 'America/Santo_Domingo')::date THEN 'vencida' ELSE 'abierta' END AS estado,
      d.aceptada_en, coalesce(d.aceptada_nombre, '') AS aceptada_nombre, coalesce(d.token, '') AS token,
      (SELECT count(*)::int FROM ventas.lineas l WHERE l.documento_id = d.id) AS lineas
    FROM ventas.documentos d JOIN finanzas.contactos c ON c.id = d.contacto_id
   WHERE c.empresa_id = :e AND d.tipo = 'cotizacion' AND d.deleted_at IS NULL ORDER BY d.fecha DESC, d.id DESC LIMIT 100`, { e: empresa });
  const empleados = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n FROM ocupacional.empleados WHERE empresa_id = :e AND estado = 'activo' AND deleted_at IS NULL`, { e: empresa }))?.n ?? 0);
  const tipos = await sel<{ clave: string; nombre: string }>('SELECT clave, nombre FROM ocupacional.tipos_examen WHERE activo ORDER BY orden');
  return { tarifas, cotizaciones, empleados, tipos, perm: { tarifario: perm.tarifario, cotizar: perm.cotizar } };
}

/** Agregar o cambiar un precio del tarifario (id = 0 lo agrega). La misma combinación servicio · examen · desde no se repite. */
export async function guardarTarifa(q: Quien, empresa: number, id: number, d: DatosTarifa, p: Peticion) {
  exigir(permisosFin(q).tarifario, 'Para cambiar el tarifario necesitas crear facturas.');
  const item = await uno<{ nombre: string }>('SELECT nombre FROM finanzas.items WHERE id = :i AND deleted_at IS NULL', { i: d.item_id });
  if (!item) throw new HttpError(422, 'Ese servicio no existe en el catálogo.', 'validacion');
  if (d.tipo_examen && !(await uno('SELECT 1 FROM ocupacional.tipos_examen WHERE clave = :t', { t: d.tipo_examen }))) throw new HttpError(422, 'Ese tipo de examen no existe.', 'validacion');
  const v = { e: empresa, i: d.item_id, t: d.tipo_examen || null, desde: d.desde, precio: d.precio, notas: d.notas || null, u: q.uid, id };
  const repetida = await uno(`SELECT 1 FROM ocupacional.tarifario WHERE empresa_id = :e AND item_id = :i AND coalesce(tipo_examen, '') = coalesce(:t, '') AND desde = :desde
    AND deleted_at IS NULL AND id <> :id`, v);
  if (repetida) throw new HttpError(409, `Ya hay un precio de «${item.nombre}» desde ${d.desde} ${d.desde === 1 ? 'empleado' : 'empleados'}: cámbialo en vez de repetirlo.`, 'repetida');
  if (id) {
    const n = await ej(`UPDATE ocupacional.tarifario SET item_id = :i, tipo_examen = :t, desde = :desde, precio = :precio, notas = :notas, actualizado_en = now()
      WHERE id = :id AND empresa_id = :e AND deleted_at IS NULL`, v);
    if (!n) throw new HttpError(404, 'Ese precio ya no existe.', 'no_encontrado');
  } else await ej(`INSERT INTO ocupacional.tarifario (empresa_id, item_id, tipo_examen, desde, precio, notas, creado_por) VALUES (:e, :i, :t, :desde, :precio, :notas, :u)`, v);
  await registrarLog(q.uid, id ? 'editar_tarifa' : 'crear_tarifa', 'empresas', `Tarifario: ${item.nombre} desde ${d.desde} a RD$ ${d.precio.toFixed(2)}`, p, { referencia: empresa });
  return { msg: id ? 'Precio actualizado.' : 'Precio agregado al tarifario.' };
}

export async function quitarTarifa(q: Quien, empresa: number, id: number, p: Peticion) {
  exigir(permisosFin(q).tarifario, 'Para cambiar el tarifario necesitas crear facturas.');
  const r = await uno<{ nombre: string }>(`UPDATE ocupacional.tarifario t SET deleted_at = now(), deleted_by = :u FROM finanzas.items i
    WHERE t.id = :id AND t.empresa_id = :e AND t.deleted_at IS NULL AND i.id = t.item_id RETURNING i.nombre`, { id, e: empresa, u: q.uid });
  if (!r) throw new HttpError(404, 'Ese precio ya no existe.', 'no_encontrado');
  await registrarLog(q.uid, 'quitar_tarifa', 'empresas', `Tarifario: quitó un precio de ${r.nombre}`, p, { referencia: empresa });
  return { msg: 'Precio quitado del tarifario.' };
}
