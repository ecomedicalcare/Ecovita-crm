import type { ResumenAgenda } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { esFecha, hoyRd, nombreMedico, puede, type Quien } from './comun';
import { resumenSeries } from './resumenSeries';
import { metaDia, ocupacion } from './resumenExtra';
import { quienAgenda } from './resumenQuien';

/**
 * Resumen de un rango (dashboard_agenda del CRM): citas por estado, lo facturado (confirmadas + completadas) con los
 * métodos de pago usados, lo pendiente de cobro, y los estudios y el médico que más facturan. Lo usan la vista Año
 * («Resumen de 2026», en vivo) y el botón «Resumen» de cada vista.
 */
const V = 'c.deleted_at IS NULL AND c.fecha >= :d::date AND c.fecha < :h::date + 1';
const VALIDAS = `c.estado IN ('confirmada','completada')`;

export async function resumen(desde: unknown, hasta: unknown, medico = 0, q?: Quien): Promise<ResumenAgenda> {
  let d = esFecha(desde) ? desde : hoyRd(), h = esFecha(hasta) ? hasta : d;
  if (h < d) [d, h] = [h, d];
  if ((Date.parse(h) - Date.parse(d)) / 864e5 > 400) h = new Date(Date.parse(d) + 400 * 864e5).toISOString().slice(0, 10);
  const p = { d, h, m: medico };
  const wm = medico ? ' AND (c.medico_id = :m OR EXISTS (SELECT 1 FROM agenda.cita_estudios x WHERE x.cita_id = c.id AND x.medico_id = :m AND x.deleted_at IS NULL))' : '';
  const t = (await uno<Record<string, unknown>>(`SELECT
      count(*) FILTER (WHERE c.estado = 'pendiente')::int AS pendiente, count(*) FILTER (WHERE c.estado = 'confirmada')::int AS confirmada,
      count(*) FILTER (WHERE c.estado = 'completada')::int AS completada, count(*) FILTER (WHERE c.estado = 'cancelada')::int AS cancelada,
      count(*) FILTER (WHERE c.estado = 'no_show')::int AS no_show,
      count(*) FILTER (WHERE c.origen = 'web')::int AS web, count(*) FILTER (WHERE coalesce(c.origen, 'admin') <> 'web')::int AS admin,
      coalesce(sum(c.costo_final) FILTER (WHERE ${VALIDAS}), 0) AS facturado, count(*) FILTER (WHERE ${VALIDAS} AND c.costo_final > 0)::int AS con_costo,
      coalesce(sum(coalesce(c.monto_pagado, c.costo_final)) FILTER (WHERE ${VALIDAS} AND c.pagado_at IS NOT NULL), 0) AS cobrado,
      count(*) FILTER (WHERE ${VALIDAS} AND c.pagado_at IS NOT NULL)::int AS cobradas,
      coalesce(sum(c.costo_final) FILTER (WHERE ${VALIDAS} AND c.pagado_at IS NULL AND c.costo_final > 0), 0) AS pendiente_cobro,
      count(*) FILTER (WHERE ${VALIDAS} AND c.pagado_at IS NULL AND c.costo_final > 0)::int AS por_cobrar,
      coalesce(sum(c.costo_final) FILTER (WHERE c.estado IN ('cancelada','no_show')), 0) AS perdido
    FROM agenda.citas c WHERE ${V}${wm}`, p)) ?? {};
  const metodos = await sel<Record<string, unknown>>(`SELECT coalesce(tp.nombre, 'Sin especificar') AS metodo, count(*)::int AS n, sum(coalesce(c.monto_pagado, c.costo_final)) AS total
      FROM agenda.citas c LEFT JOIN contabilidad.tipos_pago tp ON tp.id = c.metodo_pago_id
     WHERE ${V}${wm} AND ${VALIDAS} AND c.pagado_at IS NOT NULL GROUP BY 1 ORDER BY total DESC NULLS LAST`, p);
  // cada estudio de la cita con su costo (las de un solo estudio, con el costo de la cita)
  const EST = `SELECT coalesce(nullif(ce.estudio, ''), c.estudio) AS nombre, coalesce(ce.costo, c.costo_final, 0) AS costo, coalesce(ce.medico_id, c.medico_id) AS medico_id
      FROM agenda.citas c LEFT JOIN agenda.cita_estudios ce ON ce.cita_id = c.id AND ce.deleted_at IS NULL WHERE ${V}${wm} AND ${VALIDAS}`;
  const estudios = await sel<Record<string, unknown>>(`SELECT nombre, count(*)::int AS n, sum(costo) AS ingreso FROM (${EST}) e WHERE coalesce(nombre, '') <> ''
      GROUP BY nombre ORDER BY ingreso DESC NULLS LAST, n DESC LIMIT 5`, p);
  const frecuente = await uno<Record<string, unknown>>(`SELECT nombre, count(*)::int AS n FROM (${EST}) e WHERE coalesce(nombre, '') <> '' GROUP BY nombre ORDER BY n DESC, nombre LIMIT 1`, p);
  const medicoTop = await uno<Record<string, unknown>>(`SELECT m.nombre, m.apellido, m.sexo, count(*)::int AS n, sum(e.costo) AS ingreso FROM (${EST}) e
      JOIN clinico.medicos m ON m.id = e.medico_id GROUP BY m.id, m.nombre, m.apellido, m.sexo ORDER BY ingreso DESC NULLS LAST LIMIT 1`, p);
  const [series, ocup, meta, quien] = await Promise.all([resumenSeries(d, h, wm, medico), ocupacion(d, h, medico), metaDia(), quienAgenda(d, h, wm, medico, q)]);
  const N = (x: unknown) => Number(x ?? 0);
  const facturado = N(t.facturado), con = N(t.con_costo);
  const r: ResumenAgenda = {
    desde: d, hasta: h, montos: true,
    por_origen: { web: N(t.web), admin: N(t.admin) }, quien,
    por_estado: { pendiente: N(t.pendiente), confirmada: N(t.confirmada), completada: N(t.completada), cancelada: N(t.cancelada), no_show: N(t.no_show) },
    facturado, citas_con_costo: con, promedio: con ? Math.round((facturado / con) * 100) / 100 : 0,
    cobrado: N(t.cobrado), cobradas: N(t.cobradas), pendiente_cobro: N(t.pendiente_cobro), por_cobrar: N(t.por_cobrar), perdido: N(t.perdido),
    por_metodo: metodos.map((m) => ({ metodo: String(m.metodo), n: N(m.n), total: N(m.total) })),
    estudios: estudios.map((e) => ({ nombre: String(e.nombre), n: N(e.n), ingreso: N(e.ingreso) })),
    estudio_frecuente: frecuente ? { nombre: String(frecuente.nombre), n: N(frecuente.n) } : null,
    ...series,
    ocupacion: ocup, meta_dia: meta, puede_meta: !!q && puede(q, 'puede_configurar_sistema'),
    medico_top: medicoTop ? { nombre: nombreMedico(medicoTop) ?? '', n: N(medicoTop.n), ingreso: N(medicoTop.ingreso) } : null,
  };
  return !q || puede(q, 'puede_ver_facturas') ? r : sinMontos(r);
}

/**
 * Sin «Ver facturas», el resumen cuenta citas pero no dice cuánto dinero entra (SEG-AG, auditoría 29-dic-2026; mismo
 * criterio que los montos por médico del cierre, ag-2d). Se borran en el servidor: la web solo deja de pintarlos.
 */
function sinMontos(r: ResumenAgenda): ResumenAgenda {
  return {
    ...r, montos: false, facturado: 0, promedio: 0, cobrado: 0, pendiente_cobro: 0, perdido: 0, cobertura: 0,
    por_metodo: r.por_metodo.map((m) => ({ ...m, total: 0 })),
    estudios: r.estudios.map((e) => ({ ...e, ingreso: 0 })).sort((a, b) => b.n - a.n),
    medico_top: r.medico_top && { ...r.medico_top, ingreso: 0 },
    medicos: r.medicos.map((m) => ({ ...m, ingreso: 0 })).sort((a, b) => b.n - a.n),
    serie: r.serie.map((x) => ({ ...x, ingreso: 0 })),
    previo: { ...r.previo, facturado: 0, cobrado: 0 },
  };
}
