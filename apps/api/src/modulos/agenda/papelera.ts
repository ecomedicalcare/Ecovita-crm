import { sel } from '@/lib/pg';
import { PARAMS_AGENDA } from '@ecovita/shared';
import { cfgNum } from '../acceso/config';
import { fechaSql, puede, type Quien } from './comun';

/** Días que el zafacón guarda las citas borradas (Configuración › Horarios › Agendamiento; 30 por defecto). */
export const diasPapelera = () => {
  const [min, max, def] = PARAMS_AGENDA.papelera_citas_dias;
  return cfgNum('papelera_citas_dias', def, min, max).then(Math.round);
};

/**
 * El zafacón de la Agenda: las citas borradas en los últimos N días, para sacarlas de ahí. Carlos (30-dic-2026) no sabía
 * cuánto tiempo quedaban: antes solo se veían las de hoy y a medianoche desaparecían sin aviso. Pasado el plazo la cita
 * sale del zafacón pero no se borra de la base (queda archivada con su historial y su bitácora).
 */
export async function papeleraHoy(q: Quien) {
  const dias = await diasPapelera();
  if (!puede(q, 'puede_eliminar_citas')) return { rows: [], dias };
  const r = await sel<Record<string, unknown>>(`SELECT c.id, c.nombre, c.estudio, c.estado, ${fechaSql('c.fecha')} AS fecha, ${fechaSql('c.deleted_at')} AS borrada,
      to_char((c.deleted_at AT TIME ZONE 'America/Santo_Domingo')::date + :dias::int, 'YYYY-MM-DD') AS hasta, c.motivo_borrado, u.nombre AS por
      FROM agenda.citas c LEFT JOIN seguridad.usuarios u ON u.id = c.deleted_by
     WHERE c.deleted_at IS NOT NULL AND c.deleted_at >= now() - make_interval(days => :dias::int) ORDER BY c.deleted_at DESC LIMIT 60`, { dias });
  return { dias, rows: r.map((x) => ({ id: Number(x.id), nombre: String(x.nombre ?? ''), estudio: (x.estudio as string) ?? null, estado: String(x.estado ?? ''), fecha: String(x.fecha ?? ''),
    borrada: String(x.borrada ?? ''), hasta: String(x.hasta ?? ''), motivo: (x.motivo_borrado as string) ?? null, por: (x.por as string) ?? null })) };
}
