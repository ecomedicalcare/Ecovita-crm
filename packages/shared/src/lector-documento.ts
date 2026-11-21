/**
 * LecturaDoc de cédula y pasaporte en el navegador (pacientes-5, decisión de Carlos del 18-nov-2026: todo local, la foto no
 * sale del centro). Aquí van los tipos y las reglas comunes; la zona MRZ está en `lector-mrz.ts` y la cédula en
 * `lector-cedula.ts`. El navegador hace el recorte, el preproceso y el OCR (Tesseract) o el código de barras (ZXing) y
 * le pasa el texto a estas funciones. Siempre lo confirma una persona: lo dudoso se marca para verificar.
 */
export type TipoDocLector = 'cedula' | 'pasaporte';
export type CampoLeido = 'cedula' | 'pasaporte' | 'nombre' | 'apellido' | 'sexo' | 'fechaNacimiento' | 'nacionalidad'
  | 'tipoSangre' | 'estadoCivil' | 'ocupacion' | 'direccion';
export type FuenteLectura = 'mrz' | 'barras' | 'ocr';

export interface LecturaDoc {
  fuente: FuenteLectura;
  /** Valores listos para el formulario (sexo 'M' | 'F', fecha AAAA-MM-DD, cédula con guiones). */
  datos: Partial<Record<CampoLeido, string>>;
  /** Campos que hay que revisar: no se leyeron bien, no cuadra su dígito de control o se corrigieron solos. */
  dudosos: CampoLeido[];
  /** Vencimiento del documento (AAAA-MM-DD), si se leyó. */
  vencimiento?: string;
  /** Mensajes para la persona que verifica («El documento está vencido», «No cuadra el dígito de control…»). */
  avisos: string[];
}

/** Aspecto del recorte (ancho / alto): cédula = tarjeta ID-1 (85,6 × 54 mm); pasaporte = hoja de datos TD3 (125 × 88 mm). */
export const ASPECTO_DOC: Record<TipoDocLector, number> = { cedula: 85.6 / 54, pasaporte: 125 / 88 };

/** Código ISO 3166 de 3 letras (MRZ) → nacionalidad como la escribe el formulario. Los demás quedan con su código. */
export const NACIONALIDAD_ISO3: Record<string, string> = {
  DOM: 'Dominicana', HTI: 'Haitiana', VEN: 'Venezolana', USA: 'Estadounidense', ESP: 'Española', COL: 'Colombiana', CUB: 'Cubana',
  PRI: 'Puertorriqueña', MEX: 'Mexicana', ARG: 'Argentina', CHL: 'Chilena', PER: 'Peruana', ECU: 'Ecuatoriana', BRA: 'Brasileña',
  PAN: 'Panameña', CRI: 'Costarricense', GTM: 'Guatemalteca', HND: 'Hondureña', SLV: 'Salvadoreña', NIC: 'Nicaragüense',
  BOL: 'Boliviana', PRY: 'Paraguaya', URY: 'Uruguaya', CAN: 'Canadiense', ITA: 'Italiana', FRA: 'Francesa', DEU: 'Alemana',
  D: 'Alemana', GBR: 'Británica', PRT: 'Portuguesa', NLD: 'Neerlandesa', CHN: 'China', IND: 'India', RUS: 'Rusa', JPN: 'Japonesa',
  KOR: 'Surcoreana', ISR: 'Israelí', JAM: 'Jamaicana', TTO: 'Trinitense', BHS: 'Bahameña', ABW: 'Arubeña', CUW: 'Curazoleña',
};

const MESES: Record<string, number> = {
  ENE: 1, ENERO: 1, FEB: 2, FEBRERO: 2, MAR: 3, MARZO: 3, ABR: 4, ABRIL: 4, MAY: 5, MAYO: 5, JUN: 6, JUNIO: 6, JUL: 7, JULIO: 7,
  AGO: 8, AGOSTO: 8, SEP: 9, SEPT: 9, SEPTIEMBRE: 9, SETIEMBRE: 9, OCT: 10, OCTUBRE: 10, NOV: 11, NOVIEMBRE: 11, DIC: 12, DICIEMBRE: 12,
  JAN: 1, APR: 4, AUG: 8, DEC: 12,
};

const dos = (n: number) => String(n).padStart(2, '0');

/** AAAA-MM-DD si la fecha existe de verdad (no 31 de febrero), si no ''. */
export function fechaReal(a: number, m: number, d: number): string {
  if (!a || !m || !d || m > 12 || d > 31) return '';
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d ? `${a}-${dos(m)}-${dos(d)}` : '';
}

/** Edad lógica de una fecha de nacimiento: no en el futuro y menos de 120 años. */
export function nacimientoLogico(iso: string, hoy = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const h = hoy.toISOString().slice(0, 10);
  return iso <= h && Number(iso.slice(0, 4)) > hoy.getUTCFullYear() - 120;
}

/** Fechas impresas: «15 ENERO 1985», «15-ENE-1985», «15/01/1985», «1985-01-15». Devuelve las que existen, en orden. */
export function buscarFechas(texto: string): string[] {
  const t = texto.toUpperCase().replace(/[.,]/g, ' ');
  const out: string[] = [];
  const poner = (f: string) => f && !out.includes(f) && out.push(f);
  for (const m of t.matchAll(/\b(\d{1,2})\s*[-/ ]\s*([A-ZÑ]{3,10})\s*[-/ ]\s*(\d{4})\b/g)) {
    const mes = MESES[m[2]!];
    if (mes) poner(fechaReal(Number(m[3]), mes, Number(m[1])));
  }
  for (const m of t.matchAll(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\b/g)) poner(fechaReal(Number(m[3]), Number(m[2]), Number(m[1])));
  for (const m of t.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) poner(fechaReal(Number(m[1]), Number(m[2]), Number(m[3])));
  return out;
}

/** «DE LA CRUZ» → «De la Cruz»; «MARÍA JOSÉ» → «María José». */
export function nombrePropio(s: string): string {
  const menores = new Set(['DE', 'DEL', 'LA', 'LAS', 'LOS', 'Y']);
  return s
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w, i) => (i > 0 && menores.has(w.toUpperCase()) ? w.toLowerCase() : w.split('-').map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join('-')))
    .join(' ');
}

/** Distancia de edición (para corregir una letra mal leída contra la lista de nombres frecuentes). */
export function distancia(a: string, b: string): number {
  const v = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = v[0]!;
    v[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = v[j]!;
      v[j] = Math.min(v[j]! + 1, v[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return v[b.length]!;
}

/** Une avisos y marca un campo como dudoso una sola vez. */
export function marcar(l: LecturaDoc, campo: CampoLeido, aviso?: string): void {
  if (!l.dudosos.includes(campo)) l.dudosos.push(campo);
  if (aviso && !l.avisos.includes(aviso)) l.avisos.push(aviso);
}

/** Avisos comunes después de leer: nacimiento sin lógica y documento vencido. */
export function revisarLectura(l: LecturaDoc, hoy = new Date()): LecturaDoc {
  const fn = l.datos.fechaNacimiento;
  if (fn && !nacimientoLogico(fn, hoy)) {
    delete l.datos.fechaNacimiento;
    marcar(l, 'fechaNacimiento', 'La fecha de nacimiento leída no es lógica: escríbela a mano.');
  }
  if (l.vencimiento && l.vencimiento < hoy.toISOString().slice(0, 10)) l.avisos.push(`El documento venció el ${l.vencimiento.split('-').reverse().join('/')}.`);
  return l;
}
