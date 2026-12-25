import type { RangoInfo, RiesgoDash } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { PID } from '../reportes/citas';

/**
 * dash-6 (plan §6b-C):
 * - Anotaciones automáticas en la gráfica: feriados (los de medio día dicen a qué hora cerró) y ausencias de médicos, para
 *   que nadie lea un bajón como un problema. Mismas tablas que usa la Agenda (sistema.dias_festivos, clinico.medico_ausencias).
 * - Riesgo de inasistencia de las citas de mañana: regla simple sobre el historial del paciente (Eco la afinará después):
 *   alto si faltó o canceló 30 % o más de sus citas (con 2 o más); medio si es su primera vez y agendó por la web, o si la
 *   cita sigue sin confirmar. Sirve para llamar primero a esas personas.
 */
export async function anotacionesDash(R: RangoInfo): Promise<Record<string, string[]>> {
  if (R.agrupar !== 'dia') return {};
  const p = { d: R.desde, h: R.hasta };
  const [fer, aus] = await Promise.all([
    sel<{ f: string; n: string; c: string | null }>(`SELECT fecha::text AS f, nombre AS n, to_char(hora_cierre, 'HH12:MI AM') AS c FROM sistema.dias_festivos
      WHERE activo AND deleted_at IS NULL AND fecha BETWEEN :d::date AND :h::date`, p),
    sel<{ f: string; n: string; m: string | null }>(`SELECT g::date::text AS f, trim(concat_ws(' ', m.nombre, m.apellido)) AS n, a.motivo AS m
      FROM clinico.medico_ausencias a JOIN clinico.medicos m ON m.id = a.medico_id
      CROSS JOIN LATERAL generate_series(greatest(a.desde, :d::date), least(a.hasta, :h::date), interval '1 day') g
      WHERE a.deleted_at IS NULL AND a.desde <= :h::date AND a.hasta >= :d::date`, p),
  ]);
  const out: Record<string, string[]> = {};
  const poner = (f: string, t: string) => (out[f] ??= []).push(t);
  for (const x of fer) poner(x.f, x.c ? `Feriado: ${x.n} (abrió hasta las ${x.c.replace('AM', 'a. m.').replace('PM', 'p. m.')})` : `Feriado: ${x.n}`);
  for (const x of aus) poner(x.f, `Ausente: ${x.n}${x.m ? ` (${x.m})` : ''}`);
  return out;
}

/** `conMotivo` (panel de Recepción, con-7): sin las que solo faltan por confirmar, y todas, sin el tope de 8. */
export async function riesgoManana(hoy: string, conMotivo = false): Promise<RiesgoDash[]> {
  const filas = await sel<{ id: number; fecha: string; paciente: string; estudio: string; estado: string; origen: string; previas: number; faltas: number }>(`
    WITH man AS (
      SELECT c.id, c.fecha, ${PID('c.')} AS pid, c.estado, coalesce(c.origen, 'admin') AS origen,
        coalesce(nullif(trim(c.nombre), ''), trim(concat_ws(' ', c.paciente_nombre, c.paciente_apellido)), '—') AS paciente, coalesce(nullif(trim(c.estudio), ''), '—') AS estudio
      FROM agenda.citas c WHERE c.deleted_at IS NULL AND c.estado IN ('pendiente', 'confirmada')
        AND (c.fecha AT TIME ZONE 'America/Santo_Domingo')::date = :hoy::date + 1)
    SELECT man.id, to_char(man.fecha AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD"T"HH24:MI:SS') AS fecha, man.paciente, man.estudio, man.estado, man.origen,
      count(h.id)::int AS previas, count(h.id) FILTER (WHERE h.estado IN ('no_show', 'cancelada'))::int AS faltas
    FROM man LEFT JOIN agenda.citas h ON h.deleted_at IS NULL AND ${PID('h.')} = man.pid AND h.fecha < now() AND h.id <> man.id
    GROUP BY man.id, man.fecha, man.paciente, man.estudio, man.estado, man.origen`, { hoy });
  const out: RiesgoDash[] = [];
  for (const f of filas) {
    const tasa = f.previas ? f.faltas / f.previas : 0;
    if (f.previas >= 2 && tasa >= 0.3) out.push({ ...base(f), nivel: 'alto', motivo: `Faltó o canceló ${f.faltas} de sus ${f.previas} citas` });
    else if (!f.previas && f.origen === 'web') out.push({ ...base(f), nivel: 'medio', motivo: 'Primera vez y agendó por la web' });
    else if (f.estado === 'pendiente' && !conMotivo) out.push({ ...base(f), nivel: 'medio', motivo: 'Todavía no confirma' });
  }
  return out.sort((a, b) => (a.nivel === b.nivel ? a.fecha.localeCompare(b.fecha) : a.nivel === 'alto' ? -1 : 1)).slice(0, conMotivo ? undefined : 8);
}
const base = (f: { id: number; fecha: string; paciente: string; estudio: string }) => ({ id: f.id, fecha: f.fecha, paciente: f.paciente, estudio: f.estudio });
