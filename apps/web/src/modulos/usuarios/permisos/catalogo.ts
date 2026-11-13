import { CATALOGO_PERMISOS, GRUPOS_PERMISOS } from '@ecovita/shared';

/**
 * Catálogo del editor de permisos = perm_catalogo_js() + perm_grupos() del CRM, armado una vez: áreas (Operación,
 * Clínica…) con sus módulos y cada permiso con su etiqueta, descripción y de qué permiso depende.
 */
export interface Permiso {
  k: string;
  l: string;
  d: string | null;
  /** Permiso que exige («editar» exige «ver»). */
  r: string | null;
}
export interface ModuloPerm {
  m: string;
  l: string;
  ico: string;
  c: string;
  p: Permiso[];
}
export interface Area {
  g: string;
  l: string;
  ico: string;
  c: string;
  d: string;
  mods: ModuloPerm[];
  n: number;
}
export type Valores = Record<string, number>;

const MODULOS: ModuloPerm[] = Object.entries(CATALOGO_PERMISOS).map(([m, [l, ico, c, ps]]) => ({
  m, l, ico, c,
  p: Object.entries(ps as Record<string, readonly [string, string | null, string | null]>).map(([k, [pl, d, r]]) => ({ k, l: pl, d, r })),
}));
const areaDe: Record<string, string> = {};
for (const [g, [, , , , mods]] of Object.entries(GRUPOS_PERMISOS)) for (const m of mods) areaDe[m] = g;

export const AREAS: Area[] = Object.entries(GRUPOS_PERMISOS)
  .map(([g, [l, ico, c, d]]) => {
    // Un módulo nuevo sin área cae en «Administración», como en el CRM
    const mods = MODULOS.filter((m) => (areaDe[m.m] ?? 'admin') === g);
    return { g, l, ico, c, d, mods, n: mods.reduce((t, m) => t + m.p.length, 0) };
  })
  .filter((a) => a.mods.length);
export const TOTAL = MODULOS.reduce((t, m) => t + m.p.length, 0);
export const ETIQUETA: Record<string, string> = Object.fromEntries(MODULOS.flatMap((m) => m.p.map((p) => [p.k, p.l])));
const REQ: Record<string, string> = {};
const HIJOS: Record<string, string[]> = {};
for (const m of MODULOS) for (const p of m.p) if (p.r) (REQ[p.k] = p.r), (HIJOS[p.r] ??= []).push(p.k);

/** Encender exige lo que necesita; apagar arrastra a lo que depende (como el editor del CRM). */
export function poner(v: Valores, k: string, si: boolean): Valores {
  const x = { ...v };
  const rec = (c: string, s: boolean) => {
    x[c] = s ? 1 : 0;
    if (s && REQ[c] && !x[REQ[c]!]) rec(REQ[c]!, true);
    if (!s) for (const h of HIJOS[c] ?? []) if (x[h]) rec(h, false);
  };
  rec(k, si);
  return x;
}
export const ponerVarios = (v: Valores, ks: string[], si: boolean) => ks.reduce((a, k) => poner(a, k, si), v);
export const clavesDe = (mods: ModuloPerm[]) => mods.flatMap((m) => m.p.map((p) => p.k));
export const encendidos = (v: Valores, ks: string[]) => ks.filter((k) => v[k]).length;
export const diferencias = (a: Valores, b: Valores) => Object.keys({ ...a, ...b }).filter((k) => !!a[k] !== !!b[k]).length;
