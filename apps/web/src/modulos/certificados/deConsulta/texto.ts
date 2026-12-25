import { textoPendiente, type CertDetalle, type OpcionesCert, type PacienteCert, type TipoDeConsulta } from '@ecovita/shared';
import { hora12 } from '../../../lib/horas';
import { letraSexo, plantilla } from '../modal/texto';
import { dmy } from '../util';

/**
 * Texto de la licencia médica y de la constancia de asistencia (con-4): la plantilla se llena sola con lo que el médico
 * pone en los campos. Si escribe algo a mano, solo se cambia el dato que varió, sin tocar lo demás.
 */
export interface FormDeConsulta { dirigido: string; dx: string; inicio: string; dias: string; llegada: string; salida: string; motivo: string }

export const VACIO: FormDeConsulta = { dirigido: '', dx: '', inicio: '', dias: '1', llegada: '', salida: '', motivo: 'consulta médica' };
/** Los campos de un documento ya guardado. */
export const formDe = (d: CertDetalle): FormDeConsulta => ({
  ...VACIO, dirigido: d.dirigido_a ?? '', dx: d.diagnostico ?? '', inicio: d.fecha_inicio?.slice(0, 10) ?? '', dias: String(d.reposo_dias ?? 1), llegada: d.hora_llegada ?? '', salida: d.hora_salida ?? '',
});

/** El último día de reposo: el primero cuenta. */
export function hastaReposo(inicio: string, dias: string) {
  const n = Number(dias);
  if (!inicio || !Number.isInteger(n) || n < 1 || n > 365) return '';
  const f = new Date(`${inicio}T12:00:00Z`);
  f.setUTCDate(f.getUTCDate() + n - 1);
  return f.toISOString().slice(0, 10);
}
/** «las 9:00 a. m.», «la 1:05 p. m.». */
const conArticulo = (h: string) => (h ? `${Number(h.slice(0, 2)) % 12 === 1 ? 'la' : 'las'} ${hora12(h)}` : '');

type Dato = 'dias' | 'inicio' | 'fin' | 'dx' | 'llegada' | 'salida' | 'motivo';
const MARCA: Record<Dato, string> = {
  dias: '[REPOSO_DIAS]', inicio: '[FECHA_INICIO]', fin: '[FECHA_FIN]', dx: '[DIAGNÓSTICO]', llegada: '[HORA_LLEGADA]', salida: '[HORA_SALIDA]', motivo: '[MOTIVO]',
};
/** «…, por diagnóstico de X»: la frase entera va y viene con el dato, porque el diagnóstico es opcional. */
const FRASE_DX = ',?\\s*(?:por|con|due to|with)\\s+(?:el\\s+|an?\\s+)?(?:diagnóstico\\s+de|diagnosis\\s+of)\\s+';
const DX_ES = ', por diagnóstico de ';
const valores = (t: TipoDeConsulta, f: FormDeConsulta, idioma = 'es'): Partial<Record<Dato, string>> => {
  const es = idioma === 'es', n = hastaReposo('2026-01-01', f.dias) ? String(Number(f.dias)) : '', h = (x: string) => (es ? conArticulo(x) : x && hora12(x));
  return t === 'licencia'
    ? { dias: es && n ? `${n} ${n === '1' ? 'día' : 'días'}` : n, inicio: dmy(f.inicio), fin: dmy(hastaReposo(f.inicio, f.dias)), dx: f.dx.trim() }
    : { inicio: dmy(f.inicio), llegada: h(f.llegada), salida: h(f.salida), motivo: f.motivo.trim() };
};

/**
 * El texto y en qué parte está cada dato. Al cambiar un campo se cambia justo esa parte, aunque el campo pase por vacío o el
 * médico haya escrito alrededor. Si corrige a mano la parte misma, pasa a ser suya y al guardar se compara con los campos.
 */
interface Tramo { k: Dato; a: number; b: number; pre: string }
export interface Redaccion { s: string; tramos: Tramo[] }
const parte = (k: Dato, pre: string, v: Partial<Record<Dato, string>>) => (v[k] ? pre + v[k] : pre ? '' : MARCA[k]);

export function redactar(t: TipoDeConsulta, f: FormDeConsulta, bd: OpcionesCert['plantillas'], pac: PacienteCert | null, idioma = 'es'): Redaccion {
  const base = plantilla(t, letraSexo(pac), idioma, bd, pac), v = valores(t, f, idioma), tramos: Tramo[] = [];
  const re = new RegExp(`(${FRASE_DX})?(\\[(?:REPOSO_DIAS\\]${idioma === 'es' ? '(?:\\s*días?)?' : ''}|FECHA_INICIO\\]|FECHA_FIN\\]|DIAGNÓSTICO\\]|HORA_LLEGADA\\]|HORA_SALIDA\\]|MOTIVO\\]))`, 'gi');
  let s = '', desde = 0;
  for (const m of base.matchAll(re)) {
    const k = (Object.keys(MARCA) as Dato[]).find((x) => m[2]!.toUpperCase().startsWith(MARCA[x]))!;
    if (!(k in v)) continue;
    const pre = k === 'dx' ? m[1] ?? '' : '';
    s += base.slice(desde, m.index) + (k === 'dx' ? '' : m[1] ?? '');
    const a = s.length;
    s += parte(k, pre, v);
    tramos.push({ k, a, b: s.length, pre });
    desde = m.index + m[0].length;
  }
  return { s: s + base.slice(desde), tramos };
}
export const textoDe = (...x: Parameters<typeof redactar>) => redactar(...x).s;

/** Pone en el texto los datos de los campos, cada uno en su parte. */
export const actualizar = (r: Redaccion, t: TipoDeConsulta, f: FormDeConsulta) => ponerDatos(r, valores(t, f));
/** Cada dato en su parte; sin dato vuelve su marca. También lo usa el reposo laboral (`modal/reposo.ts`). */
export function ponerDatos(r: Redaccion, v: Partial<Record<Dato, string>>): Redaccion {
  let s = '', desde = 0;
  const tramos = r.tramos.map((x) => {
    s += r.s.slice(desde, x.a);
    const a = s.length;
    s += parte(x.k, x.pre, v);
    desde = x.b;
    return { ...x, a, b: s.length };
  });
  return { s: s + r.s.slice(desde), tramos };
}

/** Lo que el médico escribe a mano: las partes que no tocó se corren; la que tocó deja de llenarse sola. */
export function escribir(r: Redaccion, s: string): Redaccion {
  const min = Math.min(r.s.length, s.length);
  let p = 0, q = 0;
  while (p < min && r.s[p] === s[p]) p++;
  while (q < min - p && r.s[r.s.length - 1 - q] === s[s.length - 1 - q]) q++;
  const fin = r.s.length - q, mas = s.length - r.s.length;
  return { s, tramos: r.tramos.flatMap((x) => (x.b <= p ? [x] : x.a >= fin ? [{ ...x, a: x.a + mas, b: x.b + mas }] : [])) };
}

/** Un documento ya guardado: se busca en su texto dónde está cada dato. En otro idioma no se busca: se corrige a mano. */
export function leer(s: string, t: TipoDeConsulta, f: FormDeConsulta, idioma: string): Redaccion {
  const tramos: Tramo[] = [];
  if (idioma !== 'es') return { s, tramos };
  let desde = 0;
  for (const [k, v] of Object.entries(valores(t, f)) as [Dato, string][]) {
    if (k === 'motivo') continue; // no se guarda aparte
    if (k === 'dx') {
      const i = v ? s.indexOf(v, desde) : -1;
      const pre = i < 0 ? '' : new RegExp(`${FRASE_DX}$`, 'i').exec(s.slice(desde, i))?.[0] ?? '';
      if (i >= 0) tramos.push({ k, a: i - pre.length, b: i + v.length, pre });
      else if (!v && tramos.at(-1)?.k === 'fin') tramos.push({ k, a: desde, b: desde, pre: DX_ES });
      continue;
    }
    const i = v ? s.indexOf(v, desde) : -1;
    if (i < 0) continue;
    desde = i + v.length;
    tramos.push({ k, a: i, b: desde, pre: '' });
  }
  return { s, tramos };
}

/** Lo que dicen los campos y el texto no (o al revés): se avisa antes de firmar. */
export function diferencias(s: string, t: TipoDeConsulta, f: FormDeConsulta, idioma = 'es'): string[] {
  const v = valores(t, f, idioma), faltan = (Object.entries(v) as [Dato, string][]).filter(([k, x]) => k !== 'motivo' && x && !(k === 'dias' && idioma !== 'es' ? new RegExp(`\\b${x}\\b`).test(s) : s.includes(x))).map(([, x]) => `El texto no dice «${x}».`);
  if (!f.dx.trim() && /diagn[oó]s/i.test(s)) faltan.push(t === 'licencia' ? 'Dejaste vacío el diagnóstico, pero el texto habla de uno.' : 'El texto habla de un diagnóstico, y este documento lo lee la empresa o la escuela.');
  return faltan;
}

export interface ErroresDeConsulta { inicio?: string; dias?: string; llegada?: string; salida?: string; texto?: string }
/** Lo mismo que exige la API, dicho en cada campo. */
export function revisar(t: TipoDeConsulta, f: FormDeConsulta, texto: string): ErroresDeConsulta {
  const e: ErroresDeConsulta = {};
  if (!f.inicio) e.inicio = t === 'licencia' ? 'Elige desde qué día empieza el reposo.' : 'Elige el día.';
  if (t === 'licencia') { if (!hastaReposo('2026-01-01', f.dias)) e.dias = 'Escribe de 1 a 365 días.'; } else {
    if (!f.llegada) e.llegada = 'Elige la hora de llegada.';
    if (!f.salida) e.salida = 'Elige la hora de salida.';
    else if (f.llegada && f.salida <= f.llegada) e.salida = 'Tiene que ser después de la llegada.';
  }
  if (!texto.trim()) e.texto = 'Escribe el texto del documento.';
  else if (!Object.keys(e).length && textoPendiente(texto)) e.texto = 'Queda un dato entre corchetes sin completar.';
  return e;
}
