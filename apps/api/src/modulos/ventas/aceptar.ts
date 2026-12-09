import { aceptarCotizacionSchema } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/**
 * Aceptar una cotización desde su enlace público (empresas-5, plan-empresas §7): el cliente escribe su nombre y su cédula
 * o pasaporte y marca «Acepto». Solo una cotización abierta (no anulada, no convertida en factura) y vigente, y una sola
 * vez. Queda quién, con qué documento, cuándo y desde qué IP; el estado de Ventas no cambia (sigue lista para facturar).
 */
export async function aceptarCotizacion(cuerpo: unknown, p: Peticion) {
  if (!(await permitir(`aceptar-cot:${p.ip}`, 10, 600))) throw new HttpError(429, 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.', 'limite');
  const r = aceptarCotizacionSchema.safeParse(cuerpo);
  if (!r.success) throw new HttpError(422, r.error.issues[0]?.message ?? 'Datos inválidos.', 'validacion');
  const d = r.data;
  const doc = await uno<{ id: number; numero: string; estado: string; vigente: boolean; ya: boolean }>(`SELECT id::int, coalesce(numero, '') AS numero, estado,
      coalesce(vence >= (now() AT TIME ZONE 'America/Santo_Domingo')::date, true) AS vigente, aceptada_en IS NOT NULL AS ya
    FROM ventas.documentos WHERE token = :t AND tipo = 'cotizacion' AND deleted_at IS NULL`, { t: d.token });
  if (!doc) throw new HttpError(404, 'No encontramos esa cotización.', 'no_encontrado');
  if (doc.ya) throw new HttpError(409, 'Esta cotización ya fue aceptada.', 'aceptada');
  if (doc.estado !== 'emitida') throw new HttpError(409, doc.estado === 'anulada' ? 'Esta cotización fue anulada.' : 'Esta cotización ya se facturó.', 'estado');
  if (!doc.vigente) throw new HttpError(409, 'Esta cotización ya venció: pide una nueva a la clínica.', 'vencida');
  const ok = await uno(`UPDATE ventas.documentos SET aceptada_en = now(), aceptada_nombre = :n, aceptada_documento = :doc, aceptada_ip = :ip, actualizado_en = now()
    WHERE id = :id AND aceptada_en IS NULL AND estado = 'emitida' RETURNING id`, { n: d.nombre, doc: d.documento.toUpperCase(), ip: p.ip, id: doc.id });
  if (!ok) throw new HttpError(409, 'Esta cotización ya fue aceptada.', 'aceptada');
  await registrarLog(0, 'aceptar_cotizacion', 'ventas', `Cotización ${doc.numero} aceptada por ${d.nombre} (${d.documento}) desde el enlace`, p, { referencia: doc.id });
  return { ok: true, msg: 'Cotización aceptada. Gracias: la clínica ya la ve como aceptada.' };
}
