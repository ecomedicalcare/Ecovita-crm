import type { RespuestaMedicos } from '@ecovita/shared';
import { especialidadSchema } from '@ecovita/shared';
import { ej } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { uno } from '../pacientes/filtros';
import { exigir, permisos, type Quien } from './acceso';
import { nombreDe } from './comun';

/**
 * Mover a la papelera (eliminar_medico) y especialidades (listar/guardar/toggle/eliminar_especialidad). En PostgreSQL el
 * médico no se copia a otra tabla: queda en clinico.medicos con deleted_at (quién y por qué), inactivo y con su horario
 * intacto para restaurarlo igual.
 */
export async function aPapelera(quien: Quien, id: number, motivo: string, p: Peticion): Promise<RespuestaMedicos> {
  exigir(permisos(quien).eliminar);
  const m = await uno<Record<string, unknown>>('SELECT * FROM clinico.medicos WHERE id = :id AND deleted_at IS NULL', { id });
  if (!m) return { success: false, error: 'Médico no encontrado.' };
  const titulo = `${String(m.sexo).toUpperCase() === 'F' ? 'Dra.' : 'Dr.'} ${nombreDe(m)}`;
  await ej('UPDATE clinico.medicos SET deleted_at = now(), deleted_by = :yo, motivo_borrado = :mo, activo = false WHERE id = :id', { id, yo: quien.uid, mo: motivo.slice(0, 500) || null });
  await registrarLog(quien.uid, 'eliminar_medico', 'medicos', `Médico ${id} movido a papelera${motivo ? `: ${motivo}` : ''}`, p, { referencia: id, antes: { nombre: m.nombre, apellido: m.apellido } });
  return { success: true, mensaje: `${titulo} movido a la papelera. Se puede restaurar durante 60 días.` };
}

export async function guardarEspecialidad(quien: Quien, id: number, entrada: unknown, p: Peticion): Promise<RespuestaMedicos> {
  exigir(permisos(quien).especialidades);
  const d = especialidadSchema.parse(entrada);
  const nueva = !id;
  const r = { ...d, activo: d.activo, id };
  if (await uno('SELECT id FROM clinico.especialidades WHERE nombre = :nombre AND id <> :id LIMIT 1', r)) return { success: false, error: 'Ya existe una especialidad con ese nombre.' };
  if (id) await ej('UPDATE clinico.especialidades SET nombre = :nombre, icono = :icono, orden = :orden, activo = :activo WHERE id = :id', r);
  else id = Number((await uno<{ id: number }>('INSERT INTO clinico.especialidades (nombre, icono, orden, activo) VALUES (:nombre, :icono, :orden, :activo) RETURNING id', r))?.id);
  await registrarLog(quien.uid, nueva ? 'crear_especialidad' : 'editar_especialidad', 'medicos', `Especialidad #${id}: ${d.nombre}`, p, { referencia: id });
  return { success: true, id, mensaje: nueva ? 'Especialidad creada.' : 'Especialidad actualizada.' };
}

export async function eliminarEspecialidad(quien: Quien, id: number, p: Peticion): Promise<RespuestaMedicos> {
  exigir(permisos(quien).especialidades);
  const uso = Number((await uno<{ n: number }>('SELECT count(*) AS n FROM clinico.medicos WHERE especialidad_id = :id AND deleted_at IS NULL', { id }))?.n) || 0;
  if (uso) return { success: false, error: `No se puede eliminar: ${uso} médico(s) la usan. Desactívala en su lugar.` };
  await ej('DELETE FROM clinico.especialidades WHERE id = :id', { id });
  await registrarLog(quien.uid, 'eliminar_especialidad', 'medicos', `Especialidad #${id} eliminada`, p, { referencia: id });
  return { success: true, mensaje: 'Especialidad eliminada.' };
}
