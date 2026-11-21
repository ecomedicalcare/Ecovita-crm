import type { Celda, Disposicion, Receta } from './tipos';
import { CELDA0 } from './tipos';
import type { Fuente } from './dibujar';

/**
 * Calidad de la lámina (pedido de Carlos: el CRM pixelaba). Tres reglas:
 * 1. «Nativa» (por defecto): la lámina mide lo necesario para que la imagen más detallada quede a 1:1 con sus píxeles
 *    reales (nunca se agranda una imagen para cumplir un ppp), con un tope seguro para la memoria del navegador.
 *    «300 ppp» y «200 ppp» fijan el tamaño por la hoja impresa.
 * 2. Reducción por pasos (mitades) con suavizado de alta calidad: reducir 4× de un golpe produce dientes y moiré.
 * 3. Brillo, contraste e invertir se aplican una vez por tamaño y se guardan en caché.
 */
export const MAX_LADO = 12000, MAX_PX = 40e6;
type Img = CanvasImageSource & { width: number; height: number };

/** Píxeles por punto de diseño (k) que conserva la resolución real de la imagen más detallada. */
export function kNativo(d: Disposicion, imgs: Map<number, Img>, r: Receta, kBase: number): number {
  let k = kBase;
  for (const it of d.items) {
    const img = imgs.get(it.id); if (!img || it.f.w <= 0) continue;
    const ce = r.celdas[String(it.id)] ?? CELDA0, gira = ce.rot % 180 !== 0, ew = gira ? img.height : img.width, eh = gira ? img.width : img.height;
    const s = (it.cubrir ? Math.max(it.f.w / ew, it.f.h / eh) : Math.min(it.f.w / ew, it.f.h / eh)) * (ce.zoom || 1); // tamaño dibujado / real, con k = kBase
    if (s > 0) k = Math.max(k, kBase / s);
  }
  return k;
}

/** Tamaño final del lienzo (W × H) para la calidad elegida, dentro de los topes. */
export function tamanoFinal(r: Receta, hoja: [number, number], Wbase: number, Hbase: number, kN: number, kBase: number): { W: number; H: number } {
  let W = r.calidad === 'nativa' ? Math.round((Wbase * kN) / kBase) : Math.round(hoja[0] * r.calidad);
  W = Math.max(W, Math.round(hoja[0] * 150)); // nunca por debajo de 150 ppp de la hoja
  let H = Math.round((W * Hbase) / Wbase);
  const f = Math.min(1, MAX_LADO / Math.max(W, H), Math.sqrt(MAX_PX / (W * H)));
  W = Math.round(W * f); H = Math.round(H * f);
  return { W, H };
}

const filtro = (c: Celda) => `brightness(${c.bri}%) contrast(${c.con}%)${c.inv ? ' invert(100%)' : ''}`;
const lienzo = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };

/** Fuente de dibujo con reducción por pasos y ajustes, con caché por imagen, tamaño y ajuste. */
export function crearFuente(maxCache = 48): Fuente & { vaciar: () => void } {
  const cache = new Map<string, CanvasImageSource>();
  const f = ((id: number, img: Img, ce: Celda, w: number, h: number) => {
    const ajustada = ce.bri !== 100 || ce.con !== 100 || ce.inv;
    if (!ajustada && w >= img.width / 2) return img; // el último paso (≤ 2×) lo hace drawImage con suavizado alto
    const clave = `${id}|${w}x${h}|${ajustada ? filtro(ce) : ''}`;
    const ya = cache.get(clave); if (ya) return ya;
    let src: CanvasImageSource = img, sw = img.width, sh = img.height;
    while (sw / 2 >= w && sh / 2 >= h && sw > 2) { // mitades hasta quedar a menos de 2× del destino
      const nw = Math.round(sw / 2), nh = Math.round(sh / 2), cv = lienzo(nw, nh), x = cv.getContext('2d')!;
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, nw, nh); src = cv; sw = nw; sh = nh;
    }
    if (ajustada) {
      const cv = lienzo(sw, sh), x = cv.getContext('2d')!, fl = filtro(ce);
      x.filter = fl;
      if (x.filter === fl) x.drawImage(src, 0, 0, sw, sh);
      else { // navegadores sin ctx.filter: píxel por píxel
        x.drawImage(src, 0, 0, sw, sh);
        const d = x.getImageData(0, 0, sw, sh), p = d.data, b = ce.bri / 100, kk = ce.con / 100;
        for (let i = 0; i < p.length; i += 4) for (let j = 0; j < 3; j++) { let v = (p[i + j]! / 255) * b; v = (v - 0.5) * kk + 0.5; if (ce.inv) v = 1 - v; p[i + j] = Math.max(0, Math.min(255, v * 255)); }
        x.putImageData(d, 0, 0);
      }
      src = cv;
    }
    if (cache.size >= maxCache) cache.delete(cache.keys().next().value!);
    cache.set(clave, src);
    return src;
  }) as Fuente & { vaciar: () => void };
  f.vaciar = () => cache.clear();
  return f;
}

/** Lienzo → archivo: PNG (sin pérdida); si pasa de 55 MB, JPG al 95 % (antes el CRM bajaba la resolución). */
export async function aArchivo(cv: HTMLCanvasElement): Promise<Blob> {
  const blob = (t: string, q?: number) => new Promise<Blob>((ok, mal) => cv.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo generar la imagen del collage.'))), t, q));
  const png = await blob('image/png');
  return png.size <= 55 * 1024 * 1024 ? png : blob('image/jpeg', 0.95);
}
