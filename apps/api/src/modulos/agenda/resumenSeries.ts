import type { ResumenAgendaSeries } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { nombreMedico } from './comun';

/**
 * Lo que el panel «Resumen» suma a las cifras de resumen.ts (auditoría de la Agenda, 29-dic-2026): la serie del período
 * (por hora si es un día, por día hasta 62 días, por mes en adelante) con la del período anterior de igual largo, los
 * médicos con su producción, la hora pico por día de la semana, pacientes nuevos frente a recurrentes, la espera en sala,
 * la anticipación con que se agenda, las urgentes y lo que cubren las ARS. Mismos filtros que resumen.ts.
 */
const VALIDAS = `c.estado IN ('confirmada','completada')`;
const N = (x: unknown) => Number(x ?? 0);
const dias = (d: string, h: string) => Math.round((Date.parse(h) - Date.parse(d)) / 864e5) + 1;
const menos = (f: string, n: number) => new Date(Date.parse(f) - n * 864e5).toISOString().slice(0, 10);

export async function resumenSeries(d: string, h: string, wm: string, medico: number): Promise<ResumenAgendaSeries> {
  const largo = dias(d, h);
  const paso: ResumenAgendaSeries['paso'] = largo === 1 ? 'hora' : largo <= 62 ? 'dia' : 'mes';
  const pd = menos(d, largo), ph = menos(d, 1);
  const p = { d, h, pd, ph, m: medico };
  const V = (a: string, b: string) => `c.deleted_at IS NULL AND c.fecha >= :${a}::date AND c.fecha < :${b}::date + 1${wm}`;
  // la serie se arma por posición (1.ª hora, 1.er día…) para poner el período anterior detrás de cada barra
  const pos = paso === 'hora' ? `extract(hour FROM c.fecha)::int` : paso === 'dia' ? `(c.fecha::date - :d::date)` : `((extract(year FROM c.fecha)::int - extract(year FROM :d::date)::int) * 12 + extract(month FROM c.fecha)::int - extract(month FROM :d::date)::int)`;
  const posPrev = paso === 'hora' ? pos : paso === 'dia' ? `(c.fecha::date - :pd::date)` : pos.replaceAll(':d::date', ':pd::date');
  const SERIE = (w: string, x: string) => `SELECT ${x} AS i, count(*)::int AS n, count(*) FILTER (WHERE c.estado IN ('cancelada','no_show'))::int AS perdidas,
      coalesce(sum(c.costo_final) FILTER (WHERE ${VALIDAS}), 0) AS ingreso FROM agenda.citas c WHERE ${w} GROUP BY 1`;
  const [actual, previa, medicos, calor, tot, prev] = await Promise.all([
    sel<Record<string, unknown>>(SERIE(V('d', 'h'), pos), p),
    sel<Record<string, unknown>>(SERIE(V('pd', 'ph'), posPrev), p),
    sel<Record<string, unknown>>(`SELECT m.id, m.nombre, m.apellido, m.sexo, count(DISTINCT c.id)::int AS n,
        count(DISTINCT c.id) FILTER (WHERE c.estado = 'completada')::int AS hechas, coalesce(sum(coalesce(ce.costo, c.costo_final)) FILTER (WHERE ${VALIDAS}), 0) AS ingreso
      FROM agenda.citas c LEFT JOIN agenda.cita_estudios ce ON ce.cita_id = c.id AND ce.deleted_at IS NULL
      JOIN clinico.medicos m ON m.id = coalesce(ce.medico_id, c.medico_id)
      WHERE ${V('d', 'h')} GROUP BY m.id, m.nombre, m.apellido, m.sexo ORDER BY ingreso DESC NULLS LAST, n DESC LIMIT 6`, p),
    sel<Record<string, unknown>>(`SELECT extract(isodow FROM c.fecha)::int AS dow, extract(hour FROM c.fecha)::int AS hora, count(*)::int AS n
      FROM agenda.citas c WHERE ${V('d', 'h')} AND c.estado <> 'cancelada' GROUP BY 1, 2`, p),
    uno<Record<string, unknown>>(`SELECT count(*)::int AS citas, count(*) FILTER (WHERE c.urgente)::int AS urgentes,
        coalesce(sum(c.cobertura) FILTER (WHERE ${VALIDAS}), 0) AS cobertura,
        count(DISTINCT c.paciente_id) FILTER (WHERE c.paciente_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM agenda.citas a
          WHERE a.paciente_id = c.paciente_id AND a.deleted_at IS NULL AND a.fecha < :d::date AND a.estado <> 'cancelada'))::int AS nuevos,
        count(DISTINCT c.paciente_id) FILTER (WHERE c.paciente_id IS NOT NULL)::int AS pacientes,
        round(avg(extract(epoch FROM (c.hora_inicio_atencion - c.hora_llegada)) / 60) FILTER (WHERE c.hora_llegada IS NOT NULL
          AND c.hora_inicio_atencion > c.hora_llegada AND c.hora_inicio_atencion - c.hora_llegada < interval '8 hours'))::int AS espera_min,
        round(avg(c.fecha::date - c.fecha_registro::date) FILTER (WHERE c.fecha_registro IS NOT NULL AND c.fecha >= c.fecha_registro), 1)::float8 AS anticipacion_dias
      FROM agenda.citas c WHERE ${V('d', 'h')}`, p),
    uno<Record<string, unknown>>(`SELECT count(*)::int AS citas, coalesce(sum(c.costo_final) FILTER (WHERE ${VALIDAS}), 0) AS facturado,
        coalesce(sum(coalesce(c.monto_pagado, c.costo_final)) FILTER (WHERE ${VALIDAS} AND c.pagado_at IS NOT NULL), 0) AS cobrado,
        count(*) FILTER (WHERE c.estado IN ('cancelada','no_show'))::int AS perdidas
      FROM agenda.citas c WHERE ${V('pd', 'ph')}`, p),
  ]);
  const meses = (Number(h.slice(0, 4)) - Number(d.slice(0, 4))) * 12 + Number(h.slice(5, 7)) - Number(d.slice(5, 7)) + 1;
  const largoSerie = paso === 'hora' ? 24 : paso === 'dia' ? largo : meses;
  const mapa = (filas: Record<string, unknown>[]) => new Map(filas.map((f) => [N(f.i), f]));
  const a = mapa(actual), b = mapa(previa);
  let serie = Array.from({ length: largoSerie }, (_, i) => ({
    i, n: N(a.get(i)?.n), perdidas: N(a.get(i)?.perdidas), ingreso: N(a.get(i)?.ingreso), previo: N(b.get(i)?.n),
  }));
  // un día: solo las horas con actividad en alguno de los dos días, más una de margen a cada lado
  if (paso === 'hora') {
    const con = serie.filter((s) => s.n || s.previo).map((s) => s.i);
    serie = con.length ? serie.slice(Math.max(0, Math.min(...con) - 1), Math.min(24, Math.max(...con) + 2)) : serie.slice(7, 19);
  }
  return {
    paso, serie,
    previo: { desde: pd, hasta: ph, citas: N(prev?.citas), facturado: N(prev?.facturado), cobrado: N(prev?.cobrado), perdidas: N(prev?.perdidas) },
    medicos: medicos.map((m) => ({ id: N(m.id), nombre: nombreMedico(m) ?? '', n: N(m.n), hechas: N(m.hechas), ingreso: N(m.ingreso) })),
    calor: calor.map((c) => ({ dow: N(c.dow), hora: N(c.hora), n: N(c.n) })),
    citas: N(tot?.citas), urgentes: N(tot?.urgentes), cobertura: N(tot?.cobertura), nuevos: N(tot?.nuevos), pacientes: N(tot?.pacientes),
    espera_min: tot?.espera_min == null ? null : N(tot.espera_min), anticipacion_dias: tot?.anticipacion_dias == null ? null : N(tot.anticipacion_dias),
  };
}
