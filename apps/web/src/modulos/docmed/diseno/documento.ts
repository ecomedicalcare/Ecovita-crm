import type { PdfDoc } from '@ecovita/shared';
import { documentoHtml } from '../pdf/hoja';
import { PAPEL } from '../pdf/cuerpo';
import { htmlABytes } from '../pdf/bytes';
import { dibujarReceta } from './receta';

/**
 * doc-3: el documento imprimible de una o varias recetas, órdenes, referimientos o indicaciones. Cada uno sale con el
 * diseño con el que se emitió; sin diseño guardado, con la hoja de siempre (pdf/hoja.ts). Varios a la vez con diseño
 * mezclado salen con la hoja de siempre, para que una sola ventana de impresión tenga un solo estilo.
 */
const BARRA = (color: string, publico: boolean) => `<div class="bar"><button type="button" class="pri" data-accion="imprimir">Imprimir</button><button type="button" data-accion="imprimir">Guardar como PDF</button>${publico ? '' : '<button type="button" data-accion="cerrar">Cerrar</button>'}</div>
<style>.bar{position:sticky;top:0;z-index:5;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;padding:10px;background:rgba(255,255,255,.85);backdrop-filter:blur(8px);border-bottom:1px solid #dbe3ee}
.bar button{display:inline-flex;align-items:center;gap:6px;padding:9px 16px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font:600 13px/1 system-ui,sans-serif;cursor:pointer}
.bar .pri{background:${color};border-color:${color};color:#fff}@media print{.bar{display:none}}</style>`;
const cuerpoDe = (html: string) => html.slice(html.indexOf('<body>') + 6, html.lastIndexOf('</body>'));
const conDiseno = (docs: PdfDoc[]) => docs.length > 0 && docs.every((d) => d.diseno);

export async function docReceta(docs: PdfDoc[], publico = false, conBarra = true): Promise<string> {
  if (!conDiseno(docs)) {
    const h = documentoHtml(docs, publico);
    return conBarra ? h : h.replace('<div class="bar">', '<div class="bar" style="display:none">');
  }
  const ds = await Promise.all(docs.map((d) => dibujarReceta(d, publico)));
  const h0 = ds[0]!.html, ini = h0.indexOf('<body>') + 6, fin = h0.lastIndexOf('</body>');
  return h0.slice(0, ini) + (conBarra ? BARRA(docs[0]!.T.color, publico) : '') + ds.map((d) => cuerpoDe(d.html)).join('') + h0.slice(fin);
}

/** Bytes del PDF (descarga, correo y ZIP), del tamaño del papel de «Reglas y papel». */
export async function bytesReceta(docs: PdfDoc[]): Promise<Uint8Array> {
  if (!conDiseno(docs)) { const [[an, al]] = PAPEL[docs[0]!.cfg.formato]; return htmlABytes(documentoHtml(docs), an, al); }
  const ds = await Promise.all(docs.map((d) => dibujarReceta(d)));
  const h0 = ds[0]!.html, ini = h0.indexOf('<body>') + 6, fin = h0.lastIndexOf('</body>');
  return htmlABytes(h0.slice(0, ini) + ds.map((d) => cuerpoDe(d.html)).join('') + h0.slice(fin), ds[0]!.ancho, ds[0]!.alto);
}
