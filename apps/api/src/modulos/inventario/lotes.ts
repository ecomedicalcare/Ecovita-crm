import { ej, sel, uno, type Cliente } from '@/lib/pg';
import { err, n, s } from './comun';

/**
 * Existencias por lote y almacén (inventario-2, M1/M4). La existencia del artículo la mantiene el disparador de la migración 035
 * (E6). Aquí: el almacén central, sembrar lo que venía sin lotes, entrar a un lote y sacar por FEFO (vence primero).
 */
export interface Pieza { lote_id: number; cantidad: number; lote: string; vencimiento: string | null }

let central: number | null = null;
export async function almacenCentral(c?: Cliente): Promise<number> {
  if (central) return central;
  const r = await uno<{ id: number }>("SELECT id::int FROM inventario.almacenes WHERE tipo = 'central' AND deleted_at IS NULL LIMIT 1", {}, c);
  if (!r) throw err('No hay almacén central configurado.', 500, 'sin_central');
  return (central = r.id);
}
/** Id de almacén válido (activo) o el central. */
export async function almacenDe(c: Cliente, id: unknown): Promise<{ id: number; nombre: string }> {
  const x = Number(id) || 0;
  const r = x ? await uno<{ id: number; nombre: string }>('SELECT id::int, nombre FROM inventario.almacenes WHERE id = :id AND deleted_at IS NULL AND activo', { id: x }, c) : undefined;
  if (x && !r) throw err('Ese almacén no existe o está desactivado.');
  return r ?? (await uno<{ id: number; nombre: string }>('SELECT id::int, nombre FROM inventario.almacenes WHERE id = :id', { id: await almacenCentral(c) }, c))!;
}
export const sembrar = (c: Cliente, aid: number | null) => ej('SELECT inventario.sembrar_lotes(:aid)', { aid }, c);

export async function disponible(c: Cliente, aid: number, alm: number): Promise<number> {
  return n((await uno('SELECT coalesce(sum(cantidad), 0) AS t FROM inventario.lotes WHERE articulo_id = :aid AND almacen_id = :alm', { aid, alm }, c))?.t);
}

/** Suma al lote (lo crea si no existe). Devuelve su id. */
export async function entrarLote(c: Cliente, o: { aid: number; alm: number; lote: string; venc: string | null; cant: number; costo: number; loteId?: number }): Promise<number> {
  if (o.loteId) {
    const r = await uno<{ id: number }>('UPDATE inventario.lotes SET cantidad = cantidad + :cant, actualizado_en = now() WHERE id = :id AND articulo_id = :aid RETURNING id::int', { cant: o.cant, id: o.loteId, aid: o.aid }, c);
    if (r) return r.id;
  }
  const r = await uno<{ id: number }>(`INSERT INTO inventario.lotes (articulo_id, almacen_id, lote, vencimiento, cantidad, costo_unitario) VALUES (:aid, :alm, :lote, :venc::date, :cant, round(:costo, 4))
    ON CONFLICT (articulo_id, almacen_id, lote, (coalesce(vencimiento, '9999-12-31'::date))) DO UPDATE SET cantidad = inventario.lotes.cantidad + EXCLUDED.cantidad,
      costo_unitario = CASE WHEN EXCLUDED.costo_unitario > 0 THEN round((inventario.lotes.cantidad * inventario.lotes.costo_unitario + EXCLUDED.cantidad * EXCLUDED.costo_unitario)
        / nullif(inventario.lotes.cantidad + EXCLUDED.cantidad, 0), 4) ELSE inventario.lotes.costo_unitario END, actualizado_en = now()
    RETURNING id::int`, { aid: o.aid, alm: o.alm, lote: o.lote, venc: o.venc, cant: o.cant, costo: o.costo }, c);
  return r!.id;
}

/** Saca `cant` del almacén: de un lote elegido, o FEFO (vence primero; sin vencimiento al final). */
export async function salirLotes(c: Cliente, o: { aid: number; alm: number; cant: number; loteId?: number; nombre: string; unidad: string; almacen: string }): Promise<Pieza[]> {
  const lotes = await sel<{ id: number; cantidad: string; lote: string; v: string | null }>(`SELECT id::int, cantidad, lote, vencimiento::text AS v FROM inventario.lotes
    WHERE articulo_id = :aid AND almacen_id = :alm AND cantidad > 0 ${o.loteId ? 'AND id = :lid' : ''} ORDER BY vencimiento NULLS LAST, id FOR UPDATE`, { aid: o.aid, alm: o.alm, lid: o.loteId ?? 0 }, c);
  const hay = lotes.reduce((t, l) => t + n(l.cantidad), 0);
  if (o.cant > hay + 0.0001) {
    const q = String(Math.round(hay * 100) / 100);
    throw err(o.loteId ? `«${o.nombre}»: en ese lote solo quedan ${q} ${o.unidad}.` : `«${o.nombre}»: en ${o.almacen} solo hay ${q} ${o.unidad} y se intentan sacar ${Math.round(o.cant * 100) / 100}.`, 409, 'sin_stock');
  }
  const out: Pieza[] = [];
  let falta = o.cant;
  for (const l of lotes) {
    if (falta <= 0.0001) break;
    const toma = Math.min(falta, n(l.cantidad));
    await ej('UPDATE inventario.lotes SET cantidad = round(cantidad - :t, 2), actualizado_en = now() WHERE id = :id', { t: toma, id: l.id }, c);
    out.push({ lote_id: l.id, cantidad: Math.round(toma * 100) / 100, lote: s(l.lote), vencimiento: l.v });
    falta = Math.round((falta - toma) * 100) / 100;
  }
  return out;
}
