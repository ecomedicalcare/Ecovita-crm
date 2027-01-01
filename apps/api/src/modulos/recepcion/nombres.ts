import { NOMBRES_COMUNES } from '../eco/nombres';
import { TAMBIEN_PALABRA, TRATO, UNEN, nombresDe, palabras, tapar, type Palabra, type Tapado } from '../eco/tapar';
import { ADJETIVO, CLINICAS, deLinea } from '../ia/tapar-clinico';

/**
 * Ronda 4 · Los nombres de un mensaje de chat. Un paciente escribe sin mayúsculas («soy yokasti paredes»), así que además de lo que
 * ya busca Eco y el tapado clínico se tapa lo que va detrás de «soy», «me llamo» o «a nombre de», y el apellido que sigue a un nombre.
 */
const PRESENTA = /\b(soy|(?:me|se) llam[oa]|nombre es|(?:a|en) nombre de|le habla|my name is)\s+/giu;
const CORTA = new Set(('y e o a en el un una uno quiero quisiera queria necesito necesita deseo busco con sin para por tengo tiene que me mi mis le les su sus pero es soy estoy ando vivo puedo cedula telefono celular numero correo cita '
  + 'como mas hoy manana and i want need my to for the a an').split(' '));
const VACIAS = new Set('para con sin por una uno los las del que como mas paciente pacientes medico medica doctor doctora clinica salud ley'.split(' '));
const apellido = (p: Palabra, pac: ReadonlySet<string>) => !UNEN.has(p.n) && !VACIAS.has(p.n) && (pac.has(p.n) || NOMBRES_COMUNES.has(p.n) || TAMBIEN_PALABRA.has(p.n));

export function deChat(t: string, pac: ReadonlySet<string>): string[] {
  const out: string[] = [];
  for (const m of t.matchAll(PRESENTA)) {
    const desde = m.index + m[0].length, ps = palabras(t.slice(desde)), a = ps[0];
    if (!a || /\S/.test(t.slice(desde, desde + a.desde)) || CORTA.has(a.n) || UNEN.has(a.n) || TRATO.has(a.n)) continue;
    // «Soy diabética», «soy alérgico»: un antecedente. Tras «me llamo» siempre va un nombre
    if (/^soy/i.test(m[0]) && !NOMBRES_COMUNES.has(a.n) && !pac.has(a.n) && (ADJETIVO.test(a.n) || CLINICAS.has(a.n))) continue;
    let fin = a.hasta;
    for (let k = 1, n = 1; k < ps.length && n < 4 && !ps[k]!.corte && !CORTA.has(ps[k]!.n); k++) if (!UNEN.has(ps[k]!.n)) { fin = ps[k]!.hasta; n++; }
    out.push(t.slice(desde + a.desde, desde + fin));
  }
  const ps = palabras(t);
  for (let i = 0; i < ps.length - 1; i++) {
    const a = ps[i]!;
    if (!NOMBRES_COMUNES.has(a.n) || UNEN.has(a.n)) continue;
    let j = i;
    for (let k = i + 1; k < ps.length && k - j <= 3 && !ps[k]!.corte; k++) { if (UNEN.has(ps[k]!.n)) continue; if (apellido(ps[k]!, pac)) j = k; else break; }
    if (j > i) { out.push(t.slice(a.desde, ps[j]!.hasta)); i = j; }
  }
  return out;
}

/** Si la base no contesta, falla y no sale nada. */
export function taparFrase(texto: string): Promise<Tapado> {
  // Una palabra clínica suelta («la barriga») no se tapa aunque un paciente se apellide así: sin ella no se entiende la frase
  const vale = (n: string) => { const p = palabras(n); return p.length > 1 || !CLINICAS.has(p[0]?.n ?? ''); };
  return tapar([texto], [], { fechas: true, buscar: async (t, pac) => [...deChat(t, pac), ...(await nombresDe(t, pac)).filter(vale), ...deLinea(t, pac, [])] });
}
