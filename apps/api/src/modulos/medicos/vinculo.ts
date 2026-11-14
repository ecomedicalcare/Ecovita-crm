import type { MedicoVinculado } from '@ecovita/shared';
import { tituloMedico } from '@ecovita/shared';
import { hayColumna, hayTabla, sel, uno } from '../pacientes/filtros';
import { nombreDe, nulo, tieneArchivo } from './comun';

/**
 * Vínculo usuario ↔ médico (medicos.usuario_id): lo usan Mi perfil (tarjeta «Mi perfil de médico»), el perfil de otra
 * persona que ve el superadministrador y la lista de Usuarios (chip «Médico» que lleva a su consultorio).
 */
export async function medicoDeUsuario(uid: number): Promise<MedicoVinculado | null> {
  if (!uid || !(await hayTabla('clinico.medicos')) || !(await hayColumna('clinico.medicos', 'usuario_id'))) return null;
  const esp = await hayTabla('clinico.especialidades');
  const m = await uno<Record<string, unknown>>(
    `SELECT m.*, ${esp ? 'e.nombre' : 'NULL'} AS esp FROM clinico.medicos m ${esp ? 'LEFT JOIN clinico.especialidades e ON e.id = m.especialidad_id' : ''}
      WHERE m.usuario_id = :uid AND m.deleted_at IS NULL ORDER BY m.activo DESC, m.id LIMIT 1`, { uid },
  );
  if (!m) return null;
  return {
    id: Number(m.id), nombre: `${tituloMedico(String(m.sexo ?? ''))} ${nombreDe(m)}`, especialidad: nulo(m.esp) ?? nulo(m.especialidad), exequatur: nulo(m.exequatur),
    consultorio: nulo(m.consultorio), activo: Number(m.activo) === 1, firma: tieneArchivo(m.firma), sello: tieneArchivo(m.sello),
  };
}

/** Médicos vinculados a varios usuarios a la vez (lista de Usuarios): usuario → id del médico. */
export async function medicosDeUsuarios(uids: number[]): Promise<Map<number, number>> {
  if (!uids.length || !(await hayColumna('clinico.medicos', 'usuario_id'))) return new Map();
  return new Map((await sel<{ u: number; id: number }>('SELECT usuario_id AS u, id FROM clinico.medicos WHERE usuario_id IN (:uids) AND deleted_at IS NULL', { uids })).map((x) => [Number(x.u), Number(x.id)]));
}
