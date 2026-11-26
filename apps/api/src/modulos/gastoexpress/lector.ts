import { ncfGastoValido, type GxDatos, type GxMetodo, redondear2 } from '@ecovita/shared';

/**
 * Lector propio de Gasto Express (gxLeerTexto / gxSanear del CRM): entiende un dictado («gasté mil quinientos en gasolina,
 * tarjeta») o el texto que sale del OCR del teléfono sin IA, y limpia lo que devuelva la IA (tipos, rangos y formatos).
 */
export const hoyRD = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const diasAtras = (n: number) => new Date(Date.now() - 4 * 3600_000 - n * 86400_000).toISOString().slice(0, 10);
export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');

const UNID: Record<string, number> = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12,
  trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23,
  veinticinco: 25, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200,
  trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 };

/** «dos mil quinientos pesos» → 2500 (lo que entrega el dictado cuando no pone dígitos). */
export function numeroPalabras(t: string): number | null {
  const m = new RegExp(`\\b((?:(?:${Object.keys(UNID).join('|')}|mil|y)\\s*)+)\\s*(?:pesos|rd|\\$)`).exec(t);
  if (!m) return null;
  let total = 0, actual = 0, hay = false;
  for (const w of m[1]!.trim().split(/\s+/)) {
    if (w === 'mil') { total += (actual || 1) * 1000; actual = 0; hay = true; } else if (UNID[w]) { actual += UNID[w]!; hay = true; }
  }
  return hay ? total + actual : null;
}

/** «1,500.50», «1.500,50», «1500», «RD$ 2,000» → número. */
export function monto(s0: string): number | null {
  let s = s0.replace(/[^\d.,]/g, '');
  if (!s) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = Number(s);
  return Number.isFinite(n) ? redondear2(n) : null;
}

export function leerTexto(txt: string, esOcr = false): GxDatos {
  const t = norm(txt);
  const d: GxDatos = { es_comprobante: true, fecha: hoyRD(), proveedor: '', rnc: '', ncf: '', subtotal: 0, itbis: 0, total: 0, metodo_pago: 'desconocido', pendiente: false, concepto_id: 0, descripcion: '', confianza: 35 };
  const ncf = /\b([be])[\s-]?(\d{2})[\s-]?(\d{8}|\d{10})\b/i.exec(txt);
  if (ncf) { const c = `${ncf[1]!.toUpperCase()}${ncf[2]}${ncf[3]}`; if (ncfGastoValido(c)) d.ncf = c; }
  const rnc = /\brnc[^\d]{0,6}([\d-]{9,13})/i.exec(txt) ?? /\b(\d{3}-?\d{5}-?\d)\b/.exec(txt);
  if (rnc) { const r = rnc[1]!.replace(/\D/g, ''); if (r.length === 9 || r.length === 11) d.rnc = r; }
  const f = /\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})\b/.exec(txt);
  if (f) {
    const y = f[3]!.length === 2 ? 2000 + Number(f[3]) : Number(f[3]), iso = `${y}-${f[2]!.padStart(2, '0')}-${f[1]!.padStart(2, '0')}`;
    if (!Number.isNaN(Date.parse(`${iso}T12:00:00Z`)) && new Date(`${iso}T12:00:00Z`).getUTCDate() === Number(f[1])) d.fecha = iso;
  } else if (/anteayer|antier/.test(t)) d.fecha = diasAtras(2);
  else if (/\bayer\b/.test(t)) d.fecha = diasAtras(1);
  if (d.fecha > hoyRD()) d.fecha = hoyRD();
  const num = '((?:rd\\$?|\\$)?\\s?\\d[\\d.,]*)';
  if (esOcr) {
    for (const linea of txt.split(/\r?\n/)) {
      const l = norm(linea);
      let m: RegExpExecArray | null;
      if ((m = new RegExp(`\\b(total\\s*(a\\s*pagar|general|rd)?|monto\\s*total|neto\\s*a\\s*pagar)\\b[^\\d]*${num}\\s*$`).exec(l))) d.total = Math.max(d.total, monto(m[3]!) ?? 0);
      else if ((m = new RegExp(`\\b(itbis|i\\.t\\.b\\.i\\.s|impuesto)\\b(?:\\s*\\d{1,2}\\s*%)?[^\\d]*${num}\\s*$`).exec(l))) d.itbis = monto(m[2]!) ?? 0;
      else if ((m = new RegExp(`\\bsub\\s*-?total\\b[^\\d]*${num}\\s*$`).exec(l))) d.subtotal = monto(m[1]!) ?? 0;
    }
    d.proveedor = (txt.split(/\r?\n/).map((x) => x.trim()).find((x) => x.length >= 3 && /[a-z]{3}/i.test(x)) ?? '').slice(0, 80);
  } else {
    const m = new RegExp(`${num}\\s*(pesos|peso|rd|mil)?`).exec(t);
    if (m) { let v = monto(m[1]!) ?? 0; if (m[2] === 'mil') v *= 1000; d.total = v; }
    if (!d.total) d.total = numeroPalabras(`${t} pesos`) ?? 0;
    const it = new RegExp(`itbis\\s*(de)?\\s*${num}`).exec(t);
    if (it) d.itbis = monto(it[2]!) ?? 0;
    const p = /\b(?:en|a|de)\s+(?:la|el|los|las)?\s*((?:farmacia|ferreteria|ferretería|supermercado|super|colmado|estacion|estación|bomba|tienda|libreria|librería|papeleria|papelería)\s+[\p{L}0-9 ]{2,30}|[A-ZÁÉÍÓÚÑ][\p{L}&.-]+(?:\s+[A-ZÁÉÍÓÚÑ][\p{L}&.-]+){0,3})/u.exec(txt);
    if (p) d.proveedor = p[1]!.trim().replace(/[ ,.]+$/, '').slice(0, 80);
    d.descripcion = txt.trim().slice(0, 80);
  }
  if (d.itbis && !d.total && d.subtotal) d.total = d.subtotal + d.itbis;
  d.metodo_pago = metodoDeTexto(t);
  d.pendiente = /\b(por pagar|pendiente|a credito|fiado|debo|le debemos|no he pagado)\b/.test(t);
  if (!d.total) d.confianza = 10;
  return d;
}

export function metodoDeTexto(t: string): GxMetodo {
  if (/\b(efectivo|cash|en mano|caja chica|de la caja|con la caja|con caja)\b/.test(t)) return 'efectivo';
  if (/\b(tarjeta|debito|credito|visa|mastercard|pos)\b/.test(t)) return 'tarjeta';
  if (/\b(transferencia|transferi|deposito|ach|lbtr|del banco|con el banco|desde el banco|de la cuenta)\b/.test(t)) return 'transferencia';
  if (/\bcheque\b/.test(t)) return 'cheque';
  return 'desconocido';
}

/** Limpia lo que llega de la IA o del lector: nada de fechas futuras, NCF/RNC mal formados ni ITBIS mayor que el total. */
export function sanear(d: Partial<Record<keyof GxDatos, unknown>>): GxDatos {
  const f = String(d.fecha ?? ''), hoy = hoyRD(), hace3 = diasAtras(365 * 3);
  const okF = /^\d{4}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(Date.parse(`${f}T12:00:00Z`)) && f <= hoy && f >= hace3;
  const ncf = String(d.ncf ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase(), rnc = String(d.rnc ?? '').replace(/\D/g, '');
  const n = (v: unknown) => Math.max(0, Math.round((Number(v) || 0) * 100) / 100), txt = (v: unknown, k: number) => String(v ?? '').replace(/<[^>]*>/g, '').trim().slice(0, k);
  const met = String(d.metodo_pago ?? '');
  const o: GxDatos = { es_comprobante: d.es_comprobante !== false, fecha: okF ? f : hoy, proveedor: txt(d.proveedor, 100), rnc: rnc.length === 9 || rnc.length === 11 ? rnc : '',
    ncf: ncfGastoValido(ncf) ? ncf : '', subtotal: n(d.subtotal), itbis: n(d.itbis), total: n(d.total),
    metodo_pago: (['efectivo', 'tarjeta', 'transferencia', 'cheque'].includes(met) ? met : 'desconocido') as GxMetodo, pendiente: d.pendiente === true,
    concepto_id: Math.max(0, Math.trunc(Number(d.concepto_id) || 0)), descripcion: txt(d.descripcion, 120), confianza: Math.max(0, Math.min(100, Math.trunc(Number(d.confianza ?? 50) || 0))) };
  if (!o.total && o.subtotal) o.total = Math.round((o.subtotal + o.itbis) * 100) / 100;
  if (o.itbis >= o.total) o.itbis = 0;
  return o;
}
