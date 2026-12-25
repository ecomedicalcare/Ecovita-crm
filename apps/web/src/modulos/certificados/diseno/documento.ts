import type { PdfCert } from '@ecovita/shared';
import { documentoCert } from '../pdf/hoja';
import { dibujarCert } from './armar';

/**
 * doc-2 (F3): el documento imprimible de uno o varios certificados. Cada certificado sale con el diseño con el que se
 * emitió: sin diseño guardado, el de siempre (hoja.ts). Varios a la vez con distinto papel o diseño mezclado salen con
 * la hoja de siempre, porque una sola ventana de impresión tiene un solo tamaño de papel.
 */
const BARRA = '<div class="bar"><button type="button" class="pri" data-accion="imprimir">Imprimir</button><button type="button" data-accion="imprimir">Guardar como PDF</button><button type="button" data-accion="cerrar">Cerrar</button></div>';
const CSS_BARRA = `.bar{position:sticky;top:0;z-index:5;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;padding:10px;background:rgba(255,255,255,.85);backdrop-filter:blur(8px);border-bottom:1px solid #dbe3ee}
.bar button{display:inline-flex;align-items:center;gap:6px;padding:9px 16px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font:600 13px/1 system-ui,sans-serif;cursor:pointer}
.bar .pri{background:#0284c7;border-color:#0284c7;color:#fff}@media print{.bar{display:none}}`;
const cuerpoDe = (html: string) => html.slice(html.indexOf('<body>') + 6, html.lastIndexOf('</body>'));

export async function docCert(docs: PdfCert[], conBarra = true): Promise<string> {
  const p0 = docs[0]?.diseno?.pagina;
  const nuevos = !!p0 && docs.every((c) => c.diseno && c.diseno.pagina.papel === p0.papel && c.diseno.pagina.orientacion === p0.orientacion);
  if (!nuevos) return documentoCert(docs, conBarra);
  const ds = await Promise.all(docs.map((c) => dibujarCert(c)));
  const h0 = ds[0]!.html, ini = h0.indexOf('<body>') + 6, fin = h0.lastIndexOf('</body>');
  const html = h0.slice(0, ini) + (conBarra ? BARRA : '') + ds.map((d) => cuerpoDe(d.html)).join('') + h0.slice(fin);
  return conBarra ? html.replace('</style>', () => `${CSS_BARRA}</style>`) : html;
}
