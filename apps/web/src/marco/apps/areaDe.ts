import type { ModuloMenu, SeccionMenu, SubmenuMenu } from '@ecovita/shared';

/**
 * Lo que muestra la barra del módulo en la vista aplicaciones (map-3, docs/plan-modo-aplicaciones.md §3): el área del menú
 * a la que pertenece el módulo abierto y sus módulos hermanos, en el orden del menú lateral. Sale del mismo catálogo que
 * el menú (una sola fuente: los dos modos nunca se separan). Un submenú del menú pasa a ser un desplegable.
 * Pura (sin el registro de pantallas) para poder probarla: los permisos llegan como funciones.
 */
export type EntradaBarra =
  | { tipo: 'modulo'; m: ModuloMenu }
  | { tipo: 'grupo'; clave: string; l: string; i: string; mods: ModuloMenu[] };

export interface AreaBarra { t: string; entradas: EntradaBarra[] }

interface Fuente {
  secciones: readonly SeccionMenu[];
  porClave: ReadonlyMap<string, ModuloMenu>;
  ver: (m: ModuloMenu) => boolean;
  verSub: (s: SubmenuMenu) => boolean;
}

export function areaDe(clave: string, { secciones, porClave, ver, verSub }: Fuente): AreaBarra | null {
  const abrible = (m: ModuloMenu | undefined): m is ModuloMenu => !!m && !m.soon && !!m.u && m.k !== 'apps' && ver(m);
  for (const s of secciones) {
    const dentro = s.items.some((it) => (typeof it === 'string' ? it === clave : it.items.includes(clave)));
    if (!dentro) continue;
    const entradas: EntradaBarra[] = [];
    for (const it of s.items) {
      if (typeof it === 'string') {
        const m = porClave.get(it);
        if (abrible(m)) entradas.push({ tipo: 'modulo', m });
        continue;
      }
      if (!verSub(it)) continue;
      const mods = it.items.map((k) => porClave.get(k)).filter(abrible);
      if (mods.length === 1) entradas.push({ tipo: 'modulo', m: mods[0]! });
      else if (mods.length) entradas.push({ tipo: 'grupo', clave: it.sub, l: it.l, i: it.i, mods });
    }
    return entradas.length > 1 ? { t: s.t ?? 'Inicio', entradas } : null;
  }
  return null;
}
