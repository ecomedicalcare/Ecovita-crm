import type { Color } from './color';
import type { Lugar } from './esfera';
import type { Traje } from './traje';
import { DE_ORBE } from './vuelo';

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
/** La noche de Eco, en el lienzo (`--color-noche-1` y `--color-noche-2`). */
const NOCHE: Color = [15, 29, 58], NOCHE_2: Color = [11, 21, 48];
/** Chica va sobre la página, que puede ser blanca: lleva la noche detrás, como un cristal (eco-17: antes era una bola de color). Al crecer se vuelve luz. */
export function pintarCuerpo(ctx: CanvasRenderingContext2D, traje: Traje, { x, y, r }: Lugar) {
  const alfa = Math.max(0, Math.min(1, (90 - r) / 40));
  if (!alfa) return;
  const R = r / DE_ORBE, g = ctx.createRadialGradient(x - r * 0.28, y - r * 0.4, r * 0.1, x, y, R);
  g.addColorStop(0, tinta(NOCHE, alfa)); g.addColorStop(0.75, tinta(NOCHE_2, alfa)); g.addColorStop(1, tinta(traje.hondo2.map((c) => c * 0.45) as unknown as Color, alfa));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
}
