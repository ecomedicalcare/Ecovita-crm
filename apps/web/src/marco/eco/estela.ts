import type { Color } from './color';
import type { Lugar } from './esfera';
import type { Traje } from './traje';

/** eco-15 y eco-16 · Lo que lleva la esfera cuando viaja: el rastro de luz que deja y su cuerpo cuando va chica. */
const ESTELA_MS = 260;
const tinta = (c: Color, alfa: number) => `rgba(${c.map(Math.round).join(',')},${Math.max(0, Math.min(1, alfa)).toFixed(3)})`;

export class Estela {
  private puntos: (Lugar & { t: number })[] = [];
  dejar(l: Lugar, t: number) { this.puntos.push({ ...l, t }); }
  pintar(ctx: CanvasRenderingContext2D, traje: Traje, t: number) {
    this.puntos = this.puntos.filter((p) => t - p.t < ESTELA_MS);
    for (const p of this.puntos) {
      const v = 1 - (t - p.t) / ESTELA_MS, r = p.r * (0.25 + v * 0.55), g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, tinta(traje.luz, v * 0.3)); g.addColorStop(1, tinta(traje.luz2, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
    }
  }
}
/** Chica va sobre la página, que puede ser blanca, y sale de su botón, que es sólido: lleva cuerpo. Al crecer se vuelve luz. */
export function pintarCuerpo(ctx: CanvasRenderingContext2D, traje: Traje, { x, y, r }: Lugar) {
  const alfa = Math.max(0, Math.min(1, (90 - r) / 40));
  if (!alfa) return;
  const g = ctx.createRadialGradient(x - r * 0.28, y - r * 0.4, r * 0.1, x, y, r * 0.95);
  g.addColorStop(0, tinta(traje.luz, alfa)); g.addColorStop(0.55, tinta(traje.hondo, alfa)); g.addColorStop(1, tinta(traje.hondo2, alfa));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 0.95, 0, 7); ctx.fill();
}
