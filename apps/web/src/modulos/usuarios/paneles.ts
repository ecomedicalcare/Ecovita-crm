import type { PerfilDash, PermisoPedido, TarjetaDef } from '@ecovita/shared';
import { AREAS } from './permisos/catalogo';

/** Ayudas de las tarjetas otorgadas (con-6), comunes a «Panel principal» y «Paneles por perfil». */
export interface PanelElegido { falta: (t: TarjetaDef) => PermisoPedido | null }

/** El nombre del permiso tal como sale en «Permisos». */
const NOMBRE = new Map(AREAS.flatMap((a) => a.mods).flatMap((m) => m.p).map((x) => [x.k, x.l]));
export const nombrePermiso = (p: string) => NOMBRE.get(p) ?? p;

/** A quién le toca cada perfil si no le fijan otro en «Panel principal». */
export const QUIEN_LO_USA: Record<PerfilDash, string> = {
  general: 'Lo ven los administradores y todos los usuarios que no tienen otra vista. El superadministrador siempre ve todas las tarjetas.',
  medico: 'Lo ven los usuarios unidos a la ficha de un médico. Cada tarjeta trae solo lo suyo.',
  contabilidad: 'Lo ve quien tenga la vista «Finanzas» en su «Panel principal».',
  recepcion: 'Lo ve quien tenga la vista «Recepción» en su «Panel principal».',
  enfermeria: 'Lo ve quien tenga la vista «Enfermería» en su «Panel principal».',
};
