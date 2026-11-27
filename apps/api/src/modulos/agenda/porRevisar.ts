import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { facturarCita } from '../ventas/desdeCita';
import { exigir, log, puede, type Quien } from './comun';

/**
 * flu-1 / H4 · «Por revisar» de la Agenda: citas cobradas cuya factura quedó a medias (no se emitió, quedó en borrador o
 * emitida sin cobrar). Pasa si un paso falla después del cobro de la cita (turno cerrado a mitad, secuencia agotada…).
 * «Completar facturas» vuelve a correr la factura de cada una: emite lo que falte y cobra solo el saldo (nunca dos veces).
 */
const MEDIAS = `FROM agenda.citas c WHERE c.deleted_at IS NULL AND c.pagado_at IS NOT NULL
  -- ag-4 / H13: la cita de una venta (POS o Ventas) se cobra en Ventas: no va aquí
  AND NOT EXISTS (SELECT 1 FROM ventas.documentos dv WHERE dv.cita_id = c.id AND dv.origen <> 'cita' AND dv.tipo = 'factura' AND dv.estado <> 'anulada' AND dv.deleted_at IS NULL)
  AND ((c.factura_pendiente IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.cita_id = c.id AND d.tipo = 'factura' AND d.deleted_at IS NULL AND d.estado = 'pagada'))
    OR EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.cita_id = c.id AND d.tipo = 'factura' AND d.deleted_at IS NULL
    AND d.estado IN ('borrador', 'emitida', 'parcial')))`;

export interface CitaPorRevisar { id: number; nombre: string; monto: number; motivo: string }

export async function porRevisar(q: Quien): Promise<{ rows: CitaPorRevisar[] }> {
  if (!puede(q, 'puede_crear_facturas')) return { rows: [] };
  return { rows: await sel<CitaPorRevisar>(`SELECT c.id::int AS id, coalesce(nullif(btrim(coalesce(c.paciente_nombre, '') || ' ' || coalesce(c.paciente_apellido, '')), ''), c.nombre, 'Sin nombre') AS nombre,
      coalesce(c.monto_pagado, c.costo_final, 0)::float AS monto, coalesce(c.factura_pendiente, 'La factura quedó sin emitir o sin cobrar.') AS motivo
    ${MEDIAS} ORDER BY c.pagado_at LIMIT 50`) };
}

/** Guarda (o limpia) por qué la factura de la cita quedó a medias. */
export const marcarFactura = (id: number, motivo: string | null) => ej(`UPDATE agenda.citas SET factura_pendiente = :m WHERE id = :id`, { id, m: motivo ? motivo.slice(0, 300) : null });

export async function completarFacturas(q: Quien, p: Peticion) {
  exigir(puede(q, 'puede_crear_facturas'), 'Necesitas el permiso «Facturar».');
  const l = await sel<{ id: number; metodo: string }>(`SELECT c.id::int AS id, coalesce(tp.nombre, '') AS metodo ${MEDIAS.replace('FROM agenda.citas c', 'FROM agenda.citas c LEFT JOIN contabilidad.tipos_pago tp ON tp.id = c.metodo_pago_id')}
    ORDER BY c.pagado_at LIMIT 50`);
  let ok = 0, error = '';
  for (const c of l) {
    try { await facturarCita(q, c.id, c.metodo, p); await marcarFactura(c.id, null); ok++; }
    catch (e) { const m = (e as Error).message || 'No se pudo emitir la factura.'; error ||= m; await marcarFactura(c.id, m); }
  }
  if (ok) await log(q, 'completar_facturas', `Completó la factura de ${ok} cita(s) cobrada(s) que habían quedado a medias`, p, 0);
  const quedan = (await uno<{ n: number }>(`SELECT count(*)::int AS n ${MEDIAS}`))?.n ?? 0;
  return { ok: true as const, completadas: ok, quedan, msg: ok ? `${ok} factura(s) completada(s).${quedan ? ` Quedan ${quedan}: ${error}` : ''}` : error || 'No había nada que completar.' };
}
