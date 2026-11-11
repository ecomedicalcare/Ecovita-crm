import { CATALOGO_PERMISOS, GRUPOS_PERMISOS, type PermisosResumen } from '@ecovita/shared';
import { permisosDe } from './permisos';

/** Resumen de los permisos de una persona por sección del catálogo (superadmin = todos, como tienePermiso()). */
export async function resumenPermisos(uid: number, rol: string): Promise<PermisosResumen> {
  const v = await permisosDe(uid);
  const grupoDe: Record<string, string> = {};
  for (const [g, [nombre, , , , secciones]] of Object.entries(GRUPOS_PERMISOS)) for (const s of secciones) grupoDe[s] = nombre ?? g;
  const secciones = Object.entries(CATALOGO_PERMISOS).map(([clave, [nombre, , color, ps]]) => {
    const claves = Object.keys(ps);
    return {
      clave,
      nombre,
      color,
      grupo: grupoDe[clave] ?? 'Otros',
      activos: claves.filter((k) => rol === 'superadmin' || v[k]).map((k) => (ps as Record<string, readonly [string, ...unknown[]]>)[k]![0]),
      total: claves.length,
    };
  });
  return {
    rol,
    total: secciones.reduce((t, s) => t + s.total, 0),
    activos: secciones.reduce((t, s) => t + s.activos.length, 0),
    secciones,
  };
}
