import type { FilaMedico } from '@ecovita/shared';
import { tituloMedico } from '@ecovita/shared';
import { hayColumna, hayTabla } from '../pacientes/filtros';

/** Piezas comunes del servicio de Médicos. */
export const txt = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());
export const nulo = (v: unknown) => txt(v) || null;
export const nombreDe = (m: { nombre?: unknown; apellido?: unknown }) => `${txt(m.nombre)} ${txt(m.apellido)}`.trim();
/** En el CRM se comprobaba el archivo en disco; aquí (otro servidor) basta con que tenga ruta. */
export const tieneArchivo = (v: unknown) => txt(v) !== '';

/** «AND x.deleted_at IS NULL» si la tabla lo tiene. */
export async function vivo(tabla: string, alias: string) {
  return (await hayColumna(tabla, 'deleted_at')) ? ` AND ${alias}.deleted_at IS NULL` : '';
}

/** Subconsulta de los pacientes de un médico: atendidos en consulta o con cita ya pasada (md_sql_pacientes). */
export async function sqlPacientes(): Promise<string> {
  const partes: string[] = [];
  if (await hayTabla('clinico.hc_consultas'))
    partes.push(`SELECT c.medico_id AS mid, hc.paciente_id AS pid, c.fecha_consulta AS fecha, 1 AS cons, 0 AS cit
                   FROM clinico.hc_consultas c JOIN clinico.historias_clinicas hc ON hc.id = c.historia_clinica_id WHERE c.medico_id IS NOT NULL${await vivo('clinico.hc_consultas', 'c')}`);
  if ((await hayTabla('agenda.citas')) && (await hayColumna('agenda.citas', 'medico_id')))
    partes.push(`SELECT ci.medico_id AS mid, ci.paciente_id AS pid, ci.fecha AS fecha, 0 AS cons, 1 AS cit FROM agenda.citas ci
                  WHERE ci.deleted_at IS NULL AND ci.medico_id IS NOT NULL AND ci.paciente_id > 0 AND ci.fecha <= now() AND ci.estado NOT IN ('cancelada','no_show')`);
  return partes.length ? partes.join(' UNION ALL ') : 'SELECT 0 AS mid, 0 AS pid, now() AS fecha, 0 AS cons, 0 AS cit WHERE false';
}

/** Fila de médico para el navegador (md_fila). */
export function fila(r: Record<string, unknown>, extra: { mioId: number | null; editarTodos: boolean }): FilaMedico {
  const id = Number(r.id);
  const esMio = extra.mioId === id;
  return {
    id,
    titulo: tituloMedico(txt(r.sexo)),
    nombre: txt(r.nombre),
    apellido: txt(r.apellido),
    nombreCompleto: `${tituloMedico(txt(r.sexo))} ${nombreDe(r)}`,
    sexo: txt(r.sexo).toUpperCase() || 'M',
    cedula: nulo(r.cedula),
    exequatur: nulo(r.exequatur),
    cmd: nulo(r.cmd),
    especialidad: nulo(r.especialidad_nombre) ?? nulo(r.especialidad),
    especialidadId: Number(r.especialidad_id) || null,
    subespecialidad: nulo(r.subespecialidad),
    consultorio: nulo(r.consultorio),
    telefono: nulo(r.telefono),
    email: nulo(r.email),
    foto: nulo(r.foto),
    activo: Number(r.activo) === 1,
    firma: tieneArchivo(r.firma),
    sello: tieneArchivo(r.sello),
    usuarioId: Number(r.usuario_id) || null,
    usuario: nulo(r.usuario_nombre),
    esMio,
    puedeEditar: extra.editarTodos || esMio,
    citasHoy: Number(r.citas_hoy) || 0,
    consultas30: Number(r.consultas_30) || 0,
    consultasTotal: Number(r.consultas_total) || 0,
    pacientes: Number(r.pacientes) || 0,
  };
}

/** SELECT base del médico con su especialidad y su usuario (columnas que existan). */
export async function selectBase(): Promise<string> {
  const esp = await hayTabla('clinico.especialidades');
  const usr = await hayColumna('clinico.medicos', 'usuario_id');
  return `SELECT m.*, ${esp ? 'e.nombre' : 'NULL'} AS especialidad_nombre, ${usr ? 'au.nombre' : 'NULL'} AS usuario_nombre,
                 ${usr ? 'au.email' : 'NULL'} AS usuario_email, ${usr ? 'au.rol' : 'NULL'} AS usuario_rol
            FROM clinico.medicos m ${esp ? 'LEFT JOIN clinico.especialidades e ON e.id = m.especialidad_id' : ''} ${usr ? 'LEFT JOIN seguridad.usuarios au ON au.id = m.usuario_id' : ''}`;
}
