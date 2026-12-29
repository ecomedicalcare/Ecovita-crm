import { uno } from '@/lib/pg';
import { cacheCorta } from '../../lib/cacheCorta';
import { err, type Quien } from './comun';
import { conCitaVisible } from './pacientes';

/**
 * Cada médico ve solo sus citas (Carlos, 29-dic-2026, tarjeta de la auditoría de la Agenda, SEG-AG-013). Aplica al rol
 * «medico» unido a una ficha de médico (medicos.usuario_id): sus lecturas de la Agenda se filtran a ese médico en el
 * servidor, sin importar el filtro que mande la web. Superadmin, administración, recepción y los demás roles siguen
 * viendo todas. Devuelve el id del médico al que se limita, o 0 si no se limita.
 */
export function medicoPropio(q: Quien): Promise<number> {
  if (q.claims.rol !== 'medico') return Promise.resolve(0);
  return cacheCorta(`agenda:propio:${q.uid}`, 60_000, async () =>
    Number((await uno<{ id: number }>(`SELECT id FROM clinico.medicos WHERE usuario_id = :u AND deleted_at IS NULL ORDER BY activo DESC, id LIMIT 1`, { u: q.uid }))?.id ?? 0));
}

/** La cita es del médico si la tiene asignada o si hace alguno de sus estudios. */
export async function exigirCitaPropia(id: number, medico: number) {
  if (!medico) return;
  const ok = await uno(`SELECT 1 FROM agenda.citas c WHERE c.id = :id AND (c.medico_id = :m OR EXISTS (SELECT 1 FROM agenda.cita_estudios x
      WHERE x.cita_id = c.id AND x.medico_id = :m AND x.deleted_at IS NULL))`, { id, m: medico });
  if (!ok) throw err('Cita no encontrada.', 404, 'no_encontrado');
}

/** SEG-AG-002: sin «Ver pacientes», los seguros de un paciente solo salen si tiene una cita visible para quien pide. */
export async function exigirPacienteVisible(id: number, libre: boolean, medico: number) {
  if (libre || !id) return;
  const ok = await uno(`SELECT 1 FROM clinico.pacientes p WHERE p.id = :id AND ${conCitaVisible(medico)}`, { id, m: medico });
  if (!ok) throw err('Paciente no encontrado.', 404, 'no_encontrado');
}
