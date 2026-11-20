import { pdfAImagen } from './motor';

/**
 * Imagen del documento en el navegador: cargar (foto o PDF), girar, recortar con el marco, preparar para el OCR (gris,
 * contraste y umbral) y medir la nitidez (disparo automático de la cámara). Todo en lienzos locales.
 */
export type Rect = { x: number; y: number; w: number; h: number };
const MAX = 2400;

export function lienzo(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
const ctx2d = (c: HTMLCanvasElement) => c.getContext('2d', { willReadFrequently: true })!;

/** Foto (respeta la orientación de la cámara) o primera página de un PDF, a 2400 px como máximo. */
export async function cargarArchivo(a: File): Promise<HTMLCanvasElement> {
  if (a.type === 'application/pdf' || /\.pdf$/i.test(a.name)) return pdfAImagen(a);
  if (!a.type.startsWith('image/')) throw new Error('formato');
  const bmp = await createImageBitmap(a, { imageOrientation: 'from-image' });
  const k = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
  const c = lienzo(bmp.width * k, bmp.height * k);
  ctx2d(c).drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

/** Copia de un cuadro de video (cámara). */
export function cuadroVideo(v: HTMLVideoElement): HTMLCanvasElement {
  const k = Math.min(1, MAX / Math.max(v.videoWidth, v.videoHeight));
  const c = lienzo(v.videoWidth * k, v.videoHeight * k);
  ctx2d(c).drawImage(v, 0, 0, c.width, c.height);
  return c;
}

/** Gira 90° a la derecha. */
export function girar(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = lienzo(src.height, src.width);
  const x = ctx2d(c);
  x.translate(c.width, 0);
  x.rotate(Math.PI / 2);
  x.drawImage(src, 0, 0);
  return c;
}

/** Recorta el rectángulo (en píxeles de la imagen) y lo lleva a un ancho fijo: cada dato cae siempre en la misma zona. */
export function recortar(src: HTMLCanvasElement, r: Rect, ancho = 1600): HTMLCanvasElement {
  const c = lienzo(ancho, (ancho * r.h) / r.w);
  const x = ctx2d(c);
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  return c;
}

/** Zona relativa [x, y, ancho, alto] (0–1) de un recorte, agrandada si es chica (el OCR lee mejor letras de ~30 px). */
export function zona(src: HTMLCanvasElement, [zx, zy, zw, zh]: readonly [number, number, number, number]): HTMLCanvasElement {
  const r = { x: zx * src.width, y: zy * src.height, w: zw * src.width, h: zh * src.height };
  return recortar(src, r, Math.max(r.w, 1200));
}

/** Gris + estiramiento de contraste (percentiles 2–98) y, si se pide, umbral de Otsu (blanco y negro). */
export function preparar(src: HTMLCanvasElement, umbral = false): HTMLCanvasElement {
  const c = lienzo(src.width, src.height);
  const x = ctx2d(c);
  x.drawImage(src, 0, 0);
  const img = x.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const hist = new Uint32Array(256);
  const g = new Uint8ClampedArray(d.length / 4);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    g[j] = (d[i]! * 299 + d[i + 1]! * 587 + d[i + 2]! * 114) / 1000;
    hist[g[j]!]!++;
  }
  const total = g.length;
  let lo = 0, hi = 255, acc = 0;
  for (let v = 0; v < 256; v++) if ((acc += hist[v]!) >= total * 0.02) { lo = v; break; }
  acc = 0;
  for (let v = 255; v >= 0; v--) if ((acc += hist[v]!) >= total * 0.02) { hi = v; break; }
  const k = hi > lo ? 255 / (hi - lo) : 1;
  for (let j = 0; j < g.length; j++) g[j] = (g[j]! - lo) * k;
  const t = umbral ? otsu(g) : -1;
  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    const v = t < 0 ? g[j]! : g[j]! > t ? 255 : 0;
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  x.putImageData(img, 0, 0);
  return c;
}

function otsu(g: Uint8ClampedArray): number {
  const h = new Float64Array(256);
  for (const v of g) h[v]!++;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * h[i]!;
  let sumB = 0, wB = 0, mejor = 0, t = 127;
  for (let i = 0; i < 256; i++) {
    wB += h[i]!;
    const wF = g.length - wB;
    if (!wB || !wF) continue;
    sumB += i * h[i]!;
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const v = wB * wF * (mB - mF) ** 2;
    if (v > mejor) (mejor = v), (t = i);
  }
  return t;
}

/** Nitidez (varianza del laplaciano) de la parte central de un video, a baja resolución: más alto = más nítido. */
export function nitidez(v: HTMLVideoElement, tmp: HTMLCanvasElement): number {
  if (!v.videoWidth) return 0;
  tmp.width = 320;
  tmp.height = Math.round((320 * v.videoHeight) / v.videoWidth);
  const x = ctx2d(tmp);
  x.drawImage(v, 0, 0, tmp.width, tmp.height);
  const { data, width: w, height: h } = x.getImageData(0, 0, tmp.width, tmp.height);
  const gris = (i: number) => data[i * 4]! * 0.3 + data[i * 4 + 1]! * 0.59 + data[i * 4 + 2]! * 0.11;
  let n = 0, s = 0, s2 = 0;
  for (let y = Math.round(h * 0.25); y < h * 0.75; y++) {
    for (let xx = Math.round(w * 0.2); xx < w * 0.8; xx++) {
      const i = y * w + xx;
      const l = 4 * gris(i) - gris(i - 1) - gris(i + 1) - gris(i - w) - gris(i + w);
      s += l;
      s2 += l * l;
      n++;
    }
  }
  return n ? s2 / n - (s / n) ** 2 : 0;
}
