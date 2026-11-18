import type { StatsDl } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';

/** Pulso y análisis (dlStats): estados, KPIs del mes, pendiente más viejo, lectura promedio, sparkline, serie del período y rankings. */
const ESTADO_T = `(CASE WHEN estado = 'firmado' AND revocado_at IS NOT NULL THEN 'revocado' ELSE estado END)`;
const LOCAL = `(fecha_firma AT TIME ZONE 'America/Santo_Domingo')`;
const HOY = `(now() AT TIME ZONE 'America/Santo_Domingo')::date`;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const VIVO = `deleted_at IS NULL`;

export async function stats(periodo0: string): Promise<StatsDl> {
  const periodo = ['30d', '6m', '12m'].includes(periodo0) ? periodo0 : '6m';
  const estados = { firmado: 0, pendiente: 0, anulado: 0, revocado: 0 };
  for (const r of await sel<{ e: string; c: number }>(`SELECT ${ESTADO_T} AS e, count(*)::int AS c FROM documentos.medico_legales WHERE ${VIVO} GROUP BY 1`))
    if (r.e in estados) estados[r.e as keyof typeof estados] = r.c;
  const k = await uno<Record<string, number>>(`SELECT
      count(*) FILTER (WHERE ${LOCAL}::date = ${HOY})::int AS hoy, count(*) FILTER (WHERE ${LOCAL}::date = ${HOY} - 1)::int AS ayer,
      count(*) FILTER (WHERE date_trunc('month', ${LOCAL}) = date_trunc('month', ${HOY}))::int AS mes,
      count(*) FILTER (WHERE date_trunc('month', ${LOCAL}) = date_trunc('month', ${HOY}) - interval '1 month')::int AS mes_ant,
      count(*) FILTER (WHERE coalesce(procedimiento,'') <> '')::int AS con_proc,
      count(*) FILTER (WHERE ${LOCAL} >= date_trunc('month', ${HOY}) - interval '1 month' AND ${LOCAL} < ${HOY} - interval '1 month' + interval '1 day')::int AS mes_ant_fecha
    FROM documentos.medico_legales WHERE ${VIVO} AND estado = 'firmado'`);
  const extra = await uno<Record<string, unknown>>(`SELECT
      (SELECT to_char(min(coalesce(creado_en, fecha_firma)) AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI:SS') FROM documentos.medico_legales WHERE ${VIVO} AND estado = 'pendiente') AS pend_viejo,
      (SELECT round(avg(lectura_seg))::int FROM documentos.medico_legales WHERE ${VIVO} AND estado = 'firmado' AND lectura_seg > 0 AND ${LOCAL}::date >= ${HOY} - 90) AS lect,
      (SELECT count(*)::int FROM documentos.medico_legales WHERE ${VIVO} AND estado = 'firmado' AND lectura_seg > 0 AND ${LOCAL}::date >= ${HOY} - 90) AS lect_n,
      (SELECT count(*)::int FROM documentos.medico_legales WHERE ${VIVO} AND estado = 'firmado' AND firmante_tipo = 'representante'
        AND date_trunc('month', ${LOCAL}) = date_trunc('month', ${HOY})) AS rep,
      (SELECT count(*)::int FROM documentos.medico_legal_plantillas WHERE coalesce(activo,true) AND deleted_at IS NULL) AS pl`);
  const dias = new Map((await sel<{ d: string; c: number }>(`SELECT ${LOCAL}::date::text AS d, count(*)::int AS c FROM documentos.medico_legales
      WHERE ${VIVO} AND estado = 'firmado' AND ${LOCAL}::date >= ${HOY} - 13 GROUP BY 1`)).map((r) => [r.d, r.c]));
  const hoy = new Date(Date.now() - 4 * 3600_000), iso = (d: Date) => d.toISOString().slice(0, 10);
  const spark = Array.from({ length: 14 }, (_, i) => dias.get(iso(new Date(hoy.getTime() - (13 - i) * 864e5))) ?? 0);
  // Serie del período, por estado
  const porDia = periodo === '30d', nb = porDia ? 30 : periodo === '6m' ? 6 : 12;
  const keys: string[] = [], labels: string[] = [];
  for (let i = nb - 1; i >= 0; i--) {
    if (porDia) { const d = new Date(hoy.getTime() - i * 864e5); keys.push(iso(d)); labels.push(`${iso(d).slice(8, 10)} ${MESES[d.getUTCMonth()]}`); }
    else { const d = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - i, 1)); keys.push(iso(d).slice(0, 7)); labels.push(`${MESES[d.getUTCMonth()]!.replace(/^./, (x) => x.toUpperCase())} ${String(d.getUTCFullYear()).slice(2)}`); }
  }
  const ini = porDia ? keys[0]! : `${keys[0]}-01`, bucket = porDia ? `${LOCAL}::date::text` : `to_char(${LOCAL}, 'YYYY-MM')`;
  const mapa = new Map<string, Record<string, number>>();
  for (const r of await sel<{ b: string; e: string; c: number }>(`SELECT ${bucket} AS b, ${ESTADO_T} AS e, count(*)::int AS c FROM documentos.medico_legales
      WHERE ${VIVO} AND ${LOCAL}::date >= (:ini)::date GROUP BY 1, 2`, { ini })) mapa.set(r.b, { ...(mapa.get(r.b) ?? {}), [r.e]: r.c });
  const serie = { labels, firmado: [] as number[], pendiente: [] as number[], anulado: [] as number[], revocado: [] as number[] };
  for (const key of keys) for (const e of ['firmado', 'pendiente', 'anulado', 'revocado'] as const) serie[e].push(mapa.get(key)?.[e] ?? 0);
  const rank = (sql: string) => sel<{ nombre: string; c: number }>(sql, { ini });
  const W = `d.deleted_at IS NULL AND d.estado <> 'anulado' AND (d.fecha_firma AT TIME ZONE 'America/Santo_Domingo')::date >= (:ini)::date`;
  return {
    periodo, estados, total: estados.firmado + estados.pendiente + estados.anulado + estados.revocado,
    kpi: { hoy: k?.hoy ?? 0, ayer: k?.ayer ?? 0, mes: k?.mes ?? 0, mes_ant: k?.mes_ant ?? 0, con_proc: k?.con_proc ?? 0, mes_ant_fecha: k?.mes_ant_fecha ?? 0 },
    pend_viejo: (extra?.pend_viejo as string) ?? null, lectura_prom: (extra?.lect as number) ?? null, lectura_n: Number(extra?.lect_n ?? 0),
    representante_mes: Number(extra?.rep ?? 0), plantillas: Number(extra?.pl ?? 0), spark, serie,
    por_tipo: await rank(`SELECT t.nombre, count(*)::int AS c FROM documentos.medico_legales d JOIN documentos.medico_legal_plantillas t ON t.id = d.template_id WHERE ${W} GROUP BY t.id, t.nombre ORDER BY c DESC LIMIT 8`),
    por_proc: await rank(`SELECT d.procedimiento AS nombre, count(*)::int AS c FROM documentos.medico_legales d WHERE ${W} AND coalesce(d.procedimiento,'') <> '' GROUP BY 1 ORDER BY c DESC LIMIT 7`),
    por_medico: await rank(`SELECT trim(m.nombre || ' ' || coalesce(m.apellido,'')) AS nombre, count(*)::int AS c FROM documentos.medico_legales d JOIN clinico.medicos m ON m.id = d.medico_id
      WHERE ${W} GROUP BY m.id, m.nombre, m.apellido ORDER BY c DESC LIMIT 7`),
  };
}
