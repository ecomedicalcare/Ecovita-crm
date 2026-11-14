import type { CitaHoyHc, ResumenHc } from '@ecovita/shared';
import { num, sel, uno } from '@/lib/pg';
import { nombreMed, type Quien } from './comun';
import { fechaSql, hoyRd } from './util';

/**
 * Pulso clínico (accion=resumen): consultas de hoy / semana / mes, borradores, controles (de la ÚLTIMA consulta de cada
 * expediente), alergias severas, serie de 30 días (todas y mías), diagnósticos frecuentes de 90 días y las citas de HOY
 * en la Agenda para «Atender» (con su consulta si ya existe).
 */
const VIVA = 'deleted_at IS NULL';
export async function resumen(q: Quien): Promise<ResumenHc> {
  const med = q.med?.id ?? 0;
  const r = { uid: q.uid, med };
  const k = (await uno<Record<string, number>>(
    `SELECT (SELECT count(*) FROM clinico.historias_clinicas WHERE ${VIVA}) AS expedientes,
            (SELECT count(*) FROM clinico.historias_clinicas WHERE ${VIVA} AND creado_en >= current_date - 30) AS nuevos30,
            count(*) FILTER (WHERE fecha_consulta::date = current_date) AS hoy,
            count(*) FILTER (WHERE fecha_consulta >= date_trunc('week', current_date)) AS semana,
            count(*) FILTER (WHERE fecha_consulta >= date_trunc('month', current_date)) AS mes,
            count(*) FILTER (WHERE estado = 'borrador' AND (creado_por = :uid OR (:med > 0 AND medico_id = :med))) AS mis_borradores,
            count(*) FILTER (WHERE estado = 'borrador') AS borradores,
            count(*) FILTER (WHERE fecha_consulta::date = current_date AND :med > 0 AND medico_id = :med) AS mias_hoy
       FROM clinico.hc_consultas WHERE ${VIVA}`, r)) ?? {};
  const ctl = (await uno<{ prox7: number; vencidos: number }>(
    `SELECT count(*) FILTER (WHERE c.proximo_control BETWEEN current_date AND current_date + 7) AS prox7,
            count(*) FILTER (WHERE c.proximo_control < current_date) AS vencidos
       FROM clinico.hc_consultas c
      WHERE c.${VIVA} AND c.proximo_control IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM clinico.hc_consultas c2 WHERE c2.historia_clinica_id = c.historia_clinica_id AND c2.${VIVA}
                          AND (c2.fecha_consulta > c.fecha_consulta OR (c2.fecha_consulta = c.fecha_consulta AND c2.id > c.id)))`)) ?? { prox7: 0, vencidos: 0 };
  const alergias = await num(`SELECT count(DISTINCT historia_clinica_id) FROM clinico.hc_alergias WHERE ${VIVA} AND severidad IN ('severa','anafilaxia')`);

  const dias = new Map<string, { t: number; m: number }>();
  const hoy = new Date(`${hoyRd()}T00:00:00Z`);
  for (let i = 29; i >= 0; i--) dias.set(new Date(hoy.getTime() - i * 86400_000).toISOString().slice(0, 10), { t: 0, m: 0 });
  for (const x of await sel<{ d: string; t: number; m: number }>(
    `SELECT to_char(fecha_consulta, 'YYYY-MM-DD') AS d, count(*) AS t, count(*) FILTER (WHERE :med > 0 AND medico_id = :med) AS m
       FROM clinico.hc_consultas WHERE ${VIVA} AND fecha_consulta >= current_date - 29 GROUP BY 1`, { med }))
    if (dias.has(x.d)) dias.set(x.d, { t: Number(x.t), m: Number(x.m) });

  const dx = (await sel<{ c: string | null; n: string; v: number }>(
    `SELECT diagnostico_cie10 AS c, diagnostico_nombre AS n, count(*) AS v FROM clinico.hc_consultas
      WHERE ${VIVA} AND estado = 'cerrada' AND coalesce(diagnostico_nombre,'') <> '' AND fecha_consulta >= current_date - 90
      GROUP BY 1, 2 ORDER BY v DESC LIMIT 6`)).map((x) => ({ ...x, v: Number(x.v) }));

  const citas = (await sel<Record<string, unknown>>(
    `SELECT ci.id, ci.paciente_id, ci.nombre, ${fechaSql('ci.fecha')} AS fecha, ci.estado, ci.estudio, ci.medico_id,
            m.nombre AS m_nombre, m.apellido AS m_apellido,
            (SELECT h.id FROM clinico.historias_clinicas h WHERE h.paciente_id = ci.paciente_id AND h.${VIVA} ORDER BY h.id LIMIT 1) AS hc_id,
            co.id AS consulta_id, co.estado AS consulta_estado
       FROM agenda.citas ci
       LEFT JOIN clinico.medicos m ON m.id = ci.medico_id
       LEFT JOIN LATERAL (SELECT x.id, x.estado FROM clinico.hc_consultas x WHERE x.cita_id = ci.id AND x.${VIVA} ORDER BY x.id DESC LIMIT 1) co ON true
      WHERE ci.${VIVA} AND ci.fecha::date = current_date AND ci.estado NOT IN ('cancelada','no_show')
      ORDER BY ci.fecha ASC LIMIT 40`)).map((c): CitaHoyHc => ({
    id: Number(c.id), paciente_id: c.paciente_id ? Number(c.paciente_id) : null, nombre: (c.nombre as string) ?? null, fecha: String(c.fecha),
    estado: String(c.estado ?? ''), estudio: (c.estudio as string) ?? null, medico_id: c.medico_id ? Number(c.medico_id) : null,
    medico_nombre: nombreMed({ nombre: c.m_nombre, apellido: c.m_apellido }), hc_id: c.hc_id ? Number(c.hc_id) : null,
    consulta_id: c.consulta_id ? Number(c.consulta_id) : null, consulta_estado: (c.consulta_estado as string) ?? null, mia: !!med && Number(c.medico_id) === med,
  }));
  const kpi = Object.fromEntries(Object.entries({ ...k, prox7: ctl.prox7, vencidos: ctl.vencidos, alergias }).map(([a, b]) => [a, Number(b ?? 0)])) as ResumenHc['kpi'];
  return { kpi, serie: [...dias].map(([d, v]) => ({ d, ...v })), dx, citas, medico: q.med ? { id: q.med.id, nombre: nombreMed(q.med) } : null };
}
