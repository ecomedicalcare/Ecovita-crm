import { MODULOS_CRM, SECCIONES_MENU, esSuperAdmin, tieneAlgunPermiso, tienePermiso, type PermisoPedido } from '@ecovita/shared';
import { MODULOS } from '@/modulos/registro';

/**
 * Catálogo del menú = includes/crm-shell.php del CRM (crmModulos, crmSidebarSecciones, crmPuedeVer, crmEsActivo, crmUrl).
 * Las rutas de Ecovita usan el mismo «slug» que el CRM (/pacientes, /agenda…); el Dashboard es «/».
 * Un módulo que todavía no se migró abre /<slug> y muestra la página «Pendiente de migrar» con el enlace al CRM.
 */
export type ModuloCrm = (typeof MODULOS_CRM)[number] & {
  ls?: string;
  act?: readonly string[];
  soon?: boolean;
  fase?: string;
};
export interface SubmenuCrm {
  sub: string;
  l: string;
  i: string;
  p: string | readonly string[];
  items: readonly string[];
}
export interface SeccionCrm {
  t: string | null;
  ocultar?: boolean;
  items: readonly (string | SubmenuCrm)[];
}

export const MODULOS_MENU = MODULOS_CRM as readonly ModuloCrm[];
export const SECCIONES = SECCIONES_MENU as readonly SeccionCrm[];
export const moduloPorClave: ReadonlyMap<string, ModuloCrm> = new Map(MODULOS_MENU.map((m) => [m.k as string, m]));

/** Ruta de Ecovita para un módulo del CRM (crmUrl). */
export function rutaDe(m: { k: string; u?: string | null }): string {
  const migrado = MODULOS.find((x) => x.clave === m.k);
  if (migrado) return migrado.ruta;
  return m.k === 'dashboard' ? '/' : `/${m.u ?? ''}`;
}

/** Ruta de un módulo por su clave del catálogo. */
export const rutaDeClave = (k: string) => rutaDe(moduloPorClave.get(k) ?? { k, u: k });

/** Primer tramo de la ruta actual = $pagina_actual del CRM ('' en el inicio). */
export const paginaDe = (pathname: string) => pathname.replace(/^\/+/, '').split(/[/?#]/)[0] ?? '';

/** ¿Este módulo es la página actual? = crmEsActivo(), aceptando el slug y la clave. */
export function esActivo(m: ModuloCrm, pathname: string): boolean {
  const pagina = paginaDe(pathname);
  if (pagina === '') return m.k === 'dashboard';
  if (/^\/perfil\/\d+/.test(pathname)) return m.k === 'usuarios'; // perfil de otra persona = Usuarios
  return pagina === m.k || pagina === m.u || (m.act ?? []).includes(pagina) || rutaDe(m) === `/${pagina}`;
}

/** Módulo del catálogo que corresponde a la ruta (crmModuloActual). */
export const moduloDeRuta = (pathname: string) => MODULOS_MENU.find((m) => esActivo(m, pathname)) ?? null;

export interface Acceso {
  permisos: readonly string[];
  rol: string | null | undefined;
}

/** ¿Puede verlo? = crmPuedeVer(): «próximamente» y sin permiso → sí; superadmin → sí; lista → alguno. */
export function puedeVer(m: Pick<ModuloCrm, 'p' | 'soon'>, a: Acceso): boolean {
  if (m.soon || m.p === null) return true;
  if (esSuperAdmin(a.rol)) return true;
  if (Array.isArray(m.p)) return tieneAlgunPermiso(a.permisos, a.rol, m.p as PermisoPedido[]);
  return tienePermiso(a.permisos, a.rol, m.p as PermisoPedido);
}

/** ¿Tiene alguno de los permisos del submenú? ($puedeAlguno de sidebar.php) */
export function puedeAlguno(p: string | readonly string[], a: Acceso): boolean {
  if (esSuperAdmin(a.rol)) return true;
  const lista = (Array.isArray(p) ? p : [p]) as PermisoPedido[];
  return tieneAlgunPermiso(a.permisos, a.rol, lista);
}

/** data-grupo del separador: el título en minúsculas, sin tildes, con guiones (como el $slug de sidebar.php). */
export const slugGrupo = (t: string) =>
  t
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Etiquetas del rol en el mini-perfil ($rol_labels). */
export const ETIQUETA_ROL: Record<string, string> = {
  superadmin: 'Super Admin', admin: 'Administrador', editor: 'Personal', visor: 'Solo lectura',
  medico: 'Médico', enfermera: 'Enfermera', recepcion: 'Recepción', usuario: 'Usuario',
};
export const etiquetaRol = (rol: string) => ETIQUETA_ROL[rol] ?? rol.charAt(0).toUpperCase() + rol.slice(1);

/** Atajos G + letra (solo los módulos que el usuario puede abrir). Las letras viven aquí y en Ayuda. */
export const LETRAS_ATAJOS: Record<string, string> = {
  dashboard: 'D', agenda: 'A', tareas: 'T', pacientes: 'P', medicos: 'M', historia_clinica: 'H', certificados: 'C',
  indicaciones: 'I', evaluacion_medica: 'E', notas_evolucion: 'N', pacs: 'X', facturacion: 'F', reportes: 'R',
  configuracion: 'S', usuarios: 'U', ayuda: 'Y',
};
export interface Atajo {
  k: string;
  l: string;
  ruta: string;
}
export function atajosDe(a: Acceso): Atajo[] {
  return Object.entries(LETRAS_ATAJOS).flatMap(([clave, letra]) => {
    const m = moduloPorClave.get(clave);
    return m && m.u && !m.soon && puedeVer(m, a) ? [{ k: letra, l: m.l, ruta: rutaDe(m) }] : [];
  });
}
