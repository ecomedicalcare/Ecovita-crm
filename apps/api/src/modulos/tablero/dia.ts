import type { DiaClinica } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';

/**
 * El día en la clínica (Carlos, 1-ene-2027: «En vivo» y el Panel TV no daban datos útiles al equipo administrativo):
 * citas de hoy por estado con la sala de espera, cuánto esperan los pacientes y las citas de cada hora. Sin nombres ni
 * montos: lo usan «En vivo» (con el permiso de ver citas) y la TV de la sala. Todo en hora de Santo Domingo.
 */
const Z = `'America/Santo_Domingo'`;
const HOY = `(now() AT TIME ZONE ${Z})::date`;
const DIA = `(c.fecha AT TIME ZONE ${Z})::date`;
const VIVA = `c.deleted_at IS NULL AND c.estado <> 'cancelada'`;
// La sala de espera sale de las horas de llegada y atención (como estadoVisible de la Agenda)
const ABIERTA = `c.estado IN ('pendiente', 'confirmada')`;
const EN_SALA = `${ABIERTA} AND c.hora_llegada IS NOT NULL AND c.hora_inicio_atencion IS NULL`;
const MIN = (a: string, b: string) => `extract(epoch FROM (${b} - ${a})) / 60`;

/** Horas de la jornada que se muestran aunque no tengan citas (de 7 a. m. a 6 p. m.), más las que sí tengan. */
const JORNADA: [number, number] = [7, 18];

type Fila = { por_llegar: number; en_sala: number; en_atencion: number; completada: number; no_show: number; cancelada: number;
  ahora: number | null; maxima: number | null; mas_30: number; promedio: number | null; antes: number };

export async function diaClinica(): Promise<DiaClinica> {
  const [t, horas] = await Promise.all([
    uno<Fila>(`SELECT
        count(*) FILTER (WHERE ${ABIERTA} AND c.hora_llegada IS NULL AND c.hora_inicio_atencion IS NULL)::int AS por_llegar,
        count(*) FILTER (WHERE ${EN_SALA})::int AS en_sala,
        count(*) FILTER (WHERE ${ABIERTA} AND c.hora_inicio_atencion IS NOT NULL)::int AS en_atencion,
        count(*) FILTER (WHERE c.estado = 'completada')::int AS completada,
        count(*) FILTER (WHERE c.estado = 'no_show')::int AS no_show,
        count(*) FILTER (WHERE c.estado = 'cancelada')::int AS cancelada,
        round(avg(${MIN('c.hora_llegada', 'now()')}) FILTER (WHERE ${EN_SALA}))::int AS ahora,
        round(max(${MIN('c.hora_llegada', 'now()')}) FILTER (WHERE ${EN_SALA}))::int AS maxima,
        count(*) FILTER (WHERE ${EN_SALA} AND now() - c.hora_llegada > interval '30 minutes')::int AS mas_30,
        round(avg(${MIN('c.hora_llegada', 'c.hora_inicio_atencion')}) FILTER (WHERE c.hora_llegada IS NOT NULL
          AND c.hora_inicio_atencion >= c.hora_llegada AND c.hora_inicio_atencion - c.hora_llegada < interval '8 hours'))::int AS promedio,
        (SELECT count(*)::int FROM agenda.citas c WHERE ${VIVA} AND ${DIA} = ${HOY} - 7) AS antes
      FROM agenda.citas c WHERE c.deleted_at IS NULL AND ${DIA} = ${HOY}`),
    sel<{ h: number; citas: number; atendidas: number }>(`SELECT extract(hour FROM c.fecha AT TIME ZONE ${Z})::int AS h, count(*)::int AS citas,
        count(*) FILTER (WHERE c.estado = 'completada')::int AS atendidas
      FROM agenda.citas c WHERE ${VIVA} AND ${DIA} = ${HOY} GROUP BY 1 ORDER BY 1`),
  ]);
  const f = t ?? { por_llegar: 0, en_sala: 0, en_atencion: 0, completada: 0, no_show: 0, cancelada: 0, ahora: null, maxima: null, mas_30: 0, promedio: null, antes: 0 };
  const estados = { por_llegar: f.por_llegar, en_sala: f.en_sala, en_atencion: f.en_atencion, completada: f.completada, no_show: f.no_show, cancelada: f.cancelada };
  return {
    total: f.por_llegar + f.en_sala + f.en_atencion + f.completada + f.no_show,
    estados,
    espera: { ahora_min: f.ahora, maxima_min: f.maxima, mas_30: f.mas_30, promedio_min: f.promedio },
    horas: rellenarHoras(horas),
    semana_pasada: f.antes,
  };
}

/** Cada hora de la jornada aparece aunque esté vacía, para que la gráfica no salte entre horas sueltas. */
export function rellenarHoras(filas: { h: number; citas: number; atendidas: number }[]): DiaClinica['horas'] {
  const hs = filas.map((x) => x.h);
  const desde = Math.min(JORNADA[0], ...hs), hasta = Math.max(JORNADA[1], ...hs);
  return Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i)
    .map((h) => filas.find((x) => x.h === h) ?? { h, citas: 0, atendidas: 0 });
}
