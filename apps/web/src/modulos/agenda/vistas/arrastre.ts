import { useCallback, useEffect, useRef, useState } from 'react';
import type { CitaAgenda } from '@ecovita/shared';
import { diaCorto, h12, hhmm } from '../util';
import '@/kit/estilos/modulos/agenda.css';

/**
 * Motor de arrastre de la rejilla (agenda-arrastre.js del CRM, rondas 25 y 26):
 * · Mover: la cita se levanta, se inclina hacia donde va, un globo dice día y hora (y médico), un fantasma rayado marca
 *   dónde cae; al soltar aterriza con resorte y un destello. Fuera del horario o en un día cerrado el fantasma se pone rojo.
 * · Estirar: el borde de abajo cambia la duración. · Dibujar: arrastrar en un espacio vacío marca el rango de una cita nueva.
 * · Celular: mantener presionado y arrastrar. · Esc cancela. · Cerca del borde, la rejilla se desplaza sola.
 * · Zafacón: mientras se mueve una cita aparece abajo a la derecha; soltarla encima la manda a la papelera.
 */
export interface ColInfo { clave: string; fecha: string; medico?: number | null; inactiva?: boolean }
export interface Fant { col: string; min: number; dur: number; bloq: boolean; txt: string }
interface Opc {
  ini: number; finM: number; slot: number; px: number; columnas: ColInfo[];
  mover?: (c: CitaAgenda, fecha: string, hora: string, medico: number | null, dur?: number) => Promise<boolean> | void;
  crear?: (fecha: string, hora: string, medico: number | null, dur?: number) => void;
  /** Soltar la cita sobre el zafacón: a la papelera. */
  papelera?: (c: CitaAgenda) => void;
}
type Modo = 'mover' | 'estirar' | 'crear';
interface Estado {
  modo: Modo; c: CitaAgenda | null; el: HTMLElement | null; x0: number; y0: number; offX: number; offY: number; min0: number; col0: string;
  activo: boolean; timer: number; lastX: number; rot: number; clon: HTMLElement | null; globo: HTMLElement | null; fant: Fant | null; tactil: boolean; zafa: boolean;
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const durTxt = (d: number) => (d < 60 ? `${d} min` : d % 60 ? `${Math.floor(d / 60)} h ${d % 60} min` : `${d / 60} h`);
const rango = (a: number, b: number) => `${h12(hhmm(a % 1440))} – ${h12(hhmm(b % 1440))}`;
const quieto = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useArrastre(o: Opc) {
  const [fant, setFant] = useState<Fant | null>(null);
  const [hueco, setHueco] = useState<number | null>(null);
  const [provisional, setProvisional] = useState<number | null>(null);
  const st = useRef<Estado | null>(null);
  const ultimoArrastre = useRef(0);
  const opc = useRef(o);
  opc.current = o;
  const paso = () => Math.min(15, Math.max(5, opc.current.slot));

  const colEn = (x: number) => {
    for (const el of document.querySelectorAll<HTMLElement>('.ag-rej__col[data-col]')) {
      const r = el.getBoundingClientRect();
      if (x >= r.left && x <= r.right) return { el, r, info: opc.current.columnas.find((c) => c.clave === el.dataset.col)! };
    }
    return null;
  };
  const minDe = (y: number, top: number) => {
    const { ini, finM, px, slot } = opc.current;
    return clamp(ini + Math.round((((y - top) / px) * 60) / slot) * slot, ini, finM - slot);
  };
  const nombreMed = (id: number | null | undefined) => document.querySelector<HTMLElement>(`.ag-rej__col-h[data-col="${id}"]`)?.innerText.split('\n')[0] ?? '';

  const limpiar = useCallback(() => {
    const s = st.current;
    window.clearTimeout(s?.timer);
    s?.globo?.remove();
    document.documentElement.classList.remove('arrastre-html', 'ag-arr-agarra', 'ag-arr-estira', 'ag-arr-crea', 'ag-arr-zafa');
    document.querySelector('.ag-zafa')?.classList.remove('is-blanco');
    st.current = null;
    setFant(null);
  }, []);

  const destello = (r: DOMRect, color: string) => {
    if (quieto()) return;
    const d = document.createElement('div');
    d.className = 'arr-destello';
    Object.assign(d.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    d.style.setProperty('--c', color);
    d.innerHTML = `<i class="arr-anillo"></i>${Array.from({ length: 6 }, (_, i) => `<i class="arr-chispa" style="--a:${i * 60}deg"></i>`).join('')}`;
    document.body.appendChild(d);
    window.setTimeout(() => d.remove(), 700);
  };

  const activar = (s: Estado) => {
    s.activo = true;
    ultimoArrastre.current = Date.now();
    document.documentElement.classList.add('arrastre-html', s.modo === 'mover' ? 'ag-arr-agarra' : s.modo === 'estirar' ? 'ag-arr-estira' : 'ag-arr-crea');
    if (s.tactil) navigator.vibrate?.(12);
    s.globo = document.createElement('div');
    s.globo.className = 'arr-globo';
    document.body.appendChild(s.globo);
    if (s.modo === 'mover' && s.el && s.c) {
      const r = s.el.getBoundingClientRect();
      const k = s.el.cloneNode(true) as HTMLElement;
      k.classList.add('ag-arr-clon', 'arr-clon');
      k.removeAttribute('id');
      // En el Día la columna es muy ancha: en la mano va una tarjeta de tamaño normal, tomada desde donde se agarró
      const w = Math.min(r.width, 280);
      s.offX = Math.min(s.offX, w - 16);
      Object.assign(k.style, { left: `${s.x0 - s.offX}px`, top: `${r.top}px`, width: `${w}px`, height: `${r.height}px` });
      document.body.appendChild(k);
      requestAnimationFrame(() => k.classList.add('is-alzada'));
      s.clon = k;
      setHueco(s.c.id);
      if (opc.current.papelera) document.documentElement.classList.add('ag-arr-zafa');
    }
  };

  const mover = (x: number, y: number) => {
    const s = st.current;
    if (!s) return;
    if (!s.activo) {
      const lejos = Math.hypot(x - s.x0, y - s.y0);
      if (s.tactil) { if (lejos > 10) limpiar(); return; } // en táctil, moverse antes de tiempo es desplazar la página
      if (lejos < 5) return;
      activar(s);
    }
    // Desplazamiento automático cerca de los bordes de la rejilla
    const cuerpo = document.querySelector<HTMLElement>('.ag-rej__cuerpo');
    if (cuerpo) { const b = cuerpo.getBoundingClientRect(); if (y < b.top + 28) cuerpo.scrollTop -= 10; else if (y > b.bottom - 28) cuerpo.scrollTop += 10; }
    const { finM, px } = opc.current;
    let f: Fant | null = null;
    if (s.modo === 'mover' && s.c && s.clon) {
      s.rot = quieto() ? 0 : clamp(s.rot * 0.7 + (x - s.lastX) * 0.5, -7, 7);
      s.lastX = x;
      Object.assign(s.clon.style, { left: `${x - s.offX}px`, top: `${y - s.offY}px` });
      s.clon.style.rotate = `${s.rot}deg`;
      const z = opc.current.papelera ? document.querySelector<HTMLElement>('.ag-zafa')?.getBoundingClientRect() : null;
      s.zafa = !!z && x >= z.left - 12 && x <= z.right + 12 && y >= z.top - 12 && y <= z.bottom + 12;
      document.querySelector('.ag-zafa')?.classList.toggle('is-blanco', s.zafa);
      s.clon.classList.toggle('is-zafa', s.zafa);
      const col = s.zafa ? null : colEn(x);
      if (col) {
        const min = minDe(y - s.offY, col.r.top);
        const dur = Math.max(15, s.c.duracion);
        const med = col.info.medico != null && col.info.medico !== s.c.medico_id ? nombreMed(col.info.medico) : '';
        f = { col: col.info.clave, min, dur, bloq: !!col.info.inactiva || min + dur > finM, txt: `${diaCorto(col.info.fecha)} · ${rango(min, min + dur)}${med ? ` · ${med}` : ''}` };
      }
    } else if (s.modo === 'estirar' && s.c && s.el) {
      const top = s.el.getBoundingClientRect().top;
      const dur = clamp(Math.round((((y - top) / px) * 60) / paso()) * paso(), paso(), 480);
      f = { col: s.col0, min: s.min0, dur, bloq: s.min0 + dur > finM, txt: `${durTxt(dur)} · hasta las ${h12(hhmm((s.min0 + dur) % 1440))}` };
    } else if (s.modo === 'crear') {
      const col = opc.current.columnas.find((c) => c.clave === s.col0);
      const el = document.querySelector<HTMLElement>(`.ag-rej__col[data-col="${s.col0}"]`);
      if (col && el) {
        const m = minDe(y, el.getBoundingClientRect().top);
        const a = Math.min(m, s.min0), b = Math.max(m, s.min0) + opc.current.slot;
        f = { col: s.col0, min: a, dur: b - a, bloq: !!col.inactiva, txt: `Nueva cita · ${rango(a, b)} · ${durTxt(b - a)}` };
      }
    }
    s.fant = f;
    setFant(f);
    if (s.globo && s.zafa) {
      const z = document.querySelector<HTMLElement>('.ag-zafa')!.getBoundingClientRect();
      s.globo.hidden = false; s.globo.textContent = 'Suelta para enviarla a la papelera'; s.globo.classList.add('is-bloq');
      Object.assign(s.globo.style, { left: `${Math.min(z.left + z.width / 2, innerWidth - 130)}px`, top: `${z.top - 10}px` });
    } else if (s.globo) {
      s.globo.hidden = !f;
      if (f) { s.globo.textContent = f.txt; s.globo.classList.toggle('is-bloq', f.bloq); Object.assign(s.globo.style, { left: `${x}px`, top: `${(s.clon ? s.clon.getBoundingClientRect().top : y) - 4}px` }); }
    }
  };

  const soltar = async (cancelar = false) => {
    const s = st.current;
    if (!s) return;
    const f = s.fant;
    const c = s.c;
    const clon = s.clon;
    const fantEl = document.querySelector<HTMLElement>('.ag-arr-fant');
    const destino = fantEl?.getBoundingClientRect();
    // El clic que el navegador manda al soltar no debe abrir «Nueva cita» ni la cita: cuenta desde que termina el gesto
    if (s.activo) ultimoArrastre.current = Date.now();
    limpiar();
    if (!s.activo) return;
    if (s.zafa && c && clon && !cancelar) { // cae dentro del zafacón
      const z = document.querySelector<HTMLElement>('.ag-zafa')?.getBoundingClientRect(), r = clon.getBoundingClientRect();
      const fin = () => { clon.remove(); setHueco(null); opc.current.papelera?.(c); };
      if (!z || quieto()) return fin();
      clon.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${z.left + z.width / 2 - (r.left + r.width / 2)}px, ${z.top + z.height / 2 - (r.top + r.height / 2)}px) scale(.12)`, opacity: 0.2 }],
        { duration: 380, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }).finished.then(fin, fin);
      document.querySelector('.ag-zafa')?.animate([{ transform: 'scale(1.15)' }, { transform: 'scale(1.32)' }, { transform: 'scale(1)' }], { duration: 520, delay: 300, easing: 'ease-out' });
      return;
    }
    const col = f && opc.current.columnas.find((x) => x.clave === f.col);
    const vale = !cancelar && f && col && !f.bloq;
    if (s.modo === 'crear') { if (vale) opc.current.crear?.(col.fecha, hhmm(f.min), col.medico ?? null, f.dur); return; }
    const cambio = vale && c && (s.modo === 'estirar' ? f.dur !== c.duracion : hhmm(f.min) !== c.hora || col.fecha !== c.fecha.slice(0, 10) || (col.medico != null && col.medico !== c.medico_id));
    // El clon aterriza donde cae (o vuelve a su sitio si no hubo cambio)
    if (clon) {
      const r = cambio && destino ? destino : s.el?.getBoundingClientRect();
      clon.classList.add('is-aterriza');
      if (r) Object.assign(clon.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, rotate: '0deg' });
      window.setTimeout(() => { clon.remove(); setHueco(null); if (cambio && r) destello(r, getComputedStyle(clon).getPropertyValue('--k') || ''); }, quieto() ? 0 : 340);
    } else setHueco(null);
    if (!cambio || !c || !col || !f) return;
    setProvisional(c.id);
    try {
      if (s.modo === 'estirar') await opc.current.mover?.(c, c.fecha.slice(0, 10), c.hora ?? '00:00', null, f.dur);
      else await opc.current.mover?.(c, col.fecha, hhmm(f.min), col.medico ?? null);
    } finally {
      setProvisional(null);
      // se posa con un rebote (como semana.js de Moxen): pasa de largo y vuelve
      if (!quieto()) requestAnimationFrame(() => document.querySelector<HTMLElement>(`.ag-bloque[data-cita="${c.id}"]`)?.animate(
        [{ transform: 'scale(1.045)' }, { transform: 'scale(.985)' }, { transform: 'scale(1.01)' }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.34, 1.56, .64, 1)' }));
    }
  };

  // Escuchas globales mientras dura un gesto
  useEffect(() => {
    const mv = (e: PointerEvent) => { if (st.current) mover(e.clientX, e.clientY); };
    const up = () => { if (st.current) void soltar(); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && st.current?.activo) { e.stopPropagation(); void soltar(true); } };
    const tm = (e: TouchEvent) => { if (st.current?.activo) e.preventDefault(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    addEventListener('keydown', esc, true); document.addEventListener('touchmove', tm, { passive: false });
    return () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('keydown', esc, true); document.removeEventListener('touchmove', tm); };
  }); // se re-suscribe con las opciones del render actual

  /** Empieza un gesto: mover o estirar una cita, o dibujar una nueva en una columna. */
  const empezar = (e: React.PointerEvent, modo: Modo, c: CitaAgenda | null, col: ColInfo, min0 = 0) => {
    if (e.button !== 0 || st.current) return;
    const el = c ? (e.currentTarget as HTMLElement).closest<HTMLElement>('.ag-bloque') : null;
    const r = el?.getBoundingClientRect();
    const tactil = e.pointerType === 'touch';
    if (modo === 'crear' && tactil) return; // en táctil se agenda con un toque en el hueco
    st.current = { modo, c, el, x0: e.clientX, y0: e.clientY, offX: r ? e.clientX - r.left : 0, offY: r ? e.clientY - r.top : 0, min0, col0: col.clave,
      activo: false, timer: 0, lastX: e.clientX, rot: 0, clon: null, globo: null, fant: null, tactil, zafa: false };
    if (modo === 'estirar') { e.stopPropagation(); activar(st.current); }
    else if (tactil) st.current.timer = window.setTimeout(() => { if (st.current && !st.current.activo) { activar(st.current); mover(e.clientX, e.clientY); } }, 380);
  };

  return { fant, hueco, provisional, empezar, minDe, recienArrastro: () => Date.now() - ultimoArrastre.current < 400 };
}
