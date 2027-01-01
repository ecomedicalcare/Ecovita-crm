import { motorOcr } from '../pacientes/lector/motor';

/**
 * Captura de Gasto Express (gasto-express.js del CRM): la foto se reduce en el teléfono a JPG de 2000 px como máximo (se
 * pierde el EXIF con la ubicación GPS y pesa poco al subir); si no hay IA, se lee aquí mismo con Tesseract (el mismo motor
 * del lector de cédulas, sin CDN) y ese texto va a «interpretar». El dictado está en `lib/dictado.ts`.
 */
export async function reducirFoto(f: File): Promise<{ blob: Blob; nombre: string; lienzo: HTMLCanvasElement | null }> {
  if (f.type === 'application/pdf') return { blob: f, nombre: f.name || 'comprobante.pdf', lienzo: null };
  const bmp = await createImageBitmap(f).catch(() => null);
  if (!bmp) return { blob: f, nombre: f.name || 'comprobante.jpg', lienzo: null };
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.82));
  return { blob: blob ?? f, nombre: 'comprobante.jpg', lienzo: c };
}

/** Texto de la foto con el OCR local (español). */
export async function ocrLocal(c: HTMLCanvasElement, avance?: (pct: number) => void): Promise<string> {
  const w = await motorOcr(avance);
  await w.setParameters({ tessedit_char_whitelist: '', tessedit_pageseg_mode: '4' as never, preserve_interword_spaces: '1' });
  return (await w.recognize(c)).data.text;
}
