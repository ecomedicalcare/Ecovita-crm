import { MODULOS_MENU_ECOGNIA, SECCIONES_MENU_ECOGNIA, esSuperAdmin, tieneAlgunPermiso, tienePermiso, type ModuloMenu, type PermisoPedido, type SeccionMenu, type SubmenuMenu } from '@ecovita/shared';
import { MODULOS } from '@/modulos/registro';

/**
 * Catálogo del menú = includes/crm-shell.php del CRM (crmModulos, crmSidebarSecciones, crmPuedeVer, crmEsActivo, crmUrl),
 * reorganizado por Ecognia (packages/shared/src/menu-ecognia.ts: grupo «Documentos médicos», Recetas, Órdenes…).
 * Las rutas usan el «slug» del CRM (/pacientes, /agenda…) salvo las nuevas en español; el Dashboard es «/».
 * Un módulo que todavía no se migró abre /<slug> y muestra la página «Pendiente de migrar» con el enlace al CRM.
 */
export type ModuloCrm = ModuloMenu;
export type SubmenuCrm = SubmenuMenu;
export type SeccionCrm = SeccionMenu;

/** Módulos que salen en el menú y en el buscador (sin los ocultos, que solo existen para redirigir rutas viejas). */
export const MODULOS_MENU = MODULOS_MENU_ECOGNIA.filter((m) => !m.oculto);
export const SECCIONES = SECCIONES_MENU_ECOGNIA;
export const moduloPorClave: ReadonlyMap<string, ModuloCrm> = new Map(MODULOS_MENU.map((m) => [m.k, m]));

/** Pantalla del CRM PHP que abre la página puente de un módulo todavía no migrado. */
export function pantallaCrm(m: ModuloCrm, buscar: string): string | null {
  const v = m.crmSegun ? new URLSearchParams(buscar).get(m.crmSegun.param) : null;
  return (v && m.crmSegun?.valores[v]) || m.crm || m.u;
}

/** Ruta de Ecovita para un módulo del CRM (crmUrl): la principal (la más corta) si el módulo tiene varias (lista, /nueva, /:id). */
export function rutaDe(m: { k: string; u?: string | null }): string {
  const migrado = MODULOS.filter((x) => x.clave === m.k).sort((a, b) => a.ruta.split('/').length - b.ruta.split('/').length)[0];
  if (migrado) return migrado.ruta;
  return m.k === 'dashboard' ? '/' : `/${m.u ?? ''}`;
}

/** Ruta de un módulo por su clave del catálogo. */
export const rutaDeClave = (k: string) => rutaDe(moduloPorClave.get(k) ?? { k, u: k });

/** Primer tramo de la ruta actual = $pagina_actual del CRM ('' en el inicio). */
export const paginaDe = (pathname: string) => pathname.replace(/^\/+/, '').split(/[/?#]/)[0] ?? '';

/** ¿Este módulo es la página actual? = crmEsActivo, aceptando el slug y la clave. */
export function esActivo(m: ModuloCrm, pathname: string): boolean {
  const pagina = paginaDe(pathname);
  if (pagina === '') return m.k === 'dashboard';
  // Áreas de Configuración (/configuracion/<area>): activa la del área; el centro, solo en /configuracion
  if (m.u?.includes('/')) return pathname === `/${m.u}` || pathname.startsWith(`/${m.u}/`);
  if (m.k === 'configuracion' && /^\/configuracion\/./.test(pathname)) return false;
  if (/^\/perfil\/\d+/.test(pathname)) return m.k === 'usuarios'; // perfil de otra persona = Usuarios
  return pagina === m.k || pagina === m.u || (m.act ?? []).includes(pagina) || rutaDe(m) === `/${pagina}`;
}

/** Páginas que no están en el menú: título del encabezado y de la pestaña (si no, se vería «Dashboard»). */
const FUERA_DEL_MENU: Record<string, string> = { migracion: 'Copia final de pacientes', basedatos: 'Base de datos', kit: 'Kit de diseño' };
export const tituloDeRuta = (pathname: string, modulo: ModuloCrm | null) => modulo?.l ?? FUERA_DEL_MENU[paginaDe(pathname)] ?? 'Dashboard';

/** Módulo del catálogo que corresponde a la ruta (crmModuloActual). */
export const moduloDeRuta = (pathname: string) => MODULOS_MENU.find((m) => esActivo(m, pathname)) ?? null;

export interface Acceso {
  permisos: readonly string[];
  rol: string | null | undefined;
}

/** ¿Puede verlo? = crmPuedeVer: «próximamente» y sin permiso → sí; superadmin → sí; lista → alguno. */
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
  recetas: 'I', ordenes: 'O', vademecum: 'V', evaluacion_medica: 'E', notas_evolucion: 'N', pacs: 'X', facturacion: 'F', reportes: 'R',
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
