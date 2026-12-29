import { sel } from '@/lib/pg';
import { fechaSql } from './comun';

/** Pacientes para la cita (apiBuscarPacientes del CRM): cada palabra en nombre, apellido, código, correo, documento o teléfono. */
export interface PacienteCita {
  id: number; codigo: string | null; nombre: string; apellido: string; documento: string | null; telefono: string | null; email: string | null;
  direccion: string | null; fecha_nacimiento: string | null; sexo: string | null; nacionalidad: string | null; ultima_cita: string | null; total_citas: number;
}
const COLS = `p.id, p.codigo, p.nombre, p.apellido, coalesce(nullif(p.cedula,''), p.pasaporte) AS documento, p.telefono, p.email, p.direccion,
  p.fecha_nacimiento::text AS fecha_nacimiento, p.sexo, p.nacionalidad,
  (SELECT ${fechaSql('max(c.fecha)')} FROM agenda.citas c WHERE c.paciente_id = p.id AND c.deleted_at IS NULL) AS ultima_cita,
  (SELECT count(*) FROM agenda.citas c2 WHERE c2.paciente_id = p.id AND c2.deleted_at IS NULL) AS total_citas`;
const fila = (r: Record<string, unknown>): PacienteCita => ({
  id: Number(r.id), codigo: (r.codigo as string) ?? null, nombre: String(r.nombre ?? ''), apellido: String(r.apellido ?? ''), documento: (r.documento as string) || null,
  telefono: (r.telefono as string) || null, email: (r.email as string) || null, direccion: (r.direccion as string) || null, fecha_nacimiento: (r.fecha_nacimiento as string) || null,
  sexo: ['M', 'F'].includes(String(r.sexo)) ? String(r.sexo) : null, nacionalidad: (r.nacionalidad as string) || null, ultima_cita: (r.ultima_cita as string) || null,
  total_citas: Number(r.total_citas ?? 0),
});

/**
 * SEG-AG-002 (auditoría 29-dic-2026): sin «Ver pacientes», la ficha por id solo sale si el paciente tiene una cita (del médico,
 * cuando quien pide es un médico con «solo las suyas»); así no se recorre el registro entero con ?id=1…N.
 */
export const conCitaVisible = (medico: number) => `EXISTS (SELECT 1 FROM agenda.citas cv WHERE cv.paciente_id = p.id AND cv.deleted_at IS NULL${
  medico ? ' AND (cv.medico_id = :m OR EXISTS (SELECT 1 FROM agenda.cita_estudios xv WHERE xv.cita_id = cv.id AND xv.medico_id = :m AND xv.deleted_at IS NULL))' : ''})`;

export async function pacientesCita(texto: string, id = 0, acceso: { libre: boolean; medico: number } = { libre: true, medico: 0 }): Promise<PacienteCita[]> {
  if (id) {
    const limite = acceso.libre ? '' : ` AND ${conCitaVisible(acceso.medico)}`;
    return (await sel(`SELECT ${COLS} FROM clinico.pacientes p WHERE p.id = :id AND p.deleted_at IS NULL${limite}`, { id, m: acceso.medico })).map(fila);
  }
  const toks = texto.trim().split(/\s+/).filter(Boolean).slice(0, 5);
  if (!toks.length || [...texto.trim()].length < 2) return [];
  const r: Record<string, unknown> = {};
  const W = toks.map((t, k) => {
    r[`l${k}`] = `%${t.replace(/[\\%_]/g, '\\$&')}%`;
    r[`d${k}`] = `%${t.replace(/[\s.-]/g, '').toUpperCase()}%`;
    const dig = t.replace(/\D/g, '');
    if (dig.length >= 3) r[`t${k}`] = `%${dig}%`;
    return `(sistema.sin_tildes(p.nombre) LIKE sistema.sin_tildes(:l${k}) OR sistema.sin_tildes(p.apellido) LIKE sistema.sin_tildes(:l${k}) OR p.codigo ILIKE :l${k} OR p.email ILIKE :l${k}
      OR upper(replace(replace(coalesce(p.cedula,''),'-',''),' ','')) LIKE :d${k} OR upper(coalesce(p.pasaporte,'')) LIKE :d${k}${dig.length >= 3 ? ` OR regexp_replace(coalesce(p.telefono,''), '\\D', '', 'g') LIKE :t${k}` : ''})`;
  });
  return (await sel(`SELECT ${COLS} FROM clinico.pacientes p WHERE p.activo AND p.deleted_at IS NULL AND ${W.join(' AND ')} ORDER BY p.apellido, p.nombre LIMIT 10`, r)).map(fila);
}
