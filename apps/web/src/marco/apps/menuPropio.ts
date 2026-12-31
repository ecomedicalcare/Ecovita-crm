import { VISTAS_VENTAS } from '@ecovita/shared';

/**
 * Menú propio de cada módulo en la vista aplicaciones (map-4, docs/plan-modo-aplicaciones.md §3; Carlos aprobó la maqueta
 * el 31-dic-2026), como el menú de cada app de Odoo: las secciones del módulo, Informes y Configuración arriba, y su
 * acción principal a la derecha. Los módulos vecinos pasan al nombre del módulo («Facturación ▾»). Un módulo sin menú
 * propio sigue con la barra de módulos vecinos. Puro (sin React) para poder probarlo: el permiso llega como función.
 * Piloto: Facturación; los demás se suman aquí, uno por ronda.
 */
export interface EnlaceMenu { l: string; i: string; href: string; p?: string | readonly string[] }
export type EntradaMenu = EnlaceMenu | { l: string; i: string; items: EnlaceMenu[] };
export interface MenuPropio { entradas: EntradaMenu[]; accion?: EnlaceMenu }

const CONTACTOS = ['puede_ver_facturas', 'puede_ver_inventario', 'puede_ver_contabilidad'] as const;

export const MENUS_PROPIOS: Readonly<Record<string, MenuPropio>> = {
  facturacion: {
    entradas: [
      { l: 'Documentos', i: 'files', items: VISTAS_VENTAS.map(([v, l, i]) => ({ l, i, href: v === 'facturas' ? '/ventas' : `/ventas?vista=${v}` })) },
      { l: 'Caja', i: 'banknote', href: '/ventas/caja' },
      { l: 'Equipos', i: 'cloud-off', href: '/ventas/equipos' },
      { l: 'Clientes', i: 'user-check', href: '/contactos?vista=clientes', p: CONTACTOS },
      { l: 'Informes', i: 'chart-column', href: '/reportes?tab=comercial', p: 'puede_ver_reportes' },
      { l: 'Configuración', i: 'settings', href: '/configuracion/facturacion', p: 'puede_ver_configuracion' },
    ],
    accion: { l: 'Nueva factura', i: 'plus', href: '/ventas/nueva', p: 'puede_crear_facturas' },
  },
};

type Puede = (p: string | readonly string[]) => boolean;
const deja = (puede: Puede) => (e: EnlaceMenu) => !e.p || puede(e.p);

/** El menú del módulo con solo lo que el usuario puede abrir (un grupo vacío desaparece; con uno solo, queda el enlace). */
export function menuDe(clave: string, puede: Puede): MenuPropio | null {
  const m = MENUS_PROPIOS[clave];
  if (!m) return null;
  const entradas: EntradaMenu[] = [];
  for (const e of m.entradas) {
    if (!('items' in e)) { if (deja(puede)(e)) entradas.push(e); continue; }
    const items = e.items.filter(deja(puede));
    if (items.length === 1) entradas.push(items[0]!);
    else if (items.length) entradas.push({ ...e, items });
  }
  return { entradas, accion: m.accion && deja(puede)(m.accion) ? m.accion : undefined };
}

/** ¿El enlace es la página abierta? La ruta igual y los parámetros del enlace presentes (sin parámetros: ninguno de vista). */
export function esActual(href: string, pathname: string, search: string): boolean {
  const [ruta, q = ''] = href.split('?');
  if (ruta !== pathname.replace(/(.)\/+$/, '$1')) return false;
  const actual = new URLSearchParams(search), pide = new URLSearchParams(q);
  if (!q) return !actual.get('vista') && !actual.get('tab');
  return [...pide].every(([k, v]) => actual.get(k) === v);
}
