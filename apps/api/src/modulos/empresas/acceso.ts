import type { AccessClaims, PermEmp } from '@ecovita/shared';
import { esSuperAdmin, tienePermiso, type PermisoPedido } from '@ecovita/shared';
import { HttpError } from '@/lib/http';

/**
 * Quién puede qué en Empresas (empresas.php · empresas-actions.php): ver con puede_ver_empresas; crear, editar,
 * activar/desactivar y eliminar piden en el CRM permisos que no están en su catálogo (puede_crear_empresas…), así que
 * solo el superadmin los tiene: igual aquí. Reporte de salud: puede_ver_reporte_salud.
 */
export interface Quien { uid: number; claims: AccessClaims }
const p = (q: Quien, x: PermisoPedido) => tienePermiso(q.claims.permisos, q.claims.rol, x);

export function permisosEmp(q: Quien): PermEmp {
  const admin = esSuperAdmin(q.claims.rol);
  return {
    crear: admin, editar: admin, eliminar: admin,
    reporte: p(q, 'puede_ver_reporte_salud'),
    correo: p(q, 'puede_ver_empresas') && p(q, 'puede_ver_evaluaciones'),
    evaluaciones: p(q, 'puede_ver_evaluaciones'),
    pacientes: p(q, 'puede_ver_pacientes'),
    plantillas: p(q, 'puede_cfg_notificaciones'), reporteEmitir: p(q, 'puede_ver_reporte_salud') && p(q, 'puede_descargar_reporte_salud'),
  };
}
export function exigir(ok: boolean, msg: string) {
  if (!ok) throw new HttpError(403, msg, 'sin_permiso');
}
