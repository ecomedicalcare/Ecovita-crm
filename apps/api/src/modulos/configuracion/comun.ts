import { AREAS_CFG, CFG_SOLO_SUPER, SECCIONES_HUB, esSuperAdmin, tienePermiso, type AccessClaims, type PermisoPedido } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { recargarConfig } from '../acceso/config';
import { olvidarCache as olvidarClinica } from '../marco/clinica';
import { olvidarCache as olvidarMarca } from '../marco/marcaPropia';
import { olvidarCache as olvidarPie } from '../marco/pie';
import { olvidarCache as olvidarCentro } from '../pacientes/impresion/centro';

/**
 * Piezas comunes de Configuraciones (configuracion-actions.php del CRM): mismo permiso para entrar
 * («Configurar el sistema») y el permiso por sección de perm_cfg_puede — Gestión de usuarios › Permisos ›
 * «Configuraciones por sección». SMTP, Seguridad y Permisos solo el superadministrador.
 */
export interface Quien { uid: number; claims: AccessClaims }
const tiene = (q: Quien, p: string) => tienePermiso(q.claims.permisos, q.claims.rol, p as PermisoPedido);
export const esSuper = (q: Quien) => esSuperAdmin(q.claims.rol);

/** perm_cfg_puede($seccion) del CRM. */
export function cfgPuede(q: Quien, tab: string): boolean {
  if (esSuper(q)) return true;
  if ((CFG_SOLO_SUPER as readonly string[]).includes(tab)) return false;
  // Bitácora = «Ver logs» del CRM: la ve quien tenga «Ver el registro de actividad»
  if (tab === 'bitacora') return tiene(q, 'puede_ver_logs');
  // hon-4c2 (CON-004): Honorarios lee /api/honorarios/config, que pide ver los honorarios
  if (tab === 'nomina_honorarios') return tiene(q, 'puede_ver_honorarios');
  // cfg-nom (C5): las secciones de Nómina las ve quien ve Nómina; cambiar sigue pidiendo el permiso de cada pantalla
  if (tab.startsWith('nomina_') || tab.startsWith('ponche_')) return tiene(q, 'puede_ver_nomina');
  if (!tiene(q, 'puede_configurar_sistema')) return false;
  // Metas del panel (Dashboard dash-6): con «Configurar sistema», sin permiso propio
  if (tab === 'metas') return true;
  // Maestros › Contactos (cfg-maestros): el NCF y el crédito por defecto son fiscales, igual que Comprobantes
  if (tab === 'contactos') return tiene(q, 'puede_cfg_contabilidad');
  if (tab === 'contabilidad' && !tiene(q, 'puede_ver_contabilidad')) return false;
  // Finanzas › Perfil tributario e Impuestos (fin-1): mismo permiso que Contabilidad hasta que haya permisos fiscales propios
  if (tab === 'perfil_tributario' || tab === 'impuestos' || tab === 'comprobantes' || tab === 'facturacion_electronica' || tab === 'facturacion' || tab === 'sucursales' || tab === 'caja' || tab === 'compras' || tab === 'contabilidad') return tiene(q, 'puede_cfg_contabilidad');
  return tiene(q, `puede_cfg_${tab.replace(/[^a-z_]/g, '')}`);
}

/** Pestañas del CRM que esta persona puede configurar. */
export const permitidas = (q: Quien) =>
  [...new Set([...AREAS_CFG.flatMap((a) => a.secciones), ...SECCIONES_HUB].map((s) => s.tab))].filter((t) => cfgPuede(q, t));

export function exigirCfg(q: Quien, tab: string) {
  if (!cfgPuede(q, tab)) throw new HttpError(403, 'No tienes permiso para configurar esta sección. Contacta al superadministrador.', 'sin_permiso');
}

export const err = (msg: string, st = 400, codigo = 'validacion') => new HttpError(st, msg, codigo);
export const s = (v: unknown) => (v == null ? '' : String(v));
/** s del CRM: sin etiquetas ni espacios de más, hasta max caracteres. */
export const limpio = (v: unknown, max = 255) => s(v).replace(/<[^>]*>/g, '').replace(/\r\n/g, '\n').trim().slice(0, max);

/** Después de guardar: todo lo que guarda datos de la clínica en memoria vuelve a leerla. */
export function olvidarTodo() {
  recargarConfig(); olvidarClinica(); olvidarMarca(); olvidarPie(); olvidarCentro();
}
