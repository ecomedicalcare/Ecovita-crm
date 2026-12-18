import type { PdfCert } from '@ecovita/shared';
import { CSS_MPDF } from './estilo';
import { registrarTextos } from './otros';
import { alerta, legal, membrete, paciente, signos, titulo } from './piezas';
import { pieHtml } from './piezasPie';
import { etq, h, textoCertificado } from './textos';

/**
 * El certificado = el MISMO documento que arma certificados-pdf.php con mPDF: membrete de 3 columnas, título, texto con
 * borde azul, tabla de datos del paciente, signos vitales, antropometría e IMC y el pie (firma, sello del médico, sello del
 * centro, QR si está activo, co-firma y banda con el centro). Carta (215.9 × 279.4 mm, márgenes de 15 mm); el pie se empuja
 * al fondo de la primera página como hace el CRM. «Guardar como PDF» da el mismo documento.
 */
export { urlValidarCert } from './piezasPie';
const cuerpoHtml = (c: PdfCert) => `${alerta(c)}\n${membrete(c)}\n${titulo(c)}\n<div class="cert-text-block">${textoCertificado(c).html}</div>\n${legal(c)}\n${paciente(c)}\n${signos(c)}`;

/** Documento completo (uno o varios certificados, una hoja carta cada uno). */
export function documentoCert(docs: PdfCert[], conBarra = true) {
  const d0 = docs[0]!;
  for (const c of docs) registrarTextos(c.idioma, c.trad);
  const hojas = docs.map((c) => `<div class="hoja"><div class="cuerpo">${cuerpoHtml(c)}</div><div class="pie" style="page-break-inside:avoid;margin-top:10px;">${pieHtml(c)}</div></div>`).join('')
    .replace(/<img /g, '<img onerror="this.style.visibility=\'hidden\'" '); // una firma o sello que no carga no deja el ícono roto
  const nombreDoc = docs.length === 1 ? `${etq('titulo_doc', d0.idioma)} ${d0.numero}` : `${docs.length} certificados`;
  return `<!DOCTYPE html><html lang="${d0.idioma}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${h(nombreDoc)}</title>
<style>${CSS_MPDF}
html{background:#e5eaf2} body{background:transparent}
.bar{position:sticky;top:0;z-index:5;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;padding:10px;background:rgba(255,255,255,.85);backdrop-filter:blur(8px);border-bottom:1px solid #dbe3ee}
.bar button{display:inline-flex;align-items:center;gap:6px;padding:9px 16px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font:600 13px/1 system-ui,sans-serif;cursor:pointer}
.bar .pri{background:#0284c7;border-color:#0284c7;color:#fff}
.hoja{position:relative;width:215.9mm;min-height:279.4mm;margin:18px auto;padding:15mm;background:#fff;box-shadow:0 20px 50px -20px rgba(15,23,42,.45);border-radius:6px;overflow:hidden;display:flex;flex-direction:column}
.hoja .cuerpo{position:relative;flex:1} .hoja .pie{position:relative}
@media print{@page{size:215.9mm 279.4mm;margin:0} html{background:#fff} .bar{display:none} .hoja{margin:0;box-shadow:none;border-radius:0;page-break-after:always} *{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>
${conBarra ? '<div class="bar"><button type="button" class="pri" data-accion="imprimir">Imprimir</button><button type="button" data-accion="imprimir">Guardar como PDF</button><button type="button" data-accion="cerrar">Cerrar</button></div>' : ''}
${hojas}</body></html>`;
}
