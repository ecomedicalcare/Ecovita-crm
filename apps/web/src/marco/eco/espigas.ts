import { BANDAS, medirVoz } from './voz/medidor';

/**
 * eco-14 (Carlos, 27-dic-2026) · Lo que sale de la esfera cuando Eco habla, como en la muestra que eligió: una corona de puntas
 * que sube y baja con su voz, y en cada sílaba una onda espigada que se aleja y se apaga, como un eco.
 */
const PUNTAS = BANDAS * 2, ALTO_CORONA = 0.42, ALTO_ECO = 0.34;
/** Entre un eco y otro: lo menos, y lo más mientras siga hablando. */
const MIN_MS = 180, MAX_MS = 400;
type Punto = readonly [number, number];

export class Espigas {
  nivel = 0;
  private b = new Float32Array(BANDAS); private ahora = new Float32Array(BANDAS);
  private ecos: { k: number; a: number; p: number[] }[] = [];
  private previo = 0; private ultimo = 0;
  /** Las bandas van a los dos lados: los graves abajo y los agudos arriba. */
  private banda = (i: number) => this.b[i < BANDAS ? i : PUNTAS - 1 - i]!;

  /** Sigue la voz, y al callar baja suave. */
  oir(habla: boolean, seg: number) {
    const n = habla ? medirVoz(seg, this.ahora) : 0;
    if (!habla) this.ahora.fill(0);
    this.nivel += (n - this.nivel) * 0.45;
    this.ahora.forEach((v, i) => { const x = this.b[i]!; this.b[i] = x + (v - x) * (v > x ? 0.6 : 0.18); });
  }

  /** En la que acompaña un recorrido solo cabe la corona, con menos puntas. `tinta` lleva el color y el brillo de su traje. */
  pintar(ctx: CanvasRenderingContext2D, x: number, y: number, R: number, t: number, dt: number, tinta: (a: number) => string | CanvasGradient, enBoton = false) {
    // En su botón van menos y más altas (todas juntas parecían un aro), y con sus ecos aunque sea la de la cabecera
    const chica = R < 20, media = enBoton || (!chica && R < 34), alto = media ? ALTO_CORONA * 1.7 : ALTO_CORONA, en = (i: number, r: number): Punto => { const a = Math.PI / 2 + (i / PUNTAS) * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; };
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round';
    if (!chica || enBoton) this.pintarEcos(ctx, R, t, dt, en, tinta);
    if (this.nivel > 0.01) {
      const v0 = Math.min(1, this.nivel * 6);
      ctx.lineWidth = chica ? 1 : Math.max(1.5, R * 0.018); ctx.strokeStyle = tinta(1);
      for (let i = 0; i < PUNTAS; i += chica ? 3 : media ? 2 : 1) {
        const v = this.banda(i);
        ctx.globalAlpha = (0.18 + Math.min(0.8, v)) * v0;
        ctx.beginPath(); ctx.moveTo(...en(i, R * 1.1)); ctx.lineTo(...en(i, R * (1.115 + v * alto))); ctx.stroke();
      }
    }
    ctx.restore();
  }

  private pintarEcos(ctx: CanvasRenderingContext2D, R: number, t: number, dt: number, en: (i: number, r: number) => Punto, tinta: (a: number) => string | CanvasGradient) {
    const { nivel } = this, va = t - this.ultimo;
    if (nivel > 0.22 && ((nivel - this.previo > 0.05 && va > MIN_MS) || va > MAX_MS)) {
      this.ecos.push({ k: 1.04, a: 0.45 + 0.5 * nivel, p: Array.from({ length: PUNTAS }, (_, i) => this.banda(i) * (0.75 + Math.random() * 0.5)) });
      this.ultimo = t;
    }
    this.previo += (nivel - this.previo) * 0.35;
    // Se apagan antes de llegar a los resultados y a la frase: primero se lee
    const llega = Math.max(0.6, Math.min(1.3, 100 / R));
    this.ecos = this.ecos.filter((o) => o.a > 0.012 && o.k < 1 + llega);
    ctx.lineWidth = 1.4;
    if (this.ecos.length) ctx.strokeStyle = tinta(1);
    for (const o of this.ecos) {
      o.k += dt * 0.95; o.a *= Math.exp(-dt * 1.9);
      ctx.globalAlpha = Math.min(1, o.a) * Math.max(0, 1 - (o.k - 1) / llega);
      ctx.beginPath();
      o.p.forEach((v, i) => { ctx.lineTo(...en(i - 0.5, R * o.k)); ctx.lineTo(...en(i, R * (o.k + v * ALTO_ECO))); });
      ctx.closePath(); ctx.stroke();
    }
  }
}
