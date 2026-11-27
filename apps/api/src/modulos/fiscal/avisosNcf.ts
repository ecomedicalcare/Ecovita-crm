import { estadoSecuencia, type AvisoNcf } from '@ecovita/shared';
import { resumenError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import { ULTIMO } from './ncf';

/**
 * Avisos de comprobantes para la campanita (fin-2): secuencias activas por agotarse, agotadas, por vencer o vencidas, y
 * tipos activos sin ninguna secuencia con números. Sin esto la factura no se puede emitir (como en el CRM, pero allá no
 * se avisaba antes).
 */
export async function avisosNcf(): Promise<AvisoNcf[]> {
  try {
    const dias = await cfgNum('ncf_alerta_vence_dias', 30, 1, 180);
    const hoy = (await uno<{ h: string }>(`SELECT ((now() AT TIME ZONE 'America/Santo_Domingo')::date)::text AS h`))!.h;
    const filas = await sel<{ id: number; serie: string; disponibles: number; alerta_agot: number; vence_el: string | null }>(`SELECT s.id::int AS id, upper(s.serie) AS serie,
        (s.hasta - ${ULTIMO})::float AS disponibles, coalesce(s.alerta_agot, 20)::int AS alerta_agot, s.vence_el::text AS vence_el
      FROM finanzas.ncf_secuencias s WHERE s.deleted_at IS NULL AND coalesce(s.activo, false)`);
    // Investigación DGII, punto 3: e-CF que llevan más de 48 h sin respuesta (la DGII da 72 h para enviarlos)
    const ecf = await sel<AvisoNcf>(`SELECT documento_id::int AS id, encf AS serie, 'ecf_sin_respuesta' AS estado,
        floor(extract(epoch FROM now() - creado_en) / 3600)::int AS disponibles, NULL AS vence FROM finanzas.ecf_envios
      WHERE estado IN ('pendiente', 'error', 'en_proceso') AND creado_en < now() - interval '48 hours' ORDER BY creado_en LIMIT 10`);
    return [...filas.map((f) => ({ ...f, estado: estadoSecuencia({ ...f, activo: true }, hoy, dias) }))
      .filter((f) => f.estado !== 'activa' && f.estado !== 'pausada')
      .map((f) => ({ id: f.id, serie: f.serie, estado: f.estado as AvisoNcf['estado'], disponibles: f.disponibles, vence: f.vence_el })), ...ecf];
  } catch (e) {
    // Auditoría etapa 1 #8: la campanita no se cae por esto, pero el fallo queda registrado (antes se perdía en silencio)
    console.error('[ncf] no se pudieron revisar las secuencias', resumenError(e));
    return [];
  }
}
