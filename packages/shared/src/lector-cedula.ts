import { buscarFechas, distancia, marcar, nombrePropio, revisarLectura, type LecturaDoc } from './lector-documento.js';
import { cedulaValida } from './pacientes-form.js';
import { direccionCedula, estadoCivilCedula, ocupacionCedula, sangreCedula } from './lector-cedula-datos.js';

/**
 * Cédula dominicana (JCE). Dos caminos: el código de barras del reverso (lectura exacta, si lo trae; *formato por
 * confirmar con cédulas reales*) y el OCR del frente (respaldo). El número se valida con el dígito verificador de la JCE
 * y los nombres se corrigen contra una lista de nombres y apellidos frecuentes (si se corrigió, queda marcado).
 */

/** «00112345678» o con espacios / guiones → «001-1234567-8». */
export const formatoCedula = (d: string) => `${d.slice(0, 3)}-${d.slice(3, 10)}-${d.slice(10, 11)}`;

const A_NUM: Record<string, string> = { O: '0', Q: '0', D: '0', I: '1', L: '1', '|': '1', Z: '2', S: '5', B: '8', G: '6' };

/** Busca un número de cédula válido (11 dígitos con su dígito verificador) en un texto leído. */
export function buscarCedula(texto: string): { cedula: string; valida: boolean } | null {
  const t = texto.toUpperCase();
  let dudosa: string | null = null;
  for (const m of t.matchAll(/[0-9OQDILZSBG|]{3}[\s-]*[0-9OQDILZSBG|]{7}[\s-]*[0-9OQDILZSBG|]/g)) {
    const d = m[0].replace(/[\s-]/g, '').replace(/[^0-9]/g, (c) => A_NUM[c] ?? c);
    if (!/^\d{11}$/.test(d)) continue;
    if (cedulaValida(d)) return { cedula: formatoCedula(d), valida: true };
    dudosa ??= formatoCedula(d);
  }
  return dudosa ? { cedula: dudosa, valida: false } : null;
}

// Nombres y apellidos frecuentes en República Dominicana (para corregir una letra mal leída; no limita lo que se escribe).
const sinAcentos = (w: string) => w.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const FRECUENTES = new Map(
  ('JUAN JOSE LUIS CARLOS MIGUEL ANGEL PEDRO RAFAEL FRANCISCO MANUEL RAMON JESUS ANTONIO JORGE JULIO VICTOR DANIEL DAVID ' +
    'ALBERTO FERNANDO ROBERTO RICARDO EDUARDO ENRIQUE ANDRES FELIX HECTOR WILSON WILLIAM JOHAN JONATHAN KELVIN ERICK ' +
    'MARIA ROSA ANA CARMEN JUANA ALTAGRACIA MERCEDES MARGARITA YOLANDA FRANCISCA DOMINGA ELIZABETH YESENIA YOKASTA ' +
    'CRISTINA PATRICIA CAROLINA ANDREA MARTHA MARTA ISABEL LUZ ESTHER GLORIA TERESA LUCIA LAURA PAOLA DAYANA NICOLE ' +
    'RODRIGUEZ PEREZ GARCIA MARTINEZ GOMEZ SANCHEZ FERNANDEZ DIAZ HERNANDEZ LOPEZ GONZALEZ RAMIREZ REYES CRUZ JIMENEZ ' +
    'SANTANA ROSARIO MEDINA PEÑA GUZMAN CASTILLO VASQUEZ VARGAS ALMONTE NUÑEZ DE LA ROSA BATISTA TAVERAS POLANCO MEJIA ' +
    'FELIZ MATOS MORA ORTIZ ABREU CABRERA MORENO TORRES ENCARNACION FAMILIA GUERRERO CUEVAS FLORES SOTO HERRERA ' +
    'MARTE PAULINO DE LEON BAEZ CORDERO CONTRERAS ALVAREZ RIVERA MENDEZ RAMOS ACOSTA MOTA SOSA RIVAS VALDEZ ESPINAL').split(/\s+/).map((f) => [sinAcentos(f), f] as const),
);

/** Corrige cada palabra contra la lista (distancia 1 en palabras de 5 letras o más) y le devuelve la «Ñ» si la perdió. */
export function corregirNombre(s: string): { texto: string; corregido: boolean } {
  let corregido = false;
  const palabras = s.toUpperCase().replace(/[^A-ZÁÉÍÓÚÑÜ -]/g, '').split(/\s+/).filter(Boolean).map((w) => {
    if (w.includes('-')) return w; // apellido compuesto («LOPEZ-PENHA»): tal cual
    const k = sinAcentos(w);
    const exacta = FRECUENTES.get(k);
    if (exacta) return exacta;
    if (w.length < 5) return w;
    for (const [kf, f] of FRECUENTES) {
      if (Math.abs(kf.length - k.length) <= 1 && distancia(k, kf) === 1) return (corregido = true), f;
    }
    return w;
  });
  return { texto: nombrePropio(palabras.join(' ')), corregido };
}

// Etiquetas con las letras que el OCR suele confundir («Apeilido», «N0mbre»)
const ETIQ_NOMBRE = /^(N[O0]MBRES?|N[O0]MBRE\(S\))\b[:\s]*/;
const ETIQ_APELLIDO = /^(AP[EI][L1I]{1,2}[I1L]D[O0]S?)\b[:\s]*/;
const ETIQUETAS = /\b(REPUBLICA|DOMINICANA|JUNTA|CENTRAL|ELECTORAL|CEDULA|IDENTIDAD|FECHA|NACIMIENTO|LUGAR|SEXO|SANGRE|ESTADO|CIVIL|OCUPACION|EXPIRACION|VENCE|NACIONALIDAD|FIRMA)\b/;

// Una línea con forma de nombre: solo letras (y guion: «LOPEZ-PENHA»), de 1 a 4 palabras, que no sea etiqueta ni otro dato
const NOMBREISH = /^[A-ZÑ]{3,}(?:[ -][A-ZÑ]{2,}){0,3}$/;
const NO_NOMBRE = /\b(SANTO|DOMINGO|SANTIAGO|CASAD|SOLTER|UNION|DIVORC|VIUD|MEDIC|ESTUDIANTE|INGENIER|DOMINICAN|VIGENCIA|PRESIDENTE)/;
const comoNombre = (x: string) => NOMBREISH.test(x) && !ETIQUETAS.test(x) && !NO_NOMBRE.test(x);

/** Hasta `n` líneas seguidas con forma de nombre desde `i` (salta hasta 2 líneas de ruido antes, como «A» o «PU ps»). */
function lineasNombre(ls: string[], i: number, n: number): string {
  const out: string[] = [];
  for (let j = i; j < ls.length && out.length < n; j++) {
    const x = ls[j]!;
    if (comoNombre(x)) out.push(x);
    else if (out.length || ETIQUETAS.test(x) || ETIQ_NOMBRE.test(x) || ETIQ_APELLIDO.test(x) || j - i >= 2) break;
  }
  return out.join(' ');
}

/**
 * Nombre y apellidos del frente. Calibrado con cédulas reales (21-nov-2026): la nueva trae «Nombre» y «Apellido» con el
 * valor debajo (los apellidos en una o dos líneas) y el OCR a veces pierde una de las etiquetas; la anterior no tiene
 * etiqueta: el nombre va abajo, en dos líneas (nombres y apellidos).
 */
function nombresCedula(ls: string[]): { nombre: string; apellido: string; sinEtiqueta: boolean } {
  const iN = ls.findIndex((x) => ETIQ_NOMBRE.test(x)), iA = ls.findIndex((x) => ETIQ_APELLIDO.test(x));
  const enLinea = (i: number, re: RegExp) => { const r = ls[i]!.replace(re, '').trim(); return comoNombre(r) ? r : ''; };
  let nombre = iN >= 0 ? enLinea(iN, ETIQ_NOMBRE) || lineasNombre(ls, iN + 1, 1) : '';
  // Apellidos: en la línea de la etiqueta o debajo, en una o dos líneas («OZUNA» / «VICENTE»)
  const enA = iA >= 0 ? enLinea(iA, ETIQ_APELLIDO) : '';
  let apellido = iA >= 0 ? (enA ? [enA, lineasNombre(ls, iA + 1, 1)].filter(Boolean).join(' ') : lineasNombre(ls, iA + 1, 2)) : '';
  if (!nombre && iA >= 0) for (let j = iA - 1; j >= Math.max(0, iA - 3); j--) if (comoNombre(ls[j]!)) { nombre = ls[j]!; break; }
  if (!apellido && nombre && iN >= 0) apellido = lineasNombre(ls, ls.indexOf(nombre, iN) + 1, 2);
  // Sin etiquetas: la cédula anterior (nombre abajo). Si es un reverso (colegio, residencia, zona MRZ) no hay nombre que tomar
  const reverso = ls.some((x) => /COLEGIO|REGISTRO DE NAC|RESIDENCIA|MUNICIPIO|PRESIDENTE|<</.test(x));
  if (iN < 0 && iA < 0 && !reverso) {
    for (let j = ls.length - 2; j >= 0; j--) if (comoNombre(ls[j]!) && comoNombre(ls[j + 1]!)) return { nombre: ls[j]!, apellido: ls[j + 1]!, sinEtiqueta: true };
  }
  return { nombre, apellido, sinEtiqueta: false };
}

/** Lee el texto del frente de la cédula (OCR completo, y si hace falta el de la zona del número). */
export function leerTextoCedula(texto: string, textoNumero = '', hoy = new Date()): LecturaDoc {
  const l: LecturaDoc = { fuente: 'ocr', datos: {}, dudosos: [], avisos: [] };
  const ls = texto.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/\r?\n/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const c = buscarCedula(textoNumero) ?? buscarCedula(texto);
  if (c) {
    l.datos.cedula = c.cedula;
    if (!c.valida) marcar(l, 'cedula', 'El número de cédula no cuadra con el dígito verificador de la JCE: compáralo.');
  } else marcar(l, 'cedula');
  const nn = nombresCedula(ls);
  for (const campo of ['nombre', 'apellido'] as const) {
    const v = nn[campo].replace(/[^A-Z -]/g, '').trim();
    if (v.length < 2) { marcar(l, campo); continue; }
    const r = corregirNombre(v);
    l.datos[campo] = r.texto;
    if (r.corregido) marcar(l, campo, 'Se corrigieron letras del nombre: verifica que esté bien escrito.');
    if (nn.sinEtiqueta) marcar(l, campo, 'El nombre se tomó de la parte de abajo de la cédula: verifica cuál es el nombre y cuál el apellido.');
  }
  const fechas = buscarFechas(ls.join('\n'));
  const fn = fechas.find((f) => f < hoy.toISOString().slice(0, 10));
  if (fn) l.datos.fechaNacimiento = fn; else marcar(l, 'fechaNacimiento');
  const sx = ls.join(' ').match(/\bSEXO\s*[:.]?\s*([MF])\b/) ?? ls.join(' ').match(/(?:^|\s)([MF])(?=\s+(?:[ABO]{1,2}[+-]|SOLTER|CASAD|UNION))/);
  if (sx) l.datos.sexo = sx[1]!; else marcar(l, 'sexo');
  l.datos.nacionalidad = 'Dominicana';
  // El resto del formulario (lo que traiga): sangre, estado civil y ocupación del frente; dirección del reverso
  const todo = ls.join('\n');
  const extra = { tipoSangre: sangreCedula(todo), estadoCivil: estadoCivilCedula(todo), ocupacion: ocupacionCedula(ls, l.datos.sexo), direccion: direccionCedula(ls) };
  for (const [k, v] of Object.entries(extra) as [keyof typeof extra, string][]) if (v) l.datos[k] = v;
  // Dirección incompleta (sin sector o municipio: el OCR perdió parte del reverso): a verificar; gana otra lectura completa
  if (extra.direccion && extra.direccion.split(', ').length < 3) marcar(l, 'direccion', 'La dirección del reverso salió incompleta: complétala.');
  return revisarLectura(l, hoy);
}

/**
 * Código de barras del reverso: el formato de la JCE está *por confirmar con cédulas reales*. Se toma el número de
 * cédula válido que traiga; los demás datos se completan con el OCR del frente.
 */
export function leerBarrasCedula(contenido: string, hoy = new Date()): LecturaDoc | null {
  const c = buscarCedula(contenido.replace(/[^0-9A-Z\s-]/gi, ' '));
  if (!c?.valida) return null;
  const l: LecturaDoc = { fuente: 'barras', datos: { cedula: c.cedula, nacionalidad: 'Dominicana' }, dudosos: [], avisos: [] };
  const f = buscarFechas(contenido)[0];
  if (f) l.datos.fechaNacimiento = f;
  return revisarLectura(l, hoy);
}

/** Junta dos lecturas: la primera manda en lo que leyó bien; la segunda completa lo que falta o estaba dudoso. */
export function unirLecturas(a: LecturaDoc, b: LecturaDoc | null): LecturaDoc {
  if (!b) return a;
  const out: LecturaDoc = { ...a, datos: { ...a.datos }, dudosos: [...a.dudosos], avisos: [...a.avisos] };
  for (const [k, v] of Object.entries(b.datos) as [keyof LecturaDoc['datos'], string][]) {
    if (!out.datos[k] || (out.dudosos.includes(k) && !b.dudosos.includes(k))) {
      out.datos[k] = v;
      if (!b.dudosos.includes(k)) out.dudosos = out.dudosos.filter((d) => d !== k);
    }
  }
  return out;
}
