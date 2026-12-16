import { DIAS_CORTOS, type AsignacionFila, type ConfigPonche, type HorariosPonche, type SedePonche, type TurnoFila } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { puede, type Quien } from '../nomina/comun';
import { ahoraRD } from './comun';

/**
 * Ponche › Horarios (pon-1, docs/propuesta-ponche.md): turnos, quién trabaja en cuál y en qué sede, la geocerca de las
 * sedes, las reglas y los próximos feriados (los mismos de la Agenda). Lo ve quien ve Nómina; lo cambia quien gestiona el
 * ponche. Sin salarios: solo nombres, cargos y horarios.
 */
export const veConfig = `SELECT tolerancia_min, to_char(nocturno_desde, 'HH24:MI') AS nocturno_desde, to_char(nocturno_hasta, 'HH24:MI') AS nocturno_hasta,
  recargo_nocturno::float8 AS recargo_nocturno, horas_semana::float8 AS horas_semana, horas_tramo1::float8 AS horas_tramo1,
  recargo_extra1::float8 AS recargo_extra1, recargo_extra2::float8 AS recargo_extra2, tope_trimestre, recargo_feriado::float8 AS recargo_feriado,
  descontar_tardanzas, rebote_min
  FROM nomina.ponche_config WHERE id = 1`;

/** «Lun–Vie 08:00–12:00» con las filas de clinico.medico_horarios (dia_semana 1 = lunes). */
function resumenAgenda(f: { dia: number; ini: string; fin: string }[]): string | null {
  if (!f.length) return null;
  return f.map((x) => `${DIAS_CORTOS[x.dia - 1] ?? '?'} ${x.ini}–${x.fin}`).join(' · ');
}

export async function verHorarios(q: Quien): Promise<HorariosPonche> {
  // BTN-004: «vigente» es el que rige hoy en RD; uno que empieza mañana se muestra aparte como próximo.
  const hoy = ahoraRD().fecha;
  const [turnos, personas, agenda, sedes, config, feriados] = await Promise.all([
    sel<TurnoFila>(`SELECT t.id::int, t.nombre, t.tipo, t.dias,
        (SELECT count(*)::int FROM nomina.empleado_turnos a JOIN nomina.empleados e ON e.id = a.empleado_id AND e.estado = 'activo' AND e.deleted_at IS NULL
          WHERE a.turno_id = t.id AND a.deleted_at IS NULL AND a.hasta IS NULL) AS personas
      FROM nomina.turnos t WHERE t.deleted_at IS NULL ORDER BY t.nombre`),
    sel<Omit<AsignacionFila, 'agenda'> & { medico_id: number | null }>(`SELECT e.id::int AS empleado_id, e.nombres || ' ' || e.apellidos AS nombre, c.nombre AS cargo,
        e.medico_id::int AS medico_id, e.medico_id IS NOT NULL AS medico, a.turno_id::int AS turno_id, t.nombre AS turno, a.sucursal_id::int AS sucursal_id,
        s.nombre AS sede, to_char(a.desde, 'YYYY-MM-DD') AS desde, to_char(a.inicio_ciclo, 'YYYY-MM-DD') AS inicio_ciclo, e.pin_hash IS NOT NULL AS pin,
        pr.turno AS proximo_turno, to_char(pr.desde, 'YYYY-MM-DD') AS proximo_desde
      FROM nomina.empleados e
      LEFT JOIN nomina.cargos c ON c.id = e.cargo_id
      LEFT JOIN LATERAL (SELECT * FROM nomina.empleado_turnos x WHERE x.empleado_id = e.id AND x.deleted_at IS NULL AND x.desde <= :hoy::date
        AND (x.hasta IS NULL OR x.hasta >= :hoy::date) ORDER BY x.desde DESC LIMIT 1) a ON true
      LEFT JOIN LATERAL (SELECT y.desde, z.nombre AS turno FROM nomina.empleado_turnos y JOIN nomina.turnos z ON z.id = y.turno_id
        WHERE y.empleado_id = e.id AND y.deleted_at IS NULL AND y.desde > :hoy::date ORDER BY y.desde LIMIT 1) pr ON true
      LEFT JOIN nomina.turnos t ON t.id = a.turno_id
      LEFT JOIN finanzas.sucursales s ON s.id = a.sucursal_id
      WHERE e.deleted_at IS NULL AND e.estado = 'activo' AND e.tipo <> 'honorarios'
      ORDER BY e.nombres, e.apellidos`, { hoy }),
    sel<{ medico_id: number; dia: number; ini: string; fin: string }>(`SELECT medico_id::int, dia_semana AS dia, to_char(hora_inicio, 'HH24:MI') AS ini,
        to_char(hora_fin, 'HH24:MI') AS fin FROM clinico.medico_horarios WHERE activo ORDER BY medico_id, dia_semana, hora_inicio`),
    sel<SedePonche>(`SELECT id::int, nombre, lat::float8 AS lat, lng::float8 AS lng, radio_m FROM finanzas.sucursales
      WHERE deleted_at IS NULL AND activo ORDER BY principal DESC, orden, nombre`),
    uno<ConfigPonche>(veConfig),
    sel<{ fecha: string; descripcion: string }>(`SELECT to_char(fecha, 'YYYY-MM-DD') AS fecha, coalesce(descripcion, 'Feriado') AS descripcion
      FROM sistema.feriados WHERE deleted_at IS NULL AND fecha BETWEEN current_date AND current_date + 90 ORDER BY fecha`),
  ]);
  const porMedico = new Map<number, { dia: number; ini: string; fin: string }[]>();
  for (const h of agenda) porMedico.set(h.medico_id, [...(porMedico.get(h.medico_id) ?? []), h]);
  return {
    turnos, sedes, feriados, config: config!,
    personas: personas.map(({ medico_id, ...p }) => ({ ...p, agenda: medico_id && !p.turno_id ? resumenAgenda(porMedico.get(medico_id) ?? []) : null })),
    editar: puede(q, 'puede_gestionar_ponche'),
  };
}
