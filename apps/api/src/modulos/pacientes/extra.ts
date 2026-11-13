import type { PacienteBusqueda, RespuestaPacientes } from '@ecovita/shared';
import { ETIQUETAS_PACIENTE, filtrosPacientesSchema } from '@ecovita/shared';
import { sequelize } from '@/lib/db';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { buscarDuplicados } from './duplicados';
import { FROM, hayColumna, sel, uno, where } from './filtros';

/** completar_datos, guardar_etiquetas, vincular_cita y la búsqueda rápida (pmBuscar) de pacientes-actions.php. */
const upd = (sql: string, r: Record<string, unknown>) => sequelize().query(sql, { replacements: r }) as Promise<[unknown, { affectedRows?: number }]>;

/** «Revisión de datos»: guarda solo lo que se escribió (teléfono, correo, dirección, nacimiento, cédula). */
export async function completarDatos(yo: number, id: number, d: { telefono: string; email: string; direccion: string; fechaNacimiento: string; cedula: string }, p: Peticion): Promise<RespuestaPacientes> {
  const set: string[] = [];
  const r: Record<string, unknown> = { yo, id };
  if (d.telefono) (set.push('telefono = :tel'), (r.tel = d.telefono));
  if (d.email) (set.push('email = :email'), (r.email = d.email));
  if (d.direccion) (set.push('direccion = :dir'), (r.dir = d.direccion));
  if (d.fechaNacimiento) (set.push('fecha_nacimiento = :fn'), (r.fn = d.fechaNacimiento));
  if (d.cedula) {
    const dup = await buscarDuplicados({ cedula: d.cedula }, id);
    if (dup.bloquea) return { success: false, error: `Ese documento ya lo tiene otro paciente: ${dup.coincidencias[0]!.nombreCompleto}.` };
    set.push('cedula = :ced');
    r.ced = d.cedula;
    if (await hayColumna('pacientes', 'sin_documento')) set.push('sin_documento = 0');
  }
  if (!set.length) return { success: false, error: 'Escribe al menos un dato.' };
  const [, m] = await upd(`UPDATE pacientes SET ${set.join(', ')}, updated_by = :yo WHERE id = :id`, r);
  if (!m?.affectedRows) return { success: false, error: 'El paciente no existe.' };
  await registrarLog(yo, 'editar', 'pacientes', `Datos completados del paciente id=${id}`, p, { referencia: id });
  return { success: true, mensaje: 'Datos guardados.' };
}

export async function guardarEtiquetas(yo: number, id: number, lista: string[], p: Peticion): Promise<RespuestaPacientes & { etiquetas?: string[] }> {
  if (!(await hayColumna('pacientes', 'etiquetas'))) return { success: false, error: 'Las etiquetas no están disponibles en esta base.' };
  const et = [...new Set(lista.filter((k) => k in ETIQUETAS_PACIENTE))];
  const [, m] = await upd('UPDATE pacientes SET etiquetas = :e, updated_by = :yo WHERE id = :id', { e: et.length ? et.join(',') : null, yo, id });
  if (!m?.affectedRows) return { success: false, error: 'El paciente no existe.' };
  await registrarLog(yo, 'editar', 'pacientes', `Etiquetas del paciente id=${id}: ${et.join(',') || 'ninguna'}`, p, { referencia: id });
  return { success: true, mensaje: et.length ? 'Etiquetas guardadas.' : 'Etiquetas quitadas.', etiquetas: et };
}

/** «Usar este paciente» desde una cita de la Agenda: la cita queda vinculada en vez de crear un duplicado. */
export async function vincularCita(yo: number, citaId: number, pacId: number, p: Peticion): Promise<RespuestaPacientes & { id?: number }> {
  const pac = await uno<{ nombre: string; apellido: string }>('SELECT nombre, apellido FROM pacientes WHERE id = :id AND activo = 1', { id: pacId });
  if (!pac) return { success: false, error: 'Ese paciente no existe o está desactivado.' };
  if (!(await hayColumna('citas', 'paciente_id'))) return { success: false, error: 'Las citas no tienen dónde guardar el paciente.' };
  const [, m] = await upd('UPDATE citas SET paciente_id = :p WHERE id = :c AND (paciente_id IS NULL OR paciente_id = 0)', { p: pacId, c: citaId });
  if (!m?.affectedRows) return { success: false, error: 'La cita ya estaba vinculada a un paciente o no existe.' };
  await registrarLog(yo, 'vincular_cita', 'pacientes', `Paciente id=${pacId} vinculado a la cita #${citaId} (en lugar de crear un duplicado)`, p, { referencia: pacId });
  return { success: true, mensaje: `La cita quedó vinculada a ${`${pac.nombre} ${pac.apellido}`.trim()}.`, id: pacId };
}

/** pmBuscar: mismos criterios que el buscador de la lista, ordenados por apellido. */
export async function buscar(texto: string, limite = 10): Promise<PacienteBusqueda[]> {
  if (texto.trim().length < 2) return [];
  const w = await where(filtrosPacientesSchema.parse({ q: texto.trim() }));
  const foto = (await hayColumna('pacientes', 'foto')) ? 'p.foto' : 'NULL';
  const rs = await sel<Record<string, unknown>>(
    `SELECT p.id, p.codigo, p.nombre, p.apellido, p.sexo, p.cedula, p.pasaporte, p.telefono, ${foto} AS foto,
            IF(p.fecha_nacimiento IS NULL OR p.fecha_nacimiento = '0000-00-00', NULL, TIMESTAMPDIFF(YEAR, p.fecha_nacimiento, CURDATE())) AS edad,
            hc.id AS hc_id, hc.numero_expediente
       ${FROM} ${w.sql} ORDER BY p.apellido, p.nombre LIMIT ${Math.max(1, Math.min(30, limite))}`,
    w.r,
  );
  return rs.map((r) => ({
    id: Number(r.id), codigo: (r.codigo as string) ?? null, nombreCompleto: `${String(r.nombre ?? '')} ${String(r.apellido ?? '')}`.trim(),
    iniciales: `${String(r.nombre ?? '')[0] ?? ''}${String(r.apellido ?? '')[0] ?? ''}`.toUpperCase(), sexo: (r.sexo as string) ?? null,
    edad: r.edad === null ? null : Number(r.edad), cedula: (r.cedula as string) ?? null, pasaporte: (r.pasaporte as string) ?? null,
    telefono: (r.telefono as string) ?? null, foto: (r.foto as string) ?? null, hcId: r.hc_id ? Number(r.hc_id) : null, expediente: (r.numero_expediente as string) ?? null,
  }));
}
