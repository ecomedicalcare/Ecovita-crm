import type { ItemMenu } from '@/kit';
import { esActivo, rutaDe } from '../catalogo';
import type { AreaBarra } from './areaDe';
import { esActual, type EntradaMenu } from './menuPropio';
import { nombreCorto } from './nombres';

/** Opciones del menú ⋯ del kit para el menú propio y los vecinos (map-4): en el celular y en el «Nombre ▾» de la barra. */
export const itemsVecinos = (area: AreaBarra | null, pathname: string): ItemMenu[] =>
  (area?.entradas ?? []).flatMap((e) => (e.tipo === 'modulo' ? [e.m] : e.mods)).map((m) => ({ txt: nombreCorto(m.k, m.l), ico: m.i, href: rutaDe(m), actual: esActivo(m, pathname) }));

export const itemsEntradas = (entradas: EntradaMenu[], pathname: string, search: string): ItemMenu[] =>
  entradas.flatMap((e) => ('items' in e ? e.items : [e])).map((x) => ({ txt: x.l, ico: x.i, href: x.href, actual: esActual(x.href, pathname, search) }));
