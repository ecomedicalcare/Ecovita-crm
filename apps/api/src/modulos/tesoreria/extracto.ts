import type { Previa } from '@ecovita/shared';
import { monto } from '../gastoexpress/lector';

/**
 * Lectura del extracto bancario (fin-7d1): CSV o texto copiado de la banca en línea (coma, punto y coma o tabulador).
 * Encuentra solo las columnas de fecha, descripción, referencia y monto (o débito / crédito por separado) por el nombre
 * de la cabecera, como las exportan Popular, Banreservas, BHD y Scotiabank; si no las encuentra, la persona las elige.
 */
type Mapa = Previa['mapa'];
const NORM = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const BUSCAR: [keyof Mapa, RegExp][] = [
  ['fecha', /^(fecha|date|fecha (de )?(transaccion|operacion|posteo|valor))/], ['descripcion', /(descrip|concepto|detalle|narrativa|transaccion|movimiento)/],
  ['referencia', /(referencia|ref\b|ref\.|no\.? ?doc|documento|serial|numero|cheque)/], ['debito', /(debito|debe|retiro|cargo|salida)/],
  ['credito', /(credito|haber|deposito|abono|entrada)/], ['monto', /^(monto|importe|valor|amount)/],
];

function partirLinea(l: string, sep: string): string[] {
  const out: string[] = []; let cur = '', q = false;
  for (let i = 0; i < l.length; i++) {
    const ch = l[i]!;
    if (ch === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (ch === sep && !q) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

export function fechaExtracto(s0: string): string | null {
  const s = s0.trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s);
  let y: number, mo: number, d: number;
  if (m) { y = +m[1]!; mo = +m[2]!; d = +m[3]!; } else if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/.exec(s))) { d = +m[1]!; mo = +m[2]!; y = m[3]!.length === 2 ? 2000 + +m[3]! : +m[3]!; } else return null;
  const iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`, t = new Date(`${iso}T12:00:00Z`);
  return t.getUTCDate() === d && t.getUTCMonth() + 1 === mo ? iso : null;
}

/** Monto con signo: «(1,500.00)», «-1500», «1.500,00-». */
function conSigno(s0: string): number | null {
  const s = s0.trim();
  if (!s) return null;
  const neg = /^\(.*\)$/.test(s) || /^-/.test(s) || /-$/.test(s) || /\bdb\b|\bdr\b/i.test(s);
  const v = monto(s);
  return v === null ? null : neg ? -v : v;
}

export function leerExtracto(texto: string, mapa0?: Partial<Mapa>): Previa & { todas: Previa['filas'] } {
  const lineas = texto.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lineas.length) return { columnas: [], mapa: { fecha: -1, descripcion: -1, referencia: -1, monto: -1, debito: -1, credito: -1 }, filas: [], todas: [], total: 0, errores: ['El archivo está vacío.'] };
  const sep = ['\t', ';', ','].map((s) => [s, lineas.slice(0, 5).reduce((a, l) => a + partirLinea(l, s).length, 0)] as const).sort((a, b) => b[1] - a[1])[0]![0];
  // La cabecera es la primera fila (de las 15 primeras) que tenga una columna de fecha reconocible
  let ini = lineas.slice(0, 15).findIndex((l) => partirLinea(l, sep).some((c) => /^fecha|^date/.test(NORM(c))));
  if (ini < 0) ini = 0;
  const columnas = partirLinea(lineas[ini]!, sep), mapa: Mapa = { fecha: -1, descripcion: -1, referencia: -1, monto: -1, debito: -1, credito: -1 };
  for (const [k, re] of BUSCAR) { const i = columnas.findIndex((c, j) => re.test(NORM(c)) && !Object.values(mapa).includes(j)); if (i >= 0) mapa[k] = i; }
  for (const [k, v] of Object.entries(mapa0 ?? {})) if (typeof v === 'number' && v >= -1 && v < columnas.length) mapa[k as keyof Mapa] = v;
  const errores: string[] = [];
  if (mapa.fecha < 0) errores.push('No se encontró la columna de fecha: elígela.');
  if (mapa.monto < 0 && mapa.debito < 0 && mapa.credito < 0) errores.push('No se encontró el monto (o débito / crédito): elígelo.');
  const todas: Previa['filas'] = [];
  if (!errores.length) {
    for (const [n, l] of lineas.slice(ini + 1).entries()) {
      const c = partirLinea(l, sep), f = fechaExtracto(c[mapa.fecha] ?? '');
      if (!f) { if (c.some((x) => /\d/.test(x)) && todas.length && n < lineas.length - ini - 3) errores.push(`Fila ${ini + n + 2}: la fecha «${c[mapa.fecha] ?? ''}» no se entiende.`); continue; }
      let m: number | null;
      if (mapa.monto >= 0) m = conSigno(c[mapa.monto] ?? '');
      else { const d = mapa.debito >= 0 ? monto(c[mapa.debito] ?? '') ?? 0 : 0, k = mapa.credito >= 0 ? monto(c[mapa.credito] ?? '') ?? 0 : 0; m = k - d; }
      if (!m) continue;
      todas.push({ fecha: f, descripcion: (c[mapa.descripcion] ?? '').slice(0, 250), referencia: (c[mapa.referencia] ?? '').slice(0, 120), monto: Math.round(m * 100) / 100 });
    }
    if (!todas.length) errores.push('No se leyó ninguna línea con fecha y monto.');
  }
  return { columnas, mapa, filas: todas.slice(0, 8), todas, total: todas.length, errores: errores.slice(0, 5) };
}
