import { NOMBRES_COMUNES } from './nombres';
import { GRUPOS, VACIAS } from './palabras';

/**
 * eco-1 · Cómo lee Eco una pregunta: sin tildes ni signos, sin palabras que no aportan, cada palabra por su raíz y con
 * los sinónimos de la clínica («cuadre» = «cierre»). Todo local: no sale nada a ningún servicio.
 */
export const normalizar = (t: string) =>
  t.replace(/\[(?:nombre|número|correo)\]/g, ' ').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9#]+/g, ' ').trim();

const FINALES = ['iendo', 'ando', 'aron', 'ieron', 'adas', 'ados', 'idas', 'idos', 'ada', 'ado', 'ida', 'ido', 'amos', 'emos', 'ar', 'er', 'ir', 'an', 'en', 'as', 'es', 'os', 'a', 'e', 'o', 's'];

/** Raíz aproximada: «cobro», «cobrar», «cobrada» → «cobr». Nunca deja menos de 4 letras (salvo el plural). */
export function raiz(p: string): string {
  if (p.startsWith('#') || /\d/.test(p)) return p;
  for (const f of FINALES) if (p.endsWith(f) && p.length - f.length >= 4) return p.slice(0, -f.length);
  return p.endsWith('s') && p.length >= 4 ? p.slice(0, -1) : p;
}

/** raíz → raíz de la primera palabra de su grupo. */
const CANON = new Map<string, string>();
for (const g of GRUPOS) for (const p of g) if (!CANON.has(raiz(p))) CANON.set(raiz(p), raiz(g[0]!));
export const RAICES_CONOCIDAS: ReadonlySet<string> = new Set(CANON.keys());

/**
 * eco-17 (Carlos, 28-dic-2026) · Las mismas palabras que dicen cosas distintas se separan antes de comparar: un «reporte
 * médico» es el informe de un estudio (PACS), un «reporte de ventas» es de Finanzas, y los «resultados» de un paciente
 * no son el «estado de resultados». Se aplica igual a la pregunta y a las frases de la guía. Recibe el texto normalizado.
 */
const DE_IMAGEN = '(?:imagen|imagenes|estudio|sonografia|sono|ecografia|ultrasonido|radiografia|rayos x|rx|placa|tomografia|mamografia|resonancia|doppler|paciente)';
const REPORTE_MEDICO = new RegExp(`\\breportes? (?:(medicos?|clinicos?|radiologicos?)|(?=(?:de|del|para) (?:(?:un|una|la|el|mi) )?${DE_IMAGEN}\\b))`, 'g');
export const distinguir = (t: string) => (/\b(ocupacional|salud|empresas?|visita)\b/.test(t) ? t : t.replace(REPORTE_MEDICO, 'informe medico ')).replace(/ {2,}/g, ' ').trim()
  .replace(/\bestados? de resultados?\b/g, 'estadoresultado').replace(/\bbase de datos\b/g, 'basededatos').replace(/\b(copias? de seguridad|backup)\b/g, 'respaldo')
  .replace(/\b(rayos x|rx|placas?)\b/g, 'radiografia');

/** Palabras con peso de una frase, ya en su forma común y sin repetir. */
export function palabrasDe(texto: string): string[] {
  const out = new Set<string>();
  // «Cuánto debo» y «a quién le debo» hablan de deudas de la clínica; «qué debo hacer», no
  for (const p of distinguir(normalizar(texto)).replace(/\b(cuanto|quien)( les?)? (?:debo|debemos)\b(?! \w+[aei]r\b)/g, '$1 pordeber').split(' ')) {
    if (!p || VACIAS.has(p)) continue;
    const r = raiz(p);
    out.add(CANON.get(r) ?? r);
  }
  return [...out];
}
export const canonica = (r: string) => CANON.get(r) ?? r;

/** ¿Se diferencian en una letra (cambiada, de más, de menos o dos cruzadas)? Dos letras si la palabra es larga. */
export function parecidas(a: string, b: string): boolean {
  const tope = Math.min(a.length, b.length) >= 8 ? 2 : 1;
  if (Math.abs(a.length - b.length) > tope) return false;
  let prev2: number[] = [], prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const fila = [i];
    for (let j = 1; j <= b.length; j++) {
      const igual = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j]! + 1, fila[j - 1]! + 1, prev[j - 1]! + igual);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2]! + 1);
      fila.push(v);
    }
    prev2 = prev; prev = fila;
  }
  return prev[b.length]! <= tope;
}

/**
 * Lo que se guarda de una pregunta sin respuesta: sin correos, sin números largos (cédulas, teléfonos, expedientes) y sin
 * nombres. Es nombre lo que coincide con un paciente registrado (`pacientes`, lo busca registro.ts), un nombre común, lo
 * desconocido con mayúscula en medio de la frase o en mayúsculas, y lo desconocido que sigue a un nombre.
 */
const UNEN = new Set(['de', 'del', 'la', 'las', 'los', 'y']);
export const desconocida = (p: string) => p.length > 2 && !/\d/.test(p) && !VACIAS.has(p) && !CANON.has(raiz(p));
export function limpiarPregunta(t: string, pacientes: ReadonlySet<string> = new Set()): string {
  const s = t.replace(/[\p{C}\s]+/gu, ' ').trim()
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/gu, '[correo]')
    .replace(/\+?\d[\d\s().-]{3,}\d/gu, '[número]');
  const todoMayus = s === s.toUpperCase();
  let previo = false;
  const out: string[] = [], pal = s.split(' ');
  pal.forEach((w, i) => {
    const p = normalizar(w), nueva = desconocida(p), letras = w.replace(/[^\p{L}]/gu, '');
    const inicial = /^\p{Lu}/u.test(letras), mayus = !todoMayus && letras.length > 2 && letras === letras.toUpperCase();
    const nombre = !/^\[/.test(w) && p !== '' && (pacientes.has(p) || (NOMBRES_COMUNES.has(p) && (nueva || inicial)) || (nueva && (mayus || (inicial && !todoMayus && i > 0)))
      || (previo && (nueva || (inicial && !todoMayus && !VACIAS.has(p)))));
    // «de la Cruz»: las palabras que unen se van con el nombre si lo que sigue también es nombre
    const une = previo && UNEN.has(p) && pal.slice(i + 1, i + 3).some((x) => { const n = normalizar(x); return pacientes.has(n) || NOMBRES_COMUNES.has(n) || (/^\p{Lu}/u.test(x) && desconocida(n)); });
    if (nombre || une) { if (!previo) out.push('[nombre]'); previo = true; return; }
    out.push(w); previo = false;
  });
  return out.join(' ').slice(0, 200);
}
