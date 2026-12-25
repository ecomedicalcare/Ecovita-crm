import type { DatosIr17 } from '@ecovita/shared';
import { HojaX, type EstiloX } from '@/lib/xlsx-hoja';
import { libroX } from '@/lib/xlsx-libro';
import { imprimirDoc } from '../../agenda/imprimir';
import { guardar } from '../../docmed/pdf/bytes';
import { ir17 } from '../api';

/**
 * IR-17 (hon-4a1, P1–P3 aprobadas por Carlos el 17-dic-2026): el resumen por tipo de retención para copiarlo en la
 * Oficina Virtual de la DGII, y el detalle compra por compra. Excel (dos hojas) y PDF en carta. Las casillas del
 * formulario se confirman con el contador: aquí va el concepto y su monto, no un número de casilla.
 */
const ACC = '#0F766E';
const S: Record<string, EstiloX> = {
  tit: { b: true, sz: 14 }, sub: { sz: 10, color: '#64748B' },
  th: { b: true, color: '#FFFFFF', bg: ACC, borde: true, bordeColor: ACC, h: 'center', wrap: true }, td: { borde: true },
  rd: { borde: true, fmt: '#,##0.00', h: 'right' }, n: { borde: true, h: 'right' },
  tot: { b: true, borde: true, bg: '#F1F5F9', fmt: '#,##0.00', h: 'right' }, totl: { b: true, borde: true, bg: '#F1F5F9' },
};
const AVISO = 'Concepto y monto para la Oficina Virtual; las casillas se confirman con su contador.';
const mes = (p: string) => new Date(`${p}T12:00:00`).toLocaleDateString('es-DO', { month: 'long', year: 'numeric' });

async function excel(d: DatosIr17) {
  const h = new HojaX('Resumen'), det = new HojaX('Detalle');
  h.anchos = [10, 44, 12, 18, 18]; det.anchos = [12, 12, 34, 14, 16, 8, 16, 16, 12];
  h.celda(1, 1, `IR-17 · ${mes(d.periodo)} · ${d.empresa}`, S.tit);
  h.celda(2, 1, `RNC ${d.rnc} · Generado ${new Date().toLocaleString('es-DO')}`, S.sub);
  h.celda(3, 1, AVISO, S.sub);
  h.fila(5, ['Tipo', 'Concepto', 'Compras', 'Base', 'ISR retenido'], Array(5).fill(S.th));
  d.conceptos.forEach((c, i) => h.fila(6 + i, [c.tipo, c.concepto, c.compras, c.base, c.retenido], [S.td, S.td, S.n, S.rd, S.rd]));
  h.fila(6 + d.conceptos.length, ['Total', '', d.filas.length, '', d.total], [S.totl, S.totl, S.totl, S.totl, S.tot]);
  det.fila(1, ['Pagada el', 'Compra', 'Proveedor', 'RNC o cédula', 'NCF', 'Tipo', 'Base', 'ISR retenido', 'Honorarios'], Array(9).fill(S.th));
  d.filas.forEach((f, i) => det.fila(2 + i, [f.fecha_pago, f.numero, f.proveedor, f.rnc, f.ncf, f.tipo, f.base, f.retenido, f.honorarios ? 'Sí' : ''],
    [S.td, S.td, S.td, S.td, S.td, S.td, S.rd, S.rd, S.td]));
  guardar(await libroX([h, det], d.empresa), `IR-17-${d.periodo.slice(0, 7)}.xlsx`);
}

const e = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const m = (n: number) => n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function pdf(d: DatosIr17) {
  const css = `@page{size:215.9mm 279.4mm;margin:14mm}body{font:10pt system-ui,sans-serif;color:#0f172a}h1{font-size:14pt;margin:0 0 2mm}
    p{margin:0 0 5mm;color:#475569}table{width:100%;border-collapse:collapse}th,td{border:1px solid #cbd5e1;padding:1.5mm 2mm}
    th{background:#f1f5f9;text-align:left}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}tfoot td{font-weight:700}`;
  const filas = d.conceptos.map((c) => `<tr><td>${e(c.tipo || '—')}</td><td>${e(c.concepto)}</td><td class="n">${c.compras}</td><td class="n">${m(c.base)}</td><td class="n">${m(c.retenido)}</td></tr>`).join('');
  imprimirDoc(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>IR-17 ${d.periodo.slice(0, 7)}</title><style>${css}</style></head><body>
    <h1>IR-17 · ${e(mes(d.periodo))} · ${e(d.empresa)}</h1><p>RNC ${e(d.rnc)} · Retenciones de ISR. ${AVISO}</p>
    <table><thead><tr><th>Tipo</th><th>Concepto</th><th class="n">Compras</th><th class="n">Base</th><th class="n">ISR retenido</th></tr></thead>
    <tbody>${filas}</tbody><tfoot><tr><td colspan="4">Total retenido</td><td class="n">${m(d.total)}</td></tr></tfoot></table></body></html>`);
}

/** Pide el mes (queda en la bitácora), baja el Excel y abre la impresión para guardar el PDF. */
export async function bajarIr17(periodo: string) {
  const d = await ir17(periodo);
  await excel(d);
  pdf(d);
}
