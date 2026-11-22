import { lienzo, recortar, type Rect } from './imagen';

/**
 * Ubica los documentos dentro de la foto o del escaneo (pedido de Carlos, 22-nov-2026): una hoja carta con el frente y el
 * reverso de la cédula, un pasaporte abierto sobre una mesa… Se busca lo que se distingue del fondo (el color de los
 * bordes de la imagen) en una copia pequeña, se agrupan las manchas cercanas y se devuelven sus rectángulos, del más
 * grande al más chico. Todo en el navegador.
 */
const LADO = 320;

export function ubicarDocumentos(src: HTMLCanvasElement): Rect[] {
  const k = LADO / Math.max(src.width, src.height);
  const w = Math.max(8, Math.round(src.width * k)), h = Math.max(8, Math.round(src.height * k));
  const c = lienzo(w, h), x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(src, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  // Documento = color (las tarjetas y pasaportes tienen fondos de seguridad de color) o mucho detalle (letras, bordes).
  // El papel, la mesa y las barras negras de una captura son lisos y grises: no cuentan, aunque tengan sombra.
  const gris = new Float32Array(w * h);
  for (let j = 0; j < w * h; j++) gris[j] = d[j * 4]! * 0.3 + d[j * 4 + 1]! * 0.59 + d[j * 4 + 2]! * 0.11;
  const mask = new Uint8Array(w * h);
  for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
    const j = yy * w + xx, i = j * 4;
    const sat = Math.max(d[i]!, d[i + 1]!, d[i + 2]!) - Math.min(d[i]!, d[i + 1]!, d[i + 2]!);
    const borde = Math.abs(gris[j + 1]! - gris[j - 1]!) + Math.abs(gris[j + w]! - gris[j - w]!);
    mask[j] = sat > 24 || borde > 34 ? 1 : 0;
  }
  // Apertura: se borran las rayas finas (las del escáner) y luego se dilata para unir lo de una misma tarjeta
  const ero = morfo(mask, w, h, 1, false), dil = morfo(ero, w, h, 4, true);
  // Componentes conectados → rectángulos
  const lab = new Int32Array(w * h), cajas: { x0: number; y0: number; x1: number; y1: number; n: number }[] = [];
  for (let j = 0; j < w * h; j++) {
    if (!dil[j] || lab[j]) continue;
    const id = cajas.length + 1, pila = [j], cj = { x0: w, y0: h, x1: 0, y1: 0, n: 0 };
    lab[j] = id;
    while (pila.length) {
      const q = pila.pop()!, qx = q % w, qy = (q / w) | 0;
      cj.n++; cj.x0 = Math.min(cj.x0, qx); cj.x1 = Math.max(cj.x1, qx); cj.y0 = Math.min(cj.y0, qy); cj.y1 = Math.max(cj.y1, qy);
      for (const v of [q - 1, q + 1, q - w, q + w]) {
        if (v < 0 || v >= w * h || lab[v] || !dil[v]) continue;
        if ((v === q - 1 && qx === 0) || (v === q + 1 && qx === w - 1)) continue;
        lab[v] = id; pila.push(v);
      }
    }
    cajas.push(cj);
  }
  const area = w * h;
  return cajas
    // Un documento es una mancha llena (≥ 55 %), que no toca dos bordes de la imagen (eso es la mesa, la tapa o una barra)
    .filter((b) => {
      const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1, toca = +(b.x0 <= 1) + +(b.y0 <= 1) + +(b.x1 >= w - 2) + +(b.y1 >= h - 2);
      return bw * bh > area * 0.07 && bw * bh < area * 0.95 && Math.min(bw, bh) > 12 && b.n > bw * bh * 0.55 && toca < 2;
    })
    .sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0))
    .slice(0, 4)
    .map((b) => ({ x: b.x0 / k, y: b.y0 / k, w: (b.x1 - b.x0 + 1) / k, h: (b.y1 - b.y0 + 1) / k }));
}

/** Lleva un rectángulo al aspecto del documento (creciendo, con un margen del 3 %) sin salirse de la imagen. */
export function ajustarAspecto(r: Rect, a: number, W: number, H: number): Rect {
  let w = r.w * 1.03, h = r.h * 1.03;
  if (w / h > a) h = w / a; else w = h * a;
  if (w > W) (w = W), (h = w / a);
  if (h > H) (h = H), (w = h * a);
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  return { w, h, x: Math.min(Math.max(0, cx - w / 2), W - w), y: Math.min(Math.max(0, cy - h / 2), H - h) };
}

/** Marco inicial del recorte: sobre el documento encontrado (el más grande) o null si no se encontró uno claro. */
export function sugerirMarco(src: HTMLCanvasElement, aspecto: number): Rect | null {
  const r = ubicarDocumentos(src)[0];
  return r ? ajustarAspecto(r, aspecto, src.width, src.height) : null;
}

/** Los otros documentos de la imagen (p. ej. el reverso de la cédula en la misma hoja), recortados para leerlos también. */
export function otrosDocumentos(src: HTMLCanvasElement, elegido: Rect): HTMLCanvasElement[] {
  const cx = elegido.x + elegido.w / 2, cy = elegido.y + elegido.h / 2;
  return ubicarDocumentos(src)
    .filter((r) => !(cx > r.x && cx < r.x + r.w && cy > r.y && cy < r.y + r.h))
    .slice(0, 2)
    .map((r) => recortar(src, { x: Math.max(0, r.x - r.w * 0.02), y: Math.max(0, r.y - r.h * 0.02), w: Math.min(src.width - r.x, r.w * 1.04), h: Math.min(src.height - r.y, r.h * 1.04) }));
}

/** Erosión (todos los vecinos) o dilatación (alguno) en un radio cuadrado. */
function morfo(m: Uint8Array, w: number, h: number, R: number, dilatar: boolean): Uint8Array {
  const o = new Uint8Array(w * h);
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    let v = dilatar ? 0 : 1;
    for (let a = -R; a <= R && v === (dilatar ? 0 : 1); a++) for (let b = -R; b <= R; b++) {
      const X = Math.min(w - 1, Math.max(0, xx + b)), Y = Math.min(h - 1, Math.max(0, yy + a)), q = m[Y * w + X]!;
      if (dilatar && q) { v = 1; break; }
      if (!dilatar && !q) { v = 0; break; }
    }
    o[yy * w + xx] = v;
  }
  return o;
}
