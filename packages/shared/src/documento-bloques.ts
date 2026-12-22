/**
 * doc-1 (docs/propuesta-doc1.md, E1–E5 aprobados por Carlos el 18-dic-2026): el formato guardado de una plantilla de
 * documento. Es JSON validado, nunca HTML que se ejecute: `{ pagina, encabezado, cuerpo, pie }`, con encabezado, cuerpo y
 * pie como listas de bloques. El mismo formato lo dibujan la vista previa, el PDF y el correo (documento-dibujar.ts).
 * «Repetir por cada…», «Solo si hay…» y la tabla de ítems llegan en doc-3 (E5).
 */
import { z } from 'zod';
import { collageInicioSchema } from './documento-collage.js';
import { estiloPiezaSchema } from './documento-estilos.js';

const HEX = /^#[0-9a-f]{6}$/i;
const color = z.string().regex(HEX, 'Color no válido.');

/** Campos que puede traer un bloque Dato: paciente, médico, documento y clínica; «envío» solo en correos (doc-5). */
export const CAMPO_DATO = /^(paciente|medico|documento|clinica|envio|cita|estudio)\.[a-z_]{2,30}$/;

export const marcasSchema = z.object({
  b: z.boolean().optional(), i: z.boolean().optional(), u: z.boolean().optional(), s: z.boolean().optional(),
  color: color.optional(),
  /** Tamaño en puntos (pt); vacío = el tamaño base de la página. */
  tam: z.number().min(6).max(48).optional(),
}).strict();

/** Lo que va dentro de un párrafo: texto con formato, un Dato, el N.° de página o un salto de línea. */
export const enLineaSchema = z.discriminatedUnion('t', [
  z.object({ t: z.literal('texto'), v: z.string().min(1).max(5000), m: marcasSchema.optional() }).strict(),
  z.object({ t: z.literal('dato'), campo: z.string().regex(CAMPO_DATO, 'Dato no reconocido.'), m: marcasSchema.optional() }).strict(),
  z.object({ t: z.literal('pagina'), m: marcasSchema.optional() }).strict(),
  z.object({ t: z.literal('linea') }).strict(),
]);
export type EnLinea = z.infer<typeof enLineaSchema>;
export type Marcas = z.infer<typeof marcasSchema>;

const alin = z.enum(['izq', 'centro', 'der', 'just']).optional();
const contenido = z.array(enLineaSchema).max(400);

export type Parrafo = { tipo: 'parrafo'; alin?: 'izq' | 'centro' | 'der' | 'just'; contenido: EnLinea[] };
export type Titulo = { tipo: 'titulo'; nivel: 1 | 2 | 3; alin?: Parrafo['alin']; contenido: EnLinea[] };
export type Bloque =
  | Parrafo
  | Titulo
  | { tipo: 'lista'; ordenada: boolean; items: Bloque[][] }
  | { tipo: 'imagen'; fuente: 'logo' | 'firma' | 'sello'; ancho: number; alin?: 'izq' | 'centro' | 'der' }
  | { tipo: 'linea'; estilo: 'raya' | 'puntos' | 'doble' }
  | { tipo: 'espacio'; alto: number }
  | { tipo: 'salto' }
  | { tipo: 'columnas'; columnas: Bloque[][]; anchos?: number[] }
  | { tipo: 'tabla'; encabezado: boolean; filas: Bloque[][][] }
  | { tipo: 'sistema'; pieza: PiezaSistema; parte?: number };

/**
 * doc-2: piezas que arma el sistema con los datos del documento (se mueven o se quitan, pero su contenido no se
 * escribe a mano). «parte» solo existe al dibujar: un texto largo se reparte en líneas para pasar a otra hoja.
 */
export const PIEZAS_SISTEMA = {
  membrete: 'Membrete con estado', centro: 'Datos de la clínica', estado: 'Estado y vigencia', titulo: 'Título del documento',
  texto: 'Texto del documento', legal: 'Aviso legal', paciente: 'Datos del paciente', signos: 'Signos vitales e IMC',
  firmas: 'Firmas y sellos', qr: 'QR de validación', banda: 'Banda del centro',
  // doc-3: recetas, órdenes, referimientos e indicaciones
  medico: 'Membrete del médico', items: 'Lo indicado (medicamentos o estudios)', vigencia: 'Lugar, fecha y vigencia',
  // doc-4a: informe de PACS y evaluación médica
  indicacion: 'Indicación clínica', pie: 'Pie de página (clínica, código y página)',
  // doc-4b: médico-legales
  aviso: 'Aviso de anulado o revocado', fichas: 'Datos del paciente y del documento', declaracion: 'Declaración expresa',
  otorga: 'Firmas de quien otorga y del testigo', verificacion: 'Verificación (QR, código y huella)',
  // pl-pacs2: hoja de imágenes de PACS
  imagenes: 'Imágenes del estudio (collage)',
} as const;
export type PiezaSistema = keyof typeof PIEZAS_SISTEMA;
const PIEZAS = Object.keys(PIEZAS_SISTEMA) as [PiezaSistema, ...PiezaSistema[]];

const parrafoSchema = z.object({ tipo: z.literal('parrafo'), alin, contenido }).strict();
const tituloSchema = z.object({ tipo: z.literal('titulo'), nivel: z.union([z.literal(1), z.literal(2), z.literal(3)]), alin, contenido }).strict();

export const bloqueSchema: z.ZodType<Bloque> = z.lazy(() => z.discriminatedUnion('tipo', [
  parrafoSchema,
  tituloSchema,
  z.object({ tipo: z.literal('lista'), ordenada: z.boolean(), items: z.array(z.array(bloqueSchema).max(20)).min(1).max(100) }).strict(),
  z.object({ tipo: z.literal('imagen'), fuente: z.enum(['logo', 'firma', 'sello']), ancho: z.number().min(5).max(200), alin: z.enum(['izq', 'centro', 'der']).optional() }).strict(),
  z.object({ tipo: z.literal('linea'), estilo: z.enum(['raya', 'puntos', 'doble']) }).strict(),
  z.object({ tipo: z.literal('espacio'), alto: z.number().min(1).max(100) }).strict(),
  z.object({ tipo: z.literal('salto') }).strict(),
  z.object({ tipo: z.literal('columnas'), columnas: z.array(z.array(bloqueSchema).max(100)).min(2).max(3), anchos: z.array(z.number().int().min(10).max(90)).min(2).max(3).optional() }).strict(),
  z.object({ tipo: z.literal('tabla'), encabezado: z.boolean(), filas: z.array(z.array(z.array(bloqueSchema).max(20)).min(1).max(8)).min(1).max(60) }).strict(),
  z.object({ tipo: z.literal('sistema'), pieza: z.enum(PIEZAS), parte: z.number().int().min(0).max(2000).optional() }).strict(),
])) as z.ZodType<Bloque>;

export const PAPELES_DOC = { carta: [216, 279], media_carta: [216, 140], a4: [210, 297], a5: [148, 210] } as const;
export type PapelDoc = keyof typeof PAPELES_DOC;
export const LETRAS_DOC = { sistema: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', serif: 'Georgia, "Times New Roman", serif', mono: 'ui-monospace, Menlo, Consolas, monospace' } as const;

const mm = (max: number) => z.number().min(0).max(max);
export const paginaSchema = z.object({
  papel: z.enum(['carta', 'media_carta', 'a4', 'a5']),
  /** Media carta se usa acostada (216 × 140 mm), como los certificados de hoy. */
  orientacion: z.enum(['vertical', 'horizontal']),
  margenes: z.object({ sup: mm(60), inf: mm(60), izq: mm(60), der: mm(60) }).strict(),
  altoEncabezado: mm(120),
  altoPie: mm(80),
  letra: z.enum(['sistema', 'serif', 'mono']),
  tamano: z.number().min(7).max(18),
  interlineado: z.number().min(1).max(2.5),
  colorTexto: color,
  colorTitulos: color,
  marco: z.enum(['ninguno', 'fino', 'doble']),
  fondo: color.optional(),
  /** doc-2: sombreado de cada zona. Ya no se ofrece (doc-2b: lo reemplazan las franjas); se acepta por lo guardado. */
  fondos: z.object({ encabezado: color.optional(), cuerpo: color.optional(), pie: color.optional() }).strict().optional(),
  /**
   * doc-2b (Carlos, 18-dic-2026): color de las franjas del diseño (membrete, títulos de sección como «Signos vitales»,
   * banda del pie). Es el color de la línea; el fondo se saca de él. Sin valor: el azul de siempre; «ninguna»: sin fondo.
   */
  franjas: z.union([z.literal('ninguna'), color]).optional(),
}).strict();
export type PaginaDoc = z.infer<typeof paginaSchema>;

const zona = z.array(bloqueSchema).max(300);
/** pl-pacs1: el estilo propio de cada pieza (fondo, borde, franja, letra…); sin él la pieza sale como siempre. */
const estilosSchema = z.object(Object.fromEntries(PIEZAS.map((p) => [p, estiloPiezaSchema.optional()])) as Record<PiezaSistema, z.ZodOptional<typeof estiloPiezaSchema>>).strict();
export const plantillaDocSchema = z.object({ pagina: paginaSchema, encabezado: zona, cuerpo: zona, pie: zona, estilos: estilosSchema.optional(),
  /** pl-pacs2: solo la hoja de imágenes de PACS: con qué empieza cada collage nuevo. */
  collage: collageInicioSchema.optional() }).strict();
export type PlantillaDoc = z.infer<typeof plantillaDocSchema>;
export type ZonaDoc = 'encabezado' | 'cuerpo' | 'pie';

/** Página por defecto: carta, márgenes de 20 mm, letra del sistema a 11 pt. */
export const PAGINA_DOC_BASE: PaginaDoc = {
  papel: 'carta', orientacion: 'vertical', margenes: { sup: 18, inf: 16, izq: 20, der: 20 }, altoEncabezado: 32, altoPie: 18,
  letra: 'sistema', tamano: 11, interlineado: 1.5, colorTexto: '#1f2937', colorTitulos: '#0f172a', marco: 'ninguno',
};

/** Ancho y alto del papel en mm según la orientación. */
export function medidaPapel(p: Pick<PaginaDoc, 'papel' | 'orientacion'>): [number, number] {
  const [a, b] = PAPELES_DOC[p.papel];
  return p.orientacion === 'horizontal' ? [Math.max(a, b), Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)];
}

/** Tipos de documento que usarán el motor (doc-2 en adelante). En doc-1 solo se prueba el certificado. */
export const TIPOS_DOC = ['certificado', 'receta', 'orden', 'medicolegal', 'evaluacion', 'informe_pacs', 'imagenes_pacs'] as const;
export type TipoDocumento = (typeof TIPOS_DOC)[number];

/** Una plantilla guardada (documentos.plantillas). */
export type PlantillaDocFila = {
  id: number; tipo: TipoDocumento; idioma: string; nombre: string; version: number; estado: 'borrador' | 'publicada';
  contenido: PlantillaDoc; actualizado_en: string; actualizado_por: string | null;
};

export const guardarPlantillaDocSchema = z.object({
  id: z.number().int().positive().optional(),
  tipo: z.enum(TIPOS_DOC),
  idioma: z.string().regex(/^[a-z]{2}(-[a-z]{2})?$/, 'Idioma no válido.'),
  nombre: z.string().trim().min(2, 'Escriba un nombre de al menos 2 letras.').max(120),
  contenido: plantillaDocSchema,
}).strict().refine((d) => !d.contenido.collage || d.tipo === 'imagenes_pacs', { message: 'Los valores del collage solo van en la hoja de imágenes.', path: ['contenido', 'collage'] });
export type GuardarPlantillaDoc = z.input<typeof guardarPlantillaDocSchema>;
export const idPlantillaDocSchema = z.object({ id: z.number().int().positive() }).strict();
