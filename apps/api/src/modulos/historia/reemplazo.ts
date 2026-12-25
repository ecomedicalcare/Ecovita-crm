import { ej, uno, type Cliente } from '@/lib/pg';

/**
 * D7 (Carlos, 25-dic-2026): recetar de nuevo un medicamento activo reemplaza al anterior, que pasa al historial. Manda la
 * consulta más reciente: cerrar tarde o reabrir una vieja nunca deja dos dosis activas ni quita la última.
 */
const V = 'deleted_at IS NULL';
export const MOTIVO_CAMBIO = 'Cambio de medicamento';
/** El mismo medicamento: por su ficha del catálogo o por su nombre. */
const mismo = (a: string, b: string) => `(lower(trim(${a}.medicamento)) = lower(trim(${b}.medicamento)) OR ${a}.medicamento_id = ${b}.medicamento_id)`;

export interface Receta { medicamento: string; medicamento_id?: number | null }
export interface Posterior { consulta: number; desde: string }

/** Pasa al historial lo que toma de ese medicamento. Si ya lo cambió una consulta posterior, no toca nada y la devuelve. */
export async function reemplazar(c: Cliente, d: { hid: number; cid: number; fecha: string }, m: Receta): Promise<Posterior | null> {
  const par = { hid: d.hid, cid: d.cid, f: d.fecha, medicamento: m.medicamento, medicamento_id: m.medicamento_id ?? null };
  const igual = '(lower(trim(t.medicamento)) = lower(trim(:medicamento)) OR (:medicamento_id::bigint IS NOT NULL AND t.medicamento_id = :medicamento_id::bigint))';
  const luego = await uno<Posterior>(`SELECT k.id::int AS consulta, k.fecha_consulta::date::text AS desde FROM clinico.hc_tratamientos t JOIN clinico.hc_consultas k ON k.id = t.consulta_id AND k.${V}
      WHERE t.historia_clinica_id = :hid AND t.${V} AND k.id <> :cid AND ${igual} AND (k.fecha_consulta, k.id) > (:f::timestamp, :cid::bigint) ORDER BY k.fecha_consulta, k.id LIMIT 1`, par, c);
  if (luego) {
    // Esta queda en medio: lo anterior lo cambió ella, y ella la posterior. Así, reabrir la posterior devuelve una sola dosis
    await ej(`UPDATE clinico.hc_tratamientos t SET reemplazado_en_consulta = :cid WHERE t.historia_clinica_id = :hid AND t.${V} AND t.reemplazado_en_consulta = :luego AND ${igual}`, { ...par, luego: luego.consulta }, c);
    return luego;
  }
  await ej(`UPDATE clinico.hc_tratamientos t SET activo = false, fecha_fin = :f::date, finalizado_en = now(), motivo_fin = '${MOTIVO_CAMBIO}', reemplazado_en_consulta = :cid
             WHERE t.historia_clinica_id = :hid AND t.activo AND t.${V} AND t.consulta_id IS DISTINCT FROM :cid AND ${igual}`, par, c);
  return null;
}

/**
 * Al reabrir la consulta (antes de retirar lo que recetó), lo que ella reemplazó vuelve a estar activo solo si lo suyo
 * seguía vigente. Si otra consulta ya lo cambió, el reemplazo pasa a nombre de esa; si se suspendió, sigue en el historial.
 */
export async function devolver(c: Cliente, consulta: number) {
  await ej(`UPDATE clinico.hc_tratamientos t SET activo = r.vuelve, fecha_fin = CASE WHEN r.vuelve THEN NULL ELSE t.fecha_fin END, finalizado_en = CASE WHEN r.vuelve THEN NULL ELSE t.finalizado_en END,
              motivo_fin = CASE WHEN r.vuelve THEN NULL ELSE t.motivo_fin END, reemplazado_en_consulta = CASE WHEN r.vuelve THEN NULL ELSE r.por END
             FROM (SELECT v.id, bool_or(coalesce(n.activo, false)) AND NOT EXISTS (SELECT 1 FROM clinico.hc_tratamientos o WHERE o.historia_clinica_id = v.historia_clinica_id AND o.activo AND o.${V}
                            AND o.consulta_id IS DISTINCT FROM :id AND ${mismo('o', 'v')}) AS vuelve, max(n.reemplazado_en_consulta) AS por
                     FROM clinico.hc_tratamientos v LEFT JOIN clinico.hc_tratamientos n ON n.consulta_id = :id AND n.${V} AND ${mismo('n', 'v')}
                    WHERE v.reemplazado_en_consulta = :id AND v.${V} GROUP BY v.id) r
            WHERE t.id = r.id`, { id: consulta }, c);
}
