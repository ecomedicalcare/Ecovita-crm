import type { PdfVenta } from '@ecovita/shared';
import { C, PAPEL, dmy, e, medidas } from '../../docmed/pdf/cuerpo';
import { imgLogo, partesMembrete } from '@/lib/logoDoc';
import { conSelloPagado, selloPagado } from './firmas';

/**
 * Cuerpo de la factura (fin-4b): mismo lenguaje de la receta y la orden médica (cabecera en degradado suave, barra de
 * color, líneas de datos, tipografía y medidas escaladas por el papel), adaptado a un comprobante fiscal moderno:
 * emisor y comprobante arriba, «Facturado a» y los datos del NCF en dos tarjetas, tabla de líneas, desglose del ITBIS
 * por tasa y el total destacado. Tablas y estilos en línea para que se vea igual en pantalla, impreso y en el PDF.
 */
export const COLOR = { factura: '#1e3a8a', cotizacion: '#0f766e', nota_credito: '#b45309' } as const;
const TIPO_NCF: Record<string, string> = {
  B01: 'Crédito fiscal', B02: 'Consumo', B04: 'Nota de crédito', B14: 'Régimen especial', B15: 'Gubernamental', B16: 'Exportaciones', E31: 'Crédito fiscal electrónica', E32: 'Consumo electrónica',
  E33: 'Nota de débito electrónica', E34: 'Nota de crédito electrónica', E44: 'Régimen especial electrónica', E45: 'Gubernamental electrónica', E46: 'Exportaciones electrónica',
};
export const dinero = (n: number, m: string) => `${m === 'DOP' ? 'RD$' : m} ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function cuerpoFactura(p: PdfVenta, logo: string | null) {
  const d = p.doc, [, k] = PAPEL[p.cfg.formato], { pt, mm } = medidas(k), cot = d.tipo === 'cotizacion';
  const color = COLOR[d.tipo] ?? COLOR.factura, ecf = d.ncf.startsWith('E');
  // flu-2 / H3: la nota de crédito dice qué comprobante modifica (NCF modificado, como pide la DGII)
  const nc = d.tipo === 'nota_credito', ref = nc ? d.notas_credito[0] : null;
  const titulo = nc ? `Nota de crédito${ecf ? ' electrónica' : ''}` : cot ? 'Cotización' : ecf ? `Factura de ${TIPO_NCF[d.ncf_tipo] ?? 'crédito fiscal'}` : d.ncf_tipo === 'B01' ? 'Factura de crédito fiscal' : 'Factura de consumo';
  const m = (n: number) => dinero(n, d.moneda), c = p.centro;
  const vend = !cot && p.cfg.vendedor !== false && d.vendedor ? `${d.vendedor}${d.vendedor_tipo ? ` · ${d.vendedor_tipo}` : ''}` : '';
  const tarjeta = (t: string, filas: [string, string][]) => `<td style="width:49%;vertical-align:top;padding:${mm(3)} ${mm(3.5)};background:#f8fafc;border:0.6px solid #e2e8f0;border-radius:${mm(2.5)};">
<div style="font-size:${pt(7)};font-weight:bold;letter-spacing:1.2px;color:${color};text-transform:uppercase;margin-bottom:${mm(1.5)};">${e(t)}</div>
${filas.filter(([, v]) => v).map(([l, v], i) => `<div style="font-size:${pt(i ? 8.5 : 10.5)};${i ? `color:#475569;` : `font-weight:bold;color:${C.txt};`}line-height:1.45;">${l ? `<span style="color:${C.mut};">${e(l)}</span> ` : ''}${e(v)}</div>`).join('')}</td>`;
  const filas = d.lineas.map((l, i) => `<tr style="page-break-inside:avoid;">
<td style="padding:${mm(2)} ${mm(1.5)};border-bottom:0.6px solid #e2e8f0;font-size:${pt(8)};color:${C.mut};vertical-align:top;">${i + 1}</td>
<td style="padding:${mm(2)} ${mm(1.5)};border-bottom:0.6px solid #e2e8f0;vertical-align:top;"><div style="font-size:${pt(9.5)};font-weight:bold;color:${C.txt};">${e(l.descripcion)}</div>
<div style="font-size:${pt(7.5)};color:${C.mut};">${[l.descuento_pct ? `Descuento ${l.descuento_pct}%` : '', l.impuesto_tasa ? `ITBIS ${l.impuesto_tasa}%` : 'Exento de ITBIS'].filter(Boolean).join(' · ')}</div></td>
<td style="padding:${mm(2)} ${mm(1.5)};border-bottom:0.6px solid #e2e8f0;font-size:${pt(9)};text-align:right;vertical-align:top;">${l.cantidad}</td>
<td style="padding:${mm(2)} ${mm(1.5)};border-bottom:0.6px solid #e2e8f0;font-size:${pt(9)};text-align:right;vertical-align:top;white-space:nowrap;">${m(l.precio)}</td>
<td style="padding:${mm(2)} ${mm(1.5)};border-bottom:0.6px solid #e2e8f0;font-size:${pt(9)};text-align:right;vertical-align:top;white-space:nowrap;">${l.impuesto ? m(l.impuesto) : '—'}</td>
<td style="padding:${mm(2)} ${mm(1.5)};border-bottom:0.6px solid #e2e8f0;font-size:${pt(9.5)};font-weight:bold;text-align:right;vertical-align:top;white-space:nowrap;">${m(l.total)}</td></tr>`).join('');
  const th = (t: string, al = 'right', w = '') => `<td style="${w ? `width:${w};` : ''}padding:${mm(1.8)} ${mm(1.5)};font-size:${pt(7)};font-weight:bold;letter-spacing:.8px;color:#fff;text-transform:uppercase;text-align:${al};">${t}</td>`;
  const t = d.totales, fila = (l: string, v: string, fuerte = false) => `<tr><td style="padding:${mm(1)} 0;font-size:${pt(fuerte ? 9.5 : 8.5)};color:${fuerte ? C.txt : C.mut};${fuerte ? 'font-weight:bold;' : ''}">${l}</td><td style="padding:${mm(1)} 0;text-align:right;font-size:${pt(fuerte ? 9.5 : 8.5)};color:${C.txt};white-space:nowrap;${fuerte ? 'font-weight:bold;' : ''}">${v}</td></tr>`;
  const resumen = [fila('Subtotal', m(t.subtotal)), t.descuento ? fila('Descuento', `− ${m(t.descuento)}`) : '',
    ...t.porTasa.filter((x) => x.tasa > 0).map((x) => fila(`ITBIS ${x.tasa}% <span style="font-size:${pt(7)};">sobre ${m(x.base)}</span>`, m(x.impuesto))),
    t.porTasa.some((x) => x.tasa === 0 && x.base > 0) ? fila('Exento de ITBIS', m(t.porTasa.find((x) => x.tasa === 0)!.base)) : ''].join('');
  const pagado = !cot && !nc && d.pagado > 0 && d.estado !== 'anulada';
  const lg = partesMembrete(imgLogo(logo, 'facturas', p.cfg.formato), `padding:${mm(4)}`);
  return `${lg.arriba}
<table width="100%" cellspacing="0" cellpadding="0" style="background:#eef4fc;background-image:linear-gradient(135deg,#e6effb 0%,#f6f9fe 60%,#ffffff 100%);border-radius:${mm(4)};"><tr>
${lg.izq}
<td style="padding:${mm(4)} ${mm(2)} ${mm(4)} ${lg.izq ? mm(1) : mm(5)};vertical-align:middle;">
<div style="font-size:${pt(16)};font-weight:bold;color:${C.azul};line-height:1.15;">${e(c.nombre)}</div>
${c.especialidad ? `<div style="font-size:${pt(9)};color:#1d4ed8;margin-top:2px;">${e(c.especialidad)}</div>` : ''}
${d.sucursal ? `<div style="font-size:${pt(8.5)};color:${C.txt};margin-top:2px;">${e(d.sucursal)}${d.sucursal_direccion ? ` · ${e(d.sucursal_direccion)}` : ''}${d.sucursal_telefono ? ` · Tel. ${e(d.sucursal_telefono)}` : ''}</div>` : ''}
<div style="font-size:${pt(8.5)};color:${C.mut};margin-top:2px;">${[c.rnc ? `RNC ${c.rnc}` : '', c.direccion].filter(Boolean).map(e).join('   |   ')}</div></td>
<td style="width:${mm(62)};padding:${mm(4)} ${mm(4)} ${mm(4)} ${mm(2)};vertical-align:middle;text-align:right;">
<table cellspacing="0" cellpadding="0" align="right" style="border-collapse:collapse;"><tr><td style="background:${color};color:#fff;padding:${mm(1.5)} ${mm(2.6)};font-size:${pt(7.5)};font-weight:bold;letter-spacing:.5px;text-transform:uppercase;text-align:center;border-radius:${mm(1)};">${e(titulo)}</td></tr></table>
<div style="clear:both;height:0;"></div>
${d.ncf ? `<div style="margin-top:${mm(1.8)};font-size:${pt(7)};color:${C.mut};letter-spacing:.6px;">${ecf ? 'e-NCF' : 'NCF'}</div><div style="font-family:'DejaVu Sans Mono',monospace;font-size:${pt(12)};font-weight:bold;color:${C.txt};letter-spacing:.5px;">${e(d.ncf)}</div>` : ''}
${p.ncf_vence && !cot && !['E32', 'E33', 'E34'].includes(d.ncf.slice(0, 3)) ? `<div style="font-size:${pt(8.5)};color:${C.mut};margin-top:${mm(0.8)};">Fecha Vencimiento: <b style="color:${C.txt};">${dmy(p.ncf_vence).replaceAll('/', '-')}</b></div>` : ''}
<div style="font-size:${pt(8.5)};color:${C.mut};margin-top:${mm(1)};">No. <b style="color:${C.txt};">${e(d.numero)}</b></div></td>${lg.der}</tr></table>
<div style="height:${mm(1.2)};margin:${mm(1.5)} 0 ${mm(3.5)};background:${color};background-image:linear-gradient(90deg,${color} 0%,#60a5fa 100%);border-radius:2px;"></div>
${d.estado === 'anulada' ? `<div style="margin:0 0 ${mm(3)};padding:${mm(2)} ${mm(3)};border:1.2px solid #fca5a5;background:#fef2f2;color:#b91c1c;font-size:${pt(10)};font-weight:bold;border-radius:${mm(2)};">&#9888; COMPROBANTE ANULADO${d.motivo_anulacion ? ` — ${e(d.motivo_anulacion)}` : ''}</div>` : ''}
<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:separate;margin:0 0 ${mm(4)};"><tr>
${tarjeta(cot ? 'Cotizado a' : 'Facturado a', [[ecf ? 'Razón Social Cliente:' : '', d.cliente_nombre], [d.cliente_rnc ? (d.cliente_rnc.replace(/\D/g, '').length === 9 ? 'RNC Cliente' : 'Cédula Cliente') : '', d.cliente_rnc], ['', d.cliente_correo], ['', d.cliente_telefono]])}<td style="width:${mm(3)};"></td>
${tarjeta('Comprobante', [['', `${cot ? 'Emitida el' : 'Fecha Emisión:'} ${dmy(d.fecha)}`], [cot ? 'Válida hasta' : 'Pago', cot ? (d.vence ? dmy(d.vence) : '') : d.vence && d.vence !== d.fecha ? `Crédito, vence el ${dmy(d.vence)}` : 'Al contado'], ['Moneda', d.moneda === 'DOP' ? 'Peso dominicano (DOP)' : d.moneda],
  [d.ncf && !ecf && d.ncf_tipo ? 'Tipo' : '', d.ncf && !ecf ? `${d.ncf_tipo} · ${TIPO_NCF[d.ncf_tipo] ?? ''}` : ''], [d.documento_origen ? (nc ? 'Modifica la factura' : 'Cotización') : '', d.documento_origen], [ref ? 'NCF modificado' : '', ref ? `${ref.ncf} (${dmy(ref.fecha)})` : ''],
  [vend ? 'Vendedor' : '', vend]])}</tr></table>
<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
<tr style="background:${color};">${th('#', 'left', mm(7))}${th('Descripción', 'left')}${th('Cant.', 'right', mm(13))}${th('Precio', 'right', mm(26))}${th('ITBIS', 'right', mm(22))}${th('Total', 'right', mm(28))}</tr>
${filas}</table>
<table width="100%" cellspacing="0" cellpadding="0" style="margin-top:${mm(4)};"><tr>
<td style="vertical-align:top;padding-right:${mm(6)};">${d.notas ? `<div style="font-size:${pt(7)};font-weight:bold;letter-spacing:1.2px;color:${color};text-transform:uppercase;margin-bottom:${mm(1)};">Notas</div><div style="font-size:${pt(8.5)};color:#334155;line-height:1.5;">${e(d.notas).replace(/\n/g, '<br>')}</div>` : ''}
${p.cfg.terminos ? `<div style="margin-top:${mm(2.5)};font-size:${pt(7.5)};color:${C.mut};line-height:1.45;">${e(p.cfg.terminos).replace(/\n/g, '<br>')}</div>` : ''}</td>
<td style="width:${mm(72)};vertical-align:top;"><table width="100%" cellspacing="0" cellpadding="0">${resumen}</table>
<table width="100%" cellspacing="0" cellpadding="0" style="margin-top:${mm(1.5)};background:${color};background-image:linear-gradient(135deg,${color} 0%,#2563eb 100%);border-radius:${mm(2.5)};"><tr>
<td style="padding:${mm(2.6)} ${mm(3.5)};font-size:${pt(8)};font-weight:bold;letter-spacing:1px;color:#dbeafe;text-transform:uppercase;">Total</td>
<td style="padding:${mm(2.6)} ${mm(3.5)};text-align:right;font-size:${pt(14)};font-weight:bold;color:#fff;white-space:nowrap;">${m(t.total)}</td></tr></table>
${pagado ? `<table width="100%" cellspacing="0" cellpadding="0" style="margin-top:${mm(1.5)};">${fila('Pagado', m(d.pagado))}${fila('Saldo pendiente', m(d.saldo), true)}</table>` : ''}
${conSelloPagado(p) && !(d.acreditado >= d.total - 0.005) ? selloPagado(p) : ''}
${!conSelloPagado(p) && !cot && !nc && d.estado === 'pagada' && !(d.acreditado >= d.total - 0.005) ? `<div style="margin-top:${mm(2)};text-align:center;"><span style="display:inline-block;padding:${mm(1)} ${mm(3)};border:1.2px solid #059669;color:#059669;border-radius:${mm(5)};font-size:${pt(8)};font-weight:bold;letter-spacing:1.5px;">&#10003; PAGADA</span></div>` : ''}</td></tr></table>`;
}
