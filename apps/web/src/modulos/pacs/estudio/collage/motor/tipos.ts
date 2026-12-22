/**
 * Collage (pacs-2b) · tipos de la receta y de la geometría. La receta se guarda con el collage (versión 3; las v1/v2
 * del CRM se abren con valores por defecto para lo que les falte). Todo en fracciones o píxeles del lienzo: la vista
 * previa y la lámina final usan EXACTAMENTE la misma geometría, solo cambia la escala.
 */
export type Estilo = 'cuadricula' | 'mosaico' | 'marco' | 'pila' | 'contacto' | 'libre';
export type Formato = 'carta' | 'a4' | 'a5' | 'legal' | 'oficio' | 'tabloide' | '10x15' | '13x18' | '20x25' | 'cuadrado' | 'personalizado';
export type Fondo = 'blanco' | 'negro' | 'gris' | 'personalizado' | 'transparente';
export type Calidad = 'nativa' | 300 | 200;
export type Esquina = 'bi' | 'bd' | 'ai' | 'ad';
export interface Celda { rot: number; zoom: number; ox: number; oy: number; bri: number; con: number; inv: boolean }
/** Layout libre: recuadro de cada imagen en fracciones de la hoja; `libre` = proporción libre (recorta, nunca estira). */
export interface LibreItem { id: number; x: number; y: number; w: number; h: number; z: number; libre: boolean }
export interface Contacto { num: boolean; nombre: boolean; fecha: boolean; modalidad: boolean; encabezado: boolean }
export interface Receta {
  v: 3; tipo: 'collage'; estilo: Estilo; formato: Formato; orientacion: 'horizontal' | 'vertical'; personalizado: { w_mm: number; h_mm: number };
  espaciado: number; margen: number; ajuste: 'completa' | 'rellenar'; fondo: Fondo; fondoColor: string; numerar: boolean;
  borde: number; bordeColor: string; radio: number; sombra: boolean; calidad: Calidad; semilla: number; esquina: Esquina;
  contacto: Contacto; imagenes: number[]; celdas: Record<string, Celda>; pilaOrden: number[];
  libre: LibreItem[] | null; estiloPrevio: Exclude<Estilo, 'libre'> | null;
  /** pl-pacs2: rótulos además del número (`numerar`): lado del estudio y fecha, con su letra (%) y su color. */
  rotLado: boolean; rotFecha: boolean; rotTam: number; rotColor: string;
}
export interface Rect { x: number; y: number; w: number; h: number }
/** Una imagen colocada: `f` = su recuadro en el lienzo (la imagen lo cubre, recortando lo mínimo, o va completa dentro). */
export interface Item { i: number; id: number; f: Rect; n: number; tipo: 'normal' | 'polaroid' | 'contacto'; ang?: number; marco?: number; pie?: number; celda?: Rect; cubrir: boolean }
export interface Disposicion { items: Item[]; encabezado?: Rect; pieH?: number }

export const CELDA0: Celda = { rot: 0, zoom: 1, ox: 0, oy: 0, bri: 100, con: 100, inv: false };
export const RECETA0: Receta = {
  v: 3, tipo: 'collage', estilo: 'cuadricula', formato: 'carta', orientacion: 'horizontal', personalizado: { w_mm: 216, h_mm: 279 },
  espaciado: 8, margen: 14, ajuste: 'completa', fondo: 'blanco', fondoColor: '#ffffff', numerar: false, borde: 0, bordeColor: '#ffffff',
  radio: 0, sombra: false, calidad: 'nativa', semilla: 0, esquina: 'bi',
  contacto: { num: true, nombre: true, fecha: false, modalidad: true, encabezado: true }, imagenes: [], celdas: {}, pilaOrden: [], libre: null, estiloPrevio: null,
  rotLado: false, rotFecha: false, rotTam: 100, rotColor: '#ffffff',
};

const num = (v: unknown, d: number, a: number, b: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
const color = (v: unknown, d: string) => (/^#[0-9a-f]{6}$/i.test(String(v ?? '')) ? String(v) : d);
const uno = <T extends string>(v: unknown, lista: readonly T[], d: T): T => (lista.includes(v as T) ? (v as T) : d);
export const ESTILOS: readonly Estilo[] = ['cuadricula', 'mosaico', 'marco', 'pila', 'contacto', 'libre'];
export const FORMATOS: readonly Formato[] = ['carta', 'a4', 'a5', 'legal', 'oficio', 'tabloide', '10x15', '13x18', '20x25', 'cuadrado', 'personalizado'];

export function limpiarCelda(c: Partial<Celda> | undefined): Celda {
  return { rot: [0, 90, 180, 270].includes(Number(c?.rot)) ? Number(c?.rot) : 0, zoom: num(c?.zoom, 1, 1, 6), ox: num(c?.ox, 0, -1, 1), oy: num(c?.oy, 0, -1, 1),
    bri: num(c?.bri, 100, 20, 250), con: num(c?.con, 100, 20, 300), inv: !!c?.inv };
}

/** Receta nueva o guardada (v1/v2 del CRM incluidas): lo que falte o no sea válido toma su valor por defecto. */
export function leerReceta(m: Partial<Receta> & Record<string, unknown> | null | undefined): Receta {
  const r = m ?? {}, D = RECETA0, p = (r.personalizado ?? {}) as Partial<Receta['personalizado']>;
  const celdas: Record<string, Celda> = {};
  if (r.celdas && typeof r.celdas === 'object') for (const [k, c] of Object.entries(r.celdas)) celdas[k] = limpiarCelda(c as Partial<Celda>);
  const libre = Array.isArray(r.libre) ? (r.libre as Partial<LibreItem>[]).filter((x) => x && Number(x.id) > 0).map((x) => ({ id: Number(x.id), x: num(x.x, 0, -1, 2),
    y: num(x.y, 0, -1, 2), w: num(x.w, 0.3, 0.01, 3), h: num(x.h, 0.3, 0.01, 3), z: num(x.z, 0, 0, 999), libre: !!x.libre })) : null;
  const est = r.estilo === 'libre' && !libre ? (r.estiloPrevio ?? 'cuadricula') : r.estilo; // del CRM: Layout libre sin recuadros vuelve al estilo previo
  return {
    v: 3, tipo: 'collage', estilo: uno(est, ESTILOS, D.estilo), formato: uno(r.formato, FORMATOS, D.formato), orientacion: r.orientacion === 'vertical' ? 'vertical' : 'horizontal',
    personalizado: { w_mm: num(p.w_mm, 216, 50, 600), h_mm: num(p.h_mm, 279, 50, 600) }, espaciado: num(r.espaciado, D.espaciado, 0, 60),
    margen: num(r.margen, typeof r.espaciado === 'number' ? r.espaciado : D.margen, 0, 80), ajuste: r.ajuste === 'rellenar' ? 'rellenar' : 'completa',
    fondo: uno(r.fondo, ['blanco', 'negro', 'gris', 'personalizado', 'transparente'] as const, 'blanco'), fondoColor: color(r.fondoColor, D.fondoColor),
    numerar: !!r.numerar, borde: num(r.borde, 0, 0, 30), bordeColor: color(r.bordeColor, D.bordeColor), radio: num(r.radio, 0, 0, 60), sombra: !!r.sombra,
    calidad: r.calidad === 300 || r.calidad === 200 ? r.calidad : 'nativa', semilla: num(r.semilla, 0, 0, 1e9), esquina: uno(r.esquina, ['bi', 'bd', 'ai', 'ad'] as const, 'bi'),
    contacto: { ...D.contacto, ...(r.contacto && typeof r.contacto === 'object' ? r.contacto : {}) },
    imagenes: Array.isArray(r.imagenes) ? r.imagenes.map(Number).filter((x) => x > 0) : [], celdas,
    pilaOrden: Array.isArray(r.pilaOrden) ? r.pilaOrden.map(Number).filter(Number.isFinite) : [],
    rotLado: !!r.rotLado, rotFecha: !!r.rotFecha, rotTam: Math.round(num(r.rotTam, 100, 70, 160)), rotColor: color(r.rotColor, D.rotColor),
    libre, estiloPrevio: uno(r.estiloPrevio, ESTILOS.filter((x) => x !== 'libre') as Exclude<Estilo, 'libre'>[], 'cuadricula') ,
  };
}

/** pl-pacs2: un collage nuevo empieza con los valores del diseño de la hoja de imágenes (si hay uno en uso). */
export function recetaInicio(c: import('@ecovita/shared').CollageInicio | null | undefined): Receta {
  if (!c) return { ...RECETA0 };
  return { ...RECETA0, espaciado: c.espaciado, margen: c.margen, borde: c.borde, bordeColor: c.bordeColor, fondo: c.fondo, fondoColor: c.fondoColor,
    numerar: c.rotulos.numero, rotLado: c.rotulos.lado, rotFecha: c.rotulos.fecha, rotTam: c.rotuloTamano, rotColor: c.rotuloColor };
}
