import type { PdfDl } from '@ecovita/shared';
import { esperarImagenes, guardar, htmlABytes, incrustar } from '../../docmed/pdf/bytes';
import { paginar } from '../../evaluaciones/pdf/paginar';
import { documentoDlDz } from './diseno';
import { pdfDatos } from '../api';
import { documentoDl, marcaDeAgua, piePagina } from './hoja';
import { MARGEN, PAPEL } from './estilo';
import { activarDoc, escribirDoc } from '@/lib/ventanaDoc';

/**
 * El documento como archivo PDF, paginado como mPDF: el contenido se dibuja una vez al ancho útil y se corta en páginas
 * por un renglón en blanco (no a mitad de una línea), con márgenes 11/17/13 mm, el pie «clínica · código · Página X de Y»
 * en cada página y la marca de agua ANULADO/REVOCADO. Sirve para descargar, el correo y el ZIP.
 */
const ARCHIVOS = '/api/medico-legales/archivo';

function corte(ctx: CanvasRenderingContext2D, ancho: number, desde: number, hasta: number, minimo: number) {
  if (hasta - minimo < 4) return hasta;
  const datos = ctx.getImageData(0, minimo, ancho, hasta - minimo).data;
  for (let y = hasta - minimo - 1; y >= 0; y--) { // de abajo hacia arriba: el primer renglón todo blanco
    let blanco = true;
    for (let x = 0; x < ancho; x += 3) { const i = (y * ancho + x) * 4; if (datos[i]! < 238 || datos[i + 1]! < 238 || datos[i + 2]! < 238) { blanco = false; break; } }
    if (blanco) return minimo + y;
  }
  return hasta > desde ? hasta : desde + 1;
}

export async function bytesDl(d: PdfDl): Promise<Uint8Array> {
  // doc-4b: con el diseño guardado al firmar, hoja por hoja (lo mismo que la vista imprimible)
  if (d.diseno) return htmlABytes(documentoDlDz(d, d.diseno, true), ...(PAPEL[d.cfg.papel] ?? PAPEL.Letter), ARCHIVOS, paginar);
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas-pro'), import('jspdf')]);
  const [ancho, alto] = PAPEL[d.cfg.papel] ?? PAPEL.Letter, util = ancho - 2 * MARGEN.lado, altoUtil = alto - MARGEN.arriba - MARGEN.abajo;
  const html = (await incrustar(documentoDl(d, true), ARCHIVOS)).replace('</style>', `html,body{background:#fff!important}
.hoja{margin:0!important;padding:0!important;box-shadow:none!important;width:${util}mm!important;min-height:0!important} .marca{display:none!important} img[data-sin]{visibility:hidden}</style>`);
  const fr = document.createElement('iframe');
  fr.setAttribute('aria-hidden', 'true');
  fr.style.cssText = `position:fixed;left:-10000px;top:0;width:${util}mm;height:${alto}mm;border:0;visibility:hidden`;
  document.body.appendChild(fr);
  try {
    const doc = fr.contentDocument!;
    doc.open(); doc.write(html); doc.close();
    await new Promise((r) => (doc.readyState === 'complete' ? r(null) : fr.addEventListener('load', r, { once: true })));
    await esperarImagenes(doc); await doc.fonts?.ready;
    const hoja = doc.querySelector<HTMLElement>('.hoja')!;
    const c = await html2canvas(hoja, { scale: 2, backgroundColor: '#ffffff', logging: false, windowWidth: hoja.scrollWidth });
    // Los cortes leen muchos renglones: una copia con «lectura frecuente» desde el inicio (el lienzo de html2canvas ya
    // tiene su contexto y el navegador ignora la opción; BTN-002). Mismos píxeles, mismos cortes.
    const lec = document.createElement('canvas'); lec.width = c.width; lec.height = c.height;
    const ctx = lec.getContext('2d', { willReadFrequently: true })!; ctx.drawImage(c, 0, 0);
    const pxMm = c.width / util, paso = Math.floor(altoUtil * pxMm);
    const cortes: number[] = [0];
    for (let y = 0; y + paso < c.height;) { const fin = corte(ctx, c.width, y, y + paso, y + paso - Math.floor(40 * pxMm)); cortes.push(fin); y = fin; }
    cortes.push(c.height);
    const pdf = new jsPDF({ unit: 'mm', format: [ancho, alto], orientation: 'portrait', compress: true });
    pdf.setProperties({ title: `${d.tipo_doc} — ${d.paciente.nombre}`, author: d.clinica.nombre, subject: d.codigo, creator: 'Ecognia' });
    const total = cortes.length - 1, [izq, centro] = piePagina(d), ma = marcaDeAgua(d);
    for (let p = 0; p < total; p++) {
      const y0 = cortes[p]!, alto_ = cortes[p + 1]! - y0;
      const t = document.createElement('canvas'); t.width = c.width; t.height = alto_;
      t.getContext('2d')!.drawImage(c, 0, y0, c.width, alto_, 0, 0, c.width, alto_);
      if (p) pdf.addPage([ancho, alto]);
      pdf.addImage(t.toDataURL('image/jpeg', 0.92), 'JPEG', MARGEN.lado, MARGEN.arriba, util, alto_ / pxMm, undefined, 'FAST');
      if (ma) { // marca de agua de mPDF (SetWatermarkText, opacidad .08)
        pdf.saveGraphicsState(); pdf.setGState(new (pdf as unknown as { GState: new (o: object) => unknown }).GState({ opacity: 0.08 }) as never);
        pdf.setFont('helvetica', 'bold'); pdf.setFontSize(110); pdf.setTextColor(15, 23, 42);
        const w = pdf.getTextWidth(ma), k = Math.SQRT1_2;
        pdf.text(ma, ancho / 2 - (k * w) / 2, alto / 2 + (k * w) / 2, { angle: 45 }); pdf.restoreGraphicsState();
      }
      const yl = alto - MARGEN.pie - 4.2; // pie: línea fina y tres columnas
      pdf.setDrawColor(203, 213, 225); pdf.setLineWidth(0.14); pdf.line(MARGEN.lado, yl, ancho - MARGEN.lado, yl);
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(6.5); pdf.setTextColor(148, 163, 184);
      pdf.text(izq, MARGEN.lado, yl + 2.6, { maxWidth: util * 0.36 });
      pdf.text(centro, ancho / 2, yl + 2.6, { align: 'center' });
      pdf.text(`Página ${p + 1} de ${total}`, ancho - MARGEN.lado, yl + 2.6, { align: 'right' });
    }
    return new Uint8Array(pdf.output('arraybuffer'));
  } finally { fr.remove(); }
}

const limpio = (t: string) => t.replace(/[^A-Za-z0-9áéíóúÁÉÍÓÚñÑüÜ ._-]+/g, '').trim();
export const nombrePdf = (d: PdfDl) => `${limpio(d.tipo_doc) || 'Documento'} ${d.fecha.slice(8, 10)}-${d.fecha.slice(5, 7)}-${d.fecha.slice(0, 4)}.pdf`;

/** Vista imprimible en otra pestaña (la ventana se abre antes de pedir los datos para que no la bloqueen). */
export async function verPdf(id: number) {
  const w = window.open('', '_blank');
  if (w) w.document.write('<p style="font:14px system-ui;padding:2rem;color:#475569">Preparando el documento…</p>');
  try {
    const d = await pdfDatos(id);
    if (!w) throw new Error('El navegador bloqueó la ventana. Permite las ventanas emergentes para este sitio.');
    if (d.diseno) { // doc-4b: repartido en hojas con el encabezado y el pie del diseño
      w.document.open(); w.document.write(documentoDlDz(d, d.diseno)); w.document.close();
      await esperarImagenes(w.document); paginar(w.document); activarDoc(w.document);
    } else escribirDoc(w, documentoDl(d));
  } catch (e) { w?.close(); throw e; }
}
export async function descargarPdf(id: number) {
  const d = await pdfDatos(id);
  guardar(new Blob([(await bytesDl(d)) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), nombrePdf(d));
}
