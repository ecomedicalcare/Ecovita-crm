import type { ResumenDocs } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { VENCE, vigDefecto } from './comun';
import { tiposDe } from './tipos';
import { hoyRd, sumar } from './util';

/** Pulso de Recetas u Órdenes (acción «resumen»): mes por tipo, hoy, semana, vigencia de 120 días, serie de 30 días y más recetados. */
export async function pulso(ambito: string): Promise<ResumenDocs> {
  const tipos = await tiposDe(ambito === 'ordenes' || ambito === 'recetas' ? ambito : '');
  const hoy = hoyRd(), mes1 = `${hoy.slice(0, 8)}01`, v = VENCE(await vigDefecto());
  const W = `i.deleted_at IS NULL AND coalesce(i.tipo, 'general') IN (:tipos)`;
  const p = { tipos, hoy, mes1, d6: sumar(hoy, -6), d29: sumar(hoy, -29), d120: sumar(hoy, -120), d90: sumar(hoy, -90) };
  const porTipo = await sel<{ tipo: string; total: number; mes: number }>(`SELECT coalesce(i.tipo, 'general') AS tipo, count(*)::int AS total,
      count(*) FILTER (WHERE i.fecha_emision >= :mes1)::int AS mes FROM documentos.indicaciones i WHERE ${W} GROUP BY 1`, p);
  const c = (await uno<Record<string, number>>(`SELECT count(*) FILTER (WHERE i.fecha_emision = :hoy)::int AS hoy, count(*) FILTER (WHERE i.fecha_emision >= :d6)::int AS semana,
      count(DISTINCT i.paciente_id) FILTER (WHERE i.fecha_emision >= :mes1)::int AS pacientes_mes,
      count(*) FILTER (WHERE i.fecha_emision >= :d120 AND i.estado <> 'anulada' AND ${v} > (:hoy)::date + 5)::int AS vigentes,
      count(*) FILTER (WHERE i.fecha_emision >= :d120 AND i.estado <> 'anulada' AND ${v} BETWEEN (:hoy)::date AND (:hoy)::date + 5)::int AS pronto,
      count(*) FILTER (WHERE i.fecha_emision >= :d120 AND i.estado <> 'anulada' AND ${v} < (:hoy)::date)::int AS vencidas,
      count(*) FILTER (WHERE i.fecha_emision >= :d120 AND i.estado = 'anulada')::int AS anuladas
    FROM documentos.indicaciones i WHERE ${W}`, p)) ?? {};
  const ctrl = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n FROM documentos.indicacion_medicamentos m JOIN documentos.indicaciones i ON i.id = m.indicacion_id
      WHERE m.es_controlado AND m.deleted_at IS NULL AND i.fecha_emision >= :mes1 AND ${W}`, p))?.n ?? 0);
  const labels = Array.from({ length: 30 }, (_, k) => sumar(hoy, k - 29));
  const series: Record<string, number[]> = Object.fromEntries(tipos.map((t) => [t, labels.map(() => 0)]));
  for (const r of await sel<{ d: string; tipo: string; n: number }>(`SELECT i.fecha_emision::text AS d, coalesce(i.tipo, 'general') AS tipo, count(*)::int AS n
      FROM documentos.indicaciones i WHERE ${W} AND i.fecha_emision BETWEEN :d29 AND :hoy GROUP BY 1, 2`, p)) {
    const k = labels.indexOf(r.d);
    if (k >= 0 && series[r.tipo]) series[r.tipo]![k] = r.n;
  }
  const top = await sel<{ n: string; c: number }>(`SELECT m.nombre_medicamento AS n, count(*)::int AS c FROM documentos.indicacion_medicamentos m JOIN documentos.indicaciones i ON i.id = m.indicacion_id
      WHERE m.deleted_at IS NULL AND i.fecha_emision >= :d90 AND ${W} GROUP BY 1 ORDER BY 2 DESC LIMIT 3`, p);
  return {
    mes: porTipo.reduce((a, x) => a + x.mes, 0), mes_por_tipo: Object.fromEntries(porTipo.map((x) => [x.tipo, x.mes])),
    total_por_tipo: Object.fromEntries(porTipo.map((x) => [x.tipo, x.total])), total: porTipo.reduce((a, x) => a + x.total, 0),
    hoy: Number(c.hoy ?? 0), semana: Number(c.semana ?? 0), pacientes_mes: Number(c.pacientes_mes ?? 0), controlados_mes: ctrl,
    vigencia: { vigentes: Number(c.vigentes ?? 0), pronto: Number(c.pronto ?? 0), vencidas: Number(c.vencidas ?? 0), anuladas: Number(c.anuladas ?? 0) },
    serie: { labels, series }, top_meds: top,
  };
}

/** Papelera de Recetas u Órdenes: lo borrado de los últimos 90 días, para restaurar. */
export async function enPapelera(ambito: string) {
  const tipos = await tiposDe(ambito === 'ordenes' || ambito === 'recetas' ? ambito : '');
  return sel<Record<string, unknown>>(`SELECT i.id::int, i.numero_indicacion AS numero, coalesce(i.tipo, 'general') AS tipo, i.fecha_emision::text AS fecha, i.motivo_borrado AS motivo,
      to_char(i.deleted_at, 'YYYY-MM-DD HH24:MI') AS borrado, u.nombre AS por, trim(coalesce(p.nombre,'') || ' ' || coalesce(p.apellido,'')) AS paciente
    FROM documentos.indicaciones i LEFT JOIN clinico.pacientes p ON p.id = i.paciente_id LEFT JOIN seguridad.usuarios u ON u.id = i.deleted_by
    WHERE i.deleted_at IS NOT NULL AND i.deleted_at > now() - interval '90 days' AND coalesce(i.tipo, 'general') IN (:tipos) ORDER BY i.deleted_at DESC LIMIT 200`, { tipos });
}
