import qrcode from 'qrcode-generator';
import { fechaFirmaEcf, urlTimbreEcf, type PdfVenta } from '@ecovita/shared';
import { urlArchivo } from '@/lib/archivos';
import { C, PAPEL, dmy, e, medidas } from '../../docmed/pdf/cuerpo';
import { COLOR, cuerpoFactura } from './cuerpo';
import { firmas } from './firmas';

/**
 * Hoja imprimible de la factura (fin-4b) = la misma hoja de la receta: barra con «Imprimir», papel del tamaño
 * configurado, marca de agua con el logo, «ANULADA» cruzado y @page exacta. Pie: sello del centro, el QR y, con e-CF
 * (fin-5), el código de seguridad y la fecha de firma que exige la DGII en la representación impresa.
 * QR: mientras sea NCF de papel lleva a la validación de Ecognia; con e-CF, a la consulta del timbre en la DGII.
 */
export const urlValidarFactura = (token: string) => `${location.origin}/validar/factura?token=${token}`;
function urlQr(p: PdfVenta) {
  const d = p.doc;
  if (!p.codigo_seguridad || !d.ncf.startsWith('E') || !p.ecf) return urlValidarFactura(p.token);
  return urlTimbreEcf({ ambiente: p.ecf.ambiente, rnc_emisor: p.centro.rnc, rnc_comprador: d.cliente_rnc, encf: d.ncf, fecha: d.fecha, total: p.ecf.total || d.total,
    fecha_firma: p.ecf.fecha_firma, codigo: p.codigo_seguridad, resumen: p.ecf.resumen });
}

function pie(p: PdfVenta, k: number) {
  const { pt, mm } = medidas(k), d = p.doc, color = COLOR[d.tipo] ?? COLOR.factura, c = p.centro;
  const sello = p.cfg.sello && c.sello ? urlArchivo(c.sello) : null;
  const q = qrcode(0, 'M'); q.addData(urlQr(p)); q.make();
  const qr = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }).replace('<svg ', `<svg style="width:${mm(22)};height:${mm(22)};display:block" `);
  const ahora = new Date().toLocaleString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).replace(',', '');
  const leyenda = `<div style="font-size:${pt(10)};font-weight:bold;color:${C.azul};">${e(p.cfg.pie)}</div>`;
  const selloTd = `<td style="width:${sello ? mm(c.sello_mm + 4) : mm(2)};vertical-align:bottom;text-align:center;">${sello ? `<img src="${e(sello)}" style="width:${mm(c.sello_mm)};height:${mm(c.sello_mm)};border-radius:50%;" alt="Sello">` : ''}</td>`;
  // fac-2 · e-CF: representación impresa como el modelo de la DGII: el QR abajo a la izquierda y, justo debajo, el código
  // de seguridad (6 caracteres del hash de la firma) y la fecha y hora de la firma digital (dd-MM-yyyy HH:mm:ss)
  const ri = !!p.codigo_seguridad && d.ncf.startsWith('E') && !!p.ecf;
  const firma = p.ecf?.fecha_firma || (p.fecha_firma ? fechaFirmaEcf(new Date(p.fecha_firma)) : '');
  const arriba = ri ? `<table width="100%" cellspacing="0" cellpadding="0"><tr>
<td style="width:${mm(48)};vertical-align:bottom;">${qr}
<div style="font-size:${pt(7.5)};color:${C.txt};margin-top:${mm(1.2)};white-space:nowrap;">Código de Seguridad: <b style="font-family:'DejaVu Sans Mono',monospace;">${e(p.codigo_seguridad)}</b></div>
${firma ? `<div style="font-size:${pt(7.5)};color:${C.txt};white-space:nowrap;">Fecha de Firma Digital: <b>${e(firma)}</b></div>` : ''}</td>
<td style="vertical-align:bottom;padding:0 ${mm(3)};">${leyenda}<div style="font-size:${pt(7.5)};color:${C.mut};margin-top:${mm(1)};line-height:1.45;">Comprobante Fiscal Electrónico (e-CF) emitido conforme a la Ley 32-23 y a la normativa de la DGII.<br>Escanee el código QR para consultar su validez en la DGII.</div></td>
${selloTd}</tr></table>`
    : `<table width="100%" cellspacing="0" cellpadding="0"><tr>
<td style="vertical-align:bottom;padding-right:${mm(3)};">${leyenda}
<div style="font-size:${pt(7.5)};color:${C.mut};margin-top:${mm(1)};line-height:1.45;">${d.tipo === 'cotizacion' ? 'Esta cotización no es un comprobante fiscal.' : 'Comprobante fiscal emitido conforme a la normativa de la DGII.'}<br>Escanee el código para verificar su autenticidad.</div></td>
${selloTd}
<td style="width:${mm(30)};vertical-align:bottom;text-align:center;"><div style="display:inline-block;">${qr}</div><div style="font-size:${pt(6.5)};color:${C.mut};">Escanee para validar</div></td></tr></table>`;
  return `${arriba}
<table width="100%" cellspacing="0" cellpadding="0" style="margin-top:${mm(3)};background:#f1f5fb;border-top:1.5px solid ${color};"><tr>
<td style="padding:${mm(1.8)} ${mm(3)};font-size:${pt(7.5)};color:#334155;line-height:1.5;"><b style="color:${C.azul};">${e(c.nombre)}</b>${c.rnc ? ` · RNC ${e(c.rnc)}` : ''}<br>${e(c.direccion)}</td>
<td style="padding:${mm(1.8)} ${mm(3)};font-size:${pt(7.5)};color:#334155;line-height:1.5;text-align:right;">${c.telefono ? `Tel. ${e(c.telefono)}` : ''}${c.whatsapp ? ` · WhatsApp ${e(c.whatsapp)}` : ''}<br>${e(c.email)}</td></tr></table>
<div style="margin-top:${mm(1)};font-size:${pt(6.5)};color:#94a3b8;text-align:center;">${e(d.numero)}${d.ncf ? ` · ${e(d.ncf)}` : ''} · ${e(d.cliente_nombre)} · Generado el ${e(ahora)}</div>`;
}

/** Documento completo listo para imprimir o «Guardar como PDF» (y para htmlABytes al adjuntarlo al correo). */
export function documentoFactura(p: PdfVenta, publico = false) {
  const [[ancho, alto], k, margen] = PAPEL[p.cfg.formato], d = p.doc, color = COLOR[d.tipo] ?? COLOR.factura;
  const logo = p.cfg.logo && p.centro.logo ? urlArchivo(p.centro.logo) : null;
  return `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${e(d.numero)}${d.ncf ? ` · ${e(d.ncf)}` : ''}</title>
<style>*{box-sizing:border-box} body{margin:0;background:#e5eaf2;font-family:'DejaVu Sans',Arial,Helvetica,sans-serif;color:#1e293b;}
.bar{position:sticky;top:0;z-index:5;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;padding:10px;background:rgba(255,255,255,.85);backdrop-filter:blur(8px);border-bottom:1px solid #dbe3ee}
.bar button{display:inline-flex;align-items:center;gap:6px;padding:9px 16px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font:600 13px/1 system-ui,sans-serif;cursor:pointer}
.bar .pri{background:${color};border-color:${color};color:#fff}
.hoja{position:relative;width:${ancho}mm;max-width:100%;min-height:${alto}mm;margin:18px auto;padding:${margen}mm;background:#fff;box-shadow:0 20px 50px -20px rgba(15,23,42,.45);border-radius:6px;overflow:hidden;display:flex;flex-direction:column}
.hoja .agua{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:none}
.hoja .anulada{position:absolute;left:50%;top:45%;transform:translate(-50%,-50%) rotate(-30deg);font-size:80px;font-weight:900;color:rgba(220,38,38,.14);letter-spacing:8px;pointer-events:none}
.hoja .cuerpo{position:relative;flex:1} .hoja .pie{position:relative;margin-top:6mm}
@media print{@page{size:${ancho}mm ${alto}mm;margin:0} body{background:#fff} .bar{display:none} .hoja{margin:0;box-shadow:none;border-radius:0;width:auto;min-height:${alto}mm} *{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>
<div class="bar"><button type="button" class="pri" data-accion="imprimir">Imprimir</button><button type="button" data-accion="imprimir">Guardar como PDF</button>${publico ? '' : '<button type="button" data-accion="cerrar">Cerrar</button>'}</div>
<div class="hoja">${logo && p.cfg.marca_agua ? `<img class="agua" src="${e(logo)}" alt="" style="width:${Math.round(120 * k)}mm;opacity:${p.cfg.marca_alpha}">` : ''}
${d.estado === 'anulada' ? '<div class="anulada">ANULADA</div>' : ''}<div class="cuerpo">${cuerpoFactura(p, logo)}${firmas(p)}</div><div class="pie">${pie(p, k)}</div></div></body></html>`;
}
