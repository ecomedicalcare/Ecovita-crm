import { tendencia } from './tendencias';
import { resumenError } from '@/lib/http';
import type { KpiModulo, ModuloDash, ModuloDashId, RangoInfo } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { delta } from '../reportes/rango';

/**
 * «Tus módulos» (dashboard-data.php › MÓDULOS): los mismos KPIs que el PHP, una sola consulta agregada por módulo
 * (FILTER), solo de los módulos que el usuario puede ver. Fechas en hora de Santo Domingo; :d/:h = período hasta hoy,
 * :pd/:ph = período anterior. Lo borrado (deleted_at) no cuenta.
 * Corregido frente al PHP: «Recetas» cuenta las recetas de Ecognia (documentos.recetas) y las indicaciones aparte.
 */
type Fila = Record<string, number | null>;
interface Def { titulo: string; icono: string; url: string; tono: string; sql: string; kpis: (f: Fila) => KpiModulo[] }

const DIA = (c: string) => `(${c} AT TIME ZONE 'America/Santo_Domingo')::date`;
const HOY = (c: string) => `${DIA(c)} = :hoy::date`;
const PER = (c: string) => `${DIA(c)} BETWEEN :d::date AND :h::date`;
const PRV = (c: string) => `${DIA(c)} BETWEEN :pd::date AND :ph::date`;
const n = (f: Fila, k: string) => (f[k] == null ? null : Number(f[k]));
const k = (id: string, label: string, v: number | null, icono: string, tono: string, fmt: KpiModulo['fmt'] = 'num', prev?: number | null, url?: string): KpiModulo =>
  ({ id, label, v, icono, tono, fmt, delta: prev === undefined ? null : delta(v, prev ?? null), url });

/** Firmado y vigente: los revocados van aparte (corrección R40b del PHP). */
const FIR = `estado = 'firmado' AND revocado_at IS NULL`;
/** Fecha de la nota (la de la consulta); si no se puso, la de creación. */
const FNOTA = `coalesce(fecha_nota, ${DIA('creado_en')})`;

const DEFS: Partial<Record<ModuloDashId, Def>> = {
  pacientes: { titulo: 'Pacientes', icono: 'users', url: '/pacientes', tono: 'blue',
    sql: `SELECT count(*) FILTER (WHERE activo) AS act, count(*) FILTER (WHERE activo AND ${PER('creado_en')}) AS nue,
      count(*) FILTER (WHERE activo AND ${PRV('creado_en')}) AS nue_p, count(*) FILTER (WHERE activo AND creado_en >= now() - interval '7 days') AS sem,
      count(*) AS tot FROM clinico.pacientes WHERE deleted_at IS NULL`,
    kpis: (f) => [k('activos', 'Activos', n(f, 'act'), 'users', 'blue'), k('nuevos', 'Nuevos en el período', n(f, 'nue'), 'user-plus', 'green', 'num', n(f, 'nue_p')),
      k('semana', 'Últimos 7 días', n(f, 'sem'), 'calendar-days', 'cyan'), k('total', 'Total histórico', n(f, 'tot'), 'id-card', 'purple')] },
  medicos: { titulo: 'Médicos', icono: 'stethoscope', url: '/medicos', tono: 'teal',
    sql: `SELECT (SELECT count(*) FROM clinico.medicos WHERE deleted_at IS NULL AND activo) AS act,
      (SELECT count(*) FROM agenda.citas WHERE deleted_at IS NULL AND estado = 'completada' AND ${PER('fecha')}) AS aten`,
    kpis: (f) => { const a = n(f, 'act'), c = n(f, 'aten');
      return [k('activos', 'Médicos activos', a, 'stethoscope', 'teal'), k('atendidas', 'Citas completadas', c, 'circle-check', 'green'),
        k('prom', 'Citas por médico', a && c !== null ? Math.round((c / a) * 10) / 10 : null, 'chart-column', 'cyan', 'dec')]; } },
  empresas: { titulo: 'Empresas', icono: 'building-2', url: '/empresas', tono: 'purple',
    sql: `SELECT (SELECT count(*) FROM ocupacional.empresas WHERE deleted_at IS NULL AND activo) AS act,
      count(*) FILTER (WHERE ${PER('creado_en')}) AS ev, count(*) FILTER (WHERE ${PRV('creado_en')}) AS ev_p,
      count(DISTINCT empresa_id) FILTER (WHERE ${PER('creado_en')}) AS con, count(*) FILTER (WHERE estado = 'finalizado' AND ${PER('creado_en')}) AS fin,
      count(*) FILTER (WHERE estado = 'borrador') AS bor FROM clinico.evaluaciones WHERE deleted_at IS NULL AND empresa_id IS NOT NULL`,
    kpis: (f) => { const ev = n(f, 'ev'), con = n(f, 'con');
      return [k('activas', 'Empresas activas', n(f, 'act'), 'building-2', 'purple', 'num', undefined, '/empresas'),
        k('evals', 'Evaluaciones de empresas', ev, 'clipboard-list', 'blue', 'num', n(f, 'ev_p'), '/evaluacion_medica'),
        k('con_actividad', 'Empresas con actividad', con, 'activity', 'green'),
        k('prom', 'Evaluaciones por empresa', con ? Math.round(((ev ?? 0) / con) * 10) / 10 : 0, 'chart-column', 'cyan', 'dec'),
        k('finalizadas', 'Finalizadas (período)', n(f, 'fin'), 'circle-check', 'teal'), k('borradores', 'Borradores abiertos', n(f, 'bor'), 'file-text', 'amber')]; } },
  evaluacion: { titulo: 'Evaluación médica', icono: 'clipboard-list', url: '/evaluacion_medica', tono: 'blue',
    sql: `SELECT count(*) FILTER (WHERE ${HOY('e.creado_en')}) AS hoy, count(*) FILTER (WHERE ${PER('e.creado_en')}) AS per,
      count(*) FILTER (WHERE ${PRV('e.creado_en')}) AS per_p, count(*) FILTER (WHERE e.estado = 'finalizado' AND ${PER('e.creado_en')}) AS fin,
      count(*) FILTER (WHERE e.estado = 'borrador') AS bor, count(*) AS tot,
      count(*) FILTER (WHERE e.estado = 'finalizado' AND NOT EXISTS (SELECT 1 FROM clinico.notas_evolucion ne WHERE ne.evaluacion_id = e.id AND ne.deleted_at IS NULL)) AS sin_nota
      FROM clinico.evaluaciones e WHERE e.deleted_at IS NULL`,
    kpis: (f) => [k('hoy', 'Hoy', n(f, 'hoy'), 'calendar-check', 'cyan'), k('periodo', 'En el período', n(f, 'per'), 'clipboard-list', 'blue', 'num', n(f, 'per_p')),
      k('finalizadas', 'Finalizadas (período)', n(f, 'fin'), 'circle-check', 'green'), k('borradores', 'Borradores', n(f, 'bor'), 'file-text', 'amber'),
      k('sin_nota', 'Finalizadas sin nota de evolución', n(f, 'sin_nota'), 'notebook', 'red'), k('total', 'Total de registros', n(f, 'tot'), 'chart-column', 'purple')] },
  notas: { titulo: 'Nota de evolución', icono: 'file-pen-line', url: '/notas-evolucion', tono: 'teal',
    sql: `SELECT count(*) FILTER (WHERE ${FNOTA} = :hoy::date) AS hoy, count(*) FILTER (WHERE ${FNOTA} BETWEEN :d::date AND :h::date) AS per,
      count(*) FILTER (WHERE ${FNOTA} BETWEEN :pd::date AND :ph::date) AS per_p, count(*) FILTER (WHERE estado = 'borrador') AS bor,
      count(DISTINCT medico_usuario_id) FILTER (WHERE ${FNOTA} BETWEEN :d::date AND :h::date) AS med, count(*) AS tot FROM clinico.notas_evolucion WHERE deleted_at IS NULL`,
    kpis: (f) => [k('hoy', 'Hoy', n(f, 'hoy'), 'calendar-check', 'cyan'), k('periodo', 'En el período', n(f, 'per'), 'file-text', 'blue', 'num', n(f, 'per_p')),
      k('borradores', 'Borradores', n(f, 'bor'), 'pencil', 'amber'), k('medicos', 'Médicos que redactaron', n(f, 'med'), 'stethoscope', 'teal'),
      k('total', 'Total de notas', n(f, 'tot'), 'chart-column', 'purple')] },
  documentos: { titulo: 'Documentos médico-legales', icono: 'scroll-text', url: '/medico-legales', tono: 'purple',
    sql: `SELECT count(*) FILTER (WHERE ${FIR} AND ${HOY('fecha_firma')}) AS hoy, count(*) FILTER (WHERE ${FIR} AND ${PER('fecha_firma')}) AS per,
      count(*) FILTER (WHERE ${FIR} AND ${PRV('fecha_firma')}) AS per_p, count(*) FILTER (WHERE estado = 'pendiente') AS pen,
      count(*) FILTER (WHERE ${PER('revocado_at')}) AS rev, count(*) FILTER (WHERE ${PER('anulado_at')}) AS anu,
      (SELECT count(*) FROM documentos.medico_legal_plantillas WHERE deleted_at IS NULL AND activo) AS pla FROM documentos.medico_legales WHERE deleted_at IS NULL`,
    kpis: (f) => [k('hoy', 'Firmados hoy', n(f, 'hoy'), 'calendar-check', 'cyan'), k('periodo', 'Firmados en el período', n(f, 'per'), 'circle-check', 'green', 'num', n(f, 'per_p')),
      k('pendientes', 'Pendientes de firma', n(f, 'pen'), 'hourglass', 'amber'), k('revocados', 'Revocados (período)', n(f, 'rev'), 'undo-2', 'purple'),
      k('anulados', 'Anulados (período)', n(f, 'anu'), 'ban', 'red'), k('plantillas', 'Plantillas activas', n(f, 'pla'), 'file-text', 'purple')] },
  items: { titulo: 'Ítems (catálogo)', icono: 'package', url: '/item', tono: 'green',
    sql: `SELECT count(*) AS tot, count(*) FILTER (WHERE tipo_item = 'servicio') AS ser, count(*) FILTER (WHERE tipo_item = 'producto') AS pro,
      count(*) FILTER (WHERE NOT coalesce(activo, true) OR coalesce(estatus, 'activo') <> 'activo') AS ina,
      count(*) FILTER (WHERE tipo_item = 'producto' AND coalesce(activo, true) AND coalesce(stock_minimo, 0) > 0 AND coalesce(stock_actual, 0) <= stock_minimo) AS stk
      FROM finanzas.items WHERE deleted_at IS NULL`,
    kpis: (f) => [k('total', 'Ítems en catálogo', n(f, 'tot'), 'package', 'blue'), k('servicios', 'Servicios', n(f, 'ser'), 'microscope', 'cyan'),
      k('productos', 'Productos', n(f, 'pro'), 'package', 'green'), k('inactivos', 'Inactivos', n(f, 'ina'), 'ban', 'amber'), k('stock', 'Con existencia baja', n(f, 'stk'), 'triangle-alert', 'red')] },
  certificados: { titulo: 'Certificados médicos', icono: 'badge-check', url: '/certificados', tono: 'blue',
    sql: `SELECT count(*) FILTER (WHERE ${HOY('fecha_emision')}) AS hoy, count(*) FILTER (WHERE ${PER('fecha_emision')}) AS per,
      count(*) FILTER (WHERE ${PRV('fecha_emision')}) AS per_p, count(*) FILTER (WHERE estado = 'activo') AS act,
      count(*) FILTER (WHERE estado = 'activo' AND fecha_vencimiento BETWEEN :hoy::date AND :hoy::date + 15) AS xv,
      count(*) FILTER (WHERE estado = 'activo' AND fecha_vencimiento < :hoy::date) AS ven,
      count(*) FILTER (WHERE estado = 'anulado' AND ${PER('fecha_anulacion')}) AS anu FROM documentos.certificados WHERE deleted_at IS NULL`,
    kpis: (f) => [k('hoy', 'Emitidos hoy', n(f, 'hoy'), 'calendar-check', 'cyan'), k('periodo', 'Emitidos en el período', n(f, 'per'), 'badge-check', 'blue', 'num', n(f, 'per_p')),
      k('activos', 'Activos', n(f, 'act'), 'circle-check', 'green'), k('por_vencer', 'Vencen en 15 días', n(f, 'xv'), 'clock', 'amber'),
      k('vencidos', 'Vencidos', n(f, 'ven'), 'timer', 'red'), k('anulados', 'Anulados (período)', n(f, 'anu'), 'ban', 'purple')] },
  pacs: { titulo: 'PACS · imágenes médicas', icono: 'monitor', url: '/pacs', tono: 'blue',
    sql: `SELECT count(*) FILTER (WHERE ${HOY('e.fecha_solicitud')}) AS hoy, count(*) FILTER (WHERE ${PER('e.fecha_solicitud')}) AS per,
      count(*) FILTER (WHERE ${PRV('e.fecha_solicitud')}) AS per_p, count(*) FILTER (WHERE e.estado IN ('solicitado', 'en_proceso', 'completado')) AS pen,
      count(*) FILTER (WHERE e.estado = 'completado' AND NOT EXISTS (SELECT 1 FROM pacs.informes i WHERE i.estudio_id = e.id AND i.deleted_at IS NULL AND i.estado_informe = 'final')) AS sin,
      count(*) FILTER (WHERE e.urgente AND e.estado NOT IN ('entregado', 'cancelado', 'informado')) AS urg,
      count(*) FILTER (WHERE e.estado IN ('informado', 'entregado') AND e.fecha_informe < now() - interval '6 months') AS ven
      FROM pacs.estudios e WHERE e.deleted_at IS NULL`,
    kpis: (f) => [k('hoy', 'Estudios hoy', n(f, 'hoy'), 'calendar-check', 'cyan'), k('periodo', 'En el período', n(f, 'per'), 'monitor', 'blue', 'num', n(f, 'per_p')),
      k('pendientes', 'Pendientes', n(f, 'pen'), 'hourglass', 'amber'), k('sin_informe', 'Sin informe', n(f, 'sin'), 'file-text', 'purple'),
      k('urgentes', 'Urgentes activos', n(f, 'urg'), 'siren', 'red'), k('vencidos', 'Informes con más de 6 meses', n(f, 'ven'), 'timer', 'orange')] },
  recetas: { titulo: 'Recetas e indicaciones', icono: 'pill', url: '/recetas', tono: 'rose',
    sql: `SELECT (SELECT count(*) FROM documentos.recetas WHERE deleted_at IS NULL AND estado <> 'anulada' AND ${HOY('fecha_emision')}) AS rec_hoy,
      (SELECT count(*) FROM documentos.recetas WHERE deleted_at IS NULL AND estado <> 'anulada' AND ${PER('fecha_emision')}) AS rec,
      (SELECT count(*) FROM documentos.recetas WHERE deleted_at IS NULL AND estado <> 'anulada' AND ${PRV('fecha_emision')}) AS rec_p,
      (SELECT count(*) FROM documentos.indicaciones WHERE deleted_at IS NULL AND fecha_emision = :hoy::date) AS ind_hoy,
      (SELECT count(*) FROM documentos.indicaciones WHERE deleted_at IS NULL AND fecha_emision BETWEEN :d::date AND :h::date) AS ind,
      (SELECT count(*) FROM documentos.indicaciones WHERE deleted_at IS NULL AND fecha_emision BETWEEN :pd::date AND :ph::date) AS ind_p`,
    kpis: (f) => [k('rec_hoy', 'Recetas hoy', n(f, 'rec_hoy'), 'pill', 'cyan'), k('rec_per', 'Recetas del período', n(f, 'rec'), 'pill', 'rose', 'num', n(f, 'rec_p')),
      k('ind_hoy', 'Indicaciones hoy', n(f, 'ind_hoy'), 'clipboard-list', 'teal'), k('ind_per', 'Indicaciones del período', n(f, 'ind'), 'clipboard-list', 'green', 'num', n(f, 'ind_p'))] },
};

/** Los módulos pedidos, en paralelo; uno que falle sale sin KPIs (null) y no tumba a los demás. */
/** `agenda`: si el usuario ve la Agenda. Sin ella, Médicos no muestra citas (como dashboard-data.php). */
export async function modulosDash(R: RangoInfo, ids: ModuloDashId[], fallas: string[], agenda = true, keys: string[] = []): Promise<ModuloDash[]> {
  const p = { d: R.desde, h: R.hasta_calc, pd: R.prev_desde, ph: R.prev_hasta, hoy: R.hoy };
  return Promise.all(ids.map(async (id) => {
    const d = DEFS[id]!;
    let kpis: KpiModulo[] = [];
    // La tendencia y la distribución son un extra: si fallan, la tarjeta sale igual con sus KPIs
    const tend = tendencia(id, R, keys, agenda).catch((e) => { console.error(`[dashboard] tendencia ${id}`, resumenError(e)); return { serie: null, dist: null }; });
    try {
      // count llega como bigint (texto): se pasa a número aquí
      const f = (await uno<Record<string, unknown>>(d.sql, p)) ?? {};
      kpis = d.kpis(Object.fromEntries(Object.entries(f).map(([c, v]) => [c, v === null ? null : Number(v)])));
      if (id === 'medicos' && !agenda) kpis = kpis.filter((x) => x.id === 'activos');
    } catch (e) {
      console.error(`[dashboard] módulo ${id}`, resumenError(e));
      fallas.push(`${d.titulo}: no se pudo calcular`);
    }
    return { id, titulo: d.titulo, icono: d.icono, url: d.url, tono: d.tono, kpis, ...(await tend) };
  }));
}
