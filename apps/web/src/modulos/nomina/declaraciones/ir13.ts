import { HojaX, type EstiloX } from '@/lib/xlsx-hoja';
import { libroX } from '@/lib/xlsx-libro';
import { imprimirDoc } from '../../agenda/imprimir';
import { guardar } from '../../docmed/pdf/bytes';
import { ir13, type DatosIr13 } from '../api';

/**
 * IR-13 (nom-7d, D4): el resumen anual por empleado del agente de retención, en Excel (una hoja con el total del año y
 * otra mes por mes) y en PDF (la misma tabla impresa en carta). Los montos son los de las quincenas aprobadas.
 */
const ACC = '#0F766E';
const S: Record<string, EstiloX> = {
  tit: { b: true, sz: 14 }, sub: { sz: 10, color: '#64748B' },
  th: { b: true, color: '#FFFFFF', bg: ACC, borde: true, bordeColor: ACC, h: 'center', wrap: true }, td: { borde: true },
  rd: { borde: true, fmt: '#,##0.00', h: 'right' }, tot: { b: true, borde: true, bg: '#F1F5F9', fmt: '#,##0.00', h: 'right' },
  totl: { b: true, borde: true, bg: '#F1F5F9' },
};
const MES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const r2 = (n: number) => Math.round(n * 100) / 100;

type Fila = { documento: string; nombre: string; gravable: number; exento: number; isr: number };
export function porEmpleado(d: DatosIr13): Fila[] {
  const m = new Map<string, Fila>();
  for (const f of d.filas) {
    const a = m.get(f.documento) ?? { documento: f.documento, nombre: f.nombre, gravable: 0, exento: 0, isr: 0 };
    a.gravable = r2(a.gravable + f.gravable); a.exento = r2(a.exento + f.exento); a.isr = r2(a.isr + f.isr);
    m.set(f.documento, a);
  }
  return [...m.values()];
}

async function excel(d: DatosIr13, filas: Fila[]) {
  const h = new HojaX('Resumen'), det = new HojaX('Mes por mes');
  h.anchos = [18, 36, 18, 18, 18]; det.anchos = [18, 36, 8, 18, 18, 18];
  h.celda(1, 1, `IR-13 ${d.anio} · ${d.empresa}`, S.tit);
  h.celda(2, 1, `RNC ${d.rnc} · Generado ${new Date().toLocaleString('es-DO')}`, S.sub);
  h.fila(4, ['Documento', 'Empleado', 'Salario gravado', 'Ingresos exentos', 'ISR retenido'], Array(5).fill(S.th));
  filas.forEach((f, i) => h.fila(5 + i, [f.documento, f.nombre, f.gravable, f.exento, f.isr], [S.td, S.td, S.rd, S.rd, S.rd]));
  const t = 5 + filas.length;
  h.fila(t, ['Total', '', r2(filas.reduce((s, f) => s + f.gravable, 0)), r2(filas.reduce((s, f) => s + f.exento, 0)), d.isr],
    [S.totl, S.totl, S.tot, S.tot, S.tot]);
  det.fila(1, ['Documento', 'Empleado', 'Mes', 'Salario gravado', 'Ingresos exentos', 'ISR retenido'], Array(6).fill(S.th));
  d.filas.forEach((f, i) => det.fila(2 + i, [f.documento, f.nombre, MES[f.mes - 1], f.gravable, f.exento, f.isr], [S.td, S.td, S.td, S.rd, S.rd, S.rd]));
  guardar(await libroX([h, det], d.empresa), `IR-13-${d.anio}.xlsx`);
}

const e = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const m = (n: number) => n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function pdf(d: DatosIr13, filas: Fila[]) {
  const css = `@page{size:215.9mm 279.4mm;margin:14mm}body{font:10pt system-ui,sans-serif;color:#0f172a}h1{font-size:14pt;margin:0 0 2mm}
    p{margin:0 0 5mm;color:#475569}table{width:100%;border-collapse:collapse}th,td{border:1px solid #cbd5e1;padding:1.5mm 2mm}
    th{background:#f1f5f9;text-align:left}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}tfoot td{font-weight:700}`;
  const cuerpo = filas.map((f) => `<tr><td>${e(f.documento)}</td><td>${e(f.nombre)}</td><td class="n">${m(f.gravable)}</td><td class="n">${m(f.exento)}</td><td class="n">${m(f.isr)}</td></tr>`).join('');
  imprimirDoc(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>IR-13 ${d.anio}</title><style>${css}</style></head><body>
    <h1>IR-13 ${d.anio} · ${e(d.empresa)}</h1><p>RNC ${e(d.rnc)} · Resumen anual de retenciones a asalariados</p>
    <table><thead><tr><th>Documento</th><th>Empleado</th><th class="n">Salario gravado</th><th class="n">Ingresos exentos</th><th class="n">ISR retenido</th></tr></thead>
    <tbody>${cuerpo}</tbody><tfoot><tr><td colspan="4">Total retenido</td><td class="n">${m(d.isr)}</td></tr></tfoot></table></body></html>`);
}

/** Pide el detalle del año (queda en la bitácora), baja el Excel y abre la impresión para guardar el PDF. */
export async function bajarIr13(periodo: string) {
  const d = await ir13(periodo);
  const filas = porEmpleado(d);
  await excel(d, filas);
  pdf(d, filas);
}
