import type { Color } from './color';
import { Espigas } from './espigas';
import type { Traje } from './traje';

/**
 * La esfera de Eco (eco-1b, la muestra que aprobó Carlos el 25-dic-2026): un núcleo que ondula, como en el Eco anterior,
 * dentro de una red neuronal en 3D con pulsos, que es el símbolo de Ecognia. Solo dibuja; escena.ts decide dónde va.
 * eco-12: el color, el estilo (la red, ondas o anillos), el brillo y el ritmo los pone su traje. eco-14: cuando habla, las puntas y los ecos de su voz (espigas.ts).
 */
type Ctx = CanvasRenderingContext2D;
export type ModoEsfera = 'reposo' | 'habla' | 'piensa' | 'escucha';
export interface Lugar { x: number; y: number; r: number }
/** Hilo de luz de la esfera a un resultado. `borde`: en el celular baja por el lado para no cruzar el texto. */
export interface Hilo { x: number; y: number; borde: boolean }

const mezclar = (p: Color, q: Color, k: number): Color => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
const BLANCO: Color = [255, 255, 255], NODOS = 96;
/** Los tres anillos: cuánto se inclina cada uno, hacia dónde y a qué ritmo da la vuelta su luz. */
const ANILLOS = [[1.15, 0.4, 0.9], [1.3, -0.9, -0.65], [0.95, 1.7, 0.5]] as const;

function armarRed() {
  const pts = Array.from({ length: NODOS }, (_, i) => {
    const y = 1 - (i / (NODOS - 1)) * 2, r = Math.sqrt(1 - y * y), f = i * 2.39996323;
    return { x: Math.cos(f) * r, y, z: Math.sin(f) * r, brillo: 0 };
  });
  const uniones: [number, number][] = [];
  pts.forEach((a, i) => pts.map((b, j) => [j, (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2] as const)
    .filter(([j]) => j > i).sort((p, q) => p[1] - q[1]).slice(0, 3).forEach(([j, d]) => { if (d < 0.2) uniones.push([i, j]); }));
  return { pts, uniones };
}

export class Esfera {
  x = 0; y = 0; r = 0;
  /** eco-19 · Hasta dónde llega el brillo, en radios. En el icono no cabe 1,9: el lienzo lo cortaba en un disco que parecía un fondo. */
  halo = 1.9;
  /** Hacia dónde mira: de −1 a 1, según el cursor. */
  mx = 0; my = 0;
  modo: ModoEsfera = 'reposo';
  /** eco-13 · Mientras escucha, qué tan fuerte se oye a la persona (0 a 1): la esfera se mueve con su voz. */
  nivel = 0;
  /** eco-15 · Cuánto flota en su sitio, en px. */
  flota = 0;
  private meta: Lugar = { x: 0, y: 0, r: 0 };
  private v: Lugar = { x: 0, y: 0, r: 0 };
  private amp = 0; private giro = 0; private antes = 0;
  private red = armarRed();
  private espigas = new Espigas();
  private pulsos: { u: number; t: number }[] = [];
  private ondas: { r: number; a: number }[] = [];
  private hilos = new Map<string, Hilo & { k: number; p: number }>();

  /** Segundos de esfera: corren según su movimiento, así cambiar el ritmo no la hace saltar. */
  private reloj = 0;

  constructor(private ctx: Ctx, private sinMovimiento: () => boolean, private t: Traje) {}

  /** Porque el equipo lo pide o porque la clínica la eligió quieta: se dibuja solo cuando algo cambia. */
  quieto() { return this.sinMovimiento() || this.t.mov === 0; }

  vestir(t: Traje) { this.t = t; }
  private tinta(c: Color, a: number) { return `rgba(${c.map(Math.round).join(',')},${Math.max(0, Math.min(1, a * this.t.brillo)).toFixed(3)})`; }

  /** Va a un sitio con resorte; `ya` o sin movimiento, de una vez. */
  ir(meta: Lugar, ya = false) {
    this.meta = meta;
    if (ya || this.quieto()) { Object.assign(this, meta); this.v = { x: 0, y: 0, r: 0 }; }
  }
  /** Los resultados unidos a la esfera ahora; los que ya estaban siguen encendidos. */
  unir(nuevos: Map<string, Hilo>) {
    for (const k of this.hilos.keys()) if (!nuevos.has(k)) this.hilos.delete(k);
    for (const [k, h] of nuevos) this.hilos.set(k, { ...h, k: this.hilos.get(k)?.k ?? (this.quieto() ? 1 : 0), p: this.hilos.get(k)?.p ?? Math.random() });
  }
  destello() {
    if (this.quieto()) return;
    this.red.pts.forEach((p) => { p.brillo = 1; });
    this.ondas.push({ r: this.r, a: 0.5 });
  }

  cuadro(t: number) {
    const dt = Math.min(0.05, (t - this.antes) / 1000 || 0.016), quieto = this.quieto();
    this.antes = t;
    this.reloj += dt * this.t.mov;
    const seg = quieto ? 0 : this.reloj;
    if (quieto) Object.assign(this, this.meta);
    else for (const k of ['x', 'y', 'r'] as const) { const mece = k === 'r' ? 0 : this.flota * (k === 'y' ? Math.sin(seg * 1.1) : Math.sin(seg * 0.7) * 0.6); this.v[k] += ((this.meta[k] + mece - this[k]) * 46 - this.v[k] * 11.5) * dt; this[k] += this.v[k] * dt; }
    if (this.r < 1) return;
    const habla = !quieto && this.modo === 'habla';
    this.espigas.oir(habla, seg);
    const meta = quieto || this.modo === 'reposo' ? 0 : this.modo === 'piensa' ? 0.3 : this.modo === 'escucha' ? 0.1 + 0.9 * this.nivel : 0.15 + 0.75 * this.espigas.nivel;
    this.amp += (meta - this.amp) * 0.15;
    if (!quieto) this.giro += dt * this.t.mov * (this.modo === 'piensa' ? 2.4 : 0.28 + this.amp * 0.5);
    this.pintarHilos(dt, quieto);
    this.pintarOndas(dt);
    if (!quieto) this.pintarVoz(t, dt);
    this.pintarNucleo(seg);
    if (this.t.estilo === 'red') this.pintarRed(seg, dt, quieto);
    else if (this.t.estilo === 'ondas') this.pintarContornos(seg);
    else this.pintarAnillos(seg);
  }

  private luz(x: number, y: number, r: number, c: Color, a: number) {
    const g = this.ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, this.tinta(c, a)); g.addColorStop(1, this.tinta(c, 0));
    this.disco(x, y, r, g);
  }
  private disco(x: number, y: number, r: number, f: string | CanvasGradient) {
    this.ctx.fillStyle = f; this.ctx.beginPath(); this.ctx.arc(x, y, r, 0, 7); this.ctx.fill();
  }

  private pintarHilos(dt: number, quieto: boolean) {
    const { ctx, x: cx, y: cy } = this;
    for (const h of this.hilos.values()) {
      h.k += (1 - h.k) * 0.09; h.p = (h.p + dt * 0.45) % 1;
      const mx = h.borde ? h.x : (cx + h.x) / 2, my = h.borde ? cy : cy + (h.y - cy) * 0.12;
      const en = (u: number) => [(1 - u) ** 2 * cx + 2 * (1 - u) * u * mx + u * u * h.x, (1 - u) ** 2 * cy + 2 * (1 - u) * u * my + u * u * h.y] as const;
      const l = ctx.createLinearGradient(cx, cy, h.x, h.y);
      l.addColorStop(0, this.tinta(this.t.luz, 0.1)); l.addColorStop(1, this.tinta(this.t.luz2, 0.6));
      ctx.strokeStyle = l; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let i = 0; i <= 24; i++) ctx.lineTo(...en((i / 24) * h.k));
      ctx.stroke();
      if (!quieto) this.luz(...en(h.p * h.k), 9, this.t.luz, 0.9);
      if (h.k > 0.9) this.disco(h.x, h.y, 2.5, this.tinta(this.t.luz, 0.9));
    }
  }

  private pintarVoz(t: number, dt: number) {
    const { x, y, r: R } = this;
    this.espigas.pintar(this.ctx, x, y, R, t, dt * this.t.mov, (a) => {
      const g = this.ctx.createLinearGradient(x - R, y - R, x + R, y + R);
      g.addColorStop(0, this.tinta(this.t.luz, a)); g.addColorStop(1, this.tinta(this.t.luz2, a));
      return g;
    });
  }

  /** El destello de cuando llega un resultado. */
  private pintarOndas(dt: number) {
    this.ondas = this.ondas.filter((o) => o.a >= 0.01);
    for (const o of this.ondas) {
      o.r += 130 * dt * (1 + o.r / 400); o.a *= 0.972;
      this.ctx.strokeStyle = this.tinta(this.t.luz, o.a); this.ctx.lineWidth = 1.5;
      this.ctx.beginPath(); this.ctx.arc(this.x, this.y, o.r, 0, 7); this.ctx.stroke();
    }
  }

  private pintarNucleo(seg: number) {
    const { ctx, x: cx, y: cy, r: R, amp: a } = this, resp = 1 + Math.sin(seg * 1.5) * 0.025, N = { red: 0.74, ondas: 0.8, anillos: 0.56 }[this.t.estilo];
    const H = R * this.halo, halo = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, H);
    halo.addColorStop(0, this.tinta(this.t.luz, 0.26 + a * 0.22)); halo.addColorStop(0.5, this.tinta(this.t.luz2, 0.11 + a * 0.1)); halo.addColorStop(1, this.tinta(this.t.luz2, 0));
    this.disco(cx, cy, H, halo);
    for (let l = 0; l < (R < 30 ? 2 : 4); l++) {
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const q = (i / 80) * Math.PI * 2;
        const o = Math.sin(q * 3 + seg * (1.2 + l * 0.3) + l) * 0.045 + Math.sin(q * 5 - seg * (1.7 + l * 0.2)) * 0.03 * (1 + a * 3) + Math.sin(q * 8 + seg * 6 + l * 2) * 0.035 * a;
        const rr = R * N * (resp + o - l * 0.07);
        ctx.lineTo(cx + Math.cos(q) * rr, cy + Math.sin(q) * rr);
      }
      ctx.closePath();
      const g = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R), al = 0.27 + l * 0.05 + a * 0.1;
      g.addColorStop(0, this.tinta(this.t.hondo, al)); g.addColorStop(1, this.tinta(this.t.hondo2, al));
      ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = this.tinta(this.t.luz, 0.16 + a * 0.3); ctx.lineWidth = 1; ctx.stroke();
    }
    const c = ctx.createRadialGradient(cx - R * 0.16 + this.mx * R * 0.2, cy - R * 0.2 + this.my * R * 0.2, R < 30 ? 0 : 1, cx, cy, R * 0.62);
    c.addColorStop(0, this.tinta(BLANCO, (R < 30 ? 0.7 : 0.85) + a * 0.15)); c.addColorStop(0.25, this.tinta(this.t.luz, 0.5)); c.addColorStop(1, this.tinta(this.t.luz2, 0));
    this.disco(cx, cy, R * 0.62, c);
  }

  /** Ondas, como en el Eco anterior: el núcleo suelta contornos que se mecen. */
  private pintarContornos(seg: number) {
    const { ctx, x: cx, y: cy, r: R, amp: a } = this, total = R < 30 ? 2 : 5;
    for (let l = 0; l < total; l++) {
      ctx.beginPath();
      for (let i = 0; i <= 96; i++) {
        const q = (i / 96) * Math.PI * 2, o = Math.sin(q * (3 + l) + seg * (0.9 + l * 0.22) + l * 1.7) * (0.022 + a * 0.05) + Math.sin(q * 2 - seg * 0.7 + l) * 0.018;
        const rr = R * (0.86 + l * 0.085 + o);
        ctx.lineTo(cx + Math.cos(q) * rr, cy + Math.sin(q) * rr);
      }
      ctx.closePath();
      ctx.strokeStyle = this.tinta(mezclar(this.t.luz, this.t.luz2, l / total), (0.62 + a * 0.3) * (1 - l / (total + 1))); ctx.lineWidth = R < 30 ? 1 : 1.6; ctx.stroke();
    }
  }

  /** Anillos: órbitas alrededor del núcleo, cada una con su luz. */
  private pintarAnillos(seg: number) {
    const { ctx, x: cx, y: cy, r: R, amp: a } = this, chica = R < 30;
    ANILLOS.forEach(([inc, gira, ritmo], n) => {
      const g = gira + seg * 0.18 * ritmo + this.mx * 0.4, radio = R * (0.98 + n * 0.09 + a * 0.05), ci = Math.cos(inc + this.my * 0.3), si = Math.sin(inc + this.my * 0.3), cg = Math.cos(g), sg = Math.sin(g);
      const en = (q: number) => { const x = Math.cos(q), y = Math.sin(q) * ci; return { x: cx + (x * cg - y * sg) * radio, y: cy + (x * sg + y * cg) * radio, z: Math.sin(q) * si }; };
      const c = mezclar(this.t.luz, this.t.luz2, n / 2), PASOS = chica ? 24 : 72;
      for (let i = 0; i < PASOS; i++) {
        const p = en((i / PASOS) * Math.PI * 2), u = en(((i + 1) / PASOS) * Math.PI * 2);
        // Lo que pasa por detrás del núcleo se ve más tenue
        ctx.strokeStyle = this.tinta(c, 0.42 + p.z * 0.34 + a * 0.2); ctx.lineWidth = chica ? 1 : 1.8 + p.z * 0.8;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(u.x, u.y); ctx.stroke();
      }
      const l = en(seg * ritmo * 1.4 + n * 2.1);
      this.luz(l.x, l.y, chica ? 3 : R * 0.09, this.t.pulso, 0.9);
      this.disco(l.x, l.y, chica ? 1 : R * 0.022, this.tinta(BLANCO, 0.95));
    });
  }

  private pintarRed(seg: number, dt: number, quieto: boolean) {
    const { ctx, r: R, amp: a, pulsos } = this, { pts, uniones } = this.red, chica = R < 30;
    const g = this.giro + this.mx * 0.6, cg = Math.cos(g), sg = Math.sin(g), inc = 0.35 + this.my * 0.4, ci = Math.cos(inc), si = Math.sin(inc);
    const P = pts.map((p, i) => {
      const x1 = p.x * cg + p.z * sg, z1 = p.z * cg - p.x * sg, y1 = p.y * ci - z1 * si, z = p.y * si + z1 * ci;
      const k = R * (1 + Math.sin(seg * 1.5) * 0.025 + Math.sin(seg * 5 + i) * 0.05 * a) * (1 + z * 0.16);
      p.brillo *= 0.95;
      return { x: this.x + x1 * k, y: this.y + y1 * k, z, c: mezclar(this.t.luz, this.t.luz2, (x1 + 1) / 2) };
    });
    for (const [i, j] of uniones) {
      const p = P[i]!, q = P[j]!, z = (p.z + q.z) / 2, e = Math.max(pts[i]!.brillo, pts[j]!.brillo);
      if (chica && z < 0) continue;
      ctx.strokeStyle = this.tinta(p.c, 0.1 + (z + 1) * 0.17 + e * 0.5); ctx.lineWidth = chica ? 0.7 : 1 + e;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
    // eco-17: en un icono, solo los nodos de delante, para que se lea la misma red
    if (chica) P.forEach((p, i) => { if (p.z > 0) this.disco(p.x, p.y, Math.max(0.7, R * 0.045) * (0.7 + p.z * 0.5) + pts[i]!.brillo * 0.6, this.tinta(p.c, 0.5 + p.z * 0.5)); });
    else P.forEach((p, i) => this.disco(p.x, p.y, Math.max(0.6, R * 0.012 * (1.3 + p.z * 0.6)) + pts[i]!.brillo * 2, this.tinta(p.c, 0.25 + (p.z + 1) * 0.35 + pts[i]!.brillo)));
    const piensa = this.modo === 'piensa', tope = piensa ? 26 : this.modo === 'habla' ? 14 : 6;
    if (!quieto && pulsos.length < tope && Math.random() < (piensa ? 0.7 : 0.2) * Math.min(1, this.t.mov)) pulsos.push({ u: Math.floor(Math.random() * uniones.length), t: 0 });
    this.pulsos = pulsos.filter((u) => {
      const [i, j] = uniones[u.u]!, p = P[i]!, q = P[j]!;
      u.t += dt * 2.6 * this.t.mov;
      if (u.t >= 1) { pts[j]!.brillo = 1; return false; }
      if (!chica || p.z > 0) this.luz(p.x + (q.x - p.x) * u.t, p.y + (q.y - p.y) * u.t, chica ? 2.6 : 6, this.t.pulso, 0.95);
      return true;
    });
  }
}
