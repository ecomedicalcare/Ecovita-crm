import type { EstadisticasPacs, ModalidadPacs } from '@ecovita/shared';
import { num, sel, uno } from '@/lib/pg';
import { vigenciaMeses } from '../comun';
import { INFORME } from './filas';

/**
 * Estadísticas (dashboard_pacs_stats del CRM, antes «Dashboard»): por estado, por modalidad, por radiólogo (10),
 * días promedio solicitud → informe (sin fechas incoherentes), tendencia de 6 meses, urgentes y vencidos.
 * Mejora: «vencidos» usa la vigencia configurada (pacs_vigencia_meses) en vez de 6 meses fijos.
 */
export async function estadisticas(): Promise<EstadisticasPacs> {
  const meses = await vigenciaMeses();
  const B = 'FROM pacs.estudios pe WHERE pe.deleted_at IS NULL';
  const porEstado = Object.fromEntries((await sel<{ estado: string; n: number }>(`SELECT pe.estado, count(*)::int AS n ${B} GROUP BY 1`)).map((r) => [r.estado, r.n]));
  const porMod = await sel<{ modalidad: ModalidadPacs; n: number }>(`SELECT pe.modalidad, count(*)::int AS n ${B} GROUP BY 1 ORDER BY n DESC`);
  const porMed = await sel<{ nombre: string; n: number; firmados: number }>(`SELECT trim(coalesce(m.nombre, '') || ' ' || coalesce(m.apellido, '')) AS nombre,
      count(*)::int AS n, count(*) FILTER (WHERE pi.estado_informe = 'final')::int AS firmados
    FROM pacs.estudios pe JOIN clinico.medicos m ON m.id = pe.medico_interpreta_id ${INFORME}
    WHERE pe.deleted_at IS NULL GROUP BY pe.medico_interpreta_id, 1 ORDER BY n DESC LIMIT 10`);
  const prom = await uno<{ d: number | null }>(`SELECT round(avg(pi.firmado_en::date - pe.fecha_solicitud::date)::numeric, 1)::float AS d
    FROM pacs.estudios pe ${INFORME} WHERE pe.deleted_at IS NULL AND pi.estado_informe = 'final' AND pi.firmado_en >= pe.fecha_solicitud`);
  const tendencia = await sel<{ mes: string; n: number }>(`SELECT to_char(g.m, 'YYYY-MM') AS mes, count(pe.id)::int AS n
    FROM generate_series(date_trunc('month', current_date) - interval '5 months', date_trunc('month', current_date), interval '1 month') g(m)
    LEFT JOIN pacs.estudios pe ON pe.deleted_at IS NULL AND date_trunc('month', pe.fecha_solicitud) = g.m GROUP BY g.m ORDER BY g.m`);
  return {
    por_estado: porEstado, por_modalidad: porMod, por_medico: porMed, tiempo_promedio_dias: Number(prom?.d ?? 0), tendencia,
    total: Object.values(porEstado).reduce((a, b) => a + b, 0),
    urgentes: await num(`SELECT count(*) ${B} AND pe.urgente`),
    vencidos: await num(`SELECT count(*) FROM pacs.estudios pe ${INFORME} WHERE pe.deleted_at IS NULL AND pi.estado_informe = 'final' AND pi.firmado_en + interval '${meses} months' < now()`),
  };
}
