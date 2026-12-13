import qrcode from 'qrcode-generator';
import { METODOS_COBRO, urlTimbreEcf, type PapelLogo, type PdfVenta } from '@ecovita/shared';
import { urlArchivo } from '@/lib/archivos';
import { urlValidarFactura } from './hoja';
import { filaLogo, imgLogo } from '@/lib/logoDoc';

/**
 * Ticket térmico (voucher) de 80 o 58 mm (imp-1, Carlos 26-nov-2026), con el estilo de la referencia que mandó Carlos y lo
 * que pide la representación impresa del e-CF: emisor (razón social, RNC, dirección, teléfono), tipo de comprobante, e-NCF y
 * su vencimiento, fecha y hora, cliente con RNC, forma de pago, detalle (cant., descripción, ITBIS, total), subtotal,
 * descuento, ITBIS y TOTAL, desglose de impuestos, pagos, QR de la DGII, código de seguridad y fecha de firma digital.
 * Solo negro, sin márgenes, papel continuo. También: cotización (no es comprobante) y recibo de un cobro.
 */
const e = (s: unknown) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]!);
const num = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dmy = (f: string) => `${f.slice(8, 10)}-${f.slice(5, 7)}-${f.slice(0, 4)}`;
/** Sin «Fecha Vencimiento» en la representación impresa (modelos de la DGII): consumo y notas de débito y crédito. */
const SIN_VENCE = ['E32', 'E33', 'E34'];
export const TITULO_TICKET: Record<string, string> = {
  E31: 'FACTURA DE CRÉDITO FISCAL ELECTRÓNICA', E32: 'FACTURA DE CONSUMO ELECTRÓNICA', E33: 'NOTA DE DÉBITO ELECTRÓNICA', E34: 'NOTA DE CRÉDITO ELECTRÓNICA',
  E44: 'COMPROBANTE ELECTRÓNICO PARA REGÍMENES ESPECIALES', E45: 'COMPROBANTE ELECTRÓNICO GUBERNAMENTAL', E46: 'COMPROBANTE ELECTRÓNICO PARA EXPORTACIONES',
  B01: 'FACTURA DE CRÉDITO FISCAL', B02: 'FACTURA DE CONSUMO', B04: 'NOTA DE CRÉDITO', B14: 'COMPROBANTE PARA REGÍMENES ESPECIALES', B15: 'COMPROBANTE GUBERNAMENTAL', B16: 'COMPROBANTE PARA EXPORTACIONES',
};

/** Estilos del ticket: medidas en mm y letra que se lee bien en térmica (sans, negro puro). */
export const cssTicket = (ancho: number, pantalla = false) => `@page{size:${ancho}mm auto;margin:0}
*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff;color:#000}
body{font:${ancho === 58 ? '10.5px' : '12px'}/1.32 Arial,"Helvetica Neue",Helvetica,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.tk{width:${ancho}mm;padding:3mm ${ancho === 58 ? 2 : 3.5}mm 6mm;margin:0 auto}${pantalla ? '@media screen{.tk{width:auto;max-width:100%}html{scrollbar-width:thin}}' : ''}
.c{text-align:center}.b{font-weight:700}.s{font-size:.86em}.xs{font-size:.76em}.m{font-family:"DejaVu Sans Mono",Consolas,monospace;letter-spacing:.02em}
.emp{font-size:1.18em;font-weight:800;letter-spacing:.01em}.hr{border:0;border-top:1px dashed #000;margin:2mm 0}.hr2{border:0;border-top:2px solid #000;margin:2mm 0}
.tit{font-weight:800;font-size:1.05em;line-height:1.2;margin:.5mm 0}.ncf{font-weight:800;font-size:1.25em;letter-spacing:.04em}
.kv{display:grid;grid-template-columns:auto 1fr;gap:.4mm 2.5mm}.kv b{white-space:nowrap}
table{width:100%;border-collapse:collapse}th{font-weight:800;text-align:left;border-bottom:1px solid #000;padding:.6mm 0}td{vertical-align:top;padding:.7mm 0}
.n{text-align:right;white-space:nowrap}.ct{width:9mm;padding-right:1mm}.it{width:${ancho === 58 ? 9 : 13}mm}.tt{width:${ancho === 58 ? 15 : 19}mm}.det td{border-bottom:1px dotted #777}
.row{display:flex;justify-content:space-between;gap:2mm}.row span:first-child{flex:1;min-width:0}.row span:last-child{white-space:nowrap}
.tot{font-size:1.65em;font-weight:900;margin-top:1mm}.caja{border:1px solid #000;padding:1mm 1.5mm;margin-top:2mm}.caja .t{font-weight:800;text-align:center;margin-bottom:.5mm}
.qr{display:block;margin:2.5mm auto 1mm;width:${ancho === 58 ? 30 : 36}mm;height:auto;image-rendering:pixelated}.anul{font-size:1.6em;font-weight:900;text-align:center;border:2px solid #000;margin:1.5mm 0;padding:1mm}`;

export const documentoTicket = (titulo: string, cuerpo: string, ancho: number, pantalla = false) =>
  `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${e(titulo)}</title><style>${cssTicket(ancho, pantalla)}</style></head><body><div class="tk">${cuerpo}</div></body></html>`;

const qrImg = (url: string) => { const q = qrcode(0, 'M'); q.addData(url); q.make(); return `<img class="qr" src="${q.createDataURL(4, 0)}" alt="QR">`; };

/**
 * Encabezado del emisor (lo comparten factura, recibo y cierre de caja). `carta`: el cierre de caja en hoja lleva el logo con la medida y el grupo de una hoja (facturas), sin gris. */
export function cabeceraTicket(c: PdfVenta['centro'], conLogo: boolean, ancho = 80, carta = false) {
  const logo = conLogo && c.logo ? urlArchivo(c.logo) : null;
  const papel: PapelLogo = carta ? 'carta' : ancho === 58 ? 't58' : 't80';
  return `${filaLogo(imgLogo(logo, carta ? 'facturas' : 'tickets', papel))}<div class="c"><div class="emp">${e(c.nombre)}</div>
${c.rnc ? `<div>RNC: ${e(c.rnc)}</div>` : ''}${c.direccion ? `<div class="s">${e(c.direccion)}</div>` : ''}${c.telefono || c.whatsapp ? `<div class="s">Tel.: ${e([c.telefono, c.whatsapp].filter(Boolean).join(' · '))}</div>` : ''}</div>`;
}

function cuerpoFacturaTicket(p: PdfVenta) {
  const d = p.doc, cot = d.tipo === 'cotizacion', tipo = d.ncf.slice(0, 3).toUpperCase(), ecf = /^E\d\d$/.test(tipo), m = d.moneda === 'DOP' ? 'RD$' : d.moneda;
  const hora = d.emitida_en ? new Date(d.emitida_en).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit', hour12: true }) : '';
  const credito = !cot && d.vence && d.vence > d.fecha;
  const sc = p.sin_conexion ?? null, dif = sc?.modo === 'diferido';
  const titulo = cot ? 'COTIZACIÓN' : dif ? 'DOCUMENTO NO VÁLIDO PARA FINES FISCALES' : TITULO_TICKET[tipo] ?? 'FACTURA';
  const cab = `${cabeceraTicket(p.centro, p.cfg.ticket_logo, p.cfg.ticket_ancho)}<hr class="hr"><div class="c"><div class="tit">${e(titulo)}</div>
${d.ncf ? `<div>${ecf ? 'e-NCF' : 'NCF'}: <span class="ncf m">${e(d.ncf)}</span></div>` : ''}${p.ncf_vence && !cot && !SIN_VENCE.includes(tipo) ? `<div class="s">Fecha Vencimiento: ${dmy(p.ncf_vence)}</div>` : ''}
<div class="s">No. ${e(d.numero)}</div>${d.tipo === 'nota_credito' && d.notas_credito[0] ? `<div class="s">NCF modificado: <span class="m">${e(d.notas_credito[0].ncf)}</span> · ${e(d.documento_origen)}</div>` : ''}</div>${d.estado === 'anulada' ? '<div class="anul">ANULADA</div>' : ''}<hr class="hr">
<div class="kv"><b>${cot ? 'Fecha:' : 'Fecha Emisión:'}</b><span>${dmy(d.fecha)}${hora ? ` · ${e(hora)}` : ''}</span>
<b>${cot ? 'Cliente:' : 'Razón Social Cliente:'}</b><span>${e(d.cliente_nombre)}</span>${d.cliente_rnc ? `<b>${d.cliente_rnc.replace(/\D/g, '').length === 11 ? 'Cédula Cliente:' : 'RNC Cliente:'}</b><span>${e(d.cliente_rnc)}</span>` : ''}
${cot ? `<b>Válida hasta:</b><span>${d.vence ? dmy(d.vence) : '—'}</span>` : `<b>Pago:</b><span>${credito ? `Crédito · vence ${dmy(d.vence!)}` : 'Contado'}</span>`}${d.por ? `<b>Atendió:</b><span>${e(d.por)}</span>` : ''}${!cot && p.cfg.vendedor !== false && d.vendedor && d.vendedor !== d.por ? `<b>Vendedor:</b><span>${e(d.vendedor)}</span>` : ''}${d.sucursal ? `<b>Sucursal:</b><span>${e(d.sucursal)}</span>` : ''}</div>`;
  const filas = d.lineas.map((l) => `<tr class="det"><td class="ct">${l.cantidad}</td><td>${e(l.descripcion)}${l.descuento > 0 ? `<div class="xs">Desc. -${num(l.descuento)}</div>` : ''}<div class="xs">${l.cantidad} × ${num(l.precio)}</div></td>
<td class="n it">${l.impuesto > 0 ? num(l.impuesto) : 'E'}</td><td class="n tt">${num(l.total)}</td></tr>`).join('');
  const t = d.totales, grav = t.porTasa.filter((x) => x.tasa > 0).reduce((a, x) => a + x.base, 0), exe = t.porTasa.filter((x) => x.tasa === 0).reduce((a, x) => a + x.base, 0);
  const tabla = `<table style="margin-top:2mm"><thead><tr><th class="ct">Cant</th><th>Descripción</th><th class="n it">ITBIS</th><th class="n tt">Total</th></tr></thead><tbody>${filas}</tbody></table>
<div style="margin-top:1.5mm">${grav ? `<div class="row"><span>Subtotal Gravado</span><span>${m} ${num(grav)}</span></div>` : ''}${exe ? `<div class="row"><span>Exento</span><span>${m} ${num(exe)}</span></div>` : ''}
${t.descuento > 0 ? `<div class="row xs"><span>Descuentos aplicados</span><span>${m} ${num(t.descuento)}</span></div>` : ''}<div class="row"><span>Total ITBIS</span><span>${m} ${num(t.impuestos)}</span></div><div class="row tot"><span>TOTAL</span><span>${m} ${num(t.total)}</span></div>
<div class="row xs"><span>Cantidad de ítems</span><span>${d.lineas.length}</span></div></div>`;
  const imp = t.porTasa.length ? `<div class="caja xs"><div class="t">DETALLE DE IMPUESTOS</div><div class="row b"><span>Tarifa</span><span>Base · Impuesto</span></div>
${t.porTasa.map((x) => `<div class="row"><span>${x.tasa > 0 ? `ITBIS ${x.tasa}%` : 'Exento'}</span><span>${num(x.base)} · ${num(x.impuesto)}</span></div>`).join('')}</div>` : '';
  const cobros = d.cobros.filter((c) => !c.anulado);
  const pagos = !cot && cobros.length ? `<div class="caja xs"><div class="t">PAGOS</div>${cobros.map((c) => `<div class="row"><span>${e(METODOS_COBRO.find(([k]) => k === c.metodo)?.[1] ?? c.metodo)} · ${e(c.numero)}</span><span>${num(c.monto)}</span></div>`).join('')}
<div class="row b"><span>Saldo</span><span>${num(d.saldo)}</span></div></div>` : '';
  const url = cot || sc ? null : p.codigo_seguridad && p.ecf ? urlTimbreEcf({ ambiente: p.ecf.ambiente, rnc_emisor: p.centro.rnc, rnc_comprador: d.cliente_rnc, encf: d.ncf, fecha: d.fecha,
    total: p.ecf.total || d.total, fecha_firma: p.ecf.fecha_firma, codigo: p.codigo_seguridad, resumen: p.ecf.resumen }) : urlValidarFactura(p.token);
  const pie = `${url ? qrImg(url) : ''}${p.codigo_seguridad ? `<div class="c">Código de seguridad: <b class="m">${e(p.codigo_seguridad)}</b></div>
<div class="c xs">Fecha de firma digital: ${e(p.ecf?.fecha_firma ?? '')}</div>` : ''}<hr class="hr">${sc ? `<div class="caja xs c">${dif ? 'Emitido sin conexión (modelo 3.2 de la DGII). Su comprobante fiscal electrónico (e-CF) se emitirá al volver la conexión y se le enviará; podrá consultarlo en la DGII a partir de las 24 horas.' : 'Comprobante fiscal emitido sin conexión (modelo 4.2 de la DGII).'}<div class="m">Ref. ${e(sc.ref)}</div></div>` : ''}<div class="c xs">${dif ? 'Este documento no es un comprobante fiscal.' : cot ? 'Esta cotización no es un comprobante fiscal.' : ecf ? 'Representación impresa de un comprobante fiscal electrónico (e-CF). Consúltelo en la DGII con el código QR.' : 'Comprobante fiscal. Escanee el código para verificar su autenticidad.'}</div>
${p.cfg.pie ? `<div class="c b" style="margin-top:2mm">${e(p.cfg.pie)}</div>` : ''}<div class="c xs" style="margin-top:2mm">Ecognia · Sistema de gestión clínica</div>`;
  return `${cab}${tabla}${imp}${pagos}${pie}`;
}

/** Ticket de la factura o cotización (pantalla = vista previa ajustada al marco). */
export function documentoTicketFactura(p: PdfVenta, pantalla = false) {
  const d = p.doc;
  return documentoTicket(`${d.numero}${d.ncf ? ` · ${d.ncf}` : ''}`, cuerpoFacturaTicket(p), p.cfg.ticket_ancho, pantalla);
}

/** Recibo de un cobro (no es comprobante fiscal): lo pagado, el método, el saldo que queda y la factura a la que se aplicó. */
export function documentoTicketRecibo(p: PdfVenta, cobroId: number) {
  const d = p.doc, c = d.cobros.find((x) => x.id === cobroId), m = d.moneda === 'DOP' ? 'RD$' : d.moneda;
  if (!c) return documentoTicketFactura(p);
  const cuerpo = `${cabeceraTicket(p.centro, p.cfg.ticket_logo, p.cfg.ticket_ancho)}<hr class="hr"><div class="c"><div class="tit">RECIBO DE PAGO</div><div class="ncf m">${e(c.numero)}</div></div>
${c.anulado ? '<div class="anul">ANULADO</div>' : ''}<hr class="hr"><div class="kv"><b>Fecha:</b><span>${e(new Date(c.fecha).toLocaleString('es-DO', { dateStyle: 'short', timeStyle: 'short', hour12: true }))}</span>
<b>Cliente:</b><span>${e(d.cliente_nombre)}</span><b>Factura:</b><span>${e(d.numero)}${d.ncf ? ` · ${e(d.ncf)}` : ''}</span>
<b>Método:</b><span>${e(METODOS_COBRO.find(([k]) => k === c.metodo)?.[1] ?? c.metodo)}${c.referencia ? ` · ${e(c.referencia)}` : ''}</span>${c.por ? `<b>Recibió:</b><span>${e(c.por)}</span>` : ''}</div>
<hr class="hr"><div class="row"><span>Total de la factura</span><span>${m} ${num(d.total)}</span></div><div class="row tot"><span>PAGADO</span><span>${m} ${num(c.monto)}</span></div>
<div class="row b"><span>Saldo pendiente</span><span>${m} ${num(d.saldo)}</span></div><hr class="hr"><div class="c xs">Este recibo no es un comprobante fiscal: el comprobante es la factura ${e(d.ncf || d.numero)}.</div>
${p.cfg.pie ? `<div class="c b" style="margin-top:2mm">${e(p.cfg.pie)}</div>` : ''}`;
  return documentoTicket(`Recibo ${c.numero}`, cuerpo, p.cfg.ticket_ancho);
}
