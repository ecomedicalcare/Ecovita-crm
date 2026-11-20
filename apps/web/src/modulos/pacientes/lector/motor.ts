import type { Worker } from 'tesseract.js';

/**
 * Motores de la lectura local (pacientes-5). Todo se descarga una sola vez y solo al usarlo, desde Ecognia (sin CDN):
 * Tesseract (worker, núcleo WASM e idioma en /ocr/, copiados por tools/copiar-ocr.mjs; queda en la caché del navegador),
 * ZXing para el código de barras y PDF.js para tomar la primera página de un PDF. Nada sale del equipo.
 */
let ocr: Promise<Worker> | null = null;

/** Worker de Tesseract en español (LSTM). Se reutiliza mientras la página esté abierta. */
export function motorOcr(avance?: (pct: number) => void): Promise<Worker> {
  ocr ??= (async () => {
    const { createWorker, OEM } = await import('tesseract.js');
    const base = `${window.location.origin}/ocr`;
    return createWorker('spa', OEM.LSTM_ONLY, {
      workerPath: `${base}/worker.min.js`, corePath: base, langPath: base, gzip: true, workerBlobURL: false,
      logger: (m) => { if (m.status.startsWith('loading') || m.status.startsWith('initializ')) avance?.(Math.round(m.progress * 100)); },
    });
  })().catch((e: unknown) => {
    ocr = null; // si falló la descarga, el próximo intento vuelve a empezar
    throw e;
  });
  return ocr;
}

/** Texto de una imagen (o de una zona) con caracteres permitidos y modo de página. */
export async function textoOcr(img: HTMLCanvasElement, o: { permitidos?: string; psm?: string } = {}): Promise<string> {
  const w = await motorOcr();
  await w.setParameters({ tessedit_char_whitelist: o.permitidos ?? '', tessedit_pageseg_mode: (o.psm ?? '3') as never, preserve_interword_spaces: '1', user_defined_dpi: '300' });
  const r = await w.recognize(img);
  return r.data.text;
}

let zxingListo = false;
/** Códigos de barras de una imagen (PDF417 del reverso de la cédula, QR y Code 128). */
export async function leerCodigos(img: HTMLCanvasElement): Promise<string[]> {
  const z = await import('zxing-wasm/reader');
  if (!zxingListo) {
    const wasm = (await import('zxing-wasm/reader/zxing_reader.wasm?url')).default;
    z.prepareZXingModule({ overrides: { locateFile: (p: string, pre: string) => (p.endsWith('.wasm') ? wasm : pre + p) }, fireImmediately: true });
    zxingListo = true;
  }
  const ctx = img.getContext('2d', { willReadFrequently: true })!;
  const datos = ctx.getImageData(0, 0, img.width, img.height);
  const r = await z.readBarcodes(datos, { formats: ['PDF417', 'QRCode', 'Code128', 'DataMatrix'], tryHarder: true, maxNumberOfSymbols: 2 });
  return r.filter((x) => x.isValid).map((x) => x.text);
}

/** Primera página de un PDF como imagen (a ~2× para que el OCR tenga resolución). */
export async function pdfAImagen(archivo: File): Promise<HTMLCanvasElement> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  const tarea = pdfjs.getDocument({ data: new Uint8Array(await archivo.arrayBuffer()) });
  const doc = await tarea.promise;
  try {
    const pag = await doc.getPage(1);
    const vista = pag.getViewport({ scale: Math.min(3, 2400 / pag.getViewport({ scale: 1 }).width) });
    const c = document.createElement('canvas');
    c.width = Math.round(vista.width);
    c.height = Math.round(vista.height);
    await pag.render({ canvas: c, canvasContext: c.getContext('2d')!, viewport: vista }).promise;
    return c;
  } finally {
    void tarea.destroy();
  }
}
