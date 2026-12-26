/**
 * Permisos: mismo catálogo y mismas reglas que el CRM PHP (includes/permisos_catalogo.php + permisos.php › tienePermiso).
 * El catálogo se genera con tools/extraer-permisos.mjs ejecutando el código del CRM (126 permisos).
 */
import { ALIAS_PERMISOS, HERENCIA_PERMISOS, PERMISOS } from './permisos.generado.js';

export { ALIAS_PERMISOS, CATALOGO_PERMISOS, GRUPOS_PERMISOS, HERENCIA_PERMISOS, PERMISOS } from './permisos.generado.js';

export type Permiso = (typeof PERMISOS)[number];

/** Nombres que se pueden pedir: los del catálogo, los alias viejos y «Gestión de usuarios» (solo superadmin). */
export type PermisoPedido = Permiso | 'puede_ver_configuracion' | 'puede_crear_reportes' | 'puede_editar_reportes' | 'puede_gestionar_usuarios' | 'puede_supervisar_caja' | 'puede_agendar_sobrecupo' | 'puede_corregir_cobros'
  | 'puede_dashboard_ver_como' | 'puede_personalizar_dashboard';

/**
 * Permisos propios de Ecognia que todavía no están en el catálogo del CRM PHP: mientras no exista su columna, valen lo que
 * vale el permiso del que heredan. ag-2 (Carlos, 27-nov): «Supervisar caja» (aprobar diferencias, cerrar el turno de otro,
 * reabrir) hereda de «Anular facturas». ag-1a (Carlos, 27-nov): «Agendar sobrecupo» (agendar en un horario ocupado, fuera de
 * horario o en un feriado) hereda de «Modificar la hora». ag-5 R3 (Carlos, 28-nov): «Corregir cobros» (cambiar método, monto o
 * cuenta de un cobro ya hecho) hereda de «Anular facturas»; el rol admin lo conserva como hasta ahora.
 */
export const PERMISOS_ECOGNIA: Record<string, string> = { puede_supervisar_caja: 'puede_anular_facturas', puede_agendar_sobrecupo: 'puede_modificar_hora', puede_corregir_cobros: 'puede_anular_facturas',
  // dash-2 (plan del Dashboard §3, aprobado 28-nov): «Ver como» otro perfil y «Personalizar su panel».
  puede_dashboard_ver_como: 'puede_configurar_sistema', puede_personalizar_dashboard: 'puede_ver_dashboard' };

/** Roles con acceso total, igual que esSuperAdmin en el CRM. */
export const ROLES_TOTALES = ['superadmin'] as const;
export const esSuperAdmin = (rol: string | null | undefined) => rol === 'superadmin';

/**
 * Permisos efectivos de un usuario a partir de su fila de la tabla `permisos` (como cargarPermisos + tienePermiso):
 * superadmin → todos; si la columna de un permiso nuevo aún no existe, vale lo que vale el permiso del que hereda.
 */
export function resolverPermisos(fila: Record<string, unknown> | null | undefined, rol: string): Permiso[] {
  if (esSuperAdmin(rol)) return [...PERMISOS];
  if (!fila) return [];
  return PERMISOS.filter((p) => {
    if (p in fila) return Number(fila[p]) === 1;
    const padre = HERENCIA_PERMISOS[p];
    return padre !== undefined && padre in fila && Number(fila[padre]) === 1;
  });
}

/**
 * ¿Tiene el permiso? = tienePermiso del CRM: superadmin siempre; «Gestión de usuarios» solo superadmin
 * (aunque la columna esté en 1); los nombres viejos se traducen con los alias.
 */
export function tienePermiso(permisos: readonly string[], rol: string | null | undefined, pedido: PermisoPedido): boolean {
  if (esSuperAdmin(rol)) return true;
  if (pedido === 'puede_gestionar_usuarios') return false;
  const real = ALIAS_PERMISOS[pedido] ?? pedido;
  if (permisos.includes(real)) return true;
  const padre = PERMISOS_ECOGNIA[real];
  return !!padre && permisos.includes(padre);
}

/** ¿Tiene alguno? = tieneAlgunPermiso del CRM. */
export const tieneAlgunPermiso = (permisos: readonly string[], rol: string | null | undefined, pedidos: readonly PermisoPedido[]) =>
  pedidos.some((p) => tienePermiso(permisos, rol, p));

/**
 * Los totales de dinero del centro (facturado, cobrado, por cobrar…) son de quien tiene uno de estos (Carlos, 25-dic-2026:
 * «algunos usuarios no deben saber»). «Ver facturas» deja trabajar con cada factura, no ver cuánto suma todo.
 */
export const PERMISOS_TOTALES: PermisoPedido[] = ['puede_ver_finanzas', 'puede_ver_contabilidad', 'puede_ver_reportes'];
export const veTotales = (permisos: readonly string[], rol: string | null | undefined) => tieneAlgunPermiso(permisos, rol, PERMISOS_TOTALES);
