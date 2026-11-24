/**
 * «Personalizar apariencia» (Carlos, 24-nov-2026, como su ejemplo): el color de cada parámetro de la barra lateral, la
 * barra superior y el panel, tamaños, animación del menú e imágenes de fondo. Cada color vacío = el de la paleta.
 */
export const COLORES_PZ = {
  sbBg: 'Color de la barra lateral', sbTx: 'Color de texto de la barra lateral', sbItem: 'Fondo del elemento de menú', sbHover: 'Fondo del elemento de menú al pasar el ratón',
  sbActivo: 'Fondo del elemento de menú activo', sbSubTx: 'Color de texto del submenú', sbSubBg: 'Fondo del submenú', sbSubHover: 'Fondo del submenú al pasar el ratón',
  hdBg: 'Color de la barra superior', hdTx: 'Color de texto de la barra superior', hdBtn: 'Fondo de los botones', hdBorde: 'Borde de la barra superior',
  bg: 'Color de fondo del panel', bg2: 'Color de fondo de otras páginas',
  // Componentes (Carlos, 24-nov-2026): solo los botones principales y los íconos de cada módulo; el texto y los contenedores no cambian
  acc: 'Botones principales e íconos de módulo', acc2: 'Segundo color del degradado',
} as const;
export type ClaveColorPz = keyof typeof COLORES_PZ;
export const GRUPOS_PZ: { k: 'sb' | 'hd' | 'cp' | 'bg'; t: string; claves: ClaveColorPz[] }[] = [
  { k: 'sb', t: 'Barra lateral', claves: ['sbBg', 'sbTx', 'sbItem', 'sbHover', 'sbActivo', 'sbSubTx', 'sbSubBg', 'sbSubHover'] },
  { k: 'hd', t: 'Barra superior', claves: ['hdBg', 'hdTx', 'hdBtn', 'hdBorde'] },
  { k: 'cp', t: 'Componentes', claves: ['acc', 'acc2'] },
  { k: 'bg', t: 'Panel', claves: ['bg', 'bg2'] },
];
export const TAM_PZ = {
  sbTexto: [['13', 'Pequeño (13px)'], ['14', 'Mediano (14px)'], ['15', 'Grande (15px)'], ['16', 'Muy grande (16px)']],
  sbIcono: [['16', 'Pequeño (16px)'], ['18', 'Mediano (18px)'], ['20', 'Grande (20px)'], ['22', 'Muy grande (22px)']],
  subEsp: [['2', 'Ajustado (2px)'], ['4', 'Normal (4px)'], ['6', 'Cómodo (6px)'], ['8', 'Amplio (8px)']],
  anim: [['escala', 'Escala'], ['desliza', 'Deslizar'], ['subrayado', 'Subrayado'], ['brillo', 'Brillo'], ['ninguna', 'Ninguna']],
} as const;
export type TamPz = { [K in keyof typeof TAM_PZ]: string };
export const TAM_PZ_DEF: TamPz = { sbTexto: '14', sbIcono: '18', subEsp: '4', anim: 'escala' };
/** Fondos listos del tema (se eligen sin subir nada). */
export const FONDOS_PZ: [string, string, string][] = [
  ['aurora', 'Aurora', 'radial-gradient(900px 500px at 8% 0%, rgba(99,102,241,.28), transparent 60%), radial-gradient(800px 500px at 100% 10%, rgba(20,184,166,.22), transparent 60%)'],
  ['oceano', 'Océano', 'linear-gradient(160deg, rgba(14,165,233,.18), rgba(30,64,175,.12) 60%, transparent)'],
  ['menta', 'Menta', 'radial-gradient(700px 420px at 90% 0%, rgba(16,185,129,.22), transparent 60%), radial-gradient(600px 400px at 0% 100%, rgba(94,234,212,.18), transparent 60%)'],
  ['atardecer', 'Atardecer', 'linear-gradient(135deg, rgba(251,146,60,.18), rgba(236,72,153,.12) 55%, transparent)'],
  ['puntos', 'Puntos', 'radial-gradient(rgba(100,116,139,.22) 1px, transparent 1px) 0 0 / 18px 18px'],
  ['cuadricula', 'Cuadrícula', 'linear-gradient(rgba(100,116,139,.10) 1px, transparent 1px) 0 0 / 28px 28px, linear-gradient(90deg, rgba(100,116,139,.10) 1px, transparent 1px) 0 0 / 28px 28px'],
];

const COLOR = /^(#[0-9a-f]{3}|#[0-9a-f]{6}|#[0-9a-f]{8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\)|transparent)$/i;
export const colorValido = (v: unknown): v is string => typeof v === 'string' && COLOR.test(v.trim());
/** Imagen de fondo: un fondo del tema («tema:aurora»), una dirección https o una imagen subida (data URI, máx. ~450 KB). */
export function fondoValido(v: unknown): string {
  if (typeof v !== 'string' || !v) return '';
  if (/^tema:[a-z]+$/.test(v) && FONDOS_PZ.some(([k]) => `tema:${k}` === v)) return v;
  if (/^https:\/\/[^\s"'()<>]{4,480}$/.test(v)) return v;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length < 620_000) return v;
  return '';
}
export function sanearColores(v: unknown): Partial<Record<ClaveColorPz, string>> {
  const o: Partial<Record<ClaveColorPz, string>> = {};
  if (v && typeof v === 'object') for (const k of Object.keys(COLORES_PZ) as ClaveColorPz[]) { const c = (v as Record<string, unknown>)[k]; if (colorValido(c)) o[k] = c.trim(); }
  return o;
}
export function sanearTam(v: unknown): TamPz {
  const o = { ...TAM_PZ_DEF };
  if (v && typeof v === 'object') for (const k of Object.keys(TAM_PZ) as (keyof TamPz)[]) {
    const x = (v as Record<string, unknown>)[k];
    if (typeof x === 'string' && TAM_PZ[k].some(([a]) => a === x)) o[k] = x;
  }
  return o;
}
