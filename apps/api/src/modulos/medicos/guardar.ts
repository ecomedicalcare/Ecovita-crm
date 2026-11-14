import type { Transaction } from 'sequelize';
import type { Horario, RespuestaMedicos } from '@ecovita/shared';
import { cedulaValida, medicoSchema, tituloMedico } from '@ecovita/shared';
import { sequelize } from '@/lib/db';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { hayColumna, hayTabla, uno } from '../pacientes/filtros';
import { autoperfil, exigir, exigirEditar, mio, permisos, type Quien } from './acceso';
import { nombreDe } from './comun';

/**
 * Crear / editar médico, horario, activar y forma del sello (medicos-actions.php). Mejoras: horario con varios bloques por
 * día sin cruces, cédula dominicana con dígito verificador, exequátur que no se repite, todo en transacción y en la bitácora.
 */
type Datos = ReturnType<typeof medicoSchema.parse>;
const q = (sql: string, r: Record<string, unknown>, t?: Transaction) => sequelize().query(sql, { replacements: r, transaction: t });
const err = (error: string): RespuestaMedicos => ({ success: false, error });

async function columnas(d: Datos): Promise<Record<string, unknown>> {
  const todo: Record<string, unknown> = {
    nombre: d.nombre, apellido: d.apellido, cedula: d.cedula, sexo: d.sexo, fecha_nacimiento: d.fechaNacimiento || null, exequatur: d.exequatur, cmd: d.cmd,
    especialidad_id: d.especialidadId, subespecialidad: d.subespecialidad, consultorio: d.consultorio, email: d.email, telefono: d.telefono, telefono_alt: d.telefonoAlt,
    direccion: d.direccion, notas: d.notas,
  };
  if (d.especialidadId && (await hayColumna('medicos', 'especialidad')))
    todo.especialidad = (await uno<{ n: string }>('SELECT nombre AS n FROM medicos_especialidades WHERE id = :id', { id: d.especialidadId }))?.n ?? null;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(todo)) if (await hayColumna('medicos', k)) out[k] = v;
  return out;
}

async function validar(d: Datos, id: number): Promise<string | null> {
  if (d.cedula && cedulaValida(d.cedula) === false) return 'La cédula no es válida (revisa el dígito verificador).';
  if (d.cedula && (await uno('SELECT id FROM medicos WHERE cedula = :c AND id <> :id LIMIT 1', { c: d.cedula, id }))) return 'Ya existe otro médico con esa cédula.';
  if (d.exequatur && (await uno('SELECT id FROM medicos WHERE exequatur = :e AND id <> :id LIMIT 1', { e: d.exequatur, id }))) return 'Ya existe otro médico con ese exequátur.';
  return null;
}

export async function guardarHorarios(id: number, hs: Horario[], t?: Transaction) {
  if (!(await hayTabla('medicos_horarios'))) return;
  await q('DELETE FROM medicos_horarios WHERE medico_id = :id', { id }, t);
  for (const h of hs) await q('INSERT INTO medicos_horarios (medico_id, dia_semana, hora_inicio, hora_fin, activo) VALUES (:id, :d, :i, :f, 1)', { id, d: h.dia, i: h.inicio, f: h.fin }, t);
}

export async function crear(quien: Quien, entrada: unknown, p: Peticion): Promise<RespuestaMedicos> {
  const d = medicoSchema.parse(entrada);
  const yo = await mio(quien.uid);
  const propio = !permisos(quien).crearOtros;
  if (propio && yo) return err('Ya tienes un perfil de médico vinculado a tu usuario.');
  if (propio) exigir(await autoperfil(quien), 'En este centro los perfiles de médico los crea el superadministrador.');
  const e = await validar(d, 0);
  if (e) return err(e);
  const cols = await columnas(d);
  if (await hayColumna('medicos', 'admin_user_id')) {
    const usuario = propio || (d.soyYo && !yo) ? quien.uid : (d.usuarioId ?? null);
    if (usuario && (await uno('SELECT id FROM medicos WHERE admin_user_id = :u LIMIT 1', { u: usuario }))) return err('Ese usuario ya tiene un médico vinculado.');
    cols.admin_user_id = usuario;
  }
  if (await hayColumna('medicos', 'activo')) cols.activo = 1;
  if (await hayColumna('medicos', 'created_at')) cols.created_at = new Date();
  const id = await sequelize().transaction(async (t) => {
    const [res] = (await q(`INSERT INTO medicos (${Object.keys(cols).join(', ')}) VALUES (${Object.keys(cols).map((k) => `:${k}`).join(', ')})`, cols, t)) as unknown as [number, unknown];
    const nuevo = Number(res);
    if (d.horarios) await guardarHorarios(nuevo, d.horarios, t);
    return nuevo;
  });
  await registrarLog(quien.uid, 'crear_medico', 'medicos', `Médico ID ${id}: ${nombreDe(d)} creado${propio ? ' (perfil propio)' : ''}`, p, { referencia: id, nuevos: { ...cols, created_at: undefined } });
  return { success: true, id, mensaje: `${tituloMedico(d.sexo)} ${nombreDe(d)} registrado.${propio ? ' Ya puedes ver tus pacientes y tu agenda.' : ''}` };
}

export async function editar(quien: Quien, id: number, entrada: unknown, p: Peticion): Promise<RespuestaMedicos> {
  const antes = await uno<Record<string, unknown>>('SELECT * FROM medicos WHERE id = :id', { id });
  if (!antes) return err('Médico no encontrado.');
  await exigirEditar(quien, id);
  const d = medicoSchema.parse(entrada);
  const e = await validar(d, id);
  if (e) return err(e);
  const cols = await columnas(d);
  // Vincular usuario: solo el superadmin
  if (permisos(quien).admin && d.usuarioId !== undefined && (await hayColumna('medicos', 'admin_user_id'))) {
    if (d.usuarioId && (await uno('SELECT id FROM medicos WHERE admin_user_id = :u AND id <> :id LIMIT 1', { u: d.usuarioId, id }))) return err('Ese usuario ya tiene otro médico vinculado.');
    cols.admin_user_id = d.usuarioId;
  }
  await sequelize().transaction(async (t) => {
    await q(`UPDATE medicos SET ${Object.keys(cols).map((k) => `${k} = :${k}`).join(', ')} WHERE id = :_id`, { ...cols, _id: id }, t);
    if (d.horarios) await guardarHorarios(id, d.horarios, t);
  });
  const cambios = Object.fromEntries(Object.entries(cols).filter(([k, v]) => String(antes[k] ?? '') !== String(v ?? '')));
  await registrarLog(quien.uid, 'editar_medico', 'medicos', `Médico ID ${id} actualizado`, p, { referencia: id, antes: Object.fromEntries(Object.keys(cambios).map((k) => [k, antes[k]])), nuevos: cambios });
  return { success: true, id, mensaje: 'Perfil actualizado.' };
}

export async function horario(quien: Quien, id: number, hs: Horario[], p: Peticion): Promise<RespuestaMedicos> {
  await exigirEditar(quien, id);
  await sequelize().transaction((t) => guardarHorarios(id, hs, t));
  await registrarLog(quien.uid, 'editar_medico', 'medicos', `Médico ID ${id}: horario actualizado`, p, { referencia: id, nuevos: hs });
  return { success: true, mensaje: 'Horario guardado.' };
}

export async function alternarActivo(quien: Quien, id: number, p: Peticion): Promise<RespuestaMedicos> {
  exigir(permisos(quien).editarRol);
  const m = await uno<Record<string, unknown>>('SELECT id, activo, nombre, apellido FROM medicos WHERE id = :id', { id });
  if (!m) return err('Médico no encontrado.');
  const nuevo = Number(m.activo) ? 0 : 1;
  await q('UPDATE medicos SET activo = :a WHERE id = :id', { a: nuevo, id });
  await registrarLog(quien.uid, 'toggle_medico', 'medicos', `Médico ${nombreDe(m)} -> activo=${nuevo}`, p, { referencia: id });
  return { success: true, activo: !!nuevo, mensaje: nuevo ? 'Médico activado.' : 'Médico desactivado.' };
}

export async function selloForma(quien: Quien, id: number, forma: string, p: Peticion): Promise<RespuestaMedicos> {
  await exigirEditar(quien, id);
  const f = forma === 'rectangular' ? 'rectangular' : 'circular';
  if (await hayColumna('medicos', 'sello_forma')) await q('UPDATE medicos SET sello_forma = :f WHERE id = :id', { f, id });
  await registrarLog(quien.uid, 'editar_medico', 'medicos', `Médico ID ${id}: forma del sello → ${f}`, p, { referencia: id });
  return { success: true, mensaje: 'Forma del sello actualizada.' };
}

