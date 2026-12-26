import { sumarDias } from '../agenda/comun';
import { sacarFecha } from './fechas';
import { normalizar } from './texto';

/**
 * eco-6 · Separa el «cuándo» del «qué» en una orden: «llamar al laboratorio mañana a las 9» → «Llamar al laboratorio»,
 * mañana, 9:00. Trabaja sobre las palabras originales para que el título quede tal como se escribió.
 */
export interface Palabra { n: string; ini: number; fin: number }
export const separar = (t: string): Palabra[] => [...t.matchAll(/[\p{L}\p{M}\p{N}]+/gu)].map((m) => ({ n: normalizar(m[0]), ini: m.index, fin: m.index + m[0].length })).filter((p) => p.n);

export interface Cuando {
  /** Lo que queda sin la fecha ni la hora, como se escribió. */
  resto: string;
  fecha: string | null;
  hora: string | null;
  /** Dijo «a las 9» sin a. m. ni p. m.: 9:00 es lo más probable, pero no seguro. */
  sinTurno: boolean;
  /** Habló de una fecha que no es un día («la semana que viene»). */
  vaga: boolean;
}

const NUM: Record<string, number> = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12 };
const N = `\\d{1,2}|${Object.keys(NUM).join('|')}`, numero = (t: string) => NUM[t] ?? Number(t);
const TURNO = '(?: ?(a m|p m|am|pm|de la manana|de la tarde|de la noche))?';
const HORA = new RegExp(`^(?:(?:para |como )?a las? )(${N})(?: (\\d{2})| y (media|cuarto))?${TURNO}$`);
const HORA_SUELTA = /^(\d{1,2})(?: (\d{2}))? ?(a m|p m|am|pm|de la manana|de la tarde|de la noche)$/;
const EN = new RegExp(`^(?:en|dentro de) (${N}|media|\\d{3}) (minutos?|horas?|dias?|semanas?)$`);
/** Después de «a las 3» viene esto o un verbo; si viene otra cosa («a las 3 pacientes»), no es una hora. */
const SIGUE = /^(hoy|manana|pasado|el|en|para|de|del|que|y|por|lunes|martes|miercoles|jueves|viernes|sabado|domingo|este|proximo|con|tengo|hay)$|[aei]r(?:me|lo|la|le|se|los|las|les)?$/;
const dos = (n: number) => String(n).padStart(2, '0');

function leerHora(s: string): { hora: string; sinTurno: boolean } | null {
  if (/^(?:al|a) medio ?dia$/.test(s)) return { hora: '12:00', sinTurno: false };
  const a = HORA.exec(s), b = a ? null : HORA_SUELTA.exec(s), m = a ?? b;
  if (!m) return null;
  let h = numero(m[1]!);
  const min = a?.[3] ? (a[3] === 'media' ? 30 : 15) : Number(m[2] ?? 0), turno = a ? a[4] : b![3];
  if (h > 23 || min > 59) return null;
  if (turno) {
    if (h > 12) return null;
    const tarde = turno === 'pm' || turno === 'p m' || turno === 'de la tarde' || turno === 'de la noche';
    h = (h % 12) + (tarde ? 12 : 0);
  } else if (h >= 1 && h <= 6) h += 12; // en una clínica «a las 3» es de la tarde
  return { hora: `${dos(h)}:${dos(min)}`, sinTurno: !turno && numero(m[1]!) <= 12 };
}

export function sacarCuando(texto: string, ahora: string): Cuando {
  const p = separar(texto), usada = p.map(() => false), hoy = ahora.slice(0, 10);
  const trozo = (i: number, j: number) => p.slice(i, j).map((x) => x.n).join(' ');
  const libre = (i: number, j: number) => !usada.slice(i, j).includes(true);
  const usar = (i: number, j: number) => { for (let k = i; k < j; k++) usada[k] = true; };
  /** Trozos de más largo a más corto. */
  const buscar = <T>(f: (s: string, i: number, j: number) => T | null): { v: T; i: number; j: number }[] => {
    const out: { v: T; i: number; j: number }[] = [];
    for (let l = Math.min(9, p.length); l; l--) for (let i = 0; i + l <= p.length; i++) {
      if (!libre(i, i + l) || out.some((x) => i < x.j && x.i < i + l)) continue;
      const v = f(trozo(i, i + l), i, i + l);
      if (v) out.push({ v, i, j: i + l });
    }
    return out;
  };
  let fecha: string | null = null, hora: string | null = null, sinTurno = false, vaga = false;

  const en = buscar((s) => EN.exec(s))[0];
  if (en) {
    const u = en.v[2]!, c = en.v[1] === 'media' ? 0.5 : numero(en.v[1]!);
    if (/^(dia|semana)/.test(u) && c >= 1) { fecha = sumarDias(hoy, c * (u.startsWith('semana') ? 7 : 1)); usar(en.i, en.j); }
    else if (/^(minuto|hora)/.test(u)) {
      const d = new Date(Date.parse(`${ahora.replace(' ', 'T')}Z`) + c * (u.startsWith('hora') ? 3600_000 : 60_000)).toISOString();
      fecha = d.slice(0, 10); hora = d.slice(11, 16); usar(en.i, en.j);
    }
  }
  if (!hora) {
    const h = buscar((s, _i, j) => { const x = leerHora(s); return x && (!p[j] || SIGUE.test(p[j]!.n) || !/^(?:para |como )?a las? \d{1,2}$/.test(s)) ? x : null; })[0];
    if (h) { hora = h.v.hora; sinTurno = h.v.sinTurno; usar(h.i, h.j); }
  }
  if (!fecha) {
    const dias = buscar((s, i, j) => {
      // «por la mañana» es un turno, no el día siguiente; «3 4» solo es fecha si se escribió 3/4
      if (/^manana\b/.test(s) && p[i - 1]?.n === 'la') return null;
      if (/^[\d ]+$/.test(s) && !/^\d{1,2}[/-]\d{1,2}([/-]\d{4})?$/.test(texto.slice(p[i]!.ini, p[j - 1]!.fin))) return null;
      const r = sacarFecha(s.replace(/^para /, '').replace(/ que viene$/, (x) => (/^(?:el )?(?:mes|ano)|semana/.test(s) ? x : '')), hoy);
      return r.texto === '#fecha' ? r.periodo : null;
    });
    // «los pacientes de ayer» dice cuáles, no cuándo hacerlo
    const uno = dias.filter((d) => d.v.desde === d.v.hasta && !(d.v.desde < hoy && /^del?$/.test(p[d.i - 1]?.n ?? ''))), futuras = uno.filter((d) => d.v.desde >= hoy);
    const elegida = futuras.find((d) => d.j === p.length || !libre(d.j, p.length)) ?? futuras.find((d) => d.i === 0) ?? futuras[0] ?? uno[0];
    if (elegida) { fecha = elegida.v.desde; usar(elegida.i, elegida.j); }
    else vaga = dias.some((d) => d.v.desde !== d.v.hasta);
  }
  // Un «para» que se quedó solo delante de la fecha o la hora se va con ella
  p.forEach((x, k) => { if (!usada[k] && (x.n === 'para' || x.n === 'y') && usada[k + 1]) usada[k] = true; });
  let resto = '', fin = 0;
  p.forEach((x, k) => {
    const sep = texto.slice(fin, x.ini);
    if (!usada[k]) resto += (resto ? (k && usada[k - 1] ? ' ' : sep) : '') + texto.slice(x.ini, x.fin);
    fin = x.fin;
  });
  const cola = p.length && !usada[p.length - 1] ? texto.slice(fin).match(/^[)»"!?]+/)?.[0] ?? '' : '';
  return { resto: `${resto}${cola}`.replace(/\s+/g, ' ').trim(), fecha, hora, sinTurno, vaga };
}
