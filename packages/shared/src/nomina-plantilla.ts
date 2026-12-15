import { z } from 'zod';

/**
 * Plantilla de archivo para las declaraciones de la nómina (nom-7d, D1 y D5 aprobados por Carlos el 15-dic-2026): la
 * misma idea que el archivo del banco (nom-6), pero con un catálogo de campos por declaración. Los diseños oficiales
 * de la TSS (archivo E/D/S) y del SIRLA no tienen guía pública vigente: el formato de fábrica es un punto de partida
 * «por confirmar» que el centro ajusta con el instructivo que le entreguen.
 */
export type TipoCampo = 'texto' | 'monto' | 'centavos' | 'entero' | 'fecha' | 'periodo';
/** campo → [nombre para el editor, tipo de valor] */
export type Catalogo = Record<string, readonly [string, TipoCampo]>;
export type Valores = Record<string, string | number | null | undefined>;

const columna = z.object({
  campo: z.string().trim().min(1).max(40),
  titulo: z.string().trim().max(40).default(''),
  ancho: z.coerce.number().int().min(0).max(200).default(0), // 0 = sin ancho fijo
  relleno: z.enum(['espacios', 'ceros']).default('espacios'),
  alinear: z.enum(['izquierda', 'derecha']).default('izquierda'),
  valor: z.string().max(60).default(''), // solo para «Texto fijo»
});
export type ColumnaPlantilla = z.infer<typeof columna>;

export const plantillaArchivoSchema = z.object({
  nombre: z.string().trim().min(2, 'Ponle un nombre al formato.').max(60),
  tipo: z.enum(['separado', 'fijo']),
  separador: z.enum([',', ';', '|', 'tab']).default(','),
  titulos: z.boolean().default(false),
  decimal: z.enum(['punto', 'coma']).default('punto'),
  fecha: z.enum(['DDMMAAAA', 'AAAAMMDD', 'DD/MM/AAAA', 'AAAA-MM-DD']).default('DDMMAAAA'),
  periodo: z.enum(['MMAAAA', 'AAAAMM', 'MM/AAAA']).default('MMAAAA'),
  sinTildes: z.boolean().default(true),
  extension: z.enum(['txt', 'csv']).default('txt'),
  /** códigos que cambian según el instructivo (tipo de documento, tipo de novedad…) */
  codigos: z.record(z.string().max(30), z.string().trim().max(10)).default({}),
  cabecera: z.array(columna).max(20).default([]),
  columnas: z.array(columna).min(1, 'El formato necesita al menos una columna.').max(40),
  pie: z.array(columna).max(20).default([]),
});
export type Plantilla = z.infer<typeof plantillaArchivoSchema>;

const SIN_TILDES = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ñ/g, 'n').replace(/Ñ/g, 'N');
const SEP = { ',': ',', ';': ';', '|': '|', tab: '\t' } as const;

function fechaCon(f: string, m: Plantilla['fecha']) {
  const [a, mm, d] = [f.slice(0, 4), f.slice(5, 7), f.slice(8, 10)];
  if (!a || !mm || !d) return '';
  return m === 'DDMMAAAA' ? `${d}${mm}${a}` : m === 'AAAAMMDD' ? `${a}${mm}${d}` : m === 'DD/MM/AAAA' ? `${d}/${mm}/${a}` : `${a}-${mm}-${d}`;
}
function periodoCon(f: string, m: Plantilla['periodo']) {
  const [a, mm] = [f.slice(0, 4), f.slice(5, 7)];
  return m === 'MMAAAA' ? `${mm}${a}` : m === 'AAAAMM' ? `${a}${mm}` : `${mm}/${a}`;
}

/** El texto de un valor según su tipo (monto con 2 decimales, centavos, fecha y período con el formato elegido). */
export function textoCampo(v: Valores[string], tipo: TipoCampo, p: Plantilla): string {
  if (v === null || v === undefined || v === '') return tipo === 'monto' || tipo === 'centavos' || tipo === 'entero' ? '0' : '';
  if (tipo === 'monto') {
    const t = Number(v).toFixed(2);
    return p.decimal === 'coma' ? t.replace('.', ',') : t;
  }
  if (tipo === 'centavos') return String(Math.round(Number(v) * 100));
  if (tipo === 'entero') return String(Math.round(Number(v)));
  if (tipo === 'fecha') return fechaCon(String(v), p.fecha);
  if (tipo === 'periodo') return periodoCon(String(v), p.periodo);
  return String(v);
}

function celda(v: string, col: ColumnaPlantilla, p: Plantilla): string {
  let t = (p.sinTildes ? SIN_TILDES(v) : v).replace(/[\r\n]+/g, ' ');
  if (p.tipo === 'separado') return t.split(SEP[p.separador]).join(' ');
  if (!col.ancho) return t;
  t = t.slice(0, col.ancho);
  const r = col.relleno === 'ceros' ? '0' : ' ';
  return col.alinear === 'derecha' ? t.padStart(col.ancho, r) : t.padEnd(col.ancho, r);
}

/**
 * El archivo completo, con saltos CRLF: títulos (solo «separado»), cabecera, una línea por fila y pie. «Texto fijo»
 * (`texto`) pone el valor de la columna; un campo que no está en el catálogo sale vacío.
 */
export function archivoPlantilla(p: Plantilla, det: Catalogo, lote: Catalogo, filas: readonly Valores[], datosLote: Valores): string {
  const valor = (cat: Catalogo, col: ColumnaPlantilla, x: Valores) => {
    if (col.campo === 'texto') return col.valor;
    const c = cat[col.campo];
    return c ? textoCampo(x[col.campo], c[1], p) : '';
  };
  const linea = (cols: ColumnaPlantilla[], cat: Catalogo, x: Valores) =>
    cols.map((k) => celda(valor(cat, k, x), k, p)).join(p.tipo === 'fijo' ? '' : SEP[p.separador]);
  const out: string[] = [];
  if (p.tipo === 'separado' && p.titulos)
    out.push(p.columnas.map((k) => celda(k.titulo || det[k.campo]?.[0] || k.campo, k, p)).join(SEP[p.separador]));
  if (p.cabecera.length) out.push(linea(p.cabecera, lote, datosLote));
  filas.forEach((x) => out.push(linea(p.columnas, det, x)));
  if (p.pie.length) out.push(linea(p.pie, lote, datosLote));
  return `${out.join('\r\n')}\r\n`;
}

/** Atajo para escribir los formatos de fábrica: [campo, ancho, relleno con ceros y a la derecha, valor]. */
export function cols(...c: (readonly [string, number?, boolean?, string?])[]): ColumnaPlantilla[] {
  return c.map(([campo, ancho = 0, num = false, valor = '']) => ({
    campo, titulo: '', ancho, relleno: num ? 'ceros' : 'espacios', alinear: num ? 'derecha' : 'izquierda', valor,
  }));
}
