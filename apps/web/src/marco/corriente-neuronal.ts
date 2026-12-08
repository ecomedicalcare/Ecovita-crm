/**
 * «Red neuronal Ecognia» (docs/plan-identidad-ecognia.md §5, propuesta A; Carlos, 8-dic-2026): constelación de nodos
 * que derivan despacio, unidos a sus 3 vecinos más cercanos con hilos en el degradado de la paleta; cada nodo lleva un
 * halo suave y, de vez en cuando, un pulso recorre varios hilos seguidos, como un pensamiento. Al entrar al sistema
 * (marco/entrada.ts) llega el evento «eco:pulso» con el punto de la «i» de Ecognia: desde ahí sale una onda que enciende
 * los nodos a su paso y dispara pulsos por toda la red.
 * Colores: los de la corriente si el usuario eligió uno (Personalizar); si no, los de la paleta.
 * Se pausa con la pestaña oculta, con «Movimiento» o la corriente apagados y con «reducir movimiento» del sistema.
 */
interface Nodo { x: number; y: number; vx: number; vy: number; r: number; e: number; visto: boolean }
interface Pulso { de: number; a: number; t: number; vuelta: number }

export const EVENTO_PULSO = 'eco:pulso';
const VEL_OLA = 1.05; // px por milisegundo

/** Cualquier color CSS → [r, g, b] (el navegador lo normaliza). */
function rgb(c: string): [number, number, number] {
  const cx = document.createElement('canvas').getContext('2d');
  if (!cx) return [100, 116, 139];
  cx.fillStyle = c;
  const v = cx.fillStyle;
  if (v.startsWith('#')) { const n = parseInt(v.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  const m = v.match(/[\d.]+/g) ?? ['100', '116', '139'];
  return [Number(m[0]), Number(m[1]), Number(m[2])];
}
const rgba = ([r, g, b]: [number, number, number], a: number) => `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

export function neuronal(cv: HTMLCanvasElement): () => void {
  const ctx = cv.getContext('2d'); if (!ctx) return () => undefined;
  const H = document.documentElement, chico = window.innerWidth < 700;
  const dpr = Math.min(1.5, window.devicePixelRatio || 1), N = chico ? 34 : 70, R = chico ? 120 : 160;
  let w = 0, h = 0, raf = 0, ult = 0, cuadro = 0, base = 1;
  let cA: [number, number, number] = [13, 148, 136], cB: [number, number, number] = [79, 70, 229];
  let ola: { x: number; y: number; t: number } | null = null;
  const ns: Nodo[] = Array.from({ length: N }, () => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - .5) * .00016, vy: (Math.random() - .5) * .00016, r: 1.3 + Math.random() * 1.5, e: 0, visto: true }));
  let hilos: [number, number][] = [];
  const pulsos: Pulso[] = [];
  const medir = () => { w = cv.clientWidth; h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  const quieto = () => document.hidden || H.dataset.motion === 'off' || H.dataset.current === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const color = () => {
    const oscuro = H.dataset.theme === 'dark', propio = H.hasAttribute(oscuro ? 'data-cur-d' : 'data-cur-l');
    const s = getComputedStyle(propio ? cv : H), v = (k: string) => s.getPropertyValue(k).trim();
    const [a, b] = propio ? [v('--cur-a'), v('--cur-b')] : oscuro ? [v('--eco-acc'), v('--eco-acc2')] : [v('--eco-g1'), v('--eco-g2')];
    cA = rgb(a || '#0d9488'); cB = rgb(b || '#4f46e5'); base = oscuro ? 1 : .6;
  };
  /** Cada nodo se une con sus 3 vecinos más cercanos dentro del radio (se recalcula cada 40 cuadros, no en cada uno). */
  const vecinos = () => {
    const par = new Set<string>(); hilos = [];
    ns.forEach((a, i) => ns.map((b, j) => [j, Math.hypot((a.x - b.x) * w, (a.y - b.y) * h)] as const).filter(([j, d]) => j !== i && d < R)
      .sort((p, q) => p[1] - q[1]).slice(0, 3).forEach(([j]) => { const k = i < j ? `${i}-${j}` : `${j}-${i}`; if (!par.has(k)) { par.add(k); hilos.push([Math.min(i, j), Math.max(i, j)]); } }));
  };
  const salidas = (i: number) => hilos.filter(([a, b]) => a === i || b === i).map(([a, b]) => (a === i ? b : a));
  const lanzar = (de: number, vuelta = 0) => { const s = salidas(de); if (s.length) pulsos.push({ de, a: s[Math.floor(Math.random() * s.length)]!, t: 0, vuelta }); };
  const alPulso = (e: Event) => {
    const d = (e as CustomEvent<{ x: number; y: number }>).detail;
    if (!d || quieto()) return;
    ns.forEach((n) => { n.visto = false; });
    ola = { x: d.x, y: d.y, t: performance.now() };
  };

  const paso = (t: number) => {
    raf = requestAnimationFrame(paso);
    if (quieto() || t - ult < 33) return;
    ult = t; cuadro++;
    if (cuadro % 90 === 1) color();
    if (cuadro % 40 === 1) vecinos();
    ctx.clearRect(0, 0, w, h);
    for (const n of ns) { n.x += n.vx; n.y += n.vy; if (n.x < 0 || n.x > 1) n.vx *= -1; if (n.y < 0 || n.y > 1) n.vy *= -1; n.e *= .955; }
    if (ola) {
      const rad = (t - ola.t) * VEL_OLA;
      ns.forEach((n, i) => { if (!n.visto && Math.hypot(n.x * w - ola!.x, n.y * h - ola!.y) < rad) { n.visto = true; n.e = 1; if (pulsos.length < 26) lanzar(i, 2); } });
      if (rad > Math.hypot(w, h)) ola = null;
    } else if (pulsos.length < 4 && Math.random() < .05) lanzar(Math.floor(Math.random() * N));
    ctx.lineWidth = 1;
    for (const [i, j] of hilos) {
      const a = ns[i]!, b = ns[j]!, k = Math.max(a.e, b.e), g = ctx.createLinearGradient(a.x * w, a.y * h, b.x * w, b.y * h);
      const al = (.12 + k * .45) * base; g.addColorStop(0, rgba(cA, al)); g.addColorStop(1, rgba(cB, al));
      ctx.strokeStyle = g; ctx.lineWidth = 1 + k * .8; ctx.beginPath(); ctx.moveTo(a.x * w, a.y * h); ctx.lineTo(b.x * w, b.y * h); ctx.stroke();
    }
    for (const n of ns) {
      const x = n.x * w, y = n.y * h, c = n.x < .5 ? cA : cB;
      const halo = ctx.createRadialGradient(x, y, 0, x, y, 12);
      halo.addColorStop(0, rgba(c, (.08 + n.e * .4) * base)); halo.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgba(c, (.42 + n.e * .5) * base); ctx.beginPath(); ctx.arc(x, y, n.r * (1 + n.e * .6), 0, Math.PI * 2); ctx.fill();
    }
    for (let k = pulsos.length - 1; k >= 0; k--) {
      const p = pulsos[k]!, a = ns[p.de]!, b = ns[p.a]!;
      p.t += .06;
      if (p.t >= 1) { b.e = 1; pulsos.splice(k, 1); if (p.vuelta < 3 && pulsos.length < 26) lanzar(p.a, p.vuelta + 1); continue; }
      const x = (a.x + (b.x - a.x) * p.t) * w, y = (a.y + (b.y - a.y) * p.t) * h, luz = ctx.createRadialGradient(x, y, 0, x, y, 8);
      luz.addColorStop(0, rgba(cA, .85 * base)); luz.addColorStop(1, rgba(cA, 0));
      ctx.fillStyle = luz; ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
    }
  };
  medir(); color(); vecinos();
  window.addEventListener('resize', medir); window.addEventListener(EVENTO_PULSO, alPulso); window.addEventListener('crm:preferencias', color);
  raf = requestAnimationFrame(paso);
  return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', medir); window.removeEventListener(EVENTO_PULSO, alPulso); window.removeEventListener('crm:preferencias', color); };
}
