import { buscarFechas, distancia, marcar, nombrePropio, revisarLectura, type LecturaDoc } from './lector-documento.js';
import { cedulaValida } from './pacientes-form.js';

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
  const palabras = s.toUpperCase().replace(/[^A-ZÁÉÍÓÚÑÜ ]/g, '').split(/\s+/).filter(Boolean).map((w) => {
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

const ETIQ_NOMBRE = /^(NOMBRES?|NOMBRE\(S\))\b[:\s]*/;
const ETIQ_APELLIDO = /^(APELLIDOS?)\b[:\s]*/;
const ETIQUETAS = /\b(REPUBLICA|DOMINICANA|JUNTA|CENTRAL|ELECTORAL|CEDULA|IDENTIDAD|FECHA|NACIMIENTO|LUGAR|SEXO|SANGRE|ESTADO|CIVIL|OCUPACION|EXPIRACION|VENCE|NACIONALIDAD|FIRMA)\b/;

/** Valor de una etiqueta: lo que sigue en la misma línea o, si no hay, la línea siguiente. */
function trasEtiqueta(ls: string[], re: RegExp): string {
  for (let i = 0; i < ls.length; i++) {
    const m = ls[i]!.match(re);
    if (!m) continue;
    const resto = ls[i]!.slice(m[0].length).trim();
    if (resto.length >= 2 && !ETIQUETAS.test(resto)) return resto;
    const sig = ls[i + 1];
    if (sig && !ETIQUETAS.test(sig) && !ETIQ_NOMBRE.test(sig) && !ETIQ_APELLIDO.test(sig)) return sig;
  }
  return '';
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
  for (const [campo, re] of [['nombre', ETIQ_NOMBRE], ['apellido', ETIQ_APELLIDO]] as const) {
    const v = trasEtiqueta(ls, re).replace(/[^A-Z ]/g, '').trim();
    if (v.length < 2) { marcar(l, campo); continue; }
    const r = corregirNombre(v);
    l.datos[campo] = r.texto;
    if (r.corregido) marcar(l, campo, 'Se corrigieron letras del nombre: verifica que esté bien escrito.');
  }
  const fechas = buscarFechas(ls.join('\n'));
  const fn = fechas.find((f) => f < hoy.toISOString().slice(0, 10));
  if (fn) l.datos.fechaNacimiento = fn; else marcar(l, 'fechaNacimiento');
  const sx = ls.join(' ').match(/\bSEXO\s*[:.]?\s*([MF])\b/) ?? ls.join(' ').match(/(?:^|\s)([MF])(?=\s+(?:[ABO]{1,2}[+-]|SOLTER|CASAD|UNION))/);
  if (sx) l.datos.sexo = sx[1]!; else marcar(l, 'sexo');
  l.datos.nacionalidad = 'Dominicana';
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
