import type { MedicoVinculado } from '@ecovita/shared';
import { tituloMedico } from '@ecovita/shared';
import { hayColumna, hayTabla, sel, uno } from '../pacientes/filtros';
import { nombreDe, nulo, tieneArchivo } from './comun';

/**
 * Vínculo usuario ↔ médico (medicos.admin_user_id): lo usan Mi perfil (tarjeta «Mi perfil de médico»), el perfil de otra
 * persona que ve el superadministrador y la lista de Usuarios (chip «Médico» que lleva a su consultorio).
 */
export async function medicoDeUsuario(uid: number): Promise<MedicoVinculado | null> {
  if (!uid || !(await hayTabla('medicos')) || !(await hayColumna('medicos', 'admin_user_id'))) return null;
  const esp = await hayTabla('medicos_especialidades');
  const m = await uno<Record<string, unknown>>(
    `SELECT m.*, ${esp ? 'e.nombre' : 'NULL'} AS esp FROM medicos m ${esp ? 'LEFT JOIN medicos_especialidades e ON e.id = m.especialidad_id' : ''}
      WHERE m.admin_user_id = :uid ORDER BY m.activo DESC, m.id LIMIT 1`, { uid },
  );
  if (!m) return null;
  return {
    id: Number(m.id), nombre: `${tituloMedico(String(m.sexo ?? ''))} ${nombreDe(m)}`, especialidad: nulo(m.esp) ?? nulo(m.especialidad), exequatur: nulo(m.exequatur),
    consultorio: nulo(m.consultorio), activo: Number(m.activo) === 1, firma: tieneArchivo(m.firma_path), sello: tieneArchivo(m.sello_path),
  };
}

/** Médicos vinculados a varios usuarios a la vez (lista de Usuarios): usuario → id del médico. */
export async function medicosDeUsuarios(uids: number[]): Promise<Map<number, number>> {
  if (!uids.length || !(await hayColumna('medicos', 'admin_user_id'))) return new Map();
  return new Map((await sel<{ u: number; id: number }>('SELECT admin_user_id AS u, id FROM medicos WHERE admin_user_id IN (:uids)', { uids })).map((x) => [Number(x.u), Number(x.id)]));
}
