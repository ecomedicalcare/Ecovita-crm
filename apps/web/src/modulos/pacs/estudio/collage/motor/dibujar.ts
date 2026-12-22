import type { Celda, Disposicion, Item, Receta, Rect } from './tipos';
import { CELDA0 } from './tipos';

/**
 * Dibuja una lámina ya dispuesta en un contexto 2D. La misma función hace la vista previa y la lámina final (solo
 * cambia `k`, los píxeles por punto de diseño). Cada imagen cubre su recuadro con su giro, encuadre y ajustes (sin
 * tocar el archivo original); el reescalado de calidad lo da `fuente` (ver calidad.ts).
 */
export type Fuente = (id: number, img: CanvasImageSource & { width: number; height: number }, celda: Celda, w: number, h: number) => CanvasImageSource;
export interface Ctx2 { ctx: CanvasRenderingContext2D; W: number; H: number; k: number; r: Receta; imgs: Map<number, HTMLImageElement | ImageBitmap>; fuente: Fuente; textos: (it: Item) => string[]; rotulo?: (it: Item, n: number) => string; cabecera: [string, string, string] }

export const colorFondo = (r: Receta) => ({ blanco: '#ffffff', negro: '#000000', gris: '#e5e7eb', personalizado: r.fondoColor, transparente: null })[r.fondo];
export const colorTexto = (r: Receta) => { const c = colorFondo(r); if (!c) return '#334155'; const n = parseInt(c.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 < 0.5 ? '#e5e7eb' : '#334155'; };

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, w / 2, h / 2)); ctx.beginPath();
  if (!r) { ctx.rect(x, y, w, h); return; }
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
const recortar = (ctx: CanvasRenderingContext2D, t: string, max: number) => { if (ctx.measureText(t).width <= max) return t; while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1); return `${t}…`; };

/** La imagen dentro de su recuadro: lo cubre con su giro (90° sin espejar), zoom y encuadre; o va completa si no se cubre. */
function imagen(c: Ctx2, it: Item, f: Rect) {
  const img = c.imgs.get(it.id); if (!img) return;
  const ce = c.r.celdas[String(it.id)] ?? CELDA0, iw = img.width, ih = img.height, gira = ce.rot % 180 !== 0, ew = gira ? ih : iw, eh = gira ? iw : ih;
  const base = it.cubrir ? Math.max(f.w / ew, f.h / eh) : Math.min(f.w / ew, f.h / eh), s = base * (ce.zoom || 1), dw = ew * s, dh = eh * s;
  const cx = f.x + f.w / 2 + ((ce.ox || 0) * Math.max(0, dw - f.w)) / 2, cy = f.y + f.h / 2 + ((ce.oy || 0) * Math.max(0, dh - f.h)) / 2;
  const src = c.fuente(it.id, img, ce, Math.round(iw * s), Math.round(ih * s));
  c.ctx.save(); c.ctx.translate(cx, cy); c.ctx.rotate((ce.rot * Math.PI) / 180);
  c.ctx.drawImage(src, (-iw * s) / 2, (-ih * s) / 2, iw * s, ih * s); c.ctx.restore();
}

/** Fondo del rótulo: oscuro con letra clara, claro con letra oscura (siempre legible sobre la imagen). */
const claro = (hex: string) => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 >= 0.5; };
function numero(c: Ctx2, n: number, r: Rect, texto = String(n)) {
  const { ctx, k } = c, t = (c.r.rotTam || 100) / 100, col = c.r.rotColor || '#ffffff';
  const R = Math.min(34 * k, Math.max(19 * k, Math.min(r.w, r.h) * 0.09)) * t, x = r.x + R * 0.3 + 4 * k, y = r.y + R * 0.3 + 4 * k;
  ctx.save(); ctx.fillStyle = claro(col) ? 'rgba(15,23,42,.78)' : 'rgba(255,255,255,.88)'; ctx.font = `700 ${Math.round(R * (texto === String(n) ? 0.95 : 0.7))}px Arial, sans-serif`;
  if (texto === String(n)) { ctx.beginPath(); ctx.arc(x + R / 2, y + R / 2, R * 0.75, 0, Math.PI * 2); ctx.fill(); ctx.textAlign = 'center'; }
  else { // pl-pacs2: número, lado y fecha en una píldora que no pasa del ancho de la imagen
    const s = recortar(ctx, texto, r.w - R - 12 * k), w = ctx.measureText(s).width + R * 0.9;
    rr(ctx, x - R * 0.2, y - R * 0.2, w, R * 1.4, R * 0.7); ctx.fill(); texto = s; ctx.textAlign = 'left';
    ctx.fillStyle = col; ctx.textBaseline = 'middle'; ctx.fillText(texto, x + R * 0.25, y + R / 2 + 1); ctx.restore(); return;
  }
  ctx.fillStyle = col; ctx.textBaseline = 'middle'; ctx.fillText(texto, x + R / 2, y + R / 2 + 1); ctx.restore();
}

function polaroid(c: Ctx2, it: Item) {
  const { ctx, k } = c, b = it.marco ?? 0, pie = it.pie ?? 0, f = it.f, cx = f.x + f.w / 2, cy = f.y - b + (f.h + b + pie) / 2;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(it.ang ?? 0);
  ctx.shadowColor = 'rgba(15,23,42,.38)'; ctx.shadowBlur = 18 * k; ctx.shadowOffsetX = 3 * k; ctx.shadowOffsetY = 6 * k; ctx.fillStyle = '#ffffff';
  const fy = -(f.h + b + pie) / 2; ctx.fillRect(-f.w / 2 - b, fy, f.w + b * 2, f.h + b + pie); ctx.shadowColor = 'transparent';
  ctx.save(); ctx.beginPath(); ctx.rect(-f.w / 2, fy + b, f.w, f.h); ctx.clip(); ctx.translate(-cx, -cy);
  imagen(c, it, { x: cx - f.w / 2, y: cy + fy + b, w: f.w, h: f.h }); ctx.restore();
  if (c.r.numerar) { const t = c.textos(it)[0] ?? String(it.n + 1); ctx.fillStyle = '#475569'; ctx.font = `600 ${Math.round(pie * 0.42)}px Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(recortar(ctx, t, f.w), 0, fy + b + f.h + pie / 2); }
  ctx.restore();
}

export function dibujar(c: Ctx2, d: Disposicion, desde = 0) {
  const { ctx, W, H, k, r } = c, fondo = colorFondo(r);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.clearRect(0, 0, W, H);
  if (fondo) { ctx.fillStyle = r.estilo === 'pila' && r.fondo === 'blanco' ? '#f1f5f9' : fondo; ctx.fillRect(0, 0, W, H); }
  if (d.encabezado) {
    const e = d.encabezado, tx = colorTexto(r); ctx.fillStyle = tx; ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(e.h * 0.42)}px Arial, sans-serif`; ctx.textAlign = 'left'; ctx.fillText(recortar(ctx, c.cabecera[0], e.w * 0.6), e.x, e.y + e.h * 0.35);
    ctx.font = `500 ${Math.round(e.h * 0.32)}px Arial, sans-serif`; ctx.fillText(recortar(ctx, c.cabecera[1], e.w * 0.6), e.x, e.y + e.h * 0.78);
    ctx.textAlign = 'right'; ctx.fillText(c.cabecera[2], e.x + e.w, e.y + e.h * 0.35);
    ctx.fillStyle = tx === '#334155' ? '#cbd5e1' : '#334155'; ctx.fillRect(e.x, e.y + e.h + 2 * k, e.w, Math.max(1, 1.5 * k));
  }
  for (const it of d.items) {
    if (it.tipo === 'polaroid') { polaroid(c, it); continue; }
    const f = it.f, b = r.borde * k, rad = r.radio * k;
    if (f.w <= 0 || f.h <= 0) continue;
    if (it.tipo === 'contacto' && it.celda && r.fondo !== 'transparente') { ctx.fillStyle = colorTexto(r) === '#e5e7eb' ? '#0f172a' : '#f8fafc'; ctx.fillRect(it.celda.x, it.celda.y, it.celda.w, it.celda.h); }
    if (b > 0 || r.sombra) {
      ctx.save(); if (r.sombra) { ctx.shadowColor = 'rgba(15,23,42,.35)'; ctx.shadowBlur = 16 * k; ctx.shadowOffsetY = 5 * k; }
      ctx.fillStyle = b > 0 ? r.bordeColor : fondo ?? '#ffffff'; rr(ctx, f.x - b, f.y - b, f.w + 2 * b, f.h + 2 * b, rad ? rad + b : 0); ctx.fill(); ctx.restore();
    }
    ctx.save(); rr(ctx, f.x, f.y, f.w, f.h, rad); ctx.clip(); imagen(c, it, f); ctx.restore();
    if (it.tipo === 'contacto' && it.celda) {
      const lin = c.textos(it), pieH = d.pieH ?? 0, ce = it.celda; ctx.fillStyle = colorTexto(r); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      lin.forEach((t, j) => { ctx.font = `${j ? 500 : 600} ${Math.round((pieH / (lin.length > 1 ? 1.7 : 1)) * (j ? 0.42 : 0.5))}px Arial, sans-serif`;
        ctx.fillText(recortar(ctx, t, ce.w), ce.x + ce.w / 2, ce.y + ce.h + pieH * (lin.length > 1 ? (j ? 0.78 : 0.33) : 0.55)); });
    } else if (r.numerar || r.rotLado || r.rotFecha) { const n = it.n + 1 + desde, t = c.rotulo?.(it, n) ?? String(n); if (t) numero(c, n, f, t); }
  }
}
