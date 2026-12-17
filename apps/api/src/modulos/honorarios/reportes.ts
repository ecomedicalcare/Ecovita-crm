import { NOMBRE_REP_HON, pctHonorario, reporteHonSchema, totalesRepHon, type FilaRepHonEstudio, type FilaRepHonMedico, type ReporteHonorarios } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
// c() escapa = + - @ al inicio para que Excel no lo tome como fórmula (SEG-1)
import { c, n2 } from '../nomina/csv';
import { hoyRD, validar, type Quien } from '../nomina/comun';
import { registrarLog } from '../perfil/registro';
import { M } from './comun';

/**
 * Reportes de honorarios (hon-4c, P10 aprobada por Carlos el 17-dic-2026). Salen de las liquidaciones calculadas,
 * aprobadas o pagadas de los meses elegidos; lo ve quien ve los honorarios (H11). Exportar va a la bitácora estricta.
 */
const VIVAS = `l.deleted_at IS NULL AND l.estado IN ('calculada', 'aprobada', 'pagada') AND l.mes BETWEEN :d::date AND :h::date`;

export function filtroRepHon(s: URLSearchParams) {
  const hoy = hoyRD().slice(0, 7);
  return validar(reporteHonSchema, { tipo: s.get('tipo') || undefined, desde: s.get('desde') || `${hoy.slice(0, 4)}-01`, hasta: s.get('hasta') || hoy });
}

export async function verReporteHon(_q: Quien, s: URLSearchParams): Promise<ReporteHonorarios> {
  const f = filtroRepHon(s), p = { d: `${f.desde}-01`, h: `${f.hasta}-01` };
  const [medicos, estudios] = await Promise.all([
    sel<FilaRepHonMedico>(`SELECT l.medico_id::int, trim(m.nombre || ' ' || coalesce(m.apellido, '')) AS medico, count(*)::int AS liquidaciones,
        sum(l.bruto)::float8 AS bruto, sum(l.retencion)::float8 AS retencion, sum(l.neto)::float8 AS neto,
        sum(coalesce(cf.pagado, 0))::float8 AS pagado, sum(l.neto - coalesce(cf.pagado, 0))::float8 AS saldo
      FROM nomina.honorario_liquidaciones l JOIN clinico.medicos m ON m.id = l.medico_id LEFT JOIN compras.facturas cf ON cf.id = l.compra_id
      WHERE ${VIVAS} GROUP BY l.medico_id, m.nombre, m.apellido ORDER BY sum(l.bruto) DESC, 2`, p),
    sel<Omit<FilaRepHonEstudio, 'pct'>>(`SELECT x.servicio, count(DISTINCT x.clave) FILTER (WHERE x.base > 0 AND NOT x.ajuste)::int AS veces,
        sum(x.base)::float8 AS cobrado, sum(x.honorario)::float8 AS honorario
      FROM nomina.honorario_liq_partes x JOIN nomina.honorario_liquidaciones l ON l.id = x.liquidacion_id
      WHERE ${VIVAS} AND NOT x.liberada AND NOT x.excluida GROUP BY x.servicio ORDER BY sum(x.honorario) DESC, 1`, p),
  ]);
  const est = estudios.map((x) => ({ ...x, pct: pctHonorario(x.honorario, x.cobrado) }));
  return { ...f, medicos, estudios: est, total: totalesRepHon(medicos, est) };
}

export function csvRepHon(r: ReporteHonorarios): string[] {
  const t = r.total;
  if (r.tipo === 'medicos') return ['Médico;Liquidaciones;Bruto;Retención ISR;Neto;Pagado;Saldo',
    ...r.medicos.map((x) => [c(x.medico), x.liquidaciones, ...[x.bruto, x.retencion, x.neto, x.pagado, x.saldo].map(n2)].join(';')),
    [c('Total'), t.liquidaciones, ...[t.bruto, t.retencion, t.neto, t.pagado, t.saldo].map(n2)].join(';')];
  return ['Estudio;Veces;Cobrado;Honorario;% del cobrado',
    ...r.estudios.map((x) => [c(x.servicio), x.veces, n2(x.cobrado), n2(x.honorario), x.pct == null ? '' : n2(x.pct)].join(';')),
    [c('Total'), t.veces, n2(t.cobrado), n2(t.honorario), t.pct == null ? '' : n2(t.pct)].join(';')];
}

export async function exportarRepHon(q: Quien, s: URLSearchParams, p: Peticion): Promise<Response> {
  const r = await verReporteHon(q, s), lineas = csvRepHon(r);
  await registrarLog(q.uid, 'exportar_reporte_honorarios', M, `Exportó «${NOMBRE_REP_HON[r.tipo]}» de ${r.desde} a ${r.hasta} en CSV (${lineas.length - 2} filas)`, p,
    { estricto: true });
  return new Response(`\uFEFF${lineas.join('\r\n')}\r\n`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store, private',
    'Content-Disposition': `attachment; filename="honorarios-${r.tipo}-${r.desde}-a-${r.hasta}.csv"` } });
}
