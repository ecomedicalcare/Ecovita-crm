/**
 * eco-9 (Carlos, 26-dic-2026) · Lo que Eco escribe, puesto como se dice en voz alta: cifras, dinero, horas, fechas y siglas en
 * palabras. Vale para las tres voces (ElevenLabs, la gratuita y la del equipo), así las tres dicen lo mismo.
 */
const UNIDADES = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince',
  'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const DECENAS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const CIENTOS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** `solo` = «veintiuno»; `un` = delante de un nombre masculino («veintiún pesos»); `una` = femenino («veintiuna citas»). */
export type FormaNumero = 'solo' | 'un' | 'una';
const MAYOR = 999_999_999_999;

function hastaMil(n: number, f: FormaNumero): string {
  if (n === 100) return 'cien';
  const c = Math.floor(n / 100), r = n % 100, partes: string[] = [];
  if (c) partes.push(f === 'una' && c > 1 ? CIENTOS[c]!.replace(/os$/, 'as') : CIENTOS[c]!);
  if (r) partes.push(r < 30 ? UNIDADES[r]! : `${DECENAS[Math.floor(r / 10)]}${r % 10 ? ` y ${UNIDADES[r % 10]}` : ''}`);
  const t = partes.join(' ');
  if (r % 10 !== 1 || r === 11) return t;
  if (f === 'una') return t.replace(/uno$/, 'una');
  return f === 'un' ? t.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un') : t;
}

export function numeroEnPalabras(n: number, f: FormaNumero = 'solo'): string {
  if (!Number.isInteger(n) || n < 0 || n > MAYOR) return String(n);
  if (n === 0) return 'cero';
  const millones = Math.floor(n / 1e6), miles = Math.floor((n % 1e6) / 1000), resto = n % 1000, partes: string[] = [];
  if (millones) partes.push(millones === 1 ? 'un millón' : `${numeroEnPalabras(millones, 'un')} millones`);
  if (miles) partes.push(miles === 1 ? 'mil' : `${hastaMil(miles, f === 'una' ? 'una' : 'un')} mil`);
  if (resto) partes.push(hastaMil(resto, f));
  return partes.join(' ');
}

const MASCULINAS = /^(d[ií]as?|programas?|problemas?|sistemas?|mapas?)$/i;
const formaPara = (sigue: string | undefined): FormaNumero =>
  !sigue ? 'solo' : !MASCULINAS.test(sigue) && /(as?|ión|iones|dad|dades)$/i.test(sigue) ? 'una' : 'un';
const aNumero = (t: string) => Number(t.replaceAll(',', ''));
/** «un millón de pesos», pero «mil pesos». */
const de = (n: number) => (n >= 1e6 && n % 1e6 === 0 ? 'de ' : '');

function dinero(cifra: string, uno: string, varios: string, centavo = 'centavo'): string {
  const [ent = '0', dec = ''] = cifra.split('.'), n = aNumero(ent), c = Number(dec.padEnd(2, '0').slice(0, 2));
  return `${numeroEnPalabras(n, 'un')} ${de(n)}${n === 1 ? uno : varios}${c ? ` con ${numeroEnPalabras(c, 'un')} ${c === 1 ? centavo : `${centavo}s`}` : ''}`;
}
function hora(h: number, m: number, tarde: boolean): string {
  const parte = tarde ? (h === 12 && !m ? 'del mediodía' : h === 12 || h < 7 ? 'de la tarde' : 'de la noche') : h === 12 ? 'de la noche' : 'de la mañana';
  return `${numeroEnPalabras(h, 'una')}${m ? ` y ${m === 30 ? 'media' : m === 15 ? 'cuarto' : numeroEnPalabras(m)}` : ''} ${parte}`;
}

/** Cómo se dice una sigla o una palabra; la persona que administra puede cambiarlas. */
export interface Pronunciacion { escrito: string; dicho: string }
export const PRONUNCIACION: readonly Pronunciacion[] = [
  { escrito: 'ITBIS', dicho: 'itebis' }, { escrito: 'e-NCF', dicho: 'e ene ce efe' }, { escrito: 'NCF', dicho: 'ene ce efe' }, { escrito: 'e-CF', dicho: 'e ce efe' }, { escrito: 'PACS', dicho: 'pacs' },
  { escrito: 'DGII', dicho: 'de ge i i' }, { escrito: 'ARS', dicho: 'a erre ese' }, { escrito: 'RNC', dicho: 'erre ene ce' }, { escrito: 'PDF', dicho: 'pe de efe' }, { escrito: 'QR', dicho: 'cu erre' },
  { escrito: 'IA', dicho: 'i a' }, { escrito: 'RX', dicho: 'erre equis' }, { escrito: 'RMN', dicho: 'erre eme ene' }, { escrito: 'CIE-10', dicho: 'cie diez' }, { escrito: 'WhatsApp', dicho: 'uásap' }, { escrito: 'Ctrl + K', dicho: 'control ka' },
];
const literal = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const LETRA = '\\p{L}\\p{N}';

export function paraDecir(texto: string, extra: readonly Pronunciacion[] = PRONUNCIACION): string {
  let t = texto.replaceAll('**', '').replace(/[«»"“”]/g, '').replace(/\s+/g, ' ');
  // Las más largas primero: «e-NCF» antes que «NCF»
  for (const p of [...extra].sort((a, b) => b.escrito.length - a.escrito.length))
    if (p.escrito) t = t.replace(new RegExp(`(?<![${LETRA}])${literal(p.escrito)}(?![${LETRA}])`, 'gu'), () => p.dicho);
  t = t.replace(/\b(\d{1,2}):(\d{2})(?:\s*([apAP])\.?\s?[mM]\b(?:\.(?!\s+\p{Lu}|$))?)?/gu, (_, h: string, m: string, ap?: string) =>
    ap ? hora(Number(h) % 12 || 12, Number(m), ap.toLowerCase() === 'p') : `${numeroEnPalabras(Number(h), 'una')}${Number(m) ? ` y ${numeroEnPalabras(Number(m))}` : ''}`);
  t = t.replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g, (x, d: string, m: string, a: string) => (MESES[Number(m) - 1] ? `${Number(d) === 1 ? 'primero' : numeroEnPalabras(Number(d))} de ${MESES[Number(m) - 1]} de ${numeroEnPalabras(Number(a))}` : x));
  // Los dólares primero: «US$10» también termina en «$10»
  t = t.replace(/US(?:D|\$)\s?(\d[\d,]*(?:\.\d+)?)/g, (_, n: string) => dinero(n, 'dólar', 'dólares')).replace(/(?:RD\$|\$)\s?(\d[\d,]*(?:\.\d+)?)/g, (_, n: string) => dinero(n, 'peso', 'pesos'));
  t = t.replace(/(\d[\d,]*(?:\.\d+)?) pesos?\b/g, (_, n: string) => dinero(n, 'peso', 'pesos'));
  t = t.replace(/(\d[\d,]*)(?:\.(\d+))?\s?%/g, (_, n: string, d?: string) => `${numeroEnPalabras(aNumero(n), 'solo')}${d ? ` punto ${[...d].map((c) => UNIDADES[Number(c)]).join(' ')}` : ''} por ciento`);
  t = t.replace(/(\d[\d,]*\d|\d)(?:\.(\d+))?(?:(\s)(?=(\p{L}+)))?/gu, (_, n: string, d: string | undefined, hueco: string | undefined, sigue: string | undefined) => {
    const v = aNumero(n);
    // Más de nueve cifras seguidas es un código, no una cantidad
    const dicho = !n.includes(',') && n.length > 9 ? [...n].map((c) => UNIDADES[Number(c)]).join(' ') : numeroEnPalabras(v, d ? 'solo' : formaPara(sigue));
    return `${dicho}${d ? ` punto ${[...d].map((c) => UNIDADES[Number(c)]).join(' ')}` : ''}${hueco ?? ''}`;
  });
  return t.replace(/\s+/g, ' ').trim();
}

/** Frases completas, para empezar a hablar con la primera mientras se prepara el resto. Las muy cortas se juntan con la siguiente. */
export function partirFrases(texto: string, tope = 220): string[] {
  const r: string[] = [];
  for (const f of texto.split(/(?<=[.!?…])\s+/).map((x) => x.trim()).filter(Boolean)) {
    if (f.length <= tope) { r.push(f); continue; }
    let va = '';
    for (const p of f.split(/(?<=[,;:])\s+/)) {
      if (va && va.length + p.length > tope) { r.push(va); va = ''; }
      va = va ? `${va} ${p}` : p;
    }
    if (va) r.push(va);
  }
  return r;
}

/** Huella corta de un texto ya puesto como se dice: es el nombre del audio grabado de esa frase (tools/grabar-voz.mjs). */
export function huellaDicho(texto: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
