import type { PdfDoc } from '@ecovita/shared';

/**
 * El PDF como archivo (para adjuntarlo al correo y para el ZIP), dibujado con el MISMO HTML de la hoja: cada hoja se
 * pinta en un lienzo a buena resolución y se pone en una página del tamaño del papel configurado (carta, media o A5).
 * Las imágenes (logo, firma, sellos; lib/archivos.ts, des-2) se incrustan antes como data: para que el lienzo las copie
 * siempre. Las librerías se cargan al usarlo.
 */
const cacheImg = new Map<string, Promise<string | null>>();

function comoDataUrl(url: string): Promise<string | null> {
  if (!cacheImg.has(url)) {
    cacheImg.set(url, fetch(url, { credentials: 'include' })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((b) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(b); }))
      .catch(() => null));
  }
  return cacheImg.get(url)!;
}

/** Cambia las imágenes servidas por Ecognia por su contenido (data:) para que el lienzo pueda copiarlas. */
export async function incrustar(html: string, _base?: string) {
  const esImagen = (u: string) => /\/api\/(archivos\/img|publico\/logo)\?r=/.test(u.replace(/&amp;/g, '&'));
  const urls = [...new Set([...html.matchAll(/src="([^"]+)"/g)].map((m) => m[1]!).filter(esImagen))];
  const datos = await Promise.all(urls.map((u) => comoDataUrl(u.replace(/&amp;/g, '&'))));
  return urls.reduce((h, u, i) => h.replaceAll(`src="${u}"`, datos[i] ? `src="${datos[i]}"` : 'src="" data-sin="1"'), html);
}

export const esperarImagenes = (doc: Document) => Promise.all([...doc.images].map((im) => (im.complete ? null : new Promise((r) => { im.onload = r; im.onerror = r; }))));

/** Bytes del PDF de uno o varios documentos (una página por hoja, como el impreso). */
export async function pdfBytes(docs: PdfDoc[]): Promise<Uint8Array> {
  // doc-3: con el diseño con el que se emitió (o la hoja de siempre)
  const { bytesReceta } = await import('../diseno/documento');
  return bytesReceta(docs);
}

/** Cualquier documento hecho de `.hoja` (recetas, certificados…) → PDF del tamaño dado en mm. */
export async function htmlABytes(doc: string, ancho: number, alto: number, archivos = '/api/docmed/archivo', preparar?: (d: Document) => void,
  calidad: { escala: number; jpeg: number } = { escala: 2, jpeg: 0.92 }, marca?: string): Promise<Uint8Array> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas-pro'), import('jspdf')]);
  const html = (await incrustar(doc, archivos)).replace('</style>', `.bar{display:none!important} html,body{background:#fff!important}
.hoja{margin:0!important;box-shadow:none!important;border-radius:0!important;width:${ancho}mm!important;max-width:none!important;min-height:${alto}mm!important}
img[data-sin]{visibility:hidden}</style>`);
  const fr = document.createElement('iframe');
  fr.setAttribute('aria-hidden', 'true');
  fr.style.cssText = `position:fixed;left:-10000px;top:0;width:${ancho}mm;height:${alto}mm;border:0;visibility:hidden`;
  document.body.appendChild(fr);
  try {
    const d = fr.contentDocument!;
    d.open(); d.write(html); d.close();
    await new Promise((r) => (d.readyState === 'complete' ? r(null) : fr.addEventListener('load', r, { once: true })));
    await esperarImagenes(d);
    await d.fonts?.ready;
    preparar?.(d); // p. ej. repartir el documento en hojas (Evaluación médica)
    const pdf = new jsPDF({ unit: 'mm', format: [ancho, alto], orientation: ancho > alto ? 'landscape' : 'portrait', compress: true });
    // pacs-m1: la marca (código del informe firmado) va en las propiedades; el servidor la revisa antes de enviar
    if (marca) pdf.setProperties({ keywords: marca });
    const hojas = [...d.querySelectorAll<HTMLElement>('.hoja')];
    for (const [i, h] of hojas.entries()) {
      const c = await html2canvas(h, { scale: calidad.escala, backgroundColor: '#ffffff', logging: false, windowWidth: h.scrollWidth });
      const altoMm = (c.height * ancho) / c.width;
      const img = c.toDataURL('image/jpeg', calidad.jpeg);
      if (i) pdf.addPage([ancho, alto]);
      // Si la hoja pasa del papel (texto muy largo), sigue en otra página como al imprimir
      for (let y = 0, pag = 0; y < altoMm - 0.5; y += alto, pag++) {
        if (pag) pdf.addPage([ancho, alto]);
        pdf.addImage(img, 'JPEG', 0, -y, ancho, altoMm, undefined, 'FAST');
      }
    }
    return new Uint8Array(pdf.output('arraybuffer'));
  } finally { fr.remove(); }
}

export const aBase64 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};

/** Descarga un archivo hecho en el navegador. */
export function guardar(blob: Blob, nombre: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nombre; a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
