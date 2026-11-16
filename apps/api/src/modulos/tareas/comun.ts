import { tienePermiso, type AccessClaims, type Tarea } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/**
 * Reglas de Tareas del CRM: cada quien ve las que creó, las que le asignaron y las «para todo el equipo». El superadmin,
 * el admin o quien tenga puede_ver_tareas_equipo ve (y completa) las de todos. Editar / eliminar: quien la creó o el
 * superadmin. Completar: además la persona asignada y el equipo. Mover: quien la creó, la asignada, el equipo o el superadmin.
 */
export interface Quien { uid: number; claims: AccessClaims }
export const superadmin = (q: Quien) => q.claims.rol === 'superadmin';
export const equipo = (q: Quien) => superadmin(q) || q.claims.rol === 'admin' || tienePermiso(q.claims.permisos, q.claims.rol, 'puede_ver_tareas_equipo');
export const err = (msg: string, st = 400, codigo = 'validacion') => new HttpError(st, msg, codigo);
export const log = (q: Quien, accion: string, desc: string, p: Peticion, ref?: number) => registrarLog(q.uid, accion, 'agenda', desc, p, { referencia: ref });
export const hoyRd = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);

/** WHERE de cada vista (at_vistas). «equipo» sin permiso cae en «cargo». */
export function vistaSql(q: Quien, vista: string): [string, string] {
  const v: Record<string, string> = {
    cargo: '(t.asignado_a = :uid OR (t.asignado_a IS NULL AND (t.creado_por = :uid OR t.compartida)))',
    mias: '(t.creado_por = :uid OR t.asignado_a = :uid OR t.compartida)',
    asignadas: 't.asignado_a = :uid',
    delegadas: '(t.creado_por = :uid AND t.asignado_a IS NOT NULL AND t.asignado_a <> :uid)',
  };
  if (equipo(q)) v.equipo = 'true';
  const k = v[vista] ? vista : 'cargo';
  return [k, v[k]!];
}

export const SQL_TAREA = `SELECT t.*, to_char(t.fecha, 'YYYY-MM-DD') AS fecha_txt, to_char(t.hora, 'HH24:MI') AS hora_txt,
    to_char(t.completada_en, 'YYYY-MM-DD HH24:MI:SS') AS completada_txt, p.nombre AS pac_nombre, p.apellido AS pac_apellido,
    ua.nombre AS asignado_nombre, uc.nombre AS creador_nombre, uk.nombre AS completador_nombre
  FROM agenda.tareas t
  LEFT JOIN clinico.pacientes p ON p.id = t.paciente_id
  LEFT JOIN seguridad.usuarios ua ON ua.id = t.asignado_a
  LEFT JOIN seguridad.usuarios uc ON uc.id = t.creado_por
  LEFT JOIN seguridad.usuarios uk ON uk.id = t.completada_por`;

const n = (v: unknown) => (v == null ? null : Number(v));
export function fila(q: Quien, r: Record<string, unknown>): Tarea {
  const mia = Number(r.creado_por) === q.uid, asignada = Number(r.asignado_a) === q.uid, eq = equipo(q);
  const completada = !!r.completada;
  return {
    id: Number(r.id), titulo: String(r.titulo ?? ''), descripcion: (r.descripcion as string) || null, fecha: String(r.fecha_txt), hora: (r.hora_txt as string) || null,
    duracion: Number(r.duracion) || 30, prioridad: (['baja', 'normal', 'alta'].includes(String(r.prioridad)) ? r.prioridad : 'normal') as Tarea['prioridad'],
    categoria: String(r.categoria || 'general') as Tarea['categoria'], repetir: (String(r.repetir || 'no')) as Tarea['repetir'], compartida: !!r.compartida,
    completada, completada_en: (r.completada_txt as string) || null, paciente_id: n(r.paciente_id),
    paciente: r.paciente_id ? `${String(r.pac_nombre ?? '')} ${String(r.pac_apellido ?? '')}`.trim() || null : null, cita_id: n(r.cita_id),
    asignado_a: n(r.asignado_a), asignado_nombre: (r.asignado_nombre as string) ?? null, creado_por: Number(r.creado_por), creador_nombre: (r.creador_nombre as string) ?? null,
    completada_por_nombre: (r.completador_nombre as string) ?? null,
    puede_editar: mia || superadmin(q), puede_completar: mia || superadmin(q) || eq || asignada || !!r.compartida, puede_mover: mia || superadmin(q) || eq || asignada,
    vencida: !completada && String(r.fecha_txt) < hoyRd(),
  };
}

export async function obtener(id: number, q?: Quien) {
  const r = await uno<Record<string, unknown>>(`${SQL_TAREA} WHERE t.id = :id AND t.deleted_at IS NULL`, { id });
  if (!r) throw err('La tarea ya no existe.', 404, 'no_encontrado');
  if (q && !equipo(q) && Number(r.creado_por) !== q.uid && Number(r.asignado_a) !== q.uid && !r.compartida) throw err('No se encontró la tarea (o no es tuya).', 404, 'no_encontrado');
  return r;
}
