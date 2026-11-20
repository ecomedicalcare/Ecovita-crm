import { DIA3, acota, diaSemana, durTxt, hm, mulberry32 } from './base';
import { PAD } from './pagina';
import type { Ctx, Pagina, Vista } from './tipos';

/* Semana · Moxen — los efectos: el globo con la hora, la sombra de dónde caerá, el hueco que se insinúa al pasar el cursor
   y el destello al soltar (un anillo que se abre y unas chispas). Solo transform y opacity. */
type Caja = { dia: number; ini: number; dur: number; color: string; lx: number; ly: number; lw: number; lh: number };

export function textoGlobo(C: Ctx, p: Pagina, c: Caja) {
  const gl = p.globo as HTMLElement & { _w?: number };
  gl.children[1]!.textContent = `${hm(c.ini)} – ${hm(c.ini + c.dur)}`; gl._w = 0;
  gl.children[2]!.textContent = `${durTxt(c.dur)} · ${DIA3[diaSemana(p.inicio + c.dia)]}`;
}
export function muestraGlobo(C: Ctx, p: Pagina, c: Caja) {
  const gl = p.globo;
  gl.style.setProperty('--barra', `var(--sm-b-${c.color})`);
  gl.classList.add('is-visible'); textoGlobo(C, p, c);
  window.clearTimeout(p._gt);
}
/** El globo sigue a la tarea sin salirse de lo que se ve (en pantallas estrechas la rejilla se desplaza). */
export function globoSigue(C: Ctx, p: Pagina, x: number, y: number, w: number, h: number) {
  const gl = p.globo as HTMLElement & { _w?: number; _t?: string; _ab?: boolean }, abajo = y < 46;
  const gw = gl._w || (gl._w = gl.offsetWidth || 150), vis = C.viewport.scrollLeft;
  const gx = acota(x + w / 2, vis + gw / 2 + 6, Math.max(vis + gw / 2 + 6, vis + C.viewport.clientWidth - gw / 2 - 6)), gy = abajo ? y + h + 12 : y - 12;
  const tr = `translate(${gx.toFixed(1)}px,${gy.toFixed(1)}px) translate(-50%,${abajo ? '0' : '-100%'})`;
  if (gl._t !== tr) { gl.style.transform = tr; gl._t = tr; }
  if (gl._ab !== abajo) { gl.classList.toggle('is-abajo', abajo); gl._ab = abajo; }
}
export function ocultaGlobo(p: Pagina, ms = 0) {
  window.clearTimeout(p._gt);
  p._gt = window.setTimeout(() => p.globo.classList.remove('is-visible'), ms);
}
export function ponFantasma(C: Ctx, p: Pagina, c: Caja) {
  const f = p.fantasma;
  f.style.setProperty('--barra', `var(--sm-b-${c.color})`);
  f.style.width = `${c.lw}px`; f.style.height = `${c.lh}px`;
  f.style.transform = `translate(${c.lx}px,${c.ly}px)`;
  f.classList.add('is-visible');
  textoGlobo(C, p, c);
}
export const quitaFantasma = (p: Pagina) => p.fantasma.classList.remove('is-visible');
export const cajaDe = (v: Vista): Caja => ({ ...v.m, lx: v.lx, ly: v.ly, lw: v.lw, lh: v.lh });

/** El hueco que se insinúa al pasar el cursor por un espacio libre: «+ 9:30 a. m.». */
export function sitio(C: Ctx, dia: number | null, ini = 0) {
  const p = C.pag;
  if (!p) return;
  const s = p.sitio as HTMLElement & { _t?: string; _w?: number };
  if (dia == null) { s.classList.remove('is-visible'); return; }
  const tr = `translate(${dia * C.G.colW + PAD}px,${C.yDe(ini) + 1}px)`;
  if (s._t !== tr) { s.style.transform = tr; s._t = tr; s.textContent = `+ ${hm(ini)}`; }
  const w = C.o.ndias === 1 ? Math.min(C.G.colW - PAD * 2, 360) : C.G.colW - PAD * 2;
  if (s._w !== w) { s.style.width = `${w}px`; s.style.height = `${Math.max(C.o.minimo, 30) * C.G.pxMin - 2}px`; s._w = w; }
  s.classList.add('is-visible');
}

/** El destello al soltar. */
export function destello(C: Ctx, v: Vista) {
  if (C.reduce || v.pag !== C.pag) return;
  const p = v.pag, azar = mulberry32(v.m.ini * 31 + v.m.dia * 7 + v.m.dur);
  const ping = document.createElement('i');
  ping.className = 'sm-ping'; ping.dataset.color = v.m.color;
  ping.style.width = `${v.w.meta}px`; ping.style.height = `${v.h.meta}px`;
  const base = `translate(${v.x.meta}px,${v.y.meta}px)`;
  p.eventos.appendChild(ping);
  const a = ping.animate([
    { transform: `${base} scale(1)`, opacity: 0.95 },
    { transform: `${base} scale(${(1 + 14 / Math.max(40, v.w.meta)).toFixed(3)},${(1 + 14 / Math.max(24, v.h.meta)).toFixed(3)})`, opacity: 0 },
  ], { duration: 640, easing: 'cubic-bezier(.2, .7, .3, 1)' });
  a.onfinish = () => ping.remove();
  C.luego(() => ping.remove(), 900);
  for (let i = 0; i < 6; i++) {
    const c = document.createElement('i'); c.className = 'sm-chispa'; c.dataset.color = v.m.color;
    const lado = azar() < 0.5 ? 0 : 1, bx = v.x.meta + (lado ? v.w.meta - 6 : 6 + azar() * Math.min(40, v.w.meta * 0.4)), by = v.y.meta + (lado ? 4 : v.h.meta - 4 - azar() * 4);
    const ang = (lado ? -50 : 130) + (azar() - 0.5) * 110, d = 22 + azar() * 26, rad = (ang * Math.PI) / 180;
    p.eventos.appendChild(c);
    const ca = c.animate([
      { transform: `translate(${bx}px,${by}px) rotate(45deg) scale(1)`, opacity: 1 },
      { transform: `translate(${bx + Math.cos(rad) * d}px,${by + Math.sin(rad) * d}px) rotate(${45 + (azar() - 0.5) * 200}deg) scale(.1)`, opacity: 0 },
    ], { duration: 520 + azar() * 220, easing: 'cubic-bezier(.2, .8, .3, 1)', delay: azar() * 60, fill: 'backwards' });
    ca.onfinish = () => c.remove();
    C.luego(() => c.remove(), 1000);
  }
}
