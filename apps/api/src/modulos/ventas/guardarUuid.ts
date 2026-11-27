import { uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { err, s, type Quien } from './comun';
import { guardarVenta } from './guardar';
import { borradorDe } from './pos';

/**
 * ag-4 / H9: el editor de Ventas manda un UUID con cada documento nuevo. Si la red corta la respuesta y se reintenta, no se
 * crea un segundo borrador (que después se emitiría como otra factura con otra cita): se actualiza el mismo.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function guardarDesdeEditor(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const datos = { ...i, cita_id: null }, uuid = s(i.uuid).toLowerCase(); // flu-1 / H6: la cita solo la pone el servidor
  if (Number(i.id) || !UUID.test(uuid)) return guardarVenta(q, datos, p);
  const ya = await uno<{ id: number }>(`SELECT id::int AS id FROM ventas.documentos WHERE uuid_origen = :u AND estado = 'borrador' AND deleted_at IS NULL`, { u: uuid });
  if (ya) return guardarVenta(q, { ...datos, id: ya.id }, p);
  const g = await borradorDe(uuid, () => guardarVenta(q, datos, p));
  if ('repetida' in g) throw err('Este documento ya se está guardando: espera un momento.', 409, 'en_curso');
  return g;
}
