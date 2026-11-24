/**
 * Pestañas de «Personalizar apariencia» (pz-2): orden y visibilidad del menú, gráficos y página de listado (por usuario).
 * Prefijo vive en Configuraciones (es de la clínica) y el «tema de la clínica» en sistema.configuracion.
 */
export interface MenuPz { orden: Record<string, string[]>; ocultos: string[]; principal: string[] }
export interface GraficosPz { paleta: string; esquinas: string; lineas: string; cuadricula: boolean; animacion: boolean; leyenda: string }
export interface ListasPz { porPagina: string; densidad: string; rayado: boolean; cabeceraFija: boolean; resaltar: boolean }

export const GRAF_OPC = {
  paleta: [['tema', 'La de mi tema'], ['vivo', 'Viva'], ['pastel', 'Pastel'], ['sobrio', 'Sobria'], ['oceano', 'Océano']],
  esquinas: [['redondeadas', 'Redondeadas'], ['rectas', 'Rectas']],
  lineas: [['suaves', 'Curvas suaves'], ['rectas', 'Rectas']],
  leyenda: [['abajo', 'Abajo'], ['arriba', 'Arriba'], ['oculta', 'Oculta']],
} as const;
/** Colores de las series para cada paleta de gráficos («tema» = los de la paleta del CRM). */
export const SERIES_GRAF: Record<string, string[]> = {
  vivo: ['#2563eb', '#16a34a', '#f59e0b', '#db2777', '#7c3aed', '#0891b2', '#ea580c'],
  pastel: ['#93c5fd', '#86efac', '#fcd34d', '#f9a8d4', '#c4b5fd', '#67e8f9', '#fdba74'],
  sobrio: ['#334155', '#64748b', '#0f766e', '#94a3b8', '#475569', '#0e7490', '#cbd5e1'],
  oceano: ['#0369a1', '#0891b2', '#14b8a6', '#38bdf8', '#1e40af', '#5eead4', '#0c4a6e'],
};
export const LISTA_OPC = {
  porPagina: [['auto', 'La de cada lista'], ['10', '10 filas'], ['25', '25 filas'], ['50', '50 filas'], ['100', '100 filas']],
  densidad: [['compacta', 'Compacta'], ['normal', 'Normal'], ['comoda', 'Cómoda']],
} as const;
export const MENU_DEF: MenuPz = { orden: {}, ocultos: [], principal: [] };
export const GRAF_DEF: GraficosPz = { paleta: 'tema', esquinas: 'redondeadas', lineas: 'suaves', cuadricula: true, animacion: true, leyenda: 'abajo' };
export const LISTAS_DEF: ListasPz = { porPagina: 'auto', densidad: 'normal', rayado: false, cabeceraFija: true, resaltar: true };

const clave = (x: unknown) => typeof x === 'string' && /^[a-z0-9_-]{1,40}$/i.test(x);
const lista = (v: unknown, max = 200) => (Array.isArray(v) ? [...new Set(v.filter(clave) as string[])].slice(0, max) : []);
const opc = <T extends readonly (readonly [string, string])[]>(v: unknown, ops: T, d: string) => (typeof v === 'string' && ops.some(([a]) => a === v) ? v : d);
const si = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);

export function sanearMenu(v: unknown): MenuPz {
  const e = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, orden: Record<string, string[]> = {};
  if (e.orden && typeof e.orden === 'object') for (const [k, x] of Object.entries(e.orden as Record<string, unknown>).slice(0, 40)) if (clave(k)) orden[k] = lista(x, 80);
  return { orden, ocultos: lista(e.ocultos), principal: lista(e.principal) };
}
export function sanearGraficos(v: unknown): GraficosPz {
  const e = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return { paleta: opc(e.paleta, GRAF_OPC.paleta, 'tema'), esquinas: opc(e.esquinas, GRAF_OPC.esquinas, 'redondeadas'), lineas: opc(e.lineas, GRAF_OPC.lineas, 'suaves'),
    cuadricula: si(e.cuadricula, true), animacion: si(e.animacion, true), leyenda: opc(e.leyenda, GRAF_OPC.leyenda, 'abajo') };
}
export function sanearListas(v: unknown): ListasPz {
  const e = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return { porPagina: opc(e.porPagina, LISTA_OPC.porPagina, 'auto'), densidad: opc(e.densidad, LISTA_OPC.densidad, 'normal'), rayado: si(e.rayado, false),
    cabeceraFija: si(e.cabeceraFija, true), resaltar: si(e.resaltar, true) };
}
