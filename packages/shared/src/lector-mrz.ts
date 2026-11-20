import { NACIONALIDAD_ISO3, fechaReal, marcar, nombrePropio, revisarLectura, type LecturaDoc } from './lector-documento.js';

/**
 * Zona MRZ (ICAO 9303): las 2 líneas de 44 caracteres del pasaporte (TD3) o las 3 de 30 de un documento de identidad
 * (TD1). Cada dato numérico lleva su dígito de control (pesos 7-3-1); si no cuadra, el campo queda marcado para verificar.
 */
const PESOS = [7, 3, 1];
const valor = (c: string) => (c === '<' ? 0 : /\d/.test(c) ? Number(c) : c.charCodeAt(0) - 55);

/** Dígito de control MRZ de un campo. */
export function digitoMrz(campo: string): number {
  let s = 0;
  for (let i = 0; i < campo.length; i++) s += valor(campo[i]!) * PESOS[i % 3]!;
  return s % 10;
}

// El OCR confunde letras y números: en los campos numéricos se corrigen hacia número y en los de letras hacia letra.
const A_NUM: Record<string, string> = { O: '0', Q: '0', D: '0', I: '1', L: '1', Z: '2', S: '5', B: '8', G: '6', T: '7' };
const A_LET: Record<string, string> = { '0': 'O', '1': 'I', '2': 'Z', '5': 'S', '8': 'B', '6': 'G' };
const num = (s: string) => s.replace(/[A-Z]/g, (c) => A_NUM[c] ?? c);
const let_ = (s: string) => s.replace(/\d/g, (c) => A_LET[c] ?? c);

/** Limpia una línea leída: mayúsculas, sin espacios; «‹», ««» y otros signos pasan a «<». */
function limpiar(l: string): string {
  return l
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[«‹(\[{]/g, '<')
    .replace(/[^A-Z0-9<]/g, '<');
}

/** Encuentra las líneas MRZ dentro del texto del OCR. */
export function lineasMrz(texto: string): { tipo: 'TD3' | 'TD1'; lineas: string[] } | null {
  const ls = texto.split(/\r?\n/).map(limpiar).filter((l) => l.length >= 25 && (l.match(/</g)?.length ?? 0) >= 2);
  const ajustar = (l: string, n: number) => (l.length >= n ? l.slice(0, n) : l.padEnd(n, '<'));
  for (let i = 0; i + 1 < ls.length; i++) {
    if (ls[i]!.length >= 40 && ls[i + 1]!.length >= 40 && /^P/.test(ls[i]!)) return { tipo: 'TD3', lineas: [ajustar(ls[i]!, 44), ajustar(ls[i + 1]!, 44)] };
  }
  for (let i = 0; i + 2 < ls.length; i++) {
    if ([ls[i]!, ls[i + 1]!, ls[i + 2]!].every((l) => l.length >= 28 && l.length <= 34) && /^[IAC]/.test(ls[i]!)) {
      return { tipo: 'TD1', lineas: [ajustar(ls[i]!, 30), ajustar(ls[i + 1]!, 30), ajustar(ls[i + 2]!, 30)] };
    }
  }
  // Un pasaporte con las líneas un poco cortas o largas: tomar las 2 últimas largas
  const largas = ls.filter((l) => l.length >= 38);
  if (largas.length >= 2) return { tipo: 'TD3', lineas: largas.slice(-2).map((l) => ajustar(l, 44)) };
  return null;
}

function nombres(campo: string): { apellido: string; nombre: string } {
  const [ap = '', no = ''] = let_(campo).replace(/<+$/, '').split('<<');
  const limpio = (s: string) => nombrePropio(s.replace(/<+/g, ' ').replace(/[^A-ZÑ ]/g, '').trim());
  return { apellido: limpio(ap), nombre: limpio(no) };
}

/** AAMMDD → AAAA-MM-DD. Nacimiento: si el año de 2 cifras supera el actual es del siglo pasado; vencimiento: siglo actual. */
function fechaMrz(s: string, nacimiento: boolean, hoy: Date): string {
  if (!/^\d{6}$/.test(s)) return '';
  const aa = Number(s.slice(0, 2));
  const actual = hoy.getUTCFullYear() % 100;
  const anio = nacimiento ? (aa > actual ? 1900 : 2000) + aa : 2000 + aa;
  return fechaReal(anio, Number(s.slice(2, 4)), Number(s.slice(4, 6)));
}

/** Lee la MRZ de un pasaporte (TD3) o de un documento TD1. null si no hay zona MRZ en el texto. */
export function leerMrz(texto: string, hoy = new Date()): LecturaDoc | null {
  const z = lineasMrz(texto);
  if (!z) return null;
  const l: LecturaDoc = { fuente: 'mrz', datos: {}, dudosos: [], avisos: [] };
  let numero: string, cdNum: string, nac: string, fn: string, cdFn: string, sexo: string, venc: string, cdVenc: string, nom: string;
  if (z.tipo === 'TD3') {
    const [a, b] = z.lineas as [string, string];
    nom = a.slice(5);
    numero = b.slice(0, 9); cdNum = num(b[9]!); nac = let_(b.slice(10, 13)); fn = num(b.slice(13, 19)); cdFn = num(b[19]!);
    sexo = b[20]!; venc = num(b.slice(21, 27)); cdVenc = num(b[27]!);
  } else {
    const [a, b, c] = z.lineas as [string, string, string];
    numero = a.slice(5, 14); cdNum = num(a[14]!); fn = num(b.slice(0, 6)); cdFn = num(b[6]!); sexo = b[7]!;
    venc = num(b.slice(8, 14)); cdVenc = num(b[14]!); nac = let_(b.slice(15, 18)); nom = c;
  }
  // El número puede llevar letras y números: se prueba tal cual y, si no cuadra, con las letras dudosas pasadas a número
  const okCrudo = String(digitoMrz(numero)) === cdNum, okNum = String(digitoMrz(num(numero))) === cdNum;
  const n = (okCrudo || !okNum ? numero : num(numero)).replace(/</g, '');
  const campo = z.tipo === 'TD3' ? 'pasaporte' : 'cedula';
  if (n) l.datos[campo] = n;
  if (!n || !(okCrudo || okNum)) marcar(l, campo, 'El número del documento no cuadra con su dígito de control: compáralo con el documento.');
  const { apellido, nombre } = nombres(nom);
  if (apellido) l.datos.apellido = apellido; else marcar(l, 'apellido');
  if (nombre) l.datos.nombre = nombre; else marcar(l, 'nombre');
  const fnIso = fechaMrz(fn, true, hoy);
  if (fnIso) l.datos.fechaNacimiento = fnIso;
  if (!fnIso || String(digitoMrz(fn)) !== cdFn) marcar(l, 'fechaNacimiento', 'La fecha de nacimiento no cuadra con su dígito de control.');
  const s = sexo === 'M' || sexo === 'F' ? sexo : '';
  if (s) l.datos.sexo = s; else marcar(l, 'sexo');
  const pais = nac.replace(/</g, '');
  if (pais) l.datos.nacionalidad = NACIONALIDAD_ISO3[pais] ?? pais;
  if (!NACIONALIDAD_ISO3[pais]) marcar(l, 'nacionalidad');
  const v = fechaMrz(venc, false, hoy);
  if (v && String(digitoMrz(venc)) === cdVenc) l.vencimiento = v;
  return revisarLectura(l, hoy);
}
