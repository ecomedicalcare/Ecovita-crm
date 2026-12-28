import type { ComponentType } from 'react';
import type { PermisoPedido } from '@ecovita/shared';
import { MODULOS } from './registro';

/** Herramientas internas o de un solo uso: no se precargan nunca (se bajan al abrirlas). */
const FUERA = new Set(['kit', 'basedatos', 'migracion', 'kiosco-ponche', 'ponchar']);

/**
 * REN-305: pantallas que vale la pena bajar en segundo plano. Solo la página principal de cada módulo que el usuario
 * puede abrir (sin fichas, altas, edición ni herramientas), así nadie baja pantallas que no va a usar.
 */
export function paginasPrecargables(puede: (p: PermisoPedido) => boolean, rol?: string): ComponentType[] {
  const vistas = new Set<ComponentType>();
  for (const m of MODULOS) {
    if (FUERA.has(m.clave) || /[:]|\/(nuev[oa]|editar|masivos|atender)(\/|$)/.test(m.ruta)) continue;
    if (m.soloSuperadmin && rol !== 'superadmin') continue;
    const p = m.permiso;
    if (p && !(typeof p === 'string' ? puede(p) : p.some((x) => puede(x)))) continue;
    vistas.add(m.Pagina);
  }
  return [...vistas];
}
