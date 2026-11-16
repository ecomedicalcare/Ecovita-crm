/* Época — el motor (basado en Época de Moxen; ver plano.ts): resortes, cámara, rueda, pellizco, deslizar, teclado, la
   etiqueta animada y el selector que sigue al zoom. El arrastre de tareas está en arrastre.ts. */
import type { Tarea } from '@ecovita/shared';
import { MESES, DIAS_L, RESORTES, avanza, bajo, cap, calendario, camara, celdaDe, clamp, creaDias, h12, plural, reposo, resorte, rgb, aRgb, MESES_C, type Cal, type Dia, type Resorte, type Vista } from './plano';
import { dibuja, type Colores, type Lienzo } from './pintar';
import { conectarArrastre, type Manos } from './arrastre';

export interface Partes { raiz: HTMLElement; lienzo: HTMLElement; cv: HTMLCanvasElement; eti: HTMLElement; etiA: HTMLElement; etiB: HTMLElement; vivo: HTMLElement; botones: HTMLElement[] }
export interface Opciones extends Manos { anio: number; tareas: Tarea[]; nivel: number; alNivel?: (l: number) => void; alAnio: (anio: number, mes: number, dia: number) => void }
const NCAT = 6;

export function crearEpoca(P: Partes, o: Opciones) {
  const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ctx = P.cv.getContext('2d')!;
  let cal: Cal = calendario(o.anio), dias: Dia[][] = creaDias(cal, o.tareas);
  const ahoraRd = () => { const d = new Date(Date.now() - 4 * 3600_000); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCHours() + d.getUTCMinutes() / 60 }; };
  const hoyDe = () => { const a = ahoraRd(); return a.y === cal.anio ? { m: a.m, d: a.d } : null; };
  const avisa = (s: string) => { P.vivo.textContent = ''; P.vivo.textContent = s; };

  // los colores salen de las variables CSS (claro / oscuro / paleta de Personalizar)
  const C = { cat: [] } as unknown as Colores;
  let sans = 'system-ui, sans-serif', num = 'ui-monospace, monospace';
  // cada variable se resuelve a rgb() con una sonda (así sirven var(--ck-…) y color-mix() del kit en el canvas)
  const sonda = document.createElement('i');
  sonda.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  P.raiz.appendChild(sonda);
  function leeColores() {
    const v = (n: string) => { sonda.style.color = `var(${n})`; return aRgb(getComputedStyle(sonda).color); };
    ['ventana', 'celda', 'celda-fin', 'celda-hover', 'celda-fuera', 'tinta', 'suave', 'tenue', 'acento', 'acento-t', 'linea'].forEach((k) => { C[k] = v(`--ep-${k}`); });
    C.cat = Array.from({ length: NCAT }, (_, i) => ({ f: rgb(v(`--ep-c${i}`)), t: v(`--ep-c${i}-t`), p: rgb(v(`--ep-c${i}-p`)), ps: v(`--ep-c${i}-p`) }));
    sans = getComputedStyle(document.body).fontFamily || sans;
  }
  leeColores();

  const V: Vista = { Vw: 0, Vh: 0, cols: 4, PW: 0, PH: 0 };
  let dpr = 1, sucioTam = true;
  function mide() {
    V.Vw = P.lienzo.clientWidth; V.Vh = P.lienzo.clientHeight; dpr = Math.min(2, window.devicePixelRatio || 1);
    P.cv.width = Math.round(V.Vw * dpr); P.cv.height = Math.round(V.Vh * dpr);
    V.cols = V.Vw < 700 ? 2 : 4;
    V.PW = V.cols * 49 + (V.cols - 1) * 6; V.PH = (12 / V.cols) * (4.6 + 4.5 * 6) + (12 / V.cols - 1) * 5;
    sucioTam = false;
  }

  /* ── la cámara ── */
  const a0 = ahoraRd();
  let foco = a0.y === cal.anio ? { m: a0.m, d: a0.d } : { m: 0, d: 1 };
  const zS = resorte(clamp(o.nivel, 0, 3), RESORTES.zoom), offX = resorte(0, RESORTES.foco), offY = resorte(0, RESORTES.foco);
  const catS: Resorte[] = Array.from({ length: NCAT }, () => resorte(1, RESORTES.filtro));
  const mesS: Resorte[] = Array.from({ length: 12 }, (_, m) => resorte(m === foco.m ? 1 : 0, RESORTES.filtro));
  const cam = () => camara(V, cal, zS.x, foco, offX.x, offY.x);
  function ponFoco(nf: { m: number; d: number }) {
    if (nf.m === foco.m && nf.d === foco.d) return;
    const c0 = cam(); foco = { m: nf.m, d: nf.d }; const c1 = cam();
    mesS.forEach((r, m) => { r.meta = m === foco.m ? 1 : 0; });
    if (quieto()) return;
    offX.x += c0.cx - c1.cx; offY.x += c0.cy - c1.cy; offX.meta = 0; offY.meta = 0;
  }

  /* ── el dibujo ── */
  const L: Lienzo = { ctx, V, cal, dias, C, z: 0, cam: cam(), foco, hover: null, teclado: false, catS, mesS, hoy: null, ahora: 0, hits: [], fant: null, arrastrado: null, sel: null, sans, num };
  function pinta() {
    if (sucioTam) mide();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    Object.assign(L, { cal, dias, z: zS.x, cam: cam(), foco, hoy: hoyDe(), ahora: ahoraRd().h, sans, num });
    dibuja(L);
  }

  /* ── la etiqueta y el selector ── */
  const cuenta = (m: number, d: number) => dias[m]?.[d - 1]?.ev.length ?? 0;
  function textoEtiqueta(nivel: number): [string, string] {
    const f = foco;
    if (nivel === 0) return [String(cal.anio), `Año completo · ${plural(dias.reduce((a, me) => a + me.reduce((b, d) => b + d.ev.length, 0), 0), 'tarea', 'tareas').toLowerCase()}`];
    if (nivel === 1) return [cap(MESES[f.m]!), `${cal.anio} · ${plural(dias[f.m]!.reduce((a, d) => a + d.ev.length, 0), 'tarea', 'tareas').toLowerCase()}`];
    if (nivel === 2) {
      const { row } = celdaDe(cal, f), sem = Array.from({ length: 7 }, (_, k) => new Date(cal.anio, f.m, row * 7 + k - cal.prim[f.m]! + 1));
      const a = sem[0]!, z = sem[6]!, t = sem.reduce((s, dt) => s + (dt.getFullYear() === cal.anio ? cuenta(dt.getMonth(), dt.getDate()) : 0), 0);
      const rango = a.getMonth() === z.getMonth() ? `${a.getDate()} – ${z.getDate()} ${MESES_C[z.getMonth()]}` : `${a.getDate()} ${MESES_C[a.getMonth()]} – ${z.getDate()} ${MESES_C[z.getMonth()]}`;
      return [rango, `Semana de ${MESES[f.m]} · ${plural(t, 'tarea', 'tareas').toLowerCase()}`];
    }
    const dia = dias[f.m]![f.d - 1]!;
    return [`${cap(DIAS_L[dia.wd]!)} ${f.d}`, `${cap(MESES[f.m]!)} ${cal.anio} · ${plural(dia.ev.length, 'tarea', 'tareas').toLowerCase()}`];
  }
  let etiClave = '', etiId = 0, avisoId = 0, nivelPrev = -1;
  function actualizaEtiqueta(nivel: number) {
    const [a, b] = textoEtiqueta(nivel), clave = `${a}|${b}`;
    if (clave === etiClave) return;
    const primera = !etiClave; etiClave = clave;
    const pon = () => { P.etiA.textContent = a; P.etiB.textContent = b; };
    if (primera || quieto()) return pon();
    window.clearTimeout(etiId);
    P.eti.animate([{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-7px)' }], { duration: 120, easing: 'ease-in', fill: 'forwards' });
    etiId = window.setTimeout(() => { pon(); P.eti.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'forwards' }); }, 120);
  }
  function sincroniza() {
    const l = clamp(Math.round(zS.x), 0, 3);
    P.raiz.style.setProperty('--ep-z', clamp(zS.x, 0, 3).toFixed(3));
    if (l !== nivelPrev) { nivelPrev = l; P.botones.forEach((b, i) => { b.setAttribute('aria-checked', String(i === l)); b.tabIndex = i === l ? 0 : -1; }); o.alNivel?.(l); }
    actualizaEtiqueta(l);
    window.clearTimeout(avisoId);
    avisoId = window.setTimeout(() => { const n = clamp(Math.round(zS.meta), 0, 3), [a, b] = textoEtiqueta(n); avisa(`${['Año', 'Mes', 'Semana', 'Día'][n]}: ${a}. ${b}.`); }, 700);
  }

  /* ── el bucle: física y dibujo solo mientras algo se mueve ── */
  let raf = 0, tPrev = 0;
  function paso(ts: number) {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0, (ts - tPrev) / 1000)); tPrev = ts;
    const todos = [zS, offX, offY, ...catS, ...mesS];
    if (quieto()) { zS.x = Math.round(zS.meta); zS.v = 0; offX.x = offY.x = 0; [...catS, ...mesS].forEach((s) => { s.x = s.meta; s.v = 0; }); }
    else { const pasos = Math.max(1, Math.ceil(dt * 240)), h = dt / pasos; for (let i = 0; i < pasos; i++) todos.forEach((s) => avanza(s, h)); }
    pinta(); sincroniza();
    if (todos.some((s) => !reposo(s))) raf = requestAnimationFrame(paso);
  }
  const arranca = () => { if (!raf) { tPrev = performance.now(); raf = requestAnimationFrame(paso); } };

  /* ── ir a un nivel, mover el foco (pasar de año recarga las tareas) ── */
  const nivelActual = () => clamp(Math.round(zS.meta), 0, 3);
  const irNivel = (n: number) => { zS.meta = clamp(n, 0, 3); arranca(); };
  const acerca = (k: number) => irNivel(nivelActual() + k);
  function enFecha(dt: Date) {
    if (dt.getFullYear() !== cal.anio) { o.alAnio(dt.getFullYear(), dt.getMonth(), dt.getDate()); return; }
    ponFoco({ m: dt.getMonth(), d: dt.getDate() }); arranca();
  }
  const moverDia = (dd: number) => enFecha(new Date(cal.anio, foco.m, foco.d + dd));
  const mes = (k: number) => { const m = foco.m + k; enFecha(new Date(cal.anio, m, Math.min(foco.d, new Date(cal.anio, m + 1, 0).getDate()))); };
  const pasoPeriodo = (k: number) => { const l = nivelActual(); if (l === 0) enFecha(new Date(cal.anio + k, foco.m, 1)); else if (l === 1) mes(k); else if (l === 2) moverDia(7 * k); else moverDia(k); };
  const hoy = () => { const a = ahoraRd(); enFecha(new Date(a.y, a.m, a.d)); };

  /* ── ratón, dedo, rueda, teclado y arrastre de tareas ── */
  const enfoca = (px: number, py: number) => { const f = bajo(V, cal, px, py, cam()); ponFoco({ m: f.m, d: f.d }); };
  const { externo, desconectar } = conectarArrastre({ P, V, L, o, cal: () => cal, cam, arranca, enfoca, ponFoco, nivelActual, irNivel, acerca, pasoPeriodo, quieto, zS, cuenta, mover: moverDia, mes, hoy, avisa,
    textoDia: () => { const d = dias[foco.m]![foco.d - 1]!; return `${cap(DIAS_L[d.wd]!)} ${d.d} de ${MESES[foco.m]}. ${plural(d.ev.length, 'tarea', 'tareas')}${d.ev.length ? `: ${d.ev.map((e) => e.t + (e.ini != null ? ` a las ${h12(e.ini)}` : '')).join(', ')}.` : '.'}`; },
    foco: () => foco });

  const ro = new ResizeObserver(() => { sucioTam = true; arranca(); });
  ro.observe(P.lienzo);
  const mo = new MutationObserver(() => { leeColores(); arranca(); });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style', 'class'] });
  const reloj = window.setInterval(() => { if (zS.x > 1.5) arranca(); }, 60_000); // la línea de «ahora»
  pinta(); sincroniza(); arranca();

  return {
    /** Tareas nuevas (y, si cambió, el año con el día de foco). */
    datos(tareas: Tarea[], anio: number, f?: { m: number; d: number }) {
      if (anio !== cal.anio) { cal = calendario(anio); sucioTam = true; foco = f ?? { m: 0, d: 1 }; mesS.forEach((r, m) => { r.x = r.meta = m === foco.m ? 1 : 0; }); offX.x = offY.x = 0; etiClave = ''; }
      dias = creaDias(cal, tareas); arranca();
    },
    nivel: irNivel, hoy, externo, soltarSel: () => { L.sel = null; arranca(); }, anterior: () => pasoPeriodo(-1), siguiente: () => pasoPeriodo(1),
    filtro: (cat: number, on: boolean) => { catS[cat]!.meta = on ? 1 : 0; arranca(); },
    destruir() { sonda.remove(); desconectar(); ro.disconnect(); mo.disconnect(); window.clearInterval(reloj); if (raf) cancelAnimationFrame(raf); },
  };
}
