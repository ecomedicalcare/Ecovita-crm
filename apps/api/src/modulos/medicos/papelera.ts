import type { RespuestaMedicos } from '@ecovita/shared';
import { especialidadSchema } from '@ecovita/shared';
import { fechaBd, sequelize } from '@/lib/db';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { hayColumna, hayTabla, sel, uno } from '../pacientes/filtros';
import { exigir, permisos, type Quien } from './acceso';
import { nombreDe } from './comun';

/**
 * Mover a la papelera (eliminar_medico: copia en papelera_medicos con su horario, 60 días para restaurar, todo en una
 * transacción) y especialidades (listar/guardar/toggle/eliminar_especialidad; antes solo desde Configuraciones).
 */
const val = (v: unknown) => (v instanceof Date ? fechaBd(v) : (v ?? null));

export async function aPapelera(quien: Quien, id: number, motivo: string, p: Peticion): Promise<RespuestaMedicos> {
  exigir(permisos(quien).eliminar);
  const m = await uno<Record<string, unknown>>('SELECT * FROM medicos WHERE id = :id', { id });
  if (!m) return { success: false, error: 'Médico no encontrado.' };
  const titulo = `${String(m.sexo).toUpperCase() === 'F' ? 'Dra.' : 'Dr.'} ${nombreDe(m)}`;
  if (!(await hayTabla('papelera_medicos'))) {
    await sequelize().query('UPDATE medicos SET activo = 0 WHERE id = :id', { replacements: { id } });
    return { success: true, mensaje: `${titulo} desactivado.` };
  }
  const hrs = (await hayTabla('medicos_horarios')) ? await sel('SELECT dia_semana, hora_inicio, hora_fin FROM medicos_horarios WHERE medico_id = :id AND activo = 1', { id }) : [];
  const fila: Record<string, unknown> = {
    medico_id_original: id, nombre: m.nombre, apellido: m.apellido, cedula: m.cedula ?? '', sexo: m.sexo ?? 'M', fecha_nacimiento: val(m.fecha_nacimiento), exequatur: m.exequatur ?? '',
    cmd: m.cmd ?? '', especialidad_id: m.especialidad_id ?? null, subespecialidad: m.subespecialidad ?? '', consultorio: m.consultorio ?? '', email: m.email ?? '', telefono: m.telefono ?? '',
    telefono_alt: m.telefono_alt ?? '', direccion: m.direccion ?? '', notas: m.notas ?? '', foto: m.foto ?? '', firma_path: m.firma_path ?? '', sello_path: m.sello_path ?? '',
    admin_user_id: m.admin_user_id ?? null, horarios_snapshot: JSON.stringify(hrs), eliminado_por: quien.uid, motivo_eliminacion: motivo.slice(0, 500),
  };
  const cols: string[] = [];
  for (const k of Object.keys(fila)) if (await hayColumna('papelera_medicos', k)) cols.push(k);
  const fechas = (await hayColumna('papelera_medicos', 'expira_en')) ? ', fecha_eliminacion, expira_en' : (await hayColumna('papelera_medicos', 'fecha_eliminacion')) ? ', fecha_eliminacion' : '';
  const vals = fechas.includes('expira_en') ? ', NOW(), DATE_ADD(NOW(), INTERVAL 60 DAY)' : fechas ? ', NOW()' : '';
  await sequelize().transaction(async (t) => {
    await sequelize().query(`INSERT INTO papelera_medicos (${cols.join(', ')}${fechas}) VALUES (${cols.map((c) => `:${c}`).join(', ')}${vals})`, { replacements: fila, transaction: t });
    if (await hayTabla('medicos_horarios')) await sequelize().query('DELETE FROM medicos_horarios WHERE medico_id = :id', { replacements: { id }, transaction: t });
    await sequelize().query('DELETE FROM medicos WHERE id = :id', { replacements: { id }, transaction: t });
  });
  await registrarLog(quien.uid, 'eliminar_medico', 'medicos', `Médico ${id} movido a papelera${motivo ? `: ${motivo}` : ''}`, p, { referencia: id, antes: { nombre: m.nombre, apellido: m.apellido } });
  return { success: true, mensaje: `${titulo} movido a la papelera. Se puede restaurar durante 60 días.` };
}

export async function guardarEspecialidad(quien: Quien, id: number, entrada: unknown, p: Peticion): Promise<RespuestaMedicos> {
  exigir(permisos(quien).especialidades);
  const d = especialidadSchema.parse(entrada);
  const nueva = !id;
  const r = { ...d, activo: d.activo ? 1 : 0, id };
  if (await uno('SELECT id FROM medicos_especialidades WHERE nombre = :nombre AND id <> :id LIMIT 1', r)) return { success: false, error: 'Ya existe una especialidad con ese nombre.' };
  if (id) await sequelize().query('UPDATE medicos_especialidades SET nombre = :nombre, icono = :icono, orden = :orden, activo = :activo WHERE id = :id', { replacements: r });
  else {
    const [res] = (await sequelize().query('INSERT INTO medicos_especialidades (nombre, icono, orden, activo) VALUES (:nombre, :icono, :orden, :activo)', { replacements: r })) as unknown as [number, unknown];
    id = Number(res);
  }
  await registrarLog(quien.uid, nueva ? 'crear_especialidad' : 'editar_especialidad', 'medicos', `Especialidad #${id}: ${d.nombre}`, p, { referencia: id });
  return { success: true, id, mensaje: nueva ? 'Especialidad creada.' : 'Especialidad actualizada.' };
}

export async function eliminarEspecialidad(quien: Quien, id: number, p: Peticion): Promise<RespuestaMedicos> {
  exigir(permisos(quien).especialidades);
  const uso = Number((await uno<{ n: number }>('SELECT COUNT(*) AS n FROM medicos WHERE especialidad_id = :id', { id }))?.n) || 0;
  if (uso) return { success: false, error: `No se puede eliminar: ${uso} médico(s) la usan. Desactívala en su lugar.` };
  await sequelize().query('DELETE FROM medicos_especialidades WHERE id = :id', { replacements: { id } });
  await registrarLog(quien.uid, 'eliminar_especialidad', 'medicos', `Especialidad #${id} eliminada`, p, { referencia: id });
  return { success: true, mensaje: 'Especialidad eliminada.' };
}
