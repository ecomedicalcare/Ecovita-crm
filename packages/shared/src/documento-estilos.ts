/**
 * pl-pacs1 (plan `docs/plan-pacs-completo.md` §B, aprobado por Carlos): el estilo propio de cada pieza del sistema
 * (membrete, paciente, texto, firmas…). Va en el motor común, así sirve igual en PACS, evaluaciones, recetas y
 * médico-legales. Todo viene validado por Zod (colores #rrggbb y medidas acotadas), así el CSS que sale es seguro.
 * Una pieza sin estilo sale exactamente igual que antes: ni clase nueva ni CSS nuevo.
 */
import { z } from 'zod';
import type { PiezaSistema } from './documento-bloques.js';

const color = z.string().regex(/^#[0-9a-f]{6}$/i, 'Color no válido.');
const mm = (min: number, max: number) => z.number().min(min).max(max);

export const LADOS_FRANJA = { arriba: 'Arriba', izq: 'A la izquierda', abajo: 'Abajo' } as const;
export const estiloPiezaSchema = z.object({
  fondo: color.optional(),
  /** Color de la letra de toda la pieza; el de los títulos va aparte. */
  color: color.optional(),
  colorTitulo: color.optional(),
  borde: z.object({ tipo: z.enum(['fino', 'doble']), grosor: mm(0.2, 2), color }).strict().optional(),
  /** Radio de las esquinas en mm. */
  radio: mm(0, 6).optional(),
  relleno: z.object({ sup: mm(0, 15), inf: mm(0, 15), izq: mm(0, 15), der: mm(0, 15) }).strict().optional(),
  /** Franja propia de la pieza: un borde grueso de un color en un lado. */
  franja: z.object({ color, grosor: mm(0.5, 4), lado: z.enum(['arriba', 'izq', 'abajo']) }).strict().optional(),
  /** Tamaño de la letra en % del de siempre (las piezas tienen varios tamaños: se agrandan o achican juntos). */
  tamano: z.number().int().min(70).max(160).optional(),
  peso: z.enum(['normal', 'negrita']).optional(),
  alin: z.enum(['izq', 'centro', 'der']).optional(),
}).strict();
export type EstiloPieza = z.infer<typeof estiloPiezaSchema>;
export type EstilosPiezas = Partial<Record<PiezaSistema, EstiloPieza>>;

/** Un estilo sin ningún valor no cuenta (la pieza sale como siempre). */
export const tieneEstilo = (e: EstiloPieza | undefined): e is EstiloPieza => !!e && Object.values(e).some((v) => v !== undefined);

/** Los títulos dentro de las piezas: los del motor y los de las hojas de siempre (secciones, título del documento, etiquetas). */
export const TITULOS_PIEZA = 'h1,h2,h3,h4,h5,h6,th,.ev-t,.ev-tit,.ev-tit2,.lbl,.dl-tit,.sec';
const TITULOS = TITULOS_PIEZA;
/** Tarjetas con fondo propio dentro de una pieza (la ficha del paciente): con un fondo elegido se vuelven transparentes. */
const TARJETAS = '.ev-ficha,.ficha';
const ALIN = { izq: 'left', centro: 'center', der: 'right' } as const;
const LADO = { arriba: 'top', izq: 'left', abajo: 'bottom' } as const;

/** CSS de una pieza con estilo. La clase `doc-est` la pone el dibujante solo en las piezas que tienen uno. */
function cssPieza(p: string, e: EstiloPieza): string {
  const s = `.doc-sis--${p}.doc-est`, caja: string[] = [];
  if (e.fondo) caja.push(`background:${e.fondo}`);
  if (e.borde) caja.push(`border:${e.borde.tipo === 'doble' ? `${Math.max(0.6, e.borde.grosor)}mm double` : `${e.borde.grosor}mm solid`} ${e.borde.color}`);
  if (e.franja) caja.push(`border-${LADO[e.franja.lado]}:${e.franja.grosor}mm solid ${e.franja.color}`);
  if (e.radio != null) caja.push(`border-radius:${e.radio}mm`);
  if (e.relleno) caja.push(`padding:${e.relleno.sup}mm ${e.relleno.der}mm ${e.relleno.inf}mm ${e.relleno.izq}mm`);
  if (e.tamano && e.tamano !== 100) caja.push(`zoom:${e.tamano / 100}`);
  if (e.alin) caja.push(`text-align:${ALIN[e.alin]}`);
  const r = caja.length ? [`${s}{${caja.join(';')}}`] : [];
  // La letra se impone a lo que traiga la pieza por dentro (es lo que eligió quien diseña)
  if (e.fondo) r.push(`${s} :is(${TARJETAS}){background:none!important}`);
  if (e.color) r.push(`${s},${s} *{color:${e.color}!important}`);
  if (e.colorTitulo) r.push(`${s} :is(${TITULOS}){color:${e.colorTitulo}!important}`);
  if (e.peso) r.push(`${s},${s} *{font-weight:${e.peso === 'negrita' ? 700 : 400}!important}`);
  if (e.alin) r.push(`${s} :is(p,div,${TITULOS}){text-align:${ALIN[e.alin]}!important}`);
  return r.join('\n');
}

/** El CSS de todas las piezas con estilo; vacío si ninguna tiene (la hoja sale idéntica a la de siempre). */
export function cssEstilosPiezas(estilos: EstilosPiezas | undefined): string {
  if (!estilos) return '';
  return Object.entries(estilos).filter(([, e]) => tieneEstilo(e)).map(([p, e]) => cssPieza(p, e!)).join('\n');
}

/** Contraste WCAG entre dos colores #rrggbb (1 a 21). */
export function contraste(a: string, b: string): number {
  const lum = (hex: string) => {
    const n = parseInt(hex.slice(1, 7), 16);
    const [r, g, bl] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return Math.round(((x! + 0.05) / (y! + 0.05)) * 100) / 100;
}

/**
 * Las piezas cuya letra o título no llega al contraste AA (4,5:1) con su fondo. Sin color propio se toma el de la
 * hoja; se avisa antes de guardar porque la hoja también se imprime en blanco y negro.
 */
export function avisosContraste(estilos: EstilosPiezas | undefined, hoja: { colorTexto: string; colorTitulos: string; fondo?: string }): { pieza: PiezaSistema; que: 'letra' | 'título'; ratio: number }[] {
  const r: { pieza: PiezaSistema; que: 'letra' | 'título'; ratio: number }[] = [];
  for (const [p, e] of Object.entries(estilos ?? {}) as [PiezaSistema, EstiloPieza | undefined][]) {
    if (!tieneEstilo(e) || !(e.fondo || e.color || e.colorTitulo)) continue;
    const fondo = e.fondo ?? hoja.fondo ?? '#ffffff';
    const letra = contraste(e.color ?? hoja.colorTexto, fondo), tit = contraste(e.colorTitulo ?? e.color ?? hoja.colorTitulos, fondo);
    if (letra < 4.5) r.push({ pieza: p, que: 'letra', ratio: letra });
    if (tit < 4.5) r.push({ pieza: p, que: 'título', ratio: tit });
  }
  return r;
}

/** pl-pacs3 (Carlos, 22-dic-2026: «Para todo el centro»): un estilo de pieza guardado con nombre, para cualquier hoja. */
export const paletaSchema = z.object({
  id: z.number().int().positive().optional(),
  nombre: z.string().trim().min(2, 'Escriba un nombre de al menos 2 letras.').max(60, 'El nombre es muy largo (máximo 60).'),
  estilo: estiloPiezaSchema.refine((e) => tieneEstilo(e), 'La pieza no tiene estilo que guardar.'),
}).strict();
export type GuardarPaleta = z.input<typeof paletaSchema>;
export interface PaletaDoc { id: number; nombre: string; estilo: EstiloPieza; actualizado_en: string; actualizado_por: string | null }
