/**
 * Dibujo de la «Red neuronal Ecognia» sin DOM (ui-6a, docs/plan-rendimiento.md fase 3): lo usa el worker sobre un
 * OffscreenCanvas y, si el navegador no lo tiene, el hilo principal sobre el <canvas> de siempre. Mismo aspecto que
 * antes: nodos que derivan, unidos a sus 3 vecinos con hilos en el degradado de la paleta, halos y pulsos.
 * Equipos lentos: si dibujar un cuadro cuesta más de 8 ms en promedio, se quitan nodos (hasta la mitad) y se baja a
 * 20 cuadros por segundo; el aspecto es el mismo.
 */
export type Rgb = [number, number, number];
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
interface Nodo { x: number; y: number; vx: number; vy: number; r: number; e: number; visto: boolean }
interface Pulso { de: number; a: number; t: number; vuelta: number }

const VEL_OLA = 1.05; // px por milisegundo
const rgba = ([r, g, b]: Rgb, a: number) => `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

export interface Red {
  medir: (w: number, h: number, dpr: number) => void;
  color: (a: Rgb, b: Rgb, base: number) => void;
  pulso: (x: number, y: number) => void;
  /** Un cuadro si ya toca (33 ms, o 50 en equipos lentos); devuelve false si no dibujó. */
  cuadro: (t: number) => boolean;
}

export function crearRed(ctx: Ctx, chico: boolean): Red {
  const R = chico ? 120 : 160, MIN = chico ? 17 : 35;
  let w = 0, h = 0, ult = 0, cuadro = 0, base = 1, intervalo = 33, costo = 0;
  let cA: Rgb = [13, 148, 136], cB: Rgb = [79, 70, 229];
  let ola: { x: number; y: number; t: number } | null = null;
  const ns: Nodo[] = Array.from({ length: chico ? 34 : 70 }, () => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - 0.5) * 0.00016, vy: (Math.random() - 0.5) * 0.00016, r: 1.3 + Math.random() * 1.5, e: 0, visto: true }));
  let hilos: [number, number][] = [];
  const pulsos: Pulso[] = [];

  /** Cada nodo se une con sus 3 vecinos más cercanos dentro del radio (se recalcula cada 40 cuadros, no en cada uno). */
  const vecinos = () => {
    const par = new Set<string>();
    hilos = [];
    ns.forEach((a, i) => ns.map((b, j) => [j, Math.hypot((a.x - b.x) * w, (a.y - b.y) * h)] as const).filter(([j, d]) => j !== i && d < R)
      .sort((p, q) => p[1] - q[1]).slice(0, 3).forEach(([j]) => { const k = i < j ? `${i}-${j}` : `${j}-${i}`; if (!par.has(k)) { par.add(k); hilos.push([Math.min(i, j), Math.max(i, j)]); } }));
  };
  const salidas = (i: number) => hilos.filter(([a, b]) => a === i || b === i).map(([a, b]) => (a === i ? b : a));
  const lanzar = (de: number, vuelta = 0) => { const s = salidas(de); if (s.length) pulsos.push({ de, a: s[Math.floor(Math.random() * s.length)]!, t: 0, vuelta }); };
  /** Equipo lento: menos nodos (y pulsos que apuntaban a los quitados fuera) y 20 cuadros por segundo. */
  const aligerar = () => {
    if (ns.length <= MIN) return;
    ns.length = Math.max(MIN, Math.round(ns.length * 0.75));
    for (let k = pulsos.length - 1; k >= 0; k--) if (pulsos[k]!.de >= ns.length || pulsos[k]!.a >= ns.length) pulsos.splice(k, 1);
    intervalo = 50;
    vecinos();
  };

  const dibujar = (t: number) => {
    ctx.clearRect(0, 0, w, h);
    for (const n of ns) { n.x += n.vx; n.y += n.vy; if (n.x < 0 || n.x > 1) n.vx *= -1; if (n.y < 0 || n.y > 1) n.vy *= -1; n.e *= 0.955; }
    if (ola) {
      const o = ola, rad = (t - o.t) * VEL_OLA;
      ns.forEach((n, i) => { if (!n.visto && Math.hypot(n.x * w - o.x, n.y * h - o.y) < rad) { n.visto = true; n.e = 1; if (pulsos.length < 26) lanzar(i, 2); } });
      if (rad > Math.hypot(w, h)) ola = null;
    } else if (pulsos.length < 4 && Math.random() < 0.05) lanzar(Math.floor(Math.random() * ns.length));
    for (const [i, j] of hilos) {
      const a = ns[i]!, b = ns[j]!, k = Math.max(a.e, b.e), g = ctx.createLinearGradient(a.x * w, a.y * h, b.x * w, b.y * h);
      const al = (0.12 + k * 0.45) * base;
      g.addColorStop(0, rgba(cA, al)); g.addColorStop(1, rgba(cB, al));
      ctx.strokeStyle = g; ctx.lineWidth = 1 + k * 0.8; ctx.beginPath(); ctx.moveTo(a.x * w, a.y * h); ctx.lineTo(b.x * w, b.y * h); ctx.stroke();
    }
    for (const n of ns) {
      const x = n.x * w, y = n.y * h, c = n.x < 0.5 ? cA : cB, halo = ctx.createRadialGradient(x, y, 0, x, y, 12);
      halo.addColorStop(0, rgba(c, (0.08 + n.e * 0.4) * base)); halo.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgba(c, (0.42 + n.e * 0.5) * base); ctx.beginPath(); ctx.arc(x, y, n.r * (1 + n.e * 0.6), 0, Math.PI * 2); ctx.fill();
    }
    for (let k = pulsos.length - 1; k >= 0; k--) {
      const p = pulsos[k]!, a = ns[p.de]!, b = ns[p.a]!;
      p.t += 0.06;
      if (p.t >= 1) { b.e = 1; pulsos.splice(k, 1); if (p.vuelta < 3 && pulsos.length < 26) lanzar(p.a, p.vuelta + 1); continue; }
      const x = (a.x + (b.x - a.x) * p.t) * w, y = (a.y + (b.y - a.y) * p.t) * h, luz = ctx.createRadialGradient(x, y, 0, x, y, 8);
      luz.addColorStop(0, rgba(cA, 0.85 * base)); luz.addColorStop(1, rgba(cA, 0));
      ctx.fillStyle = luz; ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
    }
  };

  return {
    medir(nw, nh, dpr) {
      w = nw; h = nh;
      ctx.canvas.width = Math.round(w * dpr); ctx.canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      vecinos();
    },
    color(a, b, nb) { cA = a; cB = b; base = nb; },
    pulso(x, y) { ns.forEach((n) => { n.visto = false; }); ola = { x, y, t: performance.now() }; },
    cuadro(t) {
      if (t - ult < intervalo) return false;
      ult = t; cuadro++;
      if (cuadro % 40 === 1) vecinos();
      const ini = performance.now();
      dibujar(t);
      // Promedio móvil del costo de dibujo: pasado el arranque, si se sostiene sobre 8 ms, se aligera
      costo = costo * 0.95 + (performance.now() - ini) * 0.05;
      if (cuadro > 60 && cuadro % 60 === 0 && costo > 8) aligerar();
      return true;
    },
  };
}
