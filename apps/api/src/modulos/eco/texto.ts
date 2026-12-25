import { GRUPOS, VACIAS } from './palabras';

/**
 * eco-1 · Cómo lee Eco una pregunta: sin tildes ni signos, sin palabras que no aportan, cada palabra por su raíz y con
 * los sinónimos de la clínica («cuadre» = «cierre»). Todo local: no sale nada a ningún servicio.
 */
export const normalizar = (t: string) =>
  t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9#]+/g, ' ').trim();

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

/** Palabras con peso de una frase, ya en su forma común y sin repetir. */
export function palabrasDe(texto: string): string[] {
  const out = new Set<string>();
  for (const p of normalizar(texto).split(' ')) {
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
 * Lo que se guarda de una pregunta sin respuesta: sin correos, sin números largos (cédulas, teléfonos) y sin los nombres
 * propios que se escriben con mayúscula en medio de la frase o después de «paciente».
 */
export function limpiarPregunta(t: string): string {
  return t
    .replace(/[\p{C}\s]+/gu, ' ')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/gu, '[correo]')
    .replace(/\+?\d[\d\s().-]{5,}\d/gu, '[número]')
    .replace(/(?<=[\p{L}\d,] )(\p{Lu}\p{Ll}+)(?: (?:de |del |la |los )*\p{Lu}\p{Ll}+)*/gu, (m) => (palabrasDe(m).some((p) => RAICES_CONOCIDAS.has(p)) ? m : '[nombre]'))
    .trim()
    .slice(0, 200);
}
