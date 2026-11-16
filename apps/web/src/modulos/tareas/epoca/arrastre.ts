/* Época — la mano: rueda, pellizco, deslizar, clic, teclado (como Época de Moxen; ver plano.ts) y el arrastre de tareas
   que ya tenía la Agenda: mover (otro día / hora / sin hora), estirar la duración y dibujar una tarea nueva, con clon
   inclinado, globo con día y hora, fantasma rayado, destello al soltar, Esc para cancelar y, sostenida en un borde, la
   cita pasa al período siguiente. En táctil: mantener presionado y arrastrar. */
import type { Tarea } from '@ecovita/shared';
import { DIAS_C, H0, H1, HH, CH, CW, MESES_C, bajo, bloque, celdaDe, clamp, dosd, h12, type Cal, type Cam, type Resorte, type Vista } from './plano';
import { geom, type Hit, type Lienzo } from './pintar';
import type { Partes } from './motor';

export interface Manos {
  alAbrir: (t: Tarea, rect: DOMRect) => void;
  /** Crear: con `punto` (clic o dibujo en un hueco) sale el mini contenedor ahí mismo para escribir el nombre. */
  alCrear: (fecha: string, hora: string | null, dur?: number, punto?: { x: number; y: number }) => void;
  alMover: (t: Tarea, fecha: string, hora: string | null | undefined, dur?: number) => Promise<unknown>;
  /** Teclado sobre la tarea elegida: Espacio = hecha / reabrir, Supr = eliminar. */
  alAccion: (t: Tarea, a: 'hecha' | 'eliminar') => void;
}
interface Ctx {
  P: Partes; V: Vista; L: Lienzo; o: Manos; cal: () => Cal; cam: () => Cam; arranca: () => void; enfoca: (x: number, y: number) => void; ponFoco: (f: { m: number; d: number }) => void;
  nivelActual: () => number; irNivel: (n: number) => void; acerca: (k: number) => void; pasoPeriodo: (k: number) => void; quieto: () => boolean; zS: Resorte;
  cuenta: (m: number, d: number) => number; mover: (dd: number) => void; mes: (k: number) => void; hoy: () => void; avisa: (s: string) => void; textoDia: () => string; foco: () => { m: number; d: number };
}
type Gesto = { modo: 'mover' | 'estirar' | 'crear'; hit: Hit | null; x0: number; y0: number; offY: number; activo: boolean; timer: number; clon: HTMLElement | null; globo: HTMLElement | null; rot: number; lx: number; ly: number; borde: number; min0: number; dia: { m: number; d: number } };
const snap = (h: number) => Math.round(h * 4) / 4;
const fechaDe = (cal: Cal, m: number, d: number) => `${cal.anio}-${dosd(m + 1)}-${dosd(d)}`;
const hhmm = (h: number | null) => (h == null ? null : `${dosd(Math.floor(h))}:${dosd(Math.round((h % 1) * 60))}`);
const masDias = (f: string, n: number) => { const d = new Date(`${f}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export function conectarArrastre(X: Ctx) {
  const { P, V, L } = X, cv = P.cv;
  const pos = (ev: { clientX: number; clientY: number }) => { const r = cv.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
  const hitEn = (x: number, y: number) => { for (let i = L.hits.length - 1; i >= 0; i--) { const h = L.hits[i]!; if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h; } return null; };
  /** La celda de un día en pantalla, con la misma separación que el dibujo. */
  function celda(m: number, d: number) {
    const c = X.cam(), b = bloque(V, m), { col, row } = celdaDe(X.cal(), { m, d }), w = CW * c.sx, h = CH * c.sy;
    const x = V.Vw / 2 + c.ox + (b.x + col * CW - c.cx) * c.sx, y = V.Vh / 2 + c.oy + (b.y + HH + row * CH - c.cy) * c.sy;
    const pad = clamp(Math.min(w, h) * 0.07, 0.8, 5);
    return { x: x + pad / 2, y: y + pad / 2, w: w - pad, h: h - pad };
  }
  /** Hora bajo el puntero dentro de una celda alta (null = franja «sin hora»). */
  function horaEn(m: number, d: number, y: number): number | null {
    const r = celda(m, d), g = geom(r.w, r.h);
    if (y < r.y + g.hdr - 4) return null;
    return clamp(snap(H0 + ((y - r.y - g.hdr) / g.span) * (H1 - H0)), H0, H1 - 0.25);
  }

  /* ── rueda: acercar / alejar hacia el cursor; de lado, cambia de período ── */
  let ultimaRueda = -1e9, snapId = 0, accX = 0;
  const asienta = () => { window.clearTimeout(snapId); snapId = window.setTimeout(() => { X.zS.meta = clamp(Math.round(X.zS.meta), 0, 3); X.arranca(); }, 360); };
  const rueda = (ev: WheelEvent) => {
    ev.preventDefault();
    const p = pos(ev), k = ev.deltaMode === 1 ? 16 : 1;
    if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY) * 1.4) { accX += ev.deltaX * k; if (Math.abs(accX) > 70) { X.pasoPeriodo(accX > 0 ? 1 : -1); accX = 0; } return; }
    const ahora = performance.now(), nuevo = ahora - ultimaRueda > 650;
    if (nuevo) X.enfoca(p.x, p.y);
    ultimaRueda = ahora;
    if (X.quieto()) { if (nuevo) X.acerca(ev.deltaY < 0 ? 1 : -1); return; }
    X.zS.meta = clamp(X.zS.meta - ev.deltaY * k * (ev.ctrlKey ? 0.012 : 0.0032), 0, 3);
    X.arranca(); asienta();
  };

  /* ── el gesto de una tarea ── */
  let g: Gesto | null = null;
  function activar() {
    if (!g) return;
    g.activo = true;
    document.documentElement.classList.add(g.modo === 'estirar' ? 'ag-arr-estira' : g.modo === 'crear' ? 'ag-arr-crea' : 'ag-arr-agarra');
    navigator.vibrate?.(10);
    g.globo = document.createElement('div'); g.globo.className = 'ag-arr-globo'; g.globo.hidden = true; document.body.appendChild(g.globo);
    if (g.modo === 'mover' && g.hit) {
      const r = cv.getBoundingClientRect(), h = g.hit, k = document.createElement('div');
      k.className = 'tar-clon'; k.textContent = h.ev.t;
      k.style.setProperty('--f', `rgb(${L.C.cat[h.ev.c]!.f.join(',')})`); k.style.setProperty('--t', L.C.cat[h.ev.c]!.t); k.style.setProperty('--p', L.C.cat[h.ev.c]!.ps);
      Object.assign(k.style, { left: `${r.left + h.x}px`, top: `${r.top + h.y}px`, width: `${Math.min(h.w, 260)}px`, height: `${Math.max(22, Math.min(h.h, 90))}px` });
      document.body.appendChild(k); requestAnimationFrame(() => k.classList.add('is-alzada'));
      g.clon = k; L.arrastrado = h.ev.id;
    }
    X.arranca();
  }
  function moverGesto(px: number, py: number, cx: number, cy: number) {
    if (!g) return;
    if (!g.activo) { const lejos = Math.hypot(px - g.x0, py - g.y0); if (g.timer) { if (lejos > 10) { window.clearTimeout(g.timer); g = null; } return; } if (lejos < 5) return; activar(); }
    const cal = X.cal(), l = X.zS.x;
    let txt = '';
    if (g.modo === 'mover' && g.hit) {
      const e = g.hit.ev, dur = e.fin - (e.ini ?? e.fin - 0.5);
      g.ly = cy;
      if (g.clon) { g.rot = X.quieto() ? 0 : clamp(g.rot * 0.7 + (cx - g.lx) * 0.5, -7, 7); g.lx = cx; Object.assign(g.clon.style, { left: `${cx - 24}px`, top: `${cy - g.offY}px`, rotate: `${g.rot}deg` }); }
      const f = bajo(V, cal, px, py, X.cam());
      if (!f.dentro) L.fant = null;
      else {
        const ini = l > 1.6 ? horaEn(f.m, f.d, py - g.offY) : e.ini;
        L.fant = { m: f.m, d: f.d, ini, fin: (ini ?? 0) + dur, c: e.c, bloq: !e.tarea.puede_mover };
        const wd = (cal.prim[f.m]! + f.d - 1) % 7;
        txt = `${DIAS_C[wd]} ${f.d} ${MESES_C[f.m]} · ${ini == null ? 'sin hora' : `${h12(ini)} – ${h12(ini + dur)}`}`;
      }
      // sostenida junto a un borde, pasa al período siguiente (como los botones ‹ › de la Agenda)
      const lado = px < 36 ? -1 : px > V.Vw - 36 ? 1 : 0;
      if (lado && !g.borde) g.borde = window.setTimeout(() => { if (g) { g.borde = 0; X.pasoPeriodo(lado); } }, 700);
      if (!lado && g.borde) { window.clearTimeout(g.borde); g.borde = 0; }
    } else if (g.modo === 'estirar' && g.hit) {
      const e = g.hit.ev, h = horaEn(g.dia.m, g.dia.d, py) ?? (e.ini ?? H0) + 0.25, fin = clamp(Math.max((e.ini ?? H0) + 0.25, h), H0, H1);
      L.fant = { m: g.dia.m, d: g.dia.d, ini: e.ini, fin, c: e.c, bloq: false };
      const min = Math.round((fin - (e.ini ?? H0)) * 60);
      txt = `Hasta las ${h12(fin)} · ${min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`}`;
    } else if (g.modo === 'crear') {
      g.lx = cx; g.ly = cy;
      const h = horaEn(g.dia.m, g.dia.d, py) ?? g.min0, a = Math.min(h, g.min0), b = Math.max(h, g.min0) + 0.25;
      L.fant = { m: g.dia.m, d: g.dia.d, ini: a, fin: b, c: 0, bloq: false };
      txt = `Nueva tarea · ${h12(a)} – ${h12(b)}`;
    }
    if (g?.globo) { g.globo.hidden = !L.fant; g.globo.textContent = txt; g.globo.classList.toggle('is-bloq', !!L.fant?.bloq); Object.assign(g.globo.style, { left: `${cx}px`, top: `${cy - (g.modo === 'mover' ? g.offY + 6 : 14)}px` }); }
    X.arranca();
  }
  function terminar(cancelar: boolean) {
    const s = g; g = null;
    if (!s) return;
    window.clearTimeout(s.timer); window.clearTimeout(s.borde);
    document.documentElement.classList.remove('ag-arr-agarra', 'ag-arr-estira', 'ag-arr-crea');
    s.globo?.remove();
    const f = L.fant; L.fant = null; L.arrastrado = null; X.arranca();
    if (s.clon) { s.clon.classList.add(cancelar || !f ? 'is-vuelve' : 'is-suelta'); window.setTimeout(() => s.clon?.remove(), 260); }
    if (cancelar || !f || f.bloq || !s.activo) return;
    const cal = X.cal(), fecha = fechaDe(cal, f.m, f.d), hh = hhmm;
    if (s.modo === 'crear') return X.o.alCrear(fecha, hh(f.ini), Math.round((f.fin - f.ini!) * 60), { x: s.lx, y: s.ly });
    const e = s.hit!.ev;
    if (s.modo === 'estirar') { const dur = Math.round((f.fin - (e.ini ?? H0)) * 60); if (dur !== e.tarea.duracion) void X.o.alMover(e.tarea, e.tarea.fecha, undefined, dur); return; }
    const misma = fecha === e.tarea.fecha && f.ini === e.ini;
    if (!misma) void X.o.alMover(e.tarea, fecha, X.zS.x > 1.6 ? hh(f.ini) : undefined);
  }

  /* ── punteros: pellizco, deslizar, clic, hover y el gesto de una tarea ── */
  const punteros = new Map<number, { x: number; y: number }>();
  let pinza: { d: number; z: number } | null = null, inicio: { x: number; y: number; t: number } | null = null;
  const abajo = (ev: PointerEvent) => {
    const p = pos(ev);
    punteros.set(ev.pointerId, p);
    try { cv.setPointerCapture(ev.pointerId); } catch { /* sin captura también sirve */ }
    L.teclado = false;
    if (punteros.size === 2) {
      if (g) terminar(true);
      const [a, b] = [...punteros.values()] as [{ x: number; y: number }, { x: number; y: number }];
      pinza = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: X.zS.meta }; X.enfoca((a.x + b.x) / 2, (a.y + b.y) / 2); inicio = null; return;
    }
    inicio = { ...p, t: performance.now() }; pinza = null;
    if (ev.button !== 0) return;
    const h = X.nivelActual() >= 1 ? hitEn(p.x, p.y) : null, tactil = ev.pointerType === 'touch';
    const base = { x0: p.x, y0: p.y, activo: false, timer: 0, clon: null, globo: null, rot: 0, lx: ev.clientX, ly: ev.clientY, borde: 0, min0: 0 };
    if (h && h.ev.tarea.puede_mover) {
      const estira = h.forma === 'bloque' && h.ev.ini != null && p.y > h.y + h.h - 8 && !tactil;
      g = { ...base, modo: estira ? 'estirar' : 'mover', hit: h, offY: p.y - h.y, dia: { m: h.m, d: h.d } };
      if (tactil) g.timer = window.setTimeout(() => { if (g) { g.timer = 0; activar(); } }, 380);
    } else if (!h && !tactil && X.zS.x > 1.6) {
      const f = bajo(V, X.cal(), p.x, p.y, X.cam()), ini = f.dentro ? horaEn(f.m, f.d, p.y) : null;
      if (f.dentro && ini != null) g = { ...base, modo: 'crear', hit: null, offY: 0, dia: { m: f.m, d: f.d }, min0: ini };
    }
  };
  const mueve = (ev: PointerEvent) => {
    const p = pos(ev);
    if (punteros.has(ev.pointerId)) {
      punteros.set(ev.pointerId, p);
      if (pinza && punteros.size === 2) {
        const [a, b] = [...punteros.values()] as [{ x: number; y: number }, { x: number; y: number }];
        X.zS.meta = clamp(pinza.z + Math.log2((Math.hypot(a.x - b.x, a.y - b.y) || 1) / pinza.d) * 1.5, 0, 3); X.arranca(); asienta(); return;
      }
      if (g) { moverGesto(p.x, p.y, ev.clientX, ev.clientY); if (g?.activo) return; }
    }
    if (ev.pointerType !== 'touch') {
      const f = bajo(V, X.cal(), p.x, p.y, X.cam()), nh = f.dentro ? { m: f.m, d: f.d } : null, h = L.hover;
      const sobre = !!hitEn(p.x, p.y);
      P.lienzo.classList.toggle('is-mano', (!!nh && X.nivelActual() < 3) || sobre);
      if ((nh && !h) || (!nh && h) || (nh && h && (nh.m !== h.m || nh.d !== h.d))) { L.hover = nh; X.arranca(); }
    }
  };
  const suelta = (ev: PointerEvent) => {
    const p = punteros.get(ev.pointerId); punteros.delete(ev.pointerId);
    if (pinza) { if (punteros.size < 2) pinza = null; return; }
    if (g?.activo) { inicio = null; terminar(false); return; }
    const hit = g?.hit ?? null; if (g) { window.clearTimeout(g.timer); g = null; }
    if (!p || !inicio) return;
    const dx = p.x - inicio.x, dy = p.y - inicio.y, dt = performance.now() - inicio.t; inicio = null;
    if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.6 && dt < 700) { X.pasoPeriodo(dx < 0 ? 1 : -1); return; }
    if (Math.hypot(dx, dy) < 8 && dt < 700) {
      const h = hit ?? (X.nivelActual() >= 1 ? hitEn(p.x, p.y) : null);
      if (h) { L.sel = h.ev.id; X.arranca(); const r = cv.getBoundingClientRect(); X.o.alAbrir(h.ev.tarea, new DOMRect(r.left + h.x, r.top + h.y, h.w, h.h)); return; }
      L.sel = null;
      // en Semana / Día, un clic en un hueco crea la tarea ahí mismo (como el CRM); en el encabezado del día, baja un nivel
      if (X.zS.x > 1.6) { const f = bajo(V, X.cal(), p.x, p.y, X.cam()), ini = f.dentro ? horaEn(f.m, f.d, p.y) : null;
        if (ini != null) return X.o.alCrear(fechaDe(X.cal(), f.m, f.d), hhmm(ini), 30, { x: ev.clientX, y: ev.clientY }); }
      clic(p.x, p.y);
    }
  };
  // un clic baja un nivel; en el año, un día con tareas baja hasta el propio día
  function clic(px: number, py: number) {
    const f = bajo(V, X.cal(), px, py, X.cam());
    if (!f.dentro) return;
    const l = clamp(Math.round(X.zS.x), 0, 3);
    X.ponFoco({ m: f.m, d: f.d });
    if (l === 0) X.irNivel(X.cuenta(f.m, f.d) ? 3 : 1); else if (l < 3) X.irNivel(l + 1);
    L.hover = null; P.lienzo.classList.remove('is-mano'); X.arranca();
  }
  const doble = (ev: MouseEvent) => { // doble clic en un día del mes: tarea nueva ese día (en Semana / Día ya lo hace el clic)
    if (X.zS.x > 1.6) return;
    const p = pos(ev), f = bajo(V, X.cal(), p.x, p.y, X.cam());
    if (!f.dentro || hitEn(p.x, p.y)) return;
    X.o.alCrear(fechaDe(X.cal(), f.m, f.d), null, 30, { x: ev.clientX, y: ev.clientY });
  };
  /* ── arrastrar desde fuera (la bandeja): el fantasma y el globo los pinta el calendario ── */
  let ext: { fecha: string; hora: string | null } | null = null;
  const externo = {
    mueve(cx: number, cy: number, c: number, dur: number) {
      const r = cv.getBoundingClientRect(), px = cx - r.left, py = cy - r.top;
      ext = null; L.fant = null;
      if (px >= 0 && py >= 0 && px <= r.width && py <= r.height && X.nivelActual() >= 1) {
        const f = bajo(V, X.cal(), px, py, X.cam());
        if (f.dentro) {
          const ini = X.zS.x > 1.6 ? horaEn(f.m, f.d, py) : null;
          L.fant = { m: f.m, d: f.d, ini, fin: (ini ?? 0) + dur / 60, c, bloq: false };
          ext = { fecha: fechaDe(X.cal(), f.m, f.d), hora: hhmm(ini) };
        }
      }
      X.arranca();
      if (!ext) return null;
      const wd = (X.cal().prim[L.fant!.m]! + L.fant!.d - 1) % 7, ini = L.fant!.ini;
      return `${DIAS_C[wd]} ${L.fant!.d} ${MESES_C[L.fant!.m]} · ${ini == null ? 'sin hora' : `${h12(ini)} – ${h12(ini + dur / 60)}`}`;
    },
    suelta() { const r = ext; ext = null; L.fant = null; X.arranca(); return r; },
  };

  const cancelar = () => { punteros.clear(); pinza = null; inicio = null; if (g) terminar(true); };
  const fuera = () => { if (L.hover) { L.hover = null; P.lienzo.classList.remove('is-mano'); X.arranca(); } };

  /* ── teclado ── */
  const tecla = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape' && g?.activo) { ev.preventDefault(); ev.stopPropagation(); terminar(true); return; }
    if (ev.target !== cv || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const k = ev.key; let ok = true;
    const e = L.sel == null ? null : L.dias.flat().flatMap((d) => d.ev).find((x) => x.id === L.sel) ?? null;
    if (e && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' ', 'Delete', 'Backspace', 'Escape'].includes(k)) {
      ev.preventDefault(); ev.stopPropagation();
      const t = e.tarea;
      if (k === 'Escape') { L.sel = null; X.arranca(); return; }
      if (k === 'Enter') { X.o.alAbrir(t, cv.getBoundingClientRect()); return; }
      if (k === ' ') return X.o.alAccion(t, 'hecha');
      if (k === 'Delete' || k === 'Backspace') return X.o.alAccion(t, 'eliminar');
      if (!t.puede_mover) return X.avisa('No puedes mover esta tarea.');
      if (k === 'ArrowLeft' || k === 'ArrowRight') { void X.o.alMover(t, masDias(t.fecha, k === 'ArrowLeft' ? -1 : 1), undefined); return; }
      const paso = k === 'ArrowUp' ? -0.25 : 0.25;
      if (ev.shiftKey) { const dur = clamp((t.duracion || 30) + paso * 60, 15, 600); void X.o.alMover(t, t.fecha, undefined, dur); return; }
      if (e.ini == null) return X.avisa('Esta tarea no tiene hora: arrástrala a una hora o ábrela.');
      void X.o.alMover(t, t.fecha, hhmm(clamp(e.ini + paso, H0, H1 - 0.25)));
      return;
    }
    L.teclado = true;
    if (k === 'ArrowLeft') X.mover(-1); else if (k === 'ArrowRight') X.mover(1); else if (k === 'ArrowUp') X.mover(-7); else if (k === 'ArrowDown') X.mover(7);
    else if (k === 'PageUp') X.mes(-1); else if (k === 'PageDown') X.mes(1); else if (k === 'Home') X.hoy();
    else if (k === 'Enter' || k === '+' || k === '=') X.acerca(1); else if (k === 'Escape' || k === '-' || k === '_') X.acerca(-1);
    else if (k >= '1' && k <= '4') X.irNivel(Number(k) - 1); else ok = false;
    if (ok) { ev.preventDefault(); ev.stopPropagation(); X.arranca(); X.avisa(X.textoDia()); }
  };
  const foco = () => { L.teclado = cv.matches(':focus-visible'); X.arranca(); };
  const blur = () => { L.teclado = false; X.arranca(); };

  cv.addEventListener('wheel', rueda, { passive: false });
  cv.addEventListener('pointerdown', abajo); cv.addEventListener('pointermove', mueve); cv.addEventListener('pointerup', suelta);
  cv.addEventListener('pointercancel', cancelar); cv.addEventListener('pointerleave', fuera); cv.addEventListener('dblclick', doble);
  cv.addEventListener('focus', foco); cv.addEventListener('blur', blur); window.addEventListener('keydown', tecla, true);
  return { externo, desconectar: () => {
    cv.removeEventListener('wheel', rueda); cv.removeEventListener('pointerdown', abajo); cv.removeEventListener('pointermove', mueve); cv.removeEventListener('pointerup', suelta);
    cv.removeEventListener('pointercancel', cancelar); cv.removeEventListener('pointerleave', fuera); cv.removeEventListener('dblclick', doble);
    cv.removeEventListener('focus', foco); cv.removeEventListener('blur', blur); window.removeEventListener('keydown', tecla, true); cancelar();
  } };
}
