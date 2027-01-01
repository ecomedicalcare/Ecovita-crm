import { ej, tx, uno } from '@/lib/pg';
import { recargarConfig } from '../../acceso/config';

/**
 * Apartar antes de enviar (Nivel 4 de la auditoría de seguridad, 1-ene-2027). A /api/cron/agenda la llaman dos programadores
 * (cron-job.org y GitHub): si coinciden, solo el que aparta el envío lo manda. Si el envío falla se suelta, para
 * que la próxima vuelta lo intente de nuevo.
 */

/** El recordatorio de una cita: la fila de la cita hace de candado. Devuelve su id, o null si otro ya lo tiene. */
export async function apartarRecordatorio(cita: number, clave: string, canal: string): Promise<number | null> {
  return tx(async (c) => {
    await uno('SELECT id FROM agenda.citas WHERE id = :cita FOR UPDATE', { cita }, c);
    const r = await uno<{ id: number }>(`INSERT INTO agenda.cita_recordatorios (cita_id, disparo_clave, canal, fecha_envio) SELECT :cita::bigint, :clave::text, :canal::text, now()
      WHERE NOT EXISTS (SELECT 1 FROM agenda.cita_recordatorios WHERE cita_id = :cita AND disparo_clave = :clave AND deleted_at IS NULL) RETURNING id::int`, { cita, clave, canal }, c);
    return r?.id ?? null;
  });
}
export const soltarRecordatorio = (id: number) =>
  ej(`UPDATE agenda.cita_recordatorios SET deleted_at = now(), motivo_borrado = 'No se pudo enviar' WHERE id = :id`, { id });

/** Lo que sale una vez al día: true solo para quien puso la fecha de hoy. */
export async function apartarDia(clave: string, hoy: string, categoria: string): Promise<boolean> {
  const n = await ej(`INSERT INTO sistema.configuracion AS k (clave, valor, tipo, categoria, actualizado_en) VALUES (:clave, :hoy, 'string', :categoria, now())
    ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now() WHERE k.valor IS DISTINCT FROM excluded.valor`, { clave, hoy, categoria });
  recargarConfig();
  return n > 0;
}
export async function soltarDia(clave: string, hoy: string) {
  await ej(`UPDATE sistema.configuracion SET valor = '', actualizado_en = now() WHERE clave = :clave AND valor = :hoy`, { clave, hoy });
  recargarConfig();
}
