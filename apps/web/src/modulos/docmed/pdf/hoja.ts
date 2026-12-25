import { rutaValidar } from '@ecovita/shared';
import qrcode from 'qrcode-generator';
import type { PdfDoc } from '@ecovita/shared';
import { urlArchivo, urlLogoPublico } from '@/lib/archivos';
import { C, PAPEL, cuerpoHtml, e, medidas } from './cuerpo';

/**
 * Pie (firma · sello · sello del centro · QR, y los contactos del centro) y la hoja imprimible = la vista HTML de
 * indicaciones-pdf.php (la misma que el CRM usa cuando mPDF falla): barra con «Imprimir», hoja del tamaño del papel,
 * marca de agua con el logo, «ANULADA» cruzado y @page al tamaño exacto. «Guardar como PDF» da el mismo documento.
 * El QR se dibuja aquí (sin servicios externos) y lleva a la validación pública de Ecognia.
 */
export const urlValidar = (token: string) => `${location.origin}${rutaValidar('indicacion', token)}`;

/** doc-3: las piezas del pie (firma con sellos, QR y banda del centro). */
export function partesPie(d: PdfDoc, k: number) {
  const { pt, mm } = medidas(k);
  const color = d.T.color, medNombre = `${d.medico.sexo === 'F' ? 'Dra.' : 'Dr.'} ${d.medico.nombre}`.trim();
  const medLineas = [d.medico.especialidad, d.medico.subespecialidad].filter(Boolean);
  const medReg = [d.medico.exequatur ? `Exequátur ${d.medico.exequatur}` : '', d.medico.cmd ? `CMD ${d.medico.cmd}` : ''].filter(Boolean);
  const firma = d.cfg.firma && d.medico.firma ? urlArchivo(d.medico.firma) : null;
  const sello = d.cfg.sello && d.medico.sello ? urlArchivo(d.medico.sello) : null;
  const rect = d.medico.sello_forma === 'rectangular';
  const [sw, sh] = rect ? [d.cfg.sello_w, d.cfg.sello_h] : [d.cfg.sello_mm, d.cfg.sello_mm];
  const selloC = d.centro.sello ? urlArchivo(d.centro.sello) : null;
  const q = qrcode(0, 'M'); q.addData(urlValidar(d.qr)); q.make();
  const qr = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }).replace('<svg ', `<svg style="width:${mm(22)};height:${mm(22)};display:inline-block" `);
  const ahora = new Date().toLocaleString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).replace(',', '');
  const celdas = `<td style="vertical-align:bottom;padding-right:${mm(2)};">
${firma ? `<img src="${e(firma)}" style="width:${mm(d.cfg.firma_w)};height:${mm(d.cfg.firma_h)};object-fit:contain;object-position:left bottom;" alt="Firma"><br>` : `<div style="height:${mm(d.cfg.firma_h)};"></div>`}
<table cellspacing="0" cellpadding="0" style="width:${mm(d.cfg.firma_w)};border-collapse:collapse;margin:${mm(0.5)} 0 ${mm(1)};"><tr><td style="border-top:0.5mm solid ${C.azul};font-size:1pt;line-height:1pt;height:0.5mm;">&nbsp;</td></tr></table>
<div style="font-size:${pt(10)};font-weight:bold;color:${C.azul};">${e(medNombre)}</div>
${medLineas.length ? `<div style="font-size:${pt(8)};color:${C.azul};">${e(medLineas.join(' · '))}</div>` : ''}
${medReg.length ? `<div style="font-size:${pt(8)};color:${C.azul};">${e(medReg.join('  |  '))}</div>` : ''}</td>
<td style="width:${sello ? mm(sw + 4) : mm(2)};vertical-align:bottom;text-align:center;">${sello ? `<img src="${e(sello)}" style="width:${mm(sw)};height:${mm(sh)};object-fit:contain;${rect ? '' : 'border-radius:50%;'}" alt="Sello">` : ''}</td>
<td style="width:${selloC ? mm(d.centro.sello_mm + 4) : mm(2)};vertical-align:bottom;text-align:center;">${selloC ? `<img src="${e(selloC)}" style="width:${mm(d.centro.sello_mm)};height:${mm(d.centro.sello_mm)};border-radius:50%;" alt="Sello del centro">` : ''}</td>`;
  const qrTd = `<td style="width:${mm(32)};vertical-align:bottom;text-align:center;">${qr}<div style="font-size:${pt(6.5)};color:${C.mut};">Escanee para validar</div></td>`;
  const banda = `<table width="100%" cellspacing="0" cellpadding="0" style="margin-top:${mm(3)};background:var(--fr-fondo,#f1f5fb);border-top:1.5px solid var(--fr-linea,${color});"><tr>
<td style="padding:${mm(1.8)} ${mm(3)};font-size:${pt(7.5)};color:#334155;line-height:1.5;"><b style="color:${C.azul};">${e(d.centro.nombre)}</b>${d.centro.rnc ? ` · RNC ${e(d.centro.rnc)}` : ''}<br>${e(d.centro.direccion)}</td>
<td style="padding:${mm(1.8)} ${mm(3)};font-size:${pt(7.5)};color:#334155;line-height:1.5;text-align:right;">${d.centro.telefono ? `Tel. ${e(d.centro.telefono)}` : ''}${d.centro.whatsapp ? ` · WhatsApp ${e(d.centro.whatsapp)}` : ''}<br>${e(d.centro.email)}</td></tr></table>
<div style="margin-top:${mm(1)};font-size:${pt(6.5)};color:#94a3b8;text-align:center;">${e(d.T.titulo)} ${e(d.numero)} · Paciente: ${e(d.paciente.nombre)} · Generado el ${e(ahora)} · Documento confidencial</div>`;
  return { celdas, qrTd, banda, firmas: `<table width="100%" cellspacing="0" cellpadding="0"><tr>${celdas}</tr></table>`, qr: `<div style="text-align:center;">${qr}<div style="font-size:${pt(6.5)};color:${C.mut};">Escanee para validar</div></div>` };
}

function pieHtml(d: PdfDoc, k: number) {
  const x = partesPie(d, k);
  return `<table width="100%" cellspacing="0" cellpadding="0"><tr>
${x.celdas}
${x.qrTd}</tr></table>
${x.banda}`;
}

/** Documento completo (una o varias hojas, una por documento) listo para imprimir o «Guardar como PDF». */
export function documentoHtml(docs: PdfDoc[], publico = false) {
  const d0 = docs[0]!;
  const [[ancho, alto], , margen] = PAPEL[d0.cfg.formato];
  const hojas = docs.map((d) => {
    const [, k] = PAPEL[d.cfg.formato];
    // qr-2b (BTN-1): en la vía pública (validación y portal) el logo sale por /api/publico/logo, sin sesión del CRM
    const logo = d.cfg.logo && d.centro.logo ? (publico ? urlLogoPublico(d.centro.logo) : urlArchivo(d.centro.logo)) : null;
    return `<div class="hoja">${logo && d.cfg.marca_agua ? `<img class="agua" src="${e(logo)}" alt="" style="width:${Math.round(120 * k)}mm;opacity:${d.cfg.marca_alpha}">` : ''}
${d.estado === 'anulada' ? '<div class="anulada">ANULADA</div>' : ''}<div class="cuerpo">${cuerpoHtml(d, logo)}</div><div class="pie">${pieHtml(d, k)}</div></div>`;
  }).join('');
  const titulo = docs.length === 1 ? `${d0.T.titulo} ${d0.numero}` : `${docs.length} documentos`;
  return `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${e(titulo)}</title>
<style>*{box-sizing:border-box} body{margin:0;background:#e5eaf2;font-family:'DejaVu Sans',Arial,Helvetica,sans-serif;color:#1e293b;}
.bar{position:sticky;top:0;z-index:5;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;padding:10px;background:rgba(255,255,255,.85);backdrop-filter:blur(8px);border-bottom:1px solid #dbe3ee}
.bar button{display:inline-flex;align-items:center;gap:6px;padding:9px 16px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font:600 13px/1 system-ui,sans-serif;cursor:pointer}
.bar .pri{background:${d0.T.color};border-color:${d0.T.color};color:#fff}
.hoja{position:relative;width:${ancho}mm;max-width:100%;min-height:${alto}mm;margin:18px auto;padding:${margen}mm;background:#fff;box-shadow:0 20px 50px -20px rgba(15,23,42,.45);border-radius:6px;overflow:hidden;display:flex;flex-direction:column}
.hoja .agua{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:none}
.hoja .anulada{position:absolute;left:50%;top:45%;transform:translate(-50%,-50%) rotate(-30deg);font-size:80px;font-weight:900;color:rgba(220,38,38,.14);letter-spacing:8px;pointer-events:none}
.hoja .cuerpo{position:relative;flex:1} .hoja .pie{position:relative;margin-top:6mm}
@media print{@page{size:${ancho}mm ${alto}mm;margin:0} body{background:#fff} .bar{display:none} .hoja{margin:0;box-shadow:none;border-radius:0;width:auto;min-height:${alto}mm;page-break-after:always} *{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>
<div class="bar"><button type="button" class="pri" data-accion="imprimir">Imprimir</button><button type="button" data-accion="imprimir">Guardar como PDF</button>${publico ? '' : '<button type="button" data-accion="cerrar">Cerrar</button>'}</div>
${hojas}</body></html>`;
}
