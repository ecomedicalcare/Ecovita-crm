import type { PdfVenta } from '@ecovita/shared';
import { C, PAPEL, dmy, e, medidas } from '../../docmed/pdf/cuerpo';

/**
 * fac-2 · Modalidad B01/B02 «clásica» (Configuraciones › Facturación): el comprobante de papel lleva donde firma el
 * vendedor, «Entregado por» y «Recibido por», y el sello digital «RECIBO PAGADO» con la fecha del cobro y quién lo
 * recibió (decisión de Carlos: sello digital). El e-CF no la usa: su representación impresa es la de la DGII.
 */
export const esClasicoB = (p: PdfVenta) => /^B/.test(p.doc.ncf) && p.cfg.modelo_b !== 'moderno';
export const conSelloPagado = (p: PdfVenta) => esClasicoB(p) && p.cfg.recibo_pagado !== false && p.doc.tipo === 'factura' && p.doc.estado === 'pagada';

const VERDE = '#047857';

/** Sello digital «RECIBO PAGADO» (va bajo el total, donde iba la marca «PAGADA»). */
export function selloPagado(p: PdfVenta) {
  const d = p.doc, [, k] = PAPEL[p.cfg.formato], { pt, mm } = medidas(k);
  const ult = [...d.cobros].filter((c) => !c.anulado).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  const fecha = dmy((ult?.fecha ?? d.emitida_en ?? d.fecha).slice(0, 10)), por = ult?.por || d.por;
  return `<div style="margin-top:${mm(3)};text-align:center;">
<div style="display:inline-block;transform:rotate(-6deg);padding:${mm(1.2)};border:1.4px solid ${VERDE};border-radius:${mm(2.5)};">
<div style="padding:${mm(1.6)} ${mm(4)};border:0.6px solid ${VERDE};border-radius:${mm(1.8)};color:${VERDE};text-align:center;">
<div style="font-size:${pt(13)};font-weight:900;letter-spacing:2.5px;line-height:1.1;">RECIBO PAGADO</div>
<div style="font-size:${pt(7.5)};margin-top:${mm(1)};letter-spacing:.4px;">Fecha: <b>${e(fecha)}</b></div>
${por ? `<div style="font-size:${pt(7.5)};letter-spacing:.4px;">Recibido por: <b>${e(por)}</b></div>` : ''}
<div style="font-size:${pt(6.5)};margin-top:${mm(.6)};text-transform:uppercase;letter-spacing:1px;opacity:.85;">${e(p.centro.nombre)}</div></div></div></div>`;
}

/** Líneas de firma: vendedor (con su nombre y tipo), entregado por y recibido por. */
export function firmas(p: PdfVenta) {
  if (!esClasicoB(p) || p.cfg.firmas === false || p.doc.tipo === 'cotizacion') return '';
  const d = p.doc, [, k] = PAPEL[p.cfg.formato], { pt, mm } = medidas(k);
  const vendedor = p.cfg.vendedor !== false && d.vendedor ? `${d.vendedor}${d.vendedor_tipo ? ` · ${d.vendedor_tipo}` : ''}` : '';
  const celda = (t: string, sub: string) => `<td style="width:31%;vertical-align:bottom;padding:0 ${mm(2)};text-align:center;">
<div style="height:${mm(11)};border-bottom:0.8px solid #64748b;"></div>
<div style="font-size:${pt(8)};font-weight:bold;color:${C.txt};margin-top:${mm(1)};">${e(t)}</div>
<div style="font-size:${pt(7)};color:${C.mut};min-height:${pt(8)};">${e(sub)}</div></td>`;
  return `<table width="100%" cellspacing="0" cellpadding="0" style="margin-top:${mm(7)};page-break-inside:avoid;"><tr>
${celda('Firma del vendedor', vendedor)}<td></td>${celda('Entregado por', '')}<td></td>${celda('Recibido por', d.tipo === 'nota_credito' ? '' : 'Nombre, cédula y fecha')}</tr></table>`;
}
