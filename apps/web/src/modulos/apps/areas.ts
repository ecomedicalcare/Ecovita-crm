import { leerRecientes, norm } from '@/marco/encabezado/Buscador';
import { MODULOS_MENU, SECCIONES, moduloPorClave, puedeVer, type Acceso, type ModuloCrm } from '@/marco/catalogo';

/**
 * Datos de la vista aplicaciones (app-4, plan-vista-app.md): los módulos que el usuario puede abrir, agrupados por las
 * áreas del menú lateral (Operaciones, Clínica, Documentos médicos, Finanzas, Maestros, Gestión, Configuración),
 * en el mismo orden. Los submenús se abren en sus módulos. Fuera: los «próximamente», el Inicio y esta misma vista.
 */
export interface Area {
  t: string;
  mods: ModuloCrm[];
}

/** Lo que no está en el menú (perfil, ayuda, novedades, privacidad). */
export const OTROS = 'Cuenta y ayuda';
const FUERA = new Set(['dashboard', 'apps']);
const abrible = (m: ModuloCrm | undefined, a: Acceso, conInicio = false): m is ModuloCrm =>
  !!m && !m.soon && !!m.u && (!FUERA.has(m.k) || (conInicio && m.k === 'dashboard')) && puedeVer(m, a);

/** `conInicio`: en tablet y escritorio no hay barra de abajo, así que el Inicio también va en la rejilla (map-1, 30-dic-2026). */
export function areasApps(a: Acceso, conInicio = false): Area[] {
  const vistos = new Set<string>();
  const areas: Area[] = [];
  for (const s of SECCIONES) {
    const claves = s.items.flatMap((it) => (typeof it === 'string' ? [it] : it.items));
    const mods = claves.map((k) => moduloPorClave.get(k)).filter((m): m is ModuloCrm => abrible(m, a, conInicio) && !vistos.has(m.k));
    mods.forEach((m) => vistos.add(m.k));
    if (mods.length) areas.push({ t: s.t ?? 'Inicio', mods });
  }
  // Lo que esté en el catálogo y no en una sección del menú también se puede abrir
  const sueltos = MODULOS_MENU.filter((m) => abrible(m, a) && !vistos.has(m.k));
  if (sueltos.length) areas.push({ t: OTROS, mods: sueltos });
  return areas;
}

/**
 * La rejilla sin búsqueda (Carlos, 30-dic-2026: «necesita mejoras»): las áreas de Configuración (Mi empresa, Seguridad…)
 * se abren desde Configuración, y en el celular «Cuenta y ayuda» va en la tarjeta Cuenta. Al buscar siguen apareciendo
 * todas.
 */
export const resumir = (areas: Area[], movil: boolean): Area[] =>
  areas
    .filter((ar) => !movil || ar.t !== OTROS)
    .map((ar) => ({ ...ar, mods: ar.mods.filter((m) => !m.u?.startsWith('configuracion/')) }))
    .filter((ar) => ar.mods.length);

/** Filtra por nombre y palabras clave, sin tildes ni mayúsculas (igual que el buscador del encabezado). */
export function filtrar(areas: Area[], texto: string): Area[] {
  const palabras = norm(texto.trim()).split(/\s+/).filter(Boolean);
  if (!palabras.length) return areas;
  return areas
    .map((ar) => ({ ...ar, mods: ar.mods.filter((m) => palabras.every((p) => norm(`${m.l} ${m.kw} ${ar.t}`).includes(p))) }))
    .filter((ar) => ar.mods.length);
}

/** Los módulos de una lista de claves que el usuario puede abrir, en ese orden. */
export const porClaves = (claves: readonly string[], a: Acceso): ModuloCrm[] =>
  claves.map((k) => moduloPorClave.get(k)).filter((m): m is ModuloCrm => abrible(m, a));

export const recientes = (a: Acceso) => porClaves(leerRecientes(), a);
