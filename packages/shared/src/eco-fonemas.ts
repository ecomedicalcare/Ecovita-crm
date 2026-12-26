/**
 * eco-9 · Del español escrito a los sonidos que entiende Kokoro, la voz gratuita (docs/plan-eco-gratis.md). El español se lee
 * como se escribe, así que basta con sus reglas: no hace falta el diccionario de espeak-ng, que es GPL. Seseo, como se habla
 * en República Dominicana. El texto llega ya sin cifras ni siglas (`paraDecir`).
 */
/** Palabras que se dicen pegadas a la siguiente, sin acento. */
const ATONAS = new Set('el la los las lo le les me te se nos de del al a en con por sin y e o u que si su sus tu tus mi mis ni'.split(' '));
/** Con un acento apenas marcado. */
const TENUES = new Set('para como cuando donde desde hasta entre sobre bajo pero'.split(' '));
const AGUDA = /[áéíóú]/, VOCAL = /[aeiouáéíóúü]/, FUERTE = /[aeoáéóíú]/;
const LLANA: Record<string, string> = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' };

const base = (c: string) => LLANA[c] ?? c;

interface Sonido { s: string; /** Es el centro de una sílaba. */ v?: boolean; /** Lleva la tilde escrita. */ t?: boolean }

/** Letras → sonidos, todavía sin acento. `antes` = lo último que sonó, para la b, la d y la g. */
function sonidos(p: string, antes: string): Sonido[] {
  const r: Sonido[] = [], pon = (s: string, x: Partial<Sonido> = {}) => { r.push({ s, ...x }); };
  const ultimo = () => r.at(-1)?.s ?? antes;
  /** b, d, g suenan fuertes al empezar o tras n, m; si no, suaves. */
  const suave = (fuerte: string, floja: string) => pon(/[nmŋ]$/.test(ultimo()) || !ultimo() ? fuerte : floja);
  for (let i = 0; i < p.length; i++) {
    const c = p[i]!, n = p[i + 1] ?? '', d = p[i + 2] ?? '';
    if (VOCAL.test(c)) {
      const cerrada = c === 'i' || c === 'u' || c === 'ü';
      // i, u sin tilde junto a otra vocal: semivocal
      if (cerrada && VOCAL.test(n) && base(n) !== base(c) && !/[bcdfgpt][lr]$/.test(p.slice(Math.max(0, i - 2), i))) { if (!r.at(-1)?.v || /[ɪʊ]$/.test(ultimo())) { pon(c === 'i' ? 'j' : 'w'); continue; } }
      if (cerrada && r.at(-1)?.v && !/[ɪʊ]/.test(ultimo()) && FUERTE.test(p[i - 1] ?? '')) { pon(c === 'i' ? 'ɪ' : 'ʊ'); continue; }
      pon(base(c), { v: true, t: AGUDA.test(c) });
      continue;
    }
    switch (c) {
      case 'h': break;
      case 'b': case 'v': case 'w': if (c === 'w') pon('w'); else suave('b', 'β'); break;
      case 'c': if (n === 'h') { pon('ʧ'); i++; } else if (/[eiéí]/.test(n)) { if (ultimo() !== 's' || !i) pon('s'); } else { pon('k'); if (n === 'k') i++; } break;
      case 'd': if (n) suave('d', 'ð'); else pon('d'); break;
      case 'g':
        if (/[eiéí]/.test(n)) pon('x');
        else { suave('ɡ', 'ɣ'); if (n === 'u' && /[eiéí]/.test(d)) i++; }
        break;
      case 'j': pon('x'); break;
      case 'l': if (n === 'l') { pon('ʝ'); i++; } else pon('l'); break;
      case 'n': pon(/[bvpm]/.test(n) ? 'm' : n === 'g' ? 'ŋ' : 'n'); break;
      case 'ñ': pon('ɲ'); break;
      case 'q': pon('k'); if (n === 'u') i++; break;
      case 'r': if (n === 'r') { pon('r'); i++; } else pon(!i || /[nls]$/.test(p[i - 1]!) ? 'r' : 'ɾ'); break;
      case 'x': if (i) pon('k'); pon('s'); break;
      case 'y': if (!n) { if (r.at(-1)?.v) pon('ɪ'); else pon('i', { v: true }); } else pon(VOCAL.test(n) ? 'ʝ' : 'i', { v: !VOCAL.test(n) }); break;
      case 'z': pon('s'); break;
      default: if (/[fkmpst]/.test(c)) pon(c);
    }
  }
  return r;
}

function palabra(p: string, antes: string, sigue: string): { dicho: string; ultimo: string } {
  const s = sonidos(p, antes);
  // «un paciente» suena «um paciente»
  if (s.at(-1)?.s === 'n' && /^[bvpm]/.test(sigue)) s.at(-1)!.s = 'm';
  const centros = s.flatMap((x, i) => (x.v ? [i] : []));
  const ultimo = s.at(-1)?.s ?? antes;
  if (!centros.length || ATONAS.has(p)) return { dicho: s.map((x) => x.s).join(''), ultimo };
  const escrita = centros.findIndex((i) => s[i]!.t);
  const fuerte = escrita >= 0 ? escrita : /[aeiouns]$/.test(p) ? Math.max(0, centros.length - 2) : centros.length - 1;
  // En las palabras largas, un acento menor de dos en dos hasta llegar al fuerte
  centros.forEach((i, k) => {
    if (k === fuerte) {
      const abierta = s[i]!.s === 'e' && /^[nŋ]$/.test(s[i + 1]?.s ?? '') && !!s[i + 2] && !s[i + 2]!.v;
      s[i]!.s = `${TENUES.has(p) ? 'ˌ' : 'ˈ'}${abierta ? 'ɛ' : s[i]!.s}`;
    } else if (k % 2 === 0 && k < fuerte - 1) s[i]!.s = `ˌ${s[i]!.s}`;
  });
  return { dicho: s.map((x) => x.s).join(''), ultimo };
}

/** Kokoro escribe estos diptongos con una sola letra. */
const DIPTONGOS: readonly [RegExp, string][] = [[/eɪ/g, 'A'], [/aɪ/g, 'I'], [/aʊ/g, 'W'], [/oʊ/g, 'O']];

export function fonemas(texto: string): string {
  let r = '', antes = '';
  const trozos = texto.toLowerCase().normalize('NFC').match(/\p{L}+|\s+|[^\s\p{L}]/gu) ?? [];
  for (const [i, t] of trozos.entries()) {
    if (/^\s+$/.test(t)) { if (r && !r.endsWith(' ')) r += ' '; } else if (/^\p{L}/u.test(t)) {
      const x = palabra(t, antes, /^\s+$/.test(trozos[i + 1] ?? '') ? trozos[i + 2] ?? '' : '');
      r += x.dicho; antes = x.ultimo;
    } else if (/[.,;:!?…]/.test(t)) { r = r.trimEnd() + t; antes = ''; } else if (/[()\-–—/]/.test(t)) { r = `${r.trimEnd()}, `; antes = ''; }
  }
  return DIPTONGOS.reduce((a, [de, a2]) => a.replace(de, a2), r).replace(/(, )+/g, ', ').trim();
}

/** Los números que Kokoro asigna a cada sonido (de su config.json; solo los que usa el español). */
const FICHAS: Readonly<Record<string, number>> = {
  ' ': 16, ';': 1, ':': 2, ',': 3, '.': 4, '!': 5, '?': 6, '…': 10, A: 24, I: 25, O: 31, W: 39, a: 43, b: 44, c: 45, d: 46, e: 47, f: 48, i: 51, j: 52, k: 53,
  l: 54, m: 55, n: 56, o: 57, p: 58, r: 60, s: 61, t: 62, u: 63, w: 65, x: 66, 'ˈ': 156, 'ˌ': 157, 'ɛ': 86, 'ɡ': 92, 'ɣ': 139, 'ɪ': 102, 'ʊ': 135,
  'ʝ': 103, 'ŋ': 112, 'ɲ': 114, 'ɾ': 125, 'ʧ': 133, 'β': 75, 'ð': 81,
};
export const TOPE_FONEMAS = 500;
export const fichas = (f: string): number[] => [...f].flatMap((c) => FICHAS[c] ?? []);
