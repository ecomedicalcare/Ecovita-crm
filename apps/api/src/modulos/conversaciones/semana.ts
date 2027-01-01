import type { SemanaConversaciones } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';

/** Ronda 3 · Las cifras de los últimos 7 días, comparadas con los 7 de antes. Solo cuentas: ningún nombre ni mensaje. */
const M = 'sistema.conversacion_mensajes', AHORA = `now() - interval '7 days'`, ANTES = `now() - interval '14 days'`;
export async function semana(): Promise<SemanaConversaciones> {
  const [e, r, c, s, etiquetas] = await Promise.all([
    uno<{ a: number; b: number }>(`SELECT count(DISTINCT conversacion_id) FILTER (WHERE creado_en >= ${AHORA})::int AS a, count(DISTINCT conversacion_id) FILTER (WHERE creado_en < ${AHORA})::int AS b
      FROM ${M} WHERE autor = 'paciente' AND creado_en >= ${ANTES}`),
    uno<{ a: number | null; b: number | null; n: number }>(`SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY espera_seg) FILTER (WHERE creado_en >= ${AHORA})::int AS a,
        percentile_cont(0.5) WITHIN GROUP (ORDER BY espera_seg) FILTER (WHERE creado_en < ${AHORA})::int AS b, count(*) FILTER (WHERE creado_en >= ${AHORA})::int AS n
      FROM ${M} WHERE espera_seg IS NOT NULL AND estado <> 'fallido' AND creado_en >= ${ANTES}`),
    uno<{ clinica: number; recepcionista: number; antes: number }>(`SELECT count(*) FILTER (WHERE canal = 'conversaciones' AND fecha_registro >= ${AHORA})::int AS clinica,
        count(*) FILTER (WHERE canal = 'recepcionista' AND fecha_registro >= ${AHORA})::int AS recepcionista, count(*) FILTER (WHERE fecha_registro < ${AHORA})::int AS antes
      FROM agenda.citas WHERE canal IN ('conversaciones', 'recepcionista') AND deleted_at IS NULL AND fecha_registro >= ${ANTES}`),
    // Sola: el paciente escribió, nadie de la clínica le contestó y nadie le falta por contestar
    uno<{ n: number }>(`SELECT count(*)::int AS n FROM sistema.conversaciones c WHERE NOT c.pendiente AND c.estado = 'auto'
      AND EXISTS (SELECT 1 FROM ${M} m WHERE m.conversacion_id = c.id AND m.autor = 'paciente' AND m.creado_en >= ${AHORA})
      AND NOT EXISTS (SELECT 1 FROM ${M} m WHERE m.conversacion_id = c.id AND m.autor = 'persona' AND m.creado_en >= ${AHORA})`),
    sel<{ nombre: string; n: number }>(`SELECT e AS nombre, count(*)::int AS n FROM sistema.conversaciones c, unnest(c.etiquetas) AS e WHERE c.ultimo_en >= ${AHORA} GROUP BY e ORDER BY 2 DESC, 1 LIMIT 12`)]);
  const hasta = new Date(), desde = new Date(hasta.getTime() - 7 * 86_400_000);
  return { desde: desde.toISOString(), hasta: hasta.toISOString(), escribieron: e!.a, escribieron_antes: e!.b, respuesta: r?.a ?? null, respuesta_antes: r?.b ?? null, respuestas: r?.n ?? 0,
    citas_clinica: c!.clinica, citas_recepcionista: c!.recepcionista, citas_antes: c!.antes, solas: s!.n, etiquetas };
}
