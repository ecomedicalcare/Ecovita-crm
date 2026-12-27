import { CATEGORIAS_TAREA, type Tarea } from '@ecovita/shared';
import { DIA3, acota, ahoraRd, avanza, deDias, diaSemana, hhmm, hm, isoDe, muelle, type Resorte } from './base';
import { ocultaGlobo, ponFantasma, quitaFantasma, sitio } from './efectos';
import { conectarGestos } from './gestos';
import { PAD, creaPagina, dibuja, reparte, salta, sincroniza } from './pagina';
import type { Ctx, Opciones, Pagina } from './tipos';
import { sinMovimiento } from '@/kit/formato';

/* Semana · Moxen (semana.js del CRM) hecho motor: horas a la izquierda, una columna por día (7 en Semana, 1 en Día), el
   día de hoy resaltado, la línea de «ahora» con su bolita (la hora real de Santo Domingo), las tareas con resortes y el
   cambio de período con la página que sale y la que entra viajando juntas. Solo se anima transform y opacity. */
export interface Partes { raiz: HTMLElement; viewport: HTMLElement; horas: HTMLElement; vivo: HTMLElement }
export type Semana = ReturnType<typeof crearSemana>;

export function crearSemana(X: Partes, o: Opciones, tareas: Tarea[], inicio: number) {
  const reduce = sinMovimiento();
  const relojes = new Set<number>();
  const C: Ctx = {
    o, raiz: X.raiz, viewport: X.viewport, vivo: X.vivo, G: { pxMin: 44 / 60, colW: 100, ancho: 700 },
    MIN0: o.abre * 60, MIN1: o.cierra * 60, reduce, hoyN: ahoraRd().dia, pag: null, inicio, trans: false, ocultos: new Set(), g: null, tareas,
    anuncia: (s) => { X.vivo.textContent = ''; X.vivo.textContent = s; },
    luego: (fn, ms) => { const id = window.setTimeout(() => { relojes.delete(id); fn(); }, ms); relojes.add(id); return id; },
    yDe: (min) => (min - C.MIN0) * C.G.pxMin,
  };
  const curvaSlide = muelle(190, 27);
  X.raiz.style.setProperty('--sm-muelle', muelle(210, 15));
  X.raiz.style.setProperty('--sm-n-horas', String(o.cierra - o.abre));
  X.raiz.style.setProperty('--sm-n-dias', String(o.ndias));
  X.raiz.dataset.n = String(o.ndias);

  function mide() {
    const hora = parseFloat(getComputedStyle(X.raiz).getPropertyValue('--sm-hora')) || 44;
    C.G.pxMin = hora / 60;
    C.G.ancho = (C.pag ? C.pag.cuerpo : X.viewport).clientWidth || 700;
    C.G.colW = C.G.ancho / o.ndias;
    // la columna de horas baja lo que mida la franja «sin hora» de la página
    if (C.pag) X.raiz.style.setProperty('--sm-sinhora-h', `${C.pag.sinHora.offsetHeight}px`);
  }

  /* ── las horas de la izquierda (con la de «ahora» que tapa la etiqueta cercana) ── */
  let lista = '<div class="sm-horas-lista">';
  for (let i = 0; i <= o.cierra - o.abre; i++) lista += `<span class="sm-hora-txt" style="top:calc(var(--sm-hora) * ${i})">${hm((o.abre + i) * 60).replace(':00', '')}</span>`;
  X.horas.innerHTML = `${lista}<span class="sm-ahora-hora"></span></div>`;
  const horaAhora = X.horas.querySelector('.sm-ahora-hora') as HTMLElement, etiquetas = Array.from(X.horas.querySelectorAll('.sm-hora-txt')) as (HTMLElement & { _t?: boolean })[];

  const gestos = conectarGestos(C);

  /* ── cambiar de período: la página que sale y la que entra viajan juntas ── */
  function ir(nuevo: number, anima = true) {
    if (C.trans || nuevo === C.inicio) return;
    gestos.cancela(); sitio(C, null);
    const dir = nuevo > C.inicio ? 1 : -1, vieja = C.pag!, nueva = creaPagina(C, nuevo);
    C.inicio = nuevo;
    X.viewport.appendChild(nueva.el);
    C.pag = nueva; mide(); reparte(C, nueva); salta(nueva);
    nueva.vistas.forEach((v, i) => { v.el.classList.add('is-entra'); v.el.style.setProperty('--retardo', `${(0.02 + i * 0.009).toFixed(3)}s`); });
    o.alPeriodo(nuevo, o.ndias);
    vieja.el.classList.add('is-saliendo'); vieja.el.inert = true;
    let hecho = false;
    const fin = () => { if (hecho) return; hecho = true; C.trans = false; X.viewport.classList.remove('is-trans'); vieja.el.remove(); nueva.vistas.forEach((v) => v.el.classList.remove('is-entra')); };
    C.trans = true; X.viewport.classList.add('is-trans');
    if (reduce || !anima) { fin(); return; }
    const W = X.viewport.clientWidth, op = { duration: 720, easing: curvaSlide };
    const anim = [
      vieja.el.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-dir * W}px)` }], op),
      nueva.el.animate([{ transform: `translateX(${dir * W}px)` }, { transform: 'translateX(0)' }], op),
      vieja.eventos.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-dir * 90}px)` }], op),
      nueva.eventos.animate([{ transform: `translateX(${dir * 90}px)` }, { transform: 'translateX(0)' }], op),
    ];
    Promise.all(anim.map((a) => a.finished)).then(fin, fin);
    window.setTimeout(fin, 900);
  }

  /* ── el bucle: los resortes y la línea de «ahora» ── */
  const PASO = 1 / 120;
  let raf = 0, previo = 0, resto = 0, minutoAhora = -1;
  function cuadro(ms: number) {
    raf = 0;
    if (document.hidden || !C.pag) return;
    const dt = previo ? Math.min(0.1, (ms - previo) / 1000) : 0; previo = ms; resto += dt;
    const rs: Resorte[] = [];
    C.pag.vistas.forEach((v) => rs.push(v.x, v.y, v.w, v.h, v.s));
    if (reduce) rs.forEach((r) => { r.x = r.meta; r.v = 0; });
    else {
      let n = 0;
      while (resto >= PASO && n < 24) { rs.forEach((r) => avanza(r, PASO)); resto -= PASO; n++; }
      if (n === 24) resto = 0;
    }
    dibuja(C, C.pag);
    ahora();
    raf = requestAnimationFrame(cuadro);
  }
  function ahora() {
    const a = C.pag!.ahora, min = ahoraRd().min, dentro = min >= C.MIN0 && min <= C.MIN1;
    if (a) {
      const y = C.yDe(acota(min, C.MIN0, C.MIN1)), tr = `translateY(${y.toFixed(2)}px)`;
      if ((a as HTMLElement & { _t?: string })._t !== tr) {
        a.style.transform = tr; C.pag!.ahoraSobre!.style.transform = tr; (a as HTMLElement & { _t?: string })._t = tr;
        horaAhora.style.transform = `translateY(${(y - 9).toFixed(2)}px)`;
        etiquetas.forEach((l, i) => { const t = Math.abs(i * 60 * C.G.pxMin - y) < 13; if (l._t !== t) { l._t = t; l.style.opacity = t ? '0' : ''; } });
      }
      a.style.visibility = C.pag!.ahoraSobre!.style.visibility = dentro ? '' : 'hidden';
      const mm = Math.floor(min);
      if (mm !== minutoAhora) { minutoAhora = mm; horaAhora.textContent = `${Math.floor(mm / 60) % 12 || 12}:${String(mm % 60).padStart(2, '0')}`; horaAhora.title = hm(mm); }
    }
    horaAhora.classList.toggle('is-visible', !!a && dentro);
  }
  const despierta = () => { if (!raf) { previo = 0; raf = requestAnimationFrame(cuadro); } };
  const visible = () => { previo = 0; if (!document.hidden) despierta(); };
  document.addEventListener('visibilitychange', visible);

  /* ── al empezar ── */
  C.pag = creaPagina(C, inicio);
  X.viewport.appendChild(C.pag.el);
  mide(); reparte(C, C.pag); salta(C.pag);
  C.pag.vistas.forEach((v, i) => {
    v.el.classList.add('is-entra'); v.el.style.setProperty('--retardo', `${(0.1 + i * 0.035).toFixed(3)}s`);
    if (!reduce) { v.s.x = 0.88; v.s.k = 380; v.s.c = 15; }
    C.luego(() => v.el.classList.remove('is-entra'), reduce ? 0 : 1400);
  });
  // la vista arranca cerca de la hora actual (o de las 8)
  const ro = new ResizeObserver(() => { mide(); if (C.pag) { reparte(C, C.pag); salta(C.pag); } });
  ro.observe(X.viewport);
  despierta();

  /* ── el arrastre desde fuera (la bandeja o el mini contenedor): fantasma y, al soltar, día y hora ── */
  let ext: { fecha: string; hora: string | null } | null = null;
  const externo = {
    mueve(cx: number, cy: number, c: number, dur: number) {
      const p = C.pag!; ext = null; quitaFantasma(p);
      const sh = (document.elementFromPoint(cx, cy) as HTMLElement | null)?.closest('.sm-sinhora-col') as HTMLElement | null;
      if (sh?.dataset.fecha) { ext = { fecha: sh.dataset.fecha, hora: null }; return `${DIA3[diaSemana(p.inicio + Array.from(p.sinHora.children).indexOf(sh))]} · sin hora`; }
      const r = p.cuerpo.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
      if (x < 0 || y < 0 || x > r.width || y > r.height) { ocultaGlobo(p); return null; }
      const dia = acota(Math.floor(x / C.G.colW), 0, o.ndias - 1), d = Math.max(o.minimo, dur || 30);
      const ini = acota(Math.round((y / C.G.pxMin + C.MIN0 - d / 2) / o.paso) * o.paso, C.MIN0, C.MIN1 - d);
      const w = o.ndias === 1 ? Math.min(C.G.colW - PAD * 2, 360) : C.G.colW - PAD * 2;
      ponFantasma(C, p, { dia, ini, dur: d, color: CATEGORIAS_TAREA[c] ?? 'general', lx: dia * C.G.colW + PAD, ly: C.yDe(ini) + 1, lw: w, lh: d * C.G.pxMin - 2 });
      ext = { fecha: isoDe(p.inicio + dia), hora: hhmm(ini) };
      return `${DIA3[diaSemana(p.inicio + dia)]} ${deDias(p.inicio + dia).d} · ${hm(ini)}`;
    },
    suelta() { if (C.pag) quitaFantasma(C.pag); const r = ext; ext = null; return r; },
  };

  return {
    /** Tareas nuevas de la API. */
    datos(t: Tarea[]) { C.tareas = t; if (C.pag) { sincroniza(C, C.pag, C.g?.v ?? null); mide(); } },
    ir: (k: number) => ir(C.inicio + k * o.ndias),
    irA: (dia: number) => ir(dia, false),
    hoy: () => ir(o.ndias === 7 ? C.hoyN - diaSemana(C.hoyN) : C.hoyN),
    inicio: () => C.inicio,
    filtro(cat: string, on: boolean) {
      if (on) C.ocultos.delete(cat); else C.ocultos.add(cat);
      const p = C.pag as Pagina;
      p.vistas.forEach((v) => { const oc = C.ocultos.has(v.m.color); v.el.classList.toggle('is-oculto', oc); v.el.tabIndex = oc ? -1 : 0; });
      p.sinHora.querySelectorAll<HTMLElement>('.sm-chip').forEach((b) => b.classList.toggle('is-oculto', C.ocultos.has(b.dataset.color ?? '')));
      reparte(C, p);
    },
    externo,
    destruir() {
      gestos.desconectar(); ro.disconnect(); document.removeEventListener('visibilitychange', visible);
      relojes.forEach((id) => window.clearTimeout(id)); relojes.clear(); if (raf) cancelAnimationFrame(raf);
      X.viewport.textContent = ''; X.horas.textContent = '';
    },
  };
}
