import type { CorrientePz } from '@ecovita/shared';

/**
 * Corriente de fondo (Carlos, 25-nov-2026): arma la capa .crm-bg-flow según el estilo elegido y le pasa el color.
 *  · flujo: las luces en bucle de siempre (CSS).        · aurora: manchas difusas con blur (CSS, casi sin costo).
 *  · lineas: trazos SVG finos que viajan (CSS).          · particulas: campo de flujo en <canvas> (ruido suave), que se
 *    pausa con la pestaña oculta, con «Movimiento» apagado o «reducir movimiento» del sistema, y sigue un poco al cursor.
 *  · neuronal: «Red neuronal Ecognia» (IA): nodos que derivan despacio, se unen con hilos según la cercanía y de vez en
 *    cuando un pulso de luz viaja por un hilo, como una sinapsis; mismas pausas que las partículas.
 * Colores: --cur-c1/--cur-c2 por modo (data-cur-l / data-cur-d = hay color propio); sin ellos, neutro en claro y la
 * paleta en oscuro (42-corriente.css).
 */
let parar: (() => void) | null = null;

const LINEAS = Array.from({ length: 9 }, (_, i) => {
  const y = 6 + i * 11, a = 10 + (i % 4) * 4;
  return `<path d="M-10 ${y} C 20 ${y - a}, 45 ${y + a}, 70 ${y} S 105 ${y - a}, 120 ${y + 2}" style="--d:${14 + i * 3}s;--o:${-i * 2.3}s" />`;
}).join('');
const SVG = `<svg viewBox="0 0 110 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="curG" x1="0" x2="1"><stop offset="0" style="stop-color:var(--cur-a)"/><stop offset="1" style="stop-color:var(--cur-b)"/></linearGradient></defs><g fill="none" stroke="url(#curG)">${LINEAS}</g></svg>`;

export function aplicarColoresCorriente(c: CorrientePz | undefined) {
  const d = document.documentElement;
  d.setAttribute('data-cur-estilo', c?.estilo ?? 'flujo');
  for (const [k, par] of [['l', c?.claro], ['d', c?.oscuro]] as const) {
    if (par) { d.style.setProperty(`--cur-${k}1`, par[0]); d.style.setProperty(`--cur-${k}2`, par[1]); d.setAttribute(`data-cur-${k}`, 'on'); }
    else { d.style.removeProperty(`--cur-${k}1`); d.style.removeProperty(`--cur-${k}2`); d.removeAttribute(`data-cur-${k}`); }
  }
}

export function montarCorriente(estilo: CorrientePz['estilo'] = 'flujo') {
  const f = document.querySelector<HTMLElement>('.crm-bg-flow');
  if (!f || f.dataset.estilo === estilo) return;
  parar?.(); parar = null;
  f.dataset.estilo = estilo;
  f.innerHTML = estilo === 'lineas' ? SVG : estilo === 'aurora' ? '<i></i><i></i><i></i><i></i>' : estilo === 'particulas' || estilo === 'neuronal' ? '<canvas></canvas>' : '<i></i><i></i><i></i><b></b><b></b>';
  if (estilo === 'particulas') parar = particulas(f.querySelector('canvas')!);
  if (estilo === 'neuronal') parar = neuronal(f.querySelector('canvas')!);
}

/** Ruido suave barato (suma de senos): suficiente para un campo de flujo que parezca viento. */
const ruido = (x: number, y: number, t: number) => Math.sin(x * 1.7 + t) * Math.cos(y * 1.3 - t * 0.7) + Math.sin((x + y) * 0.9 + t * 0.4) * 0.5;

function particulas(cv: HTMLCanvasElement): () => void {
  const ctx = cv.getContext('2d'); if (!ctx) return () => undefined;
  const dpr = Math.min(1.5, window.devicePixelRatio || 1), N = window.innerWidth < 700 ? 220 : 520;
  let w = 0, h = 0, raf = 0, t = 0, mx = -1e4, my = -1e4;
  const ps = Array.from({ length: N }, () => ({ x: Math.random(), y: Math.random(), v: 0.4 + Math.random() * 0.8 }));
  const medir = () => { w = cv.clientWidth; h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  const quieto = () => document.hidden || document.documentElement.dataset.motion === 'off' || document.documentElement.dataset.current === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const color = () => { const s = getComputedStyle(cv); return [s.getPropertyValue('--cur-a').trim() || '#64748b', s.getPropertyValue('--cur-b').trim() || '#94a3b8']; };
  let cols = color(), cuenta = 0;
  const paso = () => {
    raf = requestAnimationFrame(paso);
    if (quieto()) return;
    if (++cuenta % 90 === 0) cols = color();
    t += 0.004;
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = 'source-over';
    for (const [i, p] of ps.entries()) {
      const x = p.x * w, y = p.y * h, ang = ruido(p.x * 3, p.y * 3, t) * Math.PI;
      let dx = Math.cos(ang) * p.v, dy = Math.sin(ang) * p.v;
      const ddx = x - mx, ddy = y - my, dist = ddx * ddx + ddy * ddy;
      if (dist < 14000) { dx += ddx / 60; dy += ddy / 60; }
      ctx.fillStyle = cols[i % 2]!; ctx.globalAlpha = 0.35; ctx.fillRect(x, y, 1.6, 1.6);
      p.x = (p.x + dx / w + 1) % 1; p.y = (p.y + dy / h + 1) % 1;
    }
    ctx.globalAlpha = 1;
  };
  const mover = (e: PointerEvent) => { mx = e.clientX; my = e.clientY; };
  medir(); window.addEventListener('resize', medir); window.addEventListener('pointermove', mover, { passive: true }); raf = requestAnimationFrame(paso);
  return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', medir); window.removeEventListener('pointermove', mover); };
}

/** Red neuronal: pocos nodos (barato), hilos por cercanía y pulsos que viajan; se redibuja ~30 veces por segundo. */
function neuronal(cv: HTMLCanvasElement): () => void {
  const ctx = cv.getContext('2d'); if (!ctx) return () => undefined;
  const dpr = Math.min(1.5, window.devicePixelRatio || 1), N = window.innerWidth < 700 ? 34 : 70, R = window.innerWidth < 700 ? 120 : 160;
  let w = 0, h = 0, raf = 0, ult = 0, cols = ['#64748b', '#94a3b8'];
  const ns = Array.from({ length: N }, () => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - .5) * .00018, vy: (Math.random() - .5) * .00018, r: 1.2 + Math.random() * 1.8 }));
  const pulsos: { a: number; b: number; t: number }[] = [];
  const medir = () => { w = cv.clientWidth; h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  const quieto = () => document.hidden || document.documentElement.dataset.motion === 'off' || document.documentElement.dataset.current === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const color = () => { const s = getComputedStyle(cv); cols = [s.getPropertyValue('--cur-a').trim() || cols[0]!, s.getPropertyValue('--cur-b').trim() || cols[1]!]; };
  const paso = (t: number) => {
    raf = requestAnimationFrame(paso);
    if (quieto() || t - ult < 33) return;
    if (Math.floor(t / 3000) !== Math.floor(ult / 3000)) color();
    ult = t; ctx.clearRect(0, 0, w, h);
    for (const n of ns) { n.x += n.vx; n.y += n.vy; if (n.x < 0 || n.x > 1) n.vx *= -1; if (n.y < 0 || n.y > 1) n.vy *= -1; }
    ctx.lineWidth = 1;
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const a = ns[i]!, b = ns[j]!, dx = (a.x - b.x) * w, dy = (a.y - b.y) * h, d = Math.hypot(dx, dy);
      if (d > R) continue;
      ctx.strokeStyle = cols[(i + j) % 2]!; ctx.globalAlpha = (1 - d / R) * .22;
      ctx.beginPath(); ctx.moveTo(a.x * w, a.y * h); ctx.lineTo(b.x * w, b.y * h); ctx.stroke();
      if (pulsos.length < 6 && Math.random() < .0006) pulsos.push({ a: i, b: j, t: 0 });
    }
    for (const n of ns) { ctx.globalAlpha = .45; ctx.fillStyle = cols[0]!; ctx.beginPath(); ctx.arc(n.x * w, n.y * h, n.r, 0, Math.PI * 2); ctx.fill(); }
    for (let k = pulsos.length - 1; k >= 0; k--) {
      const p = pulsos[k]!, a = ns[p.a]!, b = ns[p.b]!; p.t += .025;
      if (p.t >= 1) { pulsos.splice(k, 1); continue; }
      const x = (a.x + (b.x - a.x) * p.t) * w, y = (a.y + (b.y - a.y) * p.t) * h;
      ctx.globalAlpha = .85 * Math.sin(p.t * Math.PI); ctx.fillStyle = cols[1]!; ctx.shadowColor = cols[1]!; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
  };
  medir(); color(); window.addEventListener('resize', medir); raf = requestAnimationFrame(paso);
  return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', medir); };
}
