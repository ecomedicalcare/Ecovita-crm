import { NACIONALIDAD_ISO3, fechaReal, marcar, nombrePropio, revisarLectura, type LecturaDoc } from './lector-documento.js';
import { cedulaValida } from './pacientes-form.js';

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
  // «[DDOM…», «1DDOM…»: el OCR suele estropear la primera letra del documento de identidad
  // Solo cuentan las líneas que traen «<» de verdad (no los signos de una línea de ruido que limpiar() pasa a «<»)
  const ls = texto.split(/\r?\n/).filter((r) => /[<«‹]/.test(r)).map(limpiar)
    .map((l) => (/^P/.test(l) ? l : l.replace(/^.{0,2}D[O0]M(?=[A-Z0-9<])/, 'IDDOM'))).filter((l) => l.length >= 25 && (l.match(/</g)?.length ?? 0) >= 2);
  const ajustar = (l: string, n: number) => (l.length >= n ? l.slice(0, n) : l.padEnd(n, '<'));
  for (let i = 0; i + 1 < ls.length; i++) {
    if (ls[i]!.length >= 40 && ls[i + 1]!.length >= 40 && /^P/.test(ls[i]!)) return { tipo: 'TD3', lineas: [ajustar(ls[i]!, 44), ajustar(ls[i + 1]!, 44)] };
  }
  for (let i = 0; i + 2 < ls.length; i++) {
    if ([ls[i]!, ls[i + 1]!, ls[i + 2]!].every((l) => l.length >= 28 && l.length <= 34) && /^[IAC]/.test(ls[i]!)) {
      return { tipo: 'TD1', lineas: [ajustar(ls[i]!, 30), ajustar(ls[i + 1]!, 30), ajustar(ls[i + 2]!, 30)] };
    }
  }
  // Documento de identidad con la línea de nombres ilegible (sombra, dedo): bastan las 2 primeras (número y fechas)
  for (let i = 0; i + 1 < ls.length; i++) {
    if (/^ID[A-Z<]{3}/.test(ls[i]!) && [ls[i]!, ls[i + 1]!].every((l) => l.length >= 28 && l.length <= 34) && !/^P/.test(ls[i]!)) {
      return { tipo: 'TD1', lineas: [ajustar(ls[i]!, 30), ajustar(ls[i + 1]!, 30), '<'.repeat(30)] };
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

/**
 * Número de documento de un TD1 (ICAO 9303-5 §4.2.2): si no cabe en sus 9 posiciones, la 15 lleva «<» y el resto del
 * número más su dígito de control siguen en los datos opcionales. La cédula dominicana lo usa: la nueva lleva el número
 * de serie («CV02576767») y, después, la cédula; la anterior lleva la cédula completa partida («402208112<813»).
 */
function numeroTd1(a: string): { numero: string; cd: string; opcional: string } {
  if (a[14] !== '<') return { numero: a.slice(5, 14), cd: a[14]!, opcional: a.slice(15) };
  const resto = a.slice(15).split('<')[0] ?? '';
  return { numero: a.slice(5, 14) + resto.slice(0, -1), cd: resto.slice(-1), opcional: a.slice(16 + resto.length) };
}

/** Cédula dominicana en la línea 1 de un TD1 «DOM»: la que cuadre con el dígito verificador de la JCE. */
function cedulaTd1(numero: string, opcional: string): string {
  for (const c of [num(numero), ...(num(opcional).match(/\d{11}/g) ?? [])]) {
    const d = c.replace(/\D/g, '');
    if (d.length === 11 && cedulaValida(d)) return `${d.slice(0, 3)}-${d.slice(3, 10)}-${d.slice(10)}`;
  }
  return '';
}

/**
 * Línea 2 de un TD1 por su forma (nacimiento + control, sexo, vencimiento + control, país) y no por posición: si el OCR
 * agregó o perdió una letra («0608026mM380…», «72111163M…») los campos se siguen encontrando. Prefiere la lectura cuyos
 * dígitos de control cuadran.
 */
function linea2Td1(b: string): { fn: string; cdFn: string; sexo: string; venc: string; cdVenc: string; nac: string } {
  const pos = { fn: num(b.slice(0, 6)), cdFn: num(b[6]!), sexo: b[7]!, venc: num(b.slice(8, 14)), cdVenc: num(b[14]!), nac: let_(b.slice(15, 18)) };
  const hallados: (typeof pos)[] = [];
  for (let i = 0; i + 18 <= b.length; i++) {
    const m = b.slice(i).match(/^([0-9A-Z]{6})([0-9A-Z])[A-Z]?([MFX<])([0-9A-Z]{6})([0-9A-Z])([A-Z<]{3})/);
    if (m) hallados.push({ fn: num(m[1]!), cdFn: num(m[2]!), sexo: m[3]!, venc: num(m[4]!), cdVenc: num(m[5]!), nac: let_(m[6]!) });
  }
  const ok = (x: typeof pos) => String(digitoMrz(x.fn)) === x.cdFn && String(digitoMrz(x.venc)) === x.cdVenc;
  return [pos, ...hallados].find(ok) ?? hallados.find((x) => String(digitoMrz(x.venc)) === x.cdVenc) ?? hallados[0] ?? pos;
}

/**
 * Línea 2 de un pasaporte (TD3) por posición y, si el OCR la corrió una letra (perdió o agregó un carácter), por su forma:
 * nacimiento + control, sexo, vencimiento + control. Gana la que cuadre con sus dígitos de control.
 */
function linea2Td3(b: string) {
  const arma = (i: number) => ({ numero: b.slice(0, 9), cdNum: num(b[9] ?? ''), nac: let_(b.slice(i - 3, i)), fn: num(b.slice(i, i + 6)), cdFn: num(b[i + 6] ?? ''),
    sexo: b[i + 7] ?? '', venc: num(b.slice(i + 8, i + 14)), cdVenc: num(b[i + 14] ?? ''), opcional: b.slice(i + 15, i + 29) });
  const pos = arma(13), cand = [pos];
  for (let i = 11; i <= 16; i++) if (i !== 13 && /^[MFX<]$/.test(b[i + 7] ?? '')) cand.push(arma(i));
  const bien = (x: typeof pos) => String(digitoMrz(x.fn)) === x.cdFn && String(digitoMrz(x.venc)) === x.cdVenc;
  return cand.find(bien) ?? cand.find((x) => /^[MF]$/.test(x.sexo) && String(digitoMrz(x.fn)) === x.cdFn) ?? pos;
}

/** Lee la MRZ de un pasaporte (TD3) o de un documento TD1. null si no hay zona MRZ en el texto. */
export function leerMrz(texto: string, hoy = new Date()): LecturaDoc | null {
  const z = lineasMrz(texto);
  if (!z) return null;
  const l: LecturaDoc = { fuente: 'mrz', datos: {}, dudosos: [], avisos: [] };
  let numero: string, cdNum: string, nac: string, fn: string, cdFn: string, sexo: string, venc: string, cdVenc: string, nom: string, opcional = '';
  if (z.tipo === 'TD3') {
    const [a, b] = z.lineas as [string, string];
    nom = a.slice(5);
    ({ numero, cdNum, nac, fn, cdFn, sexo, venc, cdVenc, opcional } = linea2Td3(b));
    // País: el de la línea 2 y, si el OCR lo estropeó («DON»), el del emisor de la línea 1 (P<DOM…)
    if (!NACIONALIDAD_ISO3[nac.replace(/</g, '')] && NACIONALIDAD_ISO3[let_(a.slice(2, 5))]) nac = let_(a.slice(2, 5));
  } else {
    const [a, b, c] = z.lineas as [string, string, string];
    ({ numero, cd: cdNum, opcional } = numeroTd1(a)); cdNum = num(cdNum);
    ({ fn, cdFn, sexo, venc, cdVenc, nac } = linea2Td1(b)); nom = c;
  }
  // El número puede llevar letras y números: se prueba tal cual y, si no cuadra, con las letras dudosas pasadas a número
  const okCrudo = String(digitoMrz(numero)) === cdNum, okNum = String(digitoMrz(num(numero))) === cdNum;
  const n = (okCrudo || !okNum ? numero : num(numero)).replace(/</g, '');
  const campo = z.tipo === 'TD3' ? 'pasaporte' : 'cedula';
  const dom = z.tipo === 'TD1' && let_(z.lineas[0]!.slice(2, 5)) === 'DOM';
  if (dom) { // cédula dominicana: el número que va al formulario es la cédula, validada con el dígito de la JCE
    const ced = cedulaTd1(numero, opcional);
    if (ced) l.datos.cedula = ced; else marcar(l, 'cedula', 'No se encontró un número de cédula válido en el reverso: cópialo del frente.');
  } else {
    if (n) l.datos[campo] = n;
    if (!n || !(okCrudo || okNum)) marcar(l, campo, 'El número del documento no cuadra con su dígito de control: compáralo con el documento.');
  }
  // Pasaporte dominicano: el «número personal» de la zona de lectura es la cédula (402-3135855-3); se toma si cuadra con la JCE
  if (z.tipo === 'TD3' && let_(nac) === 'DOM') { const ced = cedulaTd1('', opcional); if (ced) l.datos.cedula = ced; }
  const { apellido, nombre } = nombres(nom);
  if (apellido) l.datos.apellido = apellido; else marcar(l, 'apellido');
  if (nombre) l.datos.nombre = nombre; else marcar(l, 'nombre');
  // La línea de nombres tiene un largo fijo: si termina en letra, el nombre quedó recortado («DAVID<ANT»)
  if (nombre && !/<$/.test(nom)) marcar(l, 'nombre', 'El nombre está recortado en la zona de lectura del reverso: complétalo con el frente.');
  const fnIso = fechaMrz(fn, true, hoy);
  // Solo se llena si cuadra su dígito de control: una fecha mal leída no debe llegar al formulario
  if (fnIso && String(digitoMrz(fn)) === cdFn) l.datos.fechaNacimiento = fnIso;
  else marcar(l, 'fechaNacimiento', 'La fecha de nacimiento de la zona de lectura no se pudo confirmar: tómala del frente.');
  const s = sexo === 'M' || sexo === 'F' ? sexo : '';
  if (s) l.datos.sexo = s; else marcar(l, 'sexo');
  const pais = nac.replace(/</g, '');
  if (pais) l.datos.nacionalidad = NACIONALIDAD_ISO3[pais] ?? pais;
  if (!NACIONALIDAD_ISO3[pais]) marcar(l, 'nacionalidad');
  const v = fechaMrz(venc, false, hoy);
  if (v && String(digitoMrz(venc)) === cdVenc) l.vencimiento = v;
  return revisarLectura(l, hoy);
}
