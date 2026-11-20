import { DIAL, P, acota, diaSemana, durTxt, fija, hhmm, hm, isoDe } from './base';
import { borrador } from './borrador';
import { cajaDe, destello, globoSigue, muestraGlobo, ocultaGlobo, ponFantasma, quitaFantasma, sitio } from './efectos';
import { PAD, reparte, textos } from './pagina';
import type { Ctx, Gesto, Vista } from './tipos';

/* Semana · Moxen — los gestos (ratón, dedo y lápiz): mover una tarea a otro día u hora, estirarla por su borde de abajo y
   dibujar una nueva sobre un hueco (o un clic). En el dedo, pulsación larga. Al soltar se guarda en la API (manos.alMover)
   y, si falla, la tarea vuelve a su sitio. Teclado: ↑ ↓ 15 min, ← → un día, Mayús + ↑ ↓ duración, Intro abre, Espacio la
   marca hecha y Supr la elimina. */
const preset = (v: Vista, p: readonly [number, number]) => { fija(v.x, p); fija(v.y, p); };
const vistaDe = (C: Ctx, n: EventTarget | null) => {
  const e = (n as HTMLElement | null)?.closest?.('.sm-ev') as (HTMLElement & { __v?: Vista }) | null;
  return e?.__v && e.__v.pag === C.pag ? e.__v : null;
};

export function conectarGestos(C: Ctx) {
  const vp = C.viewport;
  const aPag = (e: { clientX: number; clientY: number }) => { const r = C.pag!.cuerpo.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const minDe = (y: number) => Math.round(((y - 1) / C.G.pxMin + C.MIN0) / C.o.paso) * C.o.paso;
  const huecoDe = (y: number) => Math.floor((y / C.G.pxMin + C.MIN0) / C.o.paso) * C.o.paso;
  const diaDe = (x: number) => acota(Math.floor(x / C.G.colW), 0, C.o.ndias - 1);

  /** Guarda en la API lo que cambió; si falla, la tarea vuelve a como estaba. */
  async function guarda(v: Vista, orig: { dia: number; ini: number; dur: number }) {
    const m = v.m;
    if (m.dia === orig.dia && m.ini === orig.ini && m.dur === orig.dur) return;
    try { await C.o.manos.alMover(m.t, isoDe(v.pag.inicio + m.dia), hhmm(m.ini), m.dur !== orig.dur ? m.dur : undefined); }
    catch { Object.assign(m, orig); textos(v); reparte(C, v.pag); }
  }

  function abajo(e: PointerEvent) {
    if (e.button > 0 || C.trans || C.g || !C.pag || (e.target as HTMLElement).closest('.sm-ren, .sm-chk, .sm-ev.is-nueva')) return;
    const chip = (e.target as HTMLElement).closest('.sm-chip') as HTMLElement | null;
    if (chip) { const t = C.tareas.find((x) => String(x.id) === chip.dataset.id); if (t) C.o.manos.alAbrir(t, chip.getBoundingClientRect()); return; }
    const asa = (e.target as HTMLElement).closest('.sm-asa'), v = vistaDe(C, e.target), touch = e.pointerType === 'touch', p0 = aPag(e);
    const base = { id: e.pointerId, x0: e.clientX, y0: e.clientY, activo: false, touch, ox: 0, oy: 0, dy0: 0, dia: 0, m0: 0, timer: 0, orig: null };
    if (v && !v.sale) {
      const g: Gesto = { ...base, tipo: asa ? 'estira' : 'mueve', v, orig: { dia: v.m.dia, ini: v.m.ini, dur: v.m.dur } };
      g.ox = p0.x - v.x.x; g.oy = p0.y - v.y.x; g.dy0 = p0.y - (v.y.x + v.h.x);
      C.g = g;
      if (touch && !asa && !v.m.fija) g.timer = window.setTimeout(() => arranca(), 260);
    } else if ((e.target as HTMLElement).closest('.sm-cuerpo')) {
      C.g = { ...base, tipo: 'crea', v: null, dia: diaDe(p0.x), m0: acota(huecoDe(p0.y), C.MIN0, C.MIN1 - C.o.minimo) };
      if (touch) C.g.timer = window.setTimeout(() => arranca(), 320);
    } else return;
    try { vp.setPointerCapture(e.pointerId); } catch { /* ya no está activo */ }
    if (!touch) sitio(C, null);
  }

  function arranca() {
    const g = C.g;
    if (!g || g.activo) return;
    if (g.v?.m.fija) return;
    g.activo = true;
    const p = C.pag!;
    if (g.tipo === 'crea') {
      g.nuevo = { ini: g.m0, dur: C.o.minimo };
      ponFantasma(C, p, caja(g)); muestraGlobo(C, p, caja(g));
      return;
    }
    const v = g.v!;
    if (g.tipo === 'mueve') {
      v.libre = true; v.el.classList.add('is-alza');
      preset(v, P.sigue); fija(v.s, P.alza); v.s.meta = 1.035;
      vp.style.cursor = 'grabbing';
    } else { v.el.classList.add('is-estira'); fija(v.h, P.sigue); fija(v.y, P.firme); }
    v.el.focus({ preventScroll: true });
    muestraGlobo(C, p, cajaDe(v)); ponFantasma(C, p, cajaDe(v));
  }
  const caja = (g: Gesto) => {
    const n = g.nuevo!, w = C.o.ndias === 1 ? Math.min(C.G.colW - PAD * 2, 360) : C.G.colW - PAD * 2;
    return { dia: g.dia, ini: n.ini, dur: n.dur, color: 'general', lx: g.dia * C.G.colW + PAD, ly: C.yDe(n.ini) + 1, lw: w, lh: n.dur * C.G.pxMin - 2 };
  };

  function mueve(e: PointerEvent) {
    const g = C.g;
    if (!g) { hover(e); return; }
    if (e.pointerId !== g.id) return;
    if (!g.activo) {
      if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < (g.touch ? 10 : 4)) return;
      if (g.touch || g.v?.m.fija) { cancela(); return; }   // se movió antes de la pulsación larga: es desplazarse
      arranca();
    }
    const p = aPag(e), v = g.v, pag = C.pag!;
    if (vp.scrollWidth > vp.clientWidth + 1) {
      const r = vp.getBoundingClientRect();
      if (e.clientX < r.left + 36) vp.scrollLeft -= 12; else if (e.clientX > r.right - 36) vp.scrollLeft += 12;
    }
    if (g.tipo === 'mueve' && v) {
      const fx = p.x - g.ox, fy = p.y - g.oy;
      v.x.meta = fx; v.y.meta = fy;
      const dia = diaDe(fx + v.w.x / 2), ini = acota(minDe(fy), C.MIN0, C.MIN1 - v.m.dur);
      if (dia !== v.m.dia || ini !== v.m.ini) { v.m.dia = dia; v.m.ini = ini; reparte(C, pag); textos(v); ponFantasma(C, pag, cajaDe(v)); }
      globoSigue(C, pag, v.x.x, v.y.x, v.w.x, v.h.x);
    } else if (g.tipo === 'estira' && v) {
      const fin = acota(Math.round(((p.y - g.dy0) / C.G.pxMin + C.MIN0) / C.o.paso) * C.o.paso, v.m.ini + C.o.minimo, C.MIN1);
      if (fin - v.m.ini !== v.m.dur) { v.m.dur = fin - v.m.ini; reparte(C, pag); textos(v); ponFantasma(C, pag, cajaDe(v)); }
      globoSigue(C, pag, v.x.x, v.y.x, v.w.x, v.h.x);
    } else if (g.nuevo) {
      const pm = acota(Math.round((p.y / C.G.pxMin + C.MIN0) / C.o.paso) * C.o.paso, C.MIN0, C.MIN1);
      let lo = Math.min(g.m0, pm), hi = Math.max(g.m0 + C.o.paso, pm);
      if (hi - lo < C.o.minimo) hi = lo + C.o.minimo;
      if (hi > C.MIN1) { hi = C.MIN1; lo = Math.min(lo, hi - C.o.minimo); }
      g.nuevo = { ini: lo, dur: hi - lo };
      const c = caja(g); ponFantasma(C, pag, c); muestraGlobo(C, pag, c); globoSigue(C, pag, c.lx, c.ly, c.lw, c.lh);
    }
  }

  function arriba(e: PointerEvent) {
    const g = C.g;
    if (!g || e.pointerId !== g.id) return;
    C.g = null; window.clearTimeout(g.timer); vp.style.cursor = '';
    try { vp.releasePointerCapture(e.pointerId); } catch { /* ya soltado */ }
    if (!g.activo) { clicSimple(g, e); return; }
    const pag = C.pag!;
    quitaFantasma(pag); ocultaGlobo(pag, 650);
    if (g.tipo === 'crea') {
      const n = g.nuevo!;
      borrador(C, g.dia, n.ini, n.dur);
      return;
    }
    const v = g.v!;
    v.el.classList.remove('is-alza', 'is-estira');
    if (g.tipo === 'mueve') {
      v.libre = false; preset(v, P.rebote); fija(v.s, P.baja); v.s.meta = 1; v.s.v -= 2.2;
      C.anuncia(`${v.m.titulo} movida a ${DIAL[diaSemana(pag.inicio + v.m.dia)]}, de ${hm(v.m.ini)} a ${hm(v.m.ini + v.m.dur)}`);
    } else { fija(v.h, P.rebote); fija(v.y, P.reparto); v.h.v += 40; C.anuncia(`${v.m.titulo} ahora dura ${durTxt(v.m.dur)}`); }
    reparte(C, pag); textos(v); destello(C, v);
    void guarda(v, g.orig!);
  }

  /** Un gesto interrumpido (Esc, cancelación del navegador, otro período) deja todo como estaba. */
  function cancela() {
    const g = C.g;
    if (!g) return;
    C.g = null; window.clearTimeout(g.timer); vp.style.cursor = '';
    if (!g.activo || !C.pag) return;
    quitaFantasma(C.pag); ocultaGlobo(C.pag, 0);
    const v = g.v;
    if (!v) return;
    v.el.classList.remove('is-alza', 'is-estira');
    v.libre = false; preset(v, P.rebote); fija(v.s, P.baja); v.s.meta = 1;
    Object.assign(v.m, g.orig); textos(v); reparte(C, v.pag);
  }

  function clicSimple(g: Gesto, _e: PointerEvent) {
    if (g.v) { C.o.manos.alAbrir(g.v.m.t, g.v.el.getBoundingClientRect()); return; }
    if (g.tipo === 'crea' && !g.touch) borrador(C, g.dia, g.m0, Math.min(30, C.MIN1 - g.m0));
  }

  function hover(e: PointerEvent) {
    if (e.pointerType !== 'mouse' || C.trans || !C.pag) return;
    const t = e.target as HTMLElement;
    if (t.closest('.sm-ev') || !t.closest('.sm-cuerpo')) { sitio(C, null); return; }
    const p = aPag(e);
    sitio(C, diaDe(p.x), acota(huecoDe(p.y), C.MIN0, C.MIN1 - C.o.minimo));
  }

  /* ── teclado sobre una tarea: se mueve al momento y se guarda al dejar de tocar las flechas ── */
  let pendiente: { v: Vista; orig: { dia: number; ini: number; dur: number }; t: number } | null = null;
  function tecla(e: KeyboardEvent) {
    const v = vistaDe(C, e.target);
    if (!v || e.target !== v.el || v.sale || C.trans) return;
    const m = v.m, sh = e.shiftKey;
    let dd = 0, dm = 0, dr = 0;
    switch (e.key) {
      case 'ArrowUp': if (sh) dr = -C.o.paso; else dm = -C.o.paso; break;
      case 'ArrowDown': if (sh) dr = C.o.paso; else dm = C.o.paso; break;
      case 'ArrowLeft': dd = -1; break;
      case 'ArrowRight': dd = 1; break;
      case 'Enter': e.preventDefault(); C.o.manos.alAbrir(m.t, v.el.getBoundingClientRect()); return;
      case ' ': e.preventDefault(); C.o.manos.alAccion(m.t, 'hecha'); return;
      case 'Delete': case 'Backspace': e.preventDefault(); C.o.manos.alAccion(m.t, 'eliminar'); return;
      case 'Escape': v.el.blur(); return;
      default: return;
    }
    e.preventDefault();
    if (m.fija) { C.anuncia('Esta tarea no se puede mover'); return; }
    const dia = acota(m.dia + dd, 0, C.o.ndias - 1), dur = acota(m.dur + dr, C.o.minimo, C.MIN1 - m.ini), ini = acota(m.ini + dm, C.MIN0, C.MIN1 - dur);
    if (dia === m.dia && ini === m.ini && dur === m.dur) { C.anuncia('No se puede mover más allá'); return; }
    if (!pendiente || pendiente.v !== v) pendiente = { v, orig: { dia: m.dia, ini: m.ini, dur: m.dur }, t: 0 };
    m.dia = dia; m.ini = ini; m.dur = dur;
    preset(v, P.rebote); fija(v.h, P.rebote); reparte(C, v.pag); textos(v);
    if (!C.reduce) { fija(v.s, P.baja); v.s.x = 1.03; v.s.meta = 1; }
    muestraGlobo(C, v.pag, cajaDe(v)); globoSigue(C, v.pag, v.lx, v.ly, v.lw, v.lh); ocultaGlobo(v.pag, 900);
    C.anuncia(`${DIAL[diaSemana(v.pag.inicio + dia)]}, de ${hm(ini)} a ${hm(ini + dur)}`);
    window.clearTimeout(pendiente.t);
    const pd = pendiente;
    pd.t = window.setTimeout(() => { pendiente = null; destello(C, v); void guarda(v, pd.orig); }, 700);
  }

  const tocar = (e: TouchEvent) => { if (C.g?.activo && e.cancelable) e.preventDefault(); };
  const menu = (e: Event) => { if (C.g?.touch) e.preventDefault(); };
  const salir = () => { if (!C.g) sitio(C, null); };
  const perdio = (e: PointerEvent) => { if (C.g && e.pointerId === C.g.id && !C.g.activo) { window.clearTimeout(C.g.timer); C.g = null; } };
  vp.addEventListener('pointerdown', abajo); vp.addEventListener('pointermove', mueve); vp.addEventListener('pointerup', arriba);
  vp.addEventListener('pointercancel', cancela); vp.addEventListener('pointerleave', salir); vp.addEventListener('lostpointercapture', perdio);
  vp.addEventListener('touchmove', tocar, { passive: false }); vp.addEventListener('contextmenu', menu); vp.addEventListener('keydown', tecla);
  return {
    cancela,
    desconectar() {
      vp.removeEventListener('pointerdown', abajo); vp.removeEventListener('pointermove', mueve); vp.removeEventListener('pointerup', arriba);
      vp.removeEventListener('pointercancel', cancela); vp.removeEventListener('pointerleave', salir); vp.removeEventListener('lostpointercapture', perdio);
      vp.removeEventListener('touchmove', tocar); vp.removeEventListener('contextmenu', menu); vp.removeEventListener('keydown', tecla);
    },
  };
}
