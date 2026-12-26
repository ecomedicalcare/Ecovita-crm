import type { ModalidadPacs, PestanaPacs, PulsoPacs } from '@ecovita/shared';
import { DIAS_POR_VENCER_PACS, ESTADOS_PACS, MODALIDADES_PACS, drPacs } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { vigenciaMeses } from '../comun';
import { DESDE, filtros, type FiltrosCrudos } from './filtros';
import { INFORME } from './filas';

/**
 * Pulso del servicio (acción «pulso» del CRM): respeta los filtros salvo la pestaña de estado. Hoy, mes y mes anterior,
 * urgentes activos, por informar, sin radiólogo, horas promedio solicitud → firma (90 días, sin fechas incoherentes),
 * serie de 30 días por modalidad, conteo por estado (pestañas), vigencia de los informes y radiólogos (90 días).
 */
type N = Record<string, number>;
export async function pulso(f: FiltrosCrudos): Promise<PulsoPacs> {
  const meses = await vigenciaMeses();
  const { where, p } = filtros(f, meses, false);
  const sinFinal = `NOT EXISTS (SELECT 1 FROM pacs.informes x WHERE x.estudio_id = pe.id AND x.deleted_at IS NULL AND x.estado_informe = 'final')`;
  const k = await uno<N>(`SELECT
      count(*) FILTER (WHERE pe.fecha_solicitud::date = current_date)::int AS hoy,
      count(*) FILTER (WHERE pe.fecha_solicitud::date = current_date AND pe.urgente)::int AS hoy_urgentes,
      count(*) FILTER (WHERE pe.fecha_solicitud >= date_trunc('month', current_date))::int AS mes,
      -- mismo tramo del mes pasado (del día 1 al de hoy): comparar el mes a medias con el mes entero siempre daba −80 % al empezar
      count(*) FILTER (WHERE pe.fecha_solicitud >= date_trunc('month', current_date) - interval '1 month' AND pe.fecha_solicitud < current_date - interval '1 month' + interval '1 day')::int AS mes_ant,
      count(*) FILTER (WHERE pe.urgente AND pe.estado NOT IN ('entregado','cancelado'))::int AS urgentes,
      count(*) FILTER (WHERE pe.estado = 'completado' AND ${sinFinal})::int AS por_informar,
      count(*) FILTER (WHERE pe.medico_interpreta_id IS NULL AND pe.estado NOT IN ('entregado','cancelado'))::int AS sin_asignar,
      count(*)::int AS total ${DESDE} WHERE ${where}`, p);
  const hp = await uno<{ h: number | null }>(`SELECT round(avg(extract(epoch FROM (pi.firmado_en - pe.fecha_solicitud)) / 3600)::numeric, 1)::float AS h
    ${DESDE} ${INFORME} WHERE ${where} AND pi.estado_informe = 'final' AND pi.firmado_en >= now() - interval '90 days' AND pi.firmado_en >= pe.fecha_solicitud`, p);
  const filasSerie = await sel<{ d: string; m: string; n: number }>(`SELECT pe.fecha_solicitud::date::text AS d, pe.modalidad AS m, count(*)::int AS n
    ${DESDE} WHERE ${where} AND pe.fecha_solicitud >= current_date - 29 GROUP BY 1, 2`, p);
  const serie = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(Date.now() - 4 * 3600_000 - (29 - i) * 864e5).toISOString().slice(0, 10);
    const fila = { d, ...Object.fromEntries(MODALIDADES_PACS.map((m) => [m, 0])) } as PulsoPacs['serie'][number];
    for (const x of filasSerie) if (x.d === d && (MODALIDADES_PACS as readonly string[]).includes(x.m)) fila[x.m as ModalidadPacs] = x.n;
    return fila;
  });
  const tabs = Object.fromEntries(['todos', ...ESTADOS_PACS].map((t) => [t, 0])) as Record<PestanaPacs, number>;
  for (const r of await sel<{ estado: string; n: number }>(`SELECT pe.estado, count(*)::int AS n ${DESDE} WHERE ${where} GROUP BY 1`, p)) {
    if (r.estado in tabs) tabs[r.estado as PestanaPacs] = r.n;
    tabs.todos += r.n;
  }
  const vence = `pi.firmado_en + interval '${meses} months'`, pv = `interval '${DIAS_POR_VENCER_PACS} days'`;
  const v = await uno<N>(`SELECT count(*) FILTER (WHERE ${vence} > now() + ${pv})::int AS vigente,
      count(*) FILTER (WHERE ${vence} BETWEEN now() AND now() + ${pv})::int AS por_vencer, count(*) FILTER (WHERE ${vence} < now())::int AS vencido
    ${DESDE} ${INFORME} WHERE ${where} AND pi.estado_informe = 'final' AND pi.firmado_en IS NOT NULL`, p);
  const top = await sel<{ id: number; nombre: string; sexo: string | null; n: number; firmados: number }>(`SELECT mi.id::int,
      trim(coalesce(mi.nombre, '') || ' ' || coalesce(mi.apellido, '')) AS nombre, mi.sexo, count(*)::int AS n, count(*) FILTER (WHERE pi.estado_informe = 'final')::int AS firmados
    ${DESDE} JOIN clinico.medicos mi ON mi.id = pe.medico_interpreta_id ${INFORME}
    WHERE ${where} AND pe.fecha_solicitud >= current_date - 90 GROUP BY mi.id, 2, mi.sexo ORDER BY n DESC LIMIT 4`, p);
  const z = (o: N | null | undefined, c: string) => Number(o?.[c] ?? 0);
  return {
    kpi: { hoy: z(k, 'hoy'), hoy_urgentes: z(k, 'hoy_urgentes'), mes: z(k, 'mes'), mes_ant: z(k, 'mes_ant'), urgentes: z(k, 'urgentes'), por_informar: z(k, 'por_informar'),
      sin_asignar: z(k, 'sin_asignar'), total: z(k, 'total'), horas_prom: Number(hp?.h ?? 0) },
    serie, tabs, vigencia: { vigente: z(v, 'vigente'), por_vencer: z(v, 'por_vencer'), vencido: z(v, 'vencido') },
    top: top.map((t) => ({ id: t.id, nombre: `${drPacs(t.sexo === 'F' ? 'F' : 'M')} ${t.nombre}`, n: t.n, firmados: t.firmados })),
  };
}
