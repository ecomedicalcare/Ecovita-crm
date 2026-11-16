import { sel } from '@/lib/pg';
import { fechaSql, hoyRd, puede, type Quien } from './comun';

/** El zafacón de la Agenda: las citas enviadas hoy a la papelera (para sacarlas de ahí sin ir al módulo Papelera). */
export async function papeleraHoy(q: Quien) {
  if (!puede(q, 'puede_eliminar_citas')) return { rows: [] };
  const r = await sel<Record<string, unknown>>(`SELECT c.id, c.nombre, c.estudio, c.estado, ${fechaSql('c.fecha')} AS fecha, ${fechaSql('c.deleted_at')} AS borrada, c.motivo_borrado, u.nombre AS por
      FROM agenda.citas c LEFT JOIN seguridad.usuarios u ON u.id = c.deleted_by
     WHERE c.deleted_at IS NOT NULL AND (c.deleted_at AT TIME ZONE 'America/Santo_Domingo')::date = :hoy ORDER BY c.deleted_at DESC LIMIT 40`, { hoy: hoyRd() });
  return { rows: r.map((x) => ({ id: Number(x.id), nombre: String(x.nombre ?? ''), estudio: (x.estudio as string) ?? null, estado: String(x.estado ?? ''), fecha: String(x.fecha ?? ''),
    borrada: String(x.borrada ?? ''), motivo: (x.motivo_borrado as string) ?? null, por: (x.por as string) ?? null })) };
}
