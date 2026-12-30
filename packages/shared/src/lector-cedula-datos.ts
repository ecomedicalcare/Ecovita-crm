import { nombrePropio } from './lector-documento.js';

/**
 * Datos de la cédula que completan el resto del formulario (pedido de Carlos, 21-nov-2026): tipo de sangre, estado civil
 * y ocupación (frente) y la dirección (reverso: dirección de residencia, sector y municipio). Calibrado con cédulas
 * reales nuevas y anteriores. Reciben las líneas ya en mayúsculas y sin tildes; devuelven '' si no lo encuentran.
 */

/** «SANGRE: O+», «SANGRE QQ+» (la O se lee como Q) o, en la cédula nueva, el grupo junto al estado civil («SOLTERO 🩸A+»; la gota a veces sale como «6»). */
export function sangreCedula(texto: string): string {
  const m = texto.match(/SANGRE\s*:?\s*([ABO0Q]{1,2})\s*([+-])/) ?? texto.match(/(?:SOLTER|CASAD|UNION LIBRE|DIVORCIAD|VIUD)[OA]?\b[^\n]{0,6}?\b(AB|A|B|O|0)\s*([+-])/);
  if (!m) return '';
  const g = m[1]!;
  const grupo = g.includes('A') && g.includes('B') ? 'AB' : g.includes('A') ? 'A' : g.includes('B') ? 'B' : 'O';
  return `${grupo}${m[2]}`;
}

const CIVIL: [RegExp, string][] = [[/\bSOLTER[OA]\b/, 'soltero'], [/\bCASAD[OA]\b/, 'casado'], [/\bUNION LIBRE\b/, 'union_libre'], [/\bDIVORCIAD[OA]\b/, 'divorciado'], [/\bVIUD[OA]\b/, 'viudo']];
/** Estado civil con las claves del formulario (soltero, casado, union_libre, divorciado, viudo). */
export function estadoCivilCedula(texto: string): string {
  return CIVIL.find(([re]) => re.test(texto))?.[1] ?? '';
}

const VALOR = /^[A-ZÑ][A-ZÑ() ]{2,60}$/;
/** Ocupación: en la misma línea de la etiqueta («OCUPACION: MEDICO(A)») o en una de las 2 siguientes (la nueva). */
export function ocupacionCedula(ls: string[], sexo = ''): string {
  const i = ls.findIndex((x) => /^OCUPACI[OÓ]N\b/.test(x));
  if (i < 0) return '';
  const resto = ls[i]!.replace(/^OCUPACI[OÓ]N\b(\s*[UY]\s*OFICIO)?\s*:?\s*/, '').trim();
  const v = [resto, ls[i + 1] ?? '', ls[i + 2] ?? ''].find((x) => VALOR.test(x) && !/VIGENCIA|FECHA|EXPIRACION/.test(x)) ?? '';
  // «MEDICO(A)»: según el sexo
  const limpio = v.replace(/O\(A\)/g, sexo === 'F' ? 'A' : 'O').replace(/\([AO]\)/g, '').trim();
  return limpio ? nombrePropio(limpio) : '';
}

const ETIQ_REVERSO = /COLEGIO|EGISTRO|NACIMIENTO|CODIGO POSTAL|SECTOR|MUNICIPIO|RESIDENCIA|CEDULA|PRESIDENTE|JAQUEZ|LIRANZO|JCE/;
/** Un valor del reverso: al menos una palabra de 3 letras, sin etiquetas ni la zona MRZ. */
const valorReverso = (x: string) => x.length >= 5 && /[A-ZÑ]{3}/.test(x) && !ETIQ_REVERSO.test(x) && !x.includes('<') && /^[A-ZÑ0-9 .,/#-]+$/.test(x);

/** Dirección del reverso: dirección de residencia, sector y municipio, en ese orden («Juan Bosch Casa 17, La Javilla, Santo Domingo Norte»). */
export function direccionCedula(ls: string[]): string {
  const i = ls.findIndex((x) => /RESIDENCIA/.test(x));
  if (i < 0) return '';
  const partes: string[] = [];
  for (let j = i + 1; j < ls.length && j <= i + 12 && partes.length < 3; j++) {
    const x = ls[j]!;
    if (/<</.test(x)) break; // empieza la zona MRZ (la firma del presidente de la JCE puede salir en medio: se salta)
    if (valorReverso(x)) partes.push(nombrePropio(x.replace(/\s+/g, ' ')));
  }
  return partes.join(', ');
}

/**
 * Nacionalidad según el sexo del paciente, en los dos sentidos (Carlos, 30-dic-2026: la Agenda no la ajustaba al sexo):
 * M «Dominicana» → «Dominicano», «Española» → «Español», «Francesa» → «Francés»; F «Dominicano» → «Dominicana»,
 * «Alemán» → «Alemana», «Inglés» → «Inglesa». Las que no cambian (Estadounidense, Belga) quedan igual; sin sexo, igual.
 */
export function nacionalidadSegunSexo(nac: string, sexo: string): string {
  const t = nac.trim();
  if (!t || (sexo !== 'M' && sexo !== 'F')) return t;
  const masc: Record<string, string> = { alemana: 'Alemán', española: 'Español', belga: 'Belga', croata: 'Croata', israelita: 'Israelita' };
  const fem: Record<string, string> = { 'alemán': 'Alemana', aleman: 'Alemana', 'español': 'Española', espanol: 'Española' };
  if (sexo === 'M') {
    const e = masc[t.toLowerCase()];
    if (e) return e;
    if (!/a$/i.test(t)) return t;
    if (/esa$/i.test(t)) return t.replace(/esa$/i, 'és');
    return t.replace(/a$/i, 'o');
  }
  const e = fem[t.toLowerCase()];
  if (e) return e;
  if (/[eé]s$/i.test(t)) return t.replace(/[eé]s$/i, 'esa');
  return /o$/i.test(t) ? t.replace(/o$/i, 'a') : t;
}
