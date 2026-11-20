import { CATEGORIAS_TAREA, type Tarea } from '@ecovita/shared';
import { hhmm, isoDe } from './base';
import { destello } from './efectos';
import { creaVista, reparte, salta } from './pagina';
import type { Ctx, Vista } from './tipos';

/* Semana · Moxen — crear en el sitio, igual que el CRM (tareas.js › nueva + renombrar): un clic o un trazo sobre un hueco
   pone la tarjeta de la tarea en esa columna y hora con el campo del nombre dentro. Intro (o salir del campo) la guarda,
   Esc o dejarla vacía la descarta. Mientras se guarda, la tarjeta queda con su nombre; al llegar la de la API, se reemplaza. */
let seq = -1;

export function borrador(C: Ctx, dia: number, ini: number, dur: number) {
  const p = C.pag;
  if (!p || C.trans) return;
  p.vistas.filter((v) => v.m.id < 0 && !v.el.classList.contains('is-vuelo')).forEach((v) => quita(C, v)); // solo una a la vez
  const visibles = CATEGORIAS_TAREA.filter((c) => !C.ocultos.has(c));
  const cat = visibles.length === 1 ? visibles[0]! : 'general', id = seq--;
  const t = { id, titulo: '', fecha: isoDe(p.inicio + dia), hora: hhmm(ini), duracion: dur, categoria: cat, completada: false, puede_mover: false } as unknown as Tarea;
  const v = creaVista(C, p, { id, t, dia, ini, dur, titulo: '', color: cat, hecha: false, fija: true });
  v.el.classList.add('is-nueva'); v.el.removeAttribute('tabindex');
  reparte(C, p);
  [v.x, v.y, v.w, v.h].forEach((r) => { r.x = r.meta; r.v = 0; });
  if (!C.reduce) { v.s.x = 0.86; v.s.meta = 1; } else salta(p);

  const inp = document.createElement('input');
  inp.className = 'sm-ren'; inp.placeholder = 'Escribe la tarea…'; inp.maxLength = 200; inp.setAttribute('aria-label', 'Nombre de la tarea nueva');
  v.tEl.replaceWith(inp);
  v.el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  requestAnimationFrame(() => inp.focus({ preventScroll: true }));
  C.anuncia('Tarea nueva: escribe el nombre y pulsa Intro');

  let listo = false;
  const fin = (ok: boolean) => {
    if (listo) return;
    listo = true;
    const titulo = inp.value.trim();
    if (!ok || !titulo) { quita(C, v); return; }
    inp.replaceWith(v.tEl); v.m.titulo = titulo; v.tEl.textContent = titulo; v.el.classList.add('is-vuelo');
    C.o.manos.alCrearRapido(v.m.t.fecha, v.m.t.hora, v.m.dur, titulo, cat)
      .then(() => { const n = C.pag?.vistas.find((x) => x.m.id > 0 && x.m.titulo === titulo && x.m.dia === v.m.dia && x.m.ini === v.m.ini); quita(C, v, true); if (n) destello(C, n); })
      .catch(() => quita(C, v));
  };
  inp.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); fin(true); } else if (e.key === 'Escape') { e.preventDefault(); fin(false); }
  });
  inp.addEventListener('blur', () => fin(true));
  inp.addEventListener('pointerdown', (e) => e.stopPropagation());
}

/** Quita la tarjeta temporal (sin animación de salida si ya llegó la de verdad). */
function quita(C: Ctx, v: Vista, yaLlego = false) {
  if (v.sale) return;
  v.sale = true;
  const p = v.pag;
  const fuera = () => { v.el.remove(); const k = p.vistas.indexOf(v); if (k >= 0) p.vistas.splice(k, 1); reparte(C, p); };
  if (yaLlego || C.reduce) { fuera(); return; }
  v.el.classList.add('is-sale');
  C.luego(fuera, 220);
}
