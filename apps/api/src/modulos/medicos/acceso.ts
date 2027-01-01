import type { AccessClaims, PermisosMedicos } from '@ecovita/shared';
import { esSuperAdmin, tienePermiso, type PermisoPedido } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { hayColumna, hayTabla, uno } from '../pacientes/filtros';

/**
 * Quién puede qué en Médicos:
 * · ver todos: superadmin o puede_ver_medicos · ver uno: además, el propio médico (su consultorio)
 * · editar: superadmin, puede_editar_medicos o el propio médico · activar/desactivar: superadmin o puede_editar_medicos
 * · crear médicos para otros y vincular usuarios: solo el superadmin · crear SU propio perfil: cualquiera (md_autoperfil), y queda
 *   inactivo hasta que lo active otra persona (N2-06)
 * · papelera: superadmin o puede_eliminar_medicos · especialidades: superadmin o Configuración › Médicos y especialidades
 */
export interface Quien { uid: number; claims: AccessClaims }
const p = (q: Quien, x: PermisoPedido) => tienePermiso(q.claims.permisos, q.claims.rol, x);

export function permisos(q: Quien): PermisosMedicos {
  const admin = esSuperAdmin(q.claims.rol);
  return {
    admin,
    todos: admin || p(q, 'puede_ver_medicos'),
    crearOtros: admin,
    eliminar: admin || p(q, 'puede_eliminar_medicos'),
    editarRol: admin || p(q, 'puede_editar_medicos'),
    hc: p(q, 'puede_ver_historia_clinica'),
    agenda: p(q, 'puede_ver_citas'),
    especialidades: admin || p(q, 'puede_cfg_especialidades'),
  };
}

/** Médico vinculado a mi usuario (aunque esté inactivo) = md_mio. */
export async function mio(uid: number): Promise<{ id: number; nombre: string; apellido: string; sexo: string; activo: number } | null> {
  if (!uid || !(await hayColumna('clinico.medicos', 'usuario_id'))) return null;
  return (await uno<{ id: number; nombre: string; apellido: string; sexo: string; activo: number }>(
    'SELECT id, nombre, apellido, sexo, activo::int AS activo FROM clinico.medicos WHERE usuario_id = :uid AND deleted_at IS NULL ORDER BY activo DESC, id LIMIT 1', { uid },
  )) ?? null;
}

export async function esMio(q: Quien, id: number) {
  return (await mio(q.uid))?.id === id;
}
export async function puedeVer(q: Quien, id: number) {
  return permisos(q).todos || (await esMio(q, id));
}
export async function puedeEditar(q: Quien, id: number) {
  return permisos(q).editarRol || (await esMio(q, id));
}
export async function exigirVer(q: Quien, id: number) {
  if (!id || !(await puedeVer(q, id))) throw new HttpError(403, 'No tienes permiso para ver este médico.', 'sin_permiso');
}
export async function exigirEditar(q: Quien, id: number) {
  if (!id || !(await puedeEditar(q, id))) throw new HttpError(403, 'Solo puedes editar tu propio perfil de médico.', 'sin_permiso');
}
export function exigir(ok: boolean, msg = 'No tienes permiso para esta acción.') {
  if (!ok) throw new HttpError(403, msg, 'sin_permiso');
}

/** ¿Un usuario puede crear su propio perfil? (Configuración › Médicos y especialidades › md_autoperfil; por defecto sí). */
export async function autoperfil(q: Quien): Promise<boolean> {
  if (esSuperAdmin(q.claims.rol)) return true;
  const r = await uno<{ v: string | null }>("SELECT valor AS v FROM sistema.configuracion WHERE clave = 'md_autoperfil' LIMIT 1");
  return !r || !['0', 'false', ''].includes(String(r.v ?? '1').trim());
}

/** Columna del médico en certificados / evaluaciones / notas (cambió entre versiones del CRM). */
export async function colMedico(tabla: string, opciones: string[]): Promise<string | null> {
  if (!(await hayTabla(tabla))) return null;
  for (const c of opciones) if (await hayColumna(tabla, c)) return c;
  return null;
}
