import type { Color } from './color';
import type { Lugar } from './esfera';
import type { Traje } from './traje';

/** eco-15 y eco-16 · El rastro de luz que deja la esfera cuando viaja. eco-19: ya no lleva un cuerpo oscuro cuando va chica (Carlos: «sin fondo atrás»). */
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
