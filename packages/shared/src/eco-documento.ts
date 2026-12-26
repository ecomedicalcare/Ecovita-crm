/**
 * eco-7b · El formato sencillo (un Markdown corto) de lo que escribe la IA de Eco. Se lee una sola vez, aquí, y de estos
 * bloques salen la pantalla y el PDF: así el documento descargado es el mismo que se vio. Lo que no se reconoce queda como
 * texto; nunca es HTML.
 */
export interface TrozoEco { t: string; b?: true; i?: true; codigo?: true; url?: string }
export type BloqueEco =
  | { tipo: 'titulo'; nivel: 1 | 2 | 3; trozos: TrozoEco[] }
  | { tipo: 'parrafo' | 'cita'; trozos: TrozoEco[] }
  | { tipo: 'lista'; orden: boolean; desde: number; items: { trozos: TrozoEco[]; nivel: number }[] }
  | { tipo: 'tabla'; cabeza: TrozoEco[][]; filas: TrozoEco[][][] }
  | { tipo: 'codigo'; texto: string }
  | { tipo: 'raya' };

const EN_LINEA = /(\*\*(?=\S)(.+?)(?<=\S)\*\*)|(`([^`]+)`)|(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\))|((?<![\w*])\*(?=[^\s*])([^*]+?)(?<=\S)\*(?![\w*]))/g;
export function trozosDe(s: string): TrozoEco[] {
  const out: TrozoEco[] = [];
  let fin = 0;
  for (const m of s.matchAll(EN_LINEA)) {
    if (m.index > fin) out.push({ t: s.slice(fin, m.index) });
    if (m[2] !== undefined) out.push({ t: m[2], b: true });
    else if (m[4] !== undefined) out.push({ t: m[4], codigo: true });
    else if (m[6] !== undefined) out.push({ t: m[6], url: m[7]! });
    else out.push({ t: m[9]!, i: true });
    fin = m.index + m[0].length;
  }
  if (fin < s.length) out.push({ t: s.slice(fin) });
  return out;
}

const LISTA = /^(\s*)(?:[-*•]|(\d{1,3})[.)])\s+(.*)$/, TITULO = /^(#{1,6})\s+(.+?)\s*#*$/, RAYA = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const esFila = (l: string | undefined) => !!l && l.includes('|') && l.trim().length > 1;
const SEPARA = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const celdas = (l: string) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => trozosDe(c.trim()));

export function bloquesDe(texto: string): BloqueEco[] {
  const l = texto.replace(/\r\n?/g, '\n').split('\n'), out: BloqueEco[] = [];
  let parrafo: string[] = [];
  const cerrar = () => { if (parrafo.length) out.push({ tipo: 'parrafo', trozos: trozosDe(parrafo.join('\n')) }); parrafo = []; };
  for (let i = 0; i < l.length; i++) {
    const s = l[i]!;
    if (!s.trim()) { cerrar(); continue; }
    if (/^\s*```/.test(s)) {
      cerrar();
      const c: string[] = [];
      while (++i < l.length && !/^\s*```/.test(l[i]!)) c.push(l[i]!);
      out.push({ tipo: 'codigo', texto: c.join('\n') });
      continue;
    }
    const t = TITULO.exec(s);
    if (t) { cerrar(); out.push({ tipo: 'titulo', nivel: Math.min(3, t[1]!.length) as 1 | 2 | 3, trozos: trozosDe(t[2]!) }); continue; }
    if (RAYA.test(s)) { cerrar(); out.push({ tipo: 'raya' }); continue; }
    if (esFila(s) && SEPARA.test(l[i + 1] ?? '')) {
      cerrar();
      const cabeza = celdas(s), filas: TrozoEco[][][] = [];
      i++;
      while (esFila(l[i + 1])) { const f = celdas(l[++i]!); filas.push(cabeza.map((_, k) => f[k] ?? [])); }
      out.push({ tipo: 'tabla', cabeza, filas });
      continue;
    }
    if (/^\s*>/.test(s)) {
      cerrar();
      const c = [s];
      while (/^\s*>/.test(l[i + 1] ?? '')) c.push(l[++i]!);
      out.push({ tipo: 'cita', trozos: trozosDe(c.map((x) => x.replace(/^\s*>\s?/, '')).join('\n')) });
      continue;
    }
    const it = LISTA.exec(s);
    if (it) {
      cerrar();
      const items = [], orden = it[2] !== undefined;
      for (let m: RegExpExecArray | null = it; m; m = LISTA.exec(l[i + 1] ?? ''), m && i++) {
        // Una lista numerada y otra de puntos, al mismo nivel, son dos listas
        if (!m[1] && (m[2] !== undefined) !== orden) { i--; break; }
        items.push({ trozos: trozosDe(m[3]!), nivel: Math.min(2, Math.floor(m[1]!.length / 2)) });
      }
      out.push({ tipo: 'lista', orden, desde: Number(it[2] ?? 1), items });
      continue;
    }
    parrafo.push(s.trim());
  }
  cerrar();
  return out;
}
/** Sin marcas: para leerlo en voz alta o copiarlo a un correo. */
export const sinMarcas = (texto: string) => texto.replace(/^#{1,6}\s+/gm, '').replace(/\*\*|`/g, '').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1');
