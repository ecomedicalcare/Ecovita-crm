import type { Horario, RespuestaMedicos } from '@ecovita/shared';
import { cedulaValida, medicoSchema, tituloMedico } from '@ecovita/shared';
import { ej, tx, uno as fila, type Cliente } from '@/lib/pg';
import { olvidarEstado } from '@/lib/auth/estado';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { hayColumna, uno } from '../pacientes/filtros';
import { autoperfil, exigir, exigirEditar, mio, permisos, type Quien } from './acceso';
import { nombreDe } from './comun';

/**
 * Crear / editar médico, horario, activar y forma del sello. Mejoras: horario con varios bloques por
 * día sin cruces, cédula dominicana con dígito verificador, exequátur que no se repite, todo en transacción y en la bitácora.
 */
type Datos = ReturnType<typeof medicoSchema.parse>;
const q = (sql: string, r: Record<string, unknown>, t?: Cliente) => ej(sql, r, t);
const err = (error: string): RespuestaMedicos => ({ success: false, error });

async function columnas(d: Datos): Promise<Record<string, unknown>> {
  const todo: Record<string, unknown> = {
    nombre: d.nombre, apellido: d.apellido, cedula: d.cedula, sexo: d.sexo, fecha_nacimiento: d.fechaNacimiento || null, exequatur: d.exequatur, cmd: d.cmd,
    especialidad_id: d.especialidadId, subespecialidad: d.subespecialidad, consultorio: d.consultorio, email: d.email, telefono: d.telefono, telefono_alt: d.telefonoAlt,
    direccion: d.direccion, notas: d.notas,
  };
  // Auditoría: en PostgreSQL no hay columna de texto «especialidad» (solo especialidad_id); escribirla rompía el guardado.
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(todo)) if (await hayColumna('clinico.medicos', k)) out[k] = v;
  return out;
}

async function validar(d: Datos, id: number): Promise<string | null> {
  if (d.cedula && cedulaValida(d.cedula) === false) return 'La cédula no es válida (revisa el dígito verificador).';
  if (d.cedula && (await uno('SELECT id FROM clinico.medicos WHERE cedula = :c AND id <> :id AND deleted_at IS NULL LIMIT 1', { c: d.cedula, id }))) return 'Ya existe otro médico con esa cédula.';
  if (d.exequatur && (await uno('SELECT id FROM clinico.medicos WHERE exequatur = :e AND id <> :id AND deleted_at IS NULL LIMIT 1', { e: d.exequatur, id }))) return 'Ya existe otro médico con ese exequátur.';
  return null;
}

/** hon-4b (P9) y con-2: vincular un usuario a la ficha le da el portal «Mis honorarios» y, si ve historias, su Consultorio. Quitar el vínculo no lo retira solo:
 * sin médico vinculado el portal no muestra nada, y el permiso se quita a mano en Usuarios. */
async function darPortal(usuario: unknown, t: Cliente) {
  const u = Number(usuario);
  if (!u) return;
  await q(`INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) VALUES (:u, 'puede_ver_mis_honorarios') ON CONFLICT DO NOTHING`, { u }, t);
  await q(`INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) SELECT :u, x.permiso FROM (VALUES ('puede_ver_consultorio'), ('puede_atender_consultorio')) AS x (permiso)
            WHERE EXISTS (SELECT 1 FROM seguridad.usuario_permisos h WHERE h.usuario_id = :u AND h.permiso = 'puede_ver_historia_clinica') ON CONFLICT DO NOTHING`, { u }, t);
}

export async function guardarHorarios(id: number, hs: Horario[], t?: Cliente) {
  await q('DELETE FROM clinico.medico_horarios WHERE medico_id = :id', { id }, t);
  for (const h of hs) await q('INSERT INTO clinico.medico_horarios (medico_id, dia_semana, hora_inicio, hora_fin, activo) VALUES (:id, :d, :i, :f, true)', { id, d: h.dia, i: h.inicio, f: h.fin }, t);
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
  if (await hayColumna('clinico.medicos', 'usuario_id')) {
    const usuario = propio || (d.soyYo && !yo) ? quien.uid : (d.usuarioId ?? null);
    if (usuario && (await uno('SELECT id FROM clinico.medicos WHERE usuario_id = :u AND deleted_at IS NULL LIMIT 1', { u: usuario }))) return err('Ese usuario ya tiene un médico vinculado.');
    cols.usuario_id = usuario;
  }
  // N2-06: el que crea cada quien para sí queda inactivo y sin permisos hasta que alguien del centro lo active
  cols.activo = !propio;
  const id = await tx(async (t) => {
    const res = await fila<{ id: number }>(`INSERT INTO clinico.medicos (${Object.keys(cols).join(', ')}) VALUES (${Object.keys(cols).map((k) => `:${k}`).join(', ')}) RETURNING id`, cols, t);
    const nuevo = Number(res!.id);
    if (d.horarios) await guardarHorarios(nuevo, d.horarios, t);
    if (!propio) await darPortal(cols.usuario_id, t);
    return nuevo;
  });
  if (cols.usuario_id) olvidarEstado(Number(cols.usuario_id));
  await registrarLog(quien.uid, propio ? 'crear_mi_perfil_medico' : 'crear_medico', 'medicos', `Médico ID ${id}: ${nombreDe(d)} creado${propio ? ' (perfil propio, por activar)' : ''}`, p, { referencia: id, nuevos: cols });
  return { success: true, id, mensaje: `${tituloMedico(d.sexo)} ${nombreDe(d)} registrado.${propio ? ' Cuando alguien del centro lo active podrás atender y firmar.' : ''}` };
}

export async function editar(quien: Quien, id: number, entrada: unknown, p: Peticion): Promise<RespuestaMedicos> {
  await exigirEditar(quien, id); // primero el permiso: así no se sabe qué números existen (N2-11)
  const antes = await uno<Record<string, unknown>>('SELECT * FROM clinico.medicos WHERE id = :id AND deleted_at IS NULL', { id });
  if (!antes) return err('Médico no encontrado.');
  const d = medicoSchema.parse(entrada);
  const e = await validar(d, id);
  if (e) return err(e);
  const cols = await columnas(d);
  // Vincular usuario: solo el superadmin
  if (permisos(quien).admin && d.usuarioId !== undefined && (await hayColumna('clinico.medicos', 'usuario_id'))) {
    if (d.usuarioId && (await uno('SELECT id FROM clinico.medicos WHERE usuario_id = :u AND id <> :id AND deleted_at IS NULL LIMIT 1', { u: d.usuarioId, id }))) return err('Ese usuario ya tiene otro médico vinculado.');
    cols.usuario_id = d.usuarioId;
  }
  await tx(async (t) => {
    await q(`UPDATE clinico.medicos SET ${Object.keys(cols).map((k) => `${k} = :${k}`).join(', ')} WHERE id = :_id`, { ...cols, _id: id }, t);
    if (d.horarios) await guardarHorarios(id, d.horarios, t);
    if ('usuario_id' in cols) await darPortal(cols.usuario_id, t);
  });
  if (cols.usuario_id) olvidarEstado(Number(cols.usuario_id));
  const cambios = Object.fromEntries(Object.entries(cols).filter(([k, v]) => String(antes[k] ?? '') !== String(v ?? '')));
  await registrarLog(quien.uid, 'editar_medico', 'medicos', `Médico ID ${id} actualizado`, p, { referencia: id, antes: Object.fromEntries(Object.keys(cambios).map((k) => [k, antes[k]])), nuevos: cambios });
  return { success: true, id, mensaje: 'Perfil actualizado.' };
}

export async function horario(quien: Quien, id: number, hs: Horario[], p: Peticion): Promise<RespuestaMedicos> {
  await exigirEditar(quien, id);
  await tx((t) => guardarHorarios(id, hs, t));
  await registrarLog(quien.uid, 'editar_medico', 'medicos', `Médico ID ${id}: horario actualizado`, p, { referencia: id, nuevos: hs });
  return { success: true, mensaje: 'Horario guardado.' };
}

export async function alternarActivo(quien: Quien, id: number, p: Peticion): Promise<RespuestaMedicos> {
  exigir(permisos(quien).editarRol);
  const m = await uno<Record<string, unknown>>('SELECT id, activo, nombre, apellido, usuario_id FROM clinico.medicos WHERE id = :id AND deleted_at IS NULL', { id });
  if (!m) return err('Médico no encontrado.');
  const nuevo = Number(m.activo) ? 0 : 1;
  if (nuevo && Number(m.usuario_id) === quien.uid) exigir(permisos(quien).admin, 'Tu propio perfil lo activa otra persona del centro.');
  await tx(async (t) => {
    await q('UPDATE clinico.medicos SET activo = :a WHERE id = :id', { a: !!nuevo, id }, t);
    if (nuevo) await darPortal(m.usuario_id, t);
  });
  if (m.usuario_id) olvidarEstado(Number(m.usuario_id));
  await registrarLog(quien.uid, 'toggle_medico', 'medicos', `Médico ${nombreDe(m)} -> activo=${nuevo}`, p, { referencia: id });
  return { success: true, activo: !!nuevo, mensaje: nuevo ? 'Médico activado.' : 'Médico desactivado.' };
}

export async function selloForma(quien: Quien, id: number, forma: string, p: Peticion): Promise<RespuestaMedicos> {
  await exigirEditar(quien, id);
  const f = forma === 'rectangular' ? 'rectangular' : 'circular';
  await q('UPDATE clinico.medicos SET sello_forma = :f WHERE id = :id', { f, id });
  await registrarLog(quien.uid, 'editar_medico', 'medicos', `Médico ID ${id}: forma del sello → ${f}`, p, { referencia: id });
  return { success: true, mensaje: 'Forma del sello actualizada.' };
}

