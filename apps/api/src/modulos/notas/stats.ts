import { DIAS_BORRADOR_VIEJO, type PeriodoNotas, type StatsNotas } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';

/**
 * Indicadores y gráficas (neStats del CRM): estados, hoy/ayer/mes/mes anterior, con estudios, minigráfica de 14 días,
 * serie del período (30 días por día; 6 o 12 meses por mes), evolución clínica y médicos que firman (top 7). «Hoy» es el
 * de Santo Domingo (el CRM usaba la hora del servidor).
 */
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const HOY = `(now() AT TIME ZONE 'America/Santo_Domingo')::date`;
const N = `FROM clinico.notas_evolucion n WHERE n.deleted_at IS NULL`;

export async function statsNotas(periodo0: string): Promise<StatsNotas> {
  const periodo: PeriodoNotas = periodo0 === '30d' || periodo0 === '12m' ? periodo0 : '6m';
  const dia = periodo === '30d', nPer = dia ? 30 : periodo === '6m' ? 6 : 12;
  const ini = dia ? `${HOY} - 29` : `date_trunc('month', ${HOY}) - interval '${nPer - 1} month'`;
  const est = await sel<{ e: string; c: number }>(`SELECT n.estado AS e, count(*)::int AS c ${N} GROUP BY 1`);
  const estados = { borrador: 0, finalizado: 0, anulado: 0 };
  for (const x of est) if (x.e in estados) estados[x.e as 'borrador'] = x.c;
  const k = await uno<Record<string, number>>(`SELECT count(*) FILTER (WHERE n.fecha_nota = ${HOY})::int AS hoy, count(*) FILTER (WHERE n.fecha_nota = ${HOY} - 1)::int AS ayer,
      count(*) FILTER (WHERE date_trunc('month', n.fecha_nota) = date_trunc('month', ${HOY}))::int AS mes,
      count(*) FILTER (WHERE date_trunc('month', n.fecha_nota) = date_trunc('month', ${HOY}) - interval '1 month')::int AS mes_ant,
      count(DISTINCT n.paciente_id)::int AS pacientes ${N} AND n.estado <> 'anulado'`);
  const adj = await uno<{ c: number }>(`SELECT count(*)::int AS c ${N} AND (EXISTS (SELECT 1 FROM clinico.notas_evolucion_adjuntos a WHERE a.nota_id = n.id AND a.deleted_at IS NULL)
    OR EXISTS (SELECT 1 FROM clinico.evaluacion_archivos ea WHERE ea.evaluacion_id = n.evaluacion_id AND ea.deleted_at IS NULL))`);
  const viejos = await uno<{ c: number }>(`SELECT count(*)::int AS c ${N} AND n.estado = 'borrador' AND n.fecha_nota < ${HOY} - ${DIAS_BORRADOR_VIEJO}`);
  const sp = await sel<{ c: number }>(`SELECT count(n.id)::int AS c FROM generate_series(${HOY} - 13, ${HOY}, interval '1 day') g(d)
    LEFT JOIN clinico.notas_evolucion n ON n.deleted_at IS NULL AND n.estado <> 'anulado' AND n.fecha_nota = g.d::date GROUP BY g.d ORDER BY g.d`);
  const paso = dia ? `interval '1 day'` : `interval '1 month'`, cubo = dia ? 'n.fecha_nota' : `date_trunc('month', n.fecha_nota)::date`;
  const g = await sel<Record<string, unknown>>(`SELECT g.d::date AS d, count(n.id) FILTER (WHERE n.estado = 'finalizado')::int AS fi, count(n.id) FILTER (WHERE n.estado = 'borrador')::int AS bo,
      count(n.id) FILTER (WHERE n.estado = 'anulado')::int AS an, count(n.id) FILTER (WHERE n.estado <> 'anulado' AND n.estado_evolucion = 'mejora')::int AS me,
      count(n.id) FILTER (WHERE n.estado <> 'anulado' AND n.estado_evolucion = 'estable')::int AS es, count(n.id) FILTER (WHERE n.estado <> 'anulado' AND n.estado_evolucion = 'empeora')::int AS em
    FROM generate_series((${ini})::date, ${HOY}, ${paso}) g(d) LEFT JOIN clinico.notas_evolucion n ON n.deleted_at IS NULL AND ${cubo} = g.d::date GROUP BY g.d ORDER BY g.d`);
  const etiqueta = (d: unknown) => { const f = new Date(`${String(d).slice(0, 10)}T12:00:00`); return dia ? `${f.getDate()} ${MESES[f.getMonth()]}` : `${MESES[f.getMonth()]![0]!.toUpperCase()}${MESES[f.getMonth()]!.slice(1)} ${String(f.getFullYear()).slice(2)}`; };
  const labels = g.map((x) => etiqueta(x.d)), col = (k: string) => g.map((x) => Number(x[k]) || 0);
  const ev = await uno<Record<string, number>>(`SELECT count(*) FILTER (WHERE n.estado_evolucion = 'mejora')::int AS mejora, count(*) FILTER (WHERE n.estado_evolucion = 'estable')::int AS estable,
      count(*) FILTER (WHERE n.estado_evolucion = 'empeora')::int AS empeora, count(*) FILTER (WHERE coalesce(n.estado_evolucion, '') NOT IN ('mejora', 'estable', 'empeora'))::int AS sin_dato
    ${N} AND n.estado <> 'anulado' AND n.fecha_nota >= (${ini})::date`);
  const med = await sel<{ nombre: string; c: number }>(`SELECT trim(mf.nombre || ' ' || coalesce(mf.apellido, '')) AS nombre, count(*)::int AS c
    FROM clinico.notas_evolucion n JOIN clinico.medicos mf ON mf.id = n.medico_firma_id
    WHERE n.deleted_at IS NULL AND n.estado <> 'anulado' AND n.fecha_nota >= (${ini})::date GROUP BY mf.id, 1 ORDER BY c DESC LIMIT 7`);
  return {
    periodo, total: estados.borrador + estados.finalizado + estados.anulado, estados,
    kpi: { hoy: k?.hoy ?? 0, ayer: k?.ayer ?? 0, mes: k?.mes ?? 0, mes_ant: k?.mes_ant ?? 0, pacientes: k?.pacientes ?? 0, con_adj: adj?.c ?? 0, viejos: viejos?.c ?? 0 },
    spark: sp.map((x) => x.c), serie: { labels, finalizado: col('fi'), borrador: col('bo'), anulado: col('an') },
    por_evol: { mejora: ev?.mejora ?? 0, estable: ev?.estable ?? 0, empeora: ev?.empeora ?? 0, sin_dato: ev?.sin_dato ?? 0 },
    evol_serie: { labels, mejora: col('me'), estable: col('es'), empeora: col('em') }, por_medico: med,
  };
}
