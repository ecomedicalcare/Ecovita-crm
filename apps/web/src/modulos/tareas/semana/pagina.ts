import { DIA3, DIAL, MESES, P, acota, deDias, deHhmm, deIso, diaSemana, hm, isoDe, resorte } from './base';
import type { Ctx, Modelo, Pagina, Vista } from './tipos';

/* Semana · Moxen — la página de un período (una semana o un día): la cabecera de los días, la franja «sin hora», la rejilla
   dibujada con degradados, la columna de hoy, la línea de «ahora» y las tareas (cada una con sus resortes). */
const el = (tag: string, cls?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
export const PAD = 4, GAP = 3;

/** Las tareas del período con hora → modelos de la rejilla. */
export function modelos(C: Ctx, inicio: number): Modelo[] {
  const n = C.o.ndias, fin = isoDe(inicio + n - 1), ini0 = isoDe(inicio);
  return C.tareas.filter((t) => t.hora && t.fecha >= ini0 && t.fecha <= fin).map((t) => {
    const dia = deIso(t.fecha) - inicio;
    const ini = deHhmm(t.hora)!, dur = Math.max(C.o.minimo, t.duracion || 30);
    return { id: t.id, t, dia, ini: acota(ini, C.MIN0, C.MIN1 - C.o.minimo), dur: Math.min(dur, C.MIN1 - Math.max(ini, C.MIN0)), titulo: t.titulo, color: t.categoria, hecha: t.completada, fija: !t.puede_mover };
  });
}

export function creaPagina(C: Ctx, inicio: number): Pagina {
  const n = C.o.ndias, e = el('div', 'sm-pagina');
  const f0 = deDias(inicio), f1 = deDias(inicio + n - 1);
  e.setAttribute('role', 'group');
  e.setAttribute('aria-label', n === 1 ? `${DIAL[diaSemana(inicio)]} ${f0.d} de ${MESES[f0.m - 1]!.toLowerCase()}` : `Semana del ${f0.d} de ${MESES[f0.m - 1]!.toLowerCase()} al ${f1.d} de ${MESES[f1.m - 1]!.toLowerCase()}`);
  const dias = el('div', 'sm-dias'), sinHora = el('div', 'sm-sinhora');
  let idxHoy = -1;
  for (let i = 0; i < n; i++) {
    const k = inicio + i, f = deDias(k), ds = diaSemana(k), d = el('div', `sm-dia${k === C.hoyN ? ' is-hoy' : ''}${ds >= 5 ? ' is-finde' : ''}`);
    if (k === C.hoyN) { idxHoy = i; d.setAttribute('aria-current', 'date'); }
    d.innerHTML = `<span class="sm-dia-nom">${DIA3[ds]}</span><span class="sm-dia-num">${f.d}</span><span class="sm-dia-n" hidden></span>`;
    d.dataset.fecha = isoDe(k);
    d.setAttribute('aria-label', `${DIAL[ds]} ${f.d}`);
    dias.appendChild(d);
    const c = el('div', 'sm-sinhora-col'); c.dataset.fecha = isoDe(k); sinHora.appendChild(c);
  }
  const cuerpo = el('div', 'sm-cuerpo');
  cuerpo.innerHTML = '<div class="sm-rejilla" aria-hidden="true"></div>';
  if (n === 7) cuerpo.insertAdjacentHTML('beforeend', '<div class="sm-finde" aria-hidden="true"></div>');
  if (idxHoy >= 0 && n > 1) { const c = el('div', 'sm-hoy-col'); c.style.left = `${(idxHoy * 100) / n}%`; c.setAttribute('aria-hidden', 'true'); cuerpo.appendChild(c); }
  const eventos = el('div', 'sm-eventos'), sitio = el('div', 'sm-sitio'), fantasma = el('div', 'sm-fantasma'), globo = el('div', 'sm-globo');
  for (const x of [sitio, fantasma, globo]) x.setAttribute('aria-hidden', 'true');
  globo.innerHTML = '<i></i><span></span><small></small>';
  eventos.append(sitio, fantasma, globo);
  const p: Pagina = { inicio, el: e, cuerpo, eventos, sitio, fantasma, globo, sinHora, vistas: [], ahora: null, ahoraSobre: null, idxHoy };
  if (idxHoy >= 0) {
    // la línea de «ahora» en dos capas: entera por debajo de las tareas y, encima, un eco tenue con la bolita
    const pos = `<i class="sm-ahora-hoy" style="left:${(idxHoy * 100) / n}%;width:${100 / n}%"></i>`;
    p.ahora = el('div', 'sm-ahora'); p.ahora.innerHTML = `<i class="sm-ahora-tenue"></i>${pos}`;
    p.ahoraSobre = el('div', 'sm-ahora sm-ahora-sobre'); p.ahoraSobre.innerHTML = `${pos}<b class="sm-ahora-punto" style="left:${(idxHoy * 100) / n}%"></b>`;
    p.ahora.setAttribute('aria-hidden', 'true'); p.ahoraSobre.setAttribute('aria-hidden', 'true');
    eventos.append(p.ahora, p.ahoraSobre);
  }
  cuerpo.appendChild(eventos);
  e.append(dias, sinHora, cuerpo);
  modelos(C, inicio).sort((a, b) => a.dia - b.dia || a.ini - b.ini).forEach((m) => creaVista(C, p, m));
  pintaSinHora(C, p);
  return p;
}

/** Las tareas sin hora del período: chips en la franja bajo los días (se abren con un toque). */
export function pintaSinHora(C: Ctx, p: Pagina) {
  // el número de tareas del día en su cabecera (como el CRM)
  const n = new Map<string, number>();
  for (const t of C.tareas) if (!C.ocultos.has(t.categoria)) n.set(t.fecha, (n.get(t.fecha) ?? 0) + 1);
  p.el.querySelectorAll<HTMLElement>('.sm-dia').forEach((d) => { const b = d.querySelector<HTMLElement>('.sm-dia-n')!, k = n.get(d.dataset.fecha ?? '') ?? 0; b.hidden = !k; b.textContent = String(k); });
  const cols = Array.from(p.sinHora.children) as HTMLElement[];
  cols.forEach((c) => { c.textContent = ''; });
  let hay = false;
  for (const t of C.tareas) {
    if (t.hora) continue;
    const c = cols.find((x) => x.dataset.fecha === t.fecha);
    if (!c) continue;
    hay = true;
    const b = el('button', `sm-chip${t.completada ? ' is-hecha' : ''}${C.ocultos.has(t.categoria) ? ' is-oculto' : ''}`) as HTMLButtonElement;
    b.type = 'button'; b.dataset.color = t.categoria; b.dataset.id = String(t.id); b.textContent = t.titulo; b.title = `${t.titulo} · sin hora`;
    c.appendChild(b);
  }
  p.sinHora.classList.toggle('is-vacia', !hay);
}

export function creaVista(C: Ctx, p: Pagina, m: Modelo): Vista {
  const e = el('div', 'sm-ev');
  e.dataset.color = m.color; e.dataset.id = String(m.id); e.tabIndex = 0; e.setAttribute('role', 'button');
  e.innerHTML = '<span class="sm-ev-barra"></span><span class="sm-ev-cuerpo"><span class="sm-ev-t"></span><span class="sm-ev-h"></span></span>'
    + (m.t.puede_completar === false ? '' : '<button type="button" class="sm-chk" aria-label="Marcar hecha"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg></button>')
    + (m.fija ? '' : '<span class="sm-asa" aria-hidden="true"><i></i></span>');
  const v: Vista = {
    m, el: e, pag: p, tEl: e.querySelector('.sm-ev-t')!, hEl: e.querySelector('.sm-ev-h')!,
    x: resorte(0, ...P.reparto), y: resorte(0, ...P.reparto), w: resorte(0, ...P.firme), h: resorte(0, ...P.firme), s: resorte(1, ...P.baja),
    r: 0, col: 0, cols: 1, libre: false, sale: false, lx: 0, ly: 0, lw: 0, lh: 0,
  };
  (e as HTMLElement & { __v?: Vista }).__v = v;
  e.querySelector('.sm-chk')?.addEventListener('click', (ev) => { ev.stopPropagation(); if (v.m.id > 0) C.o.manos.alAccion(v.m.t, 'hecha'); });
  p.eventos.insertBefore(e, p.sitio);
  p.vistas.push(v);
  textos(v);
  if (C.ocultos.has(m.color)) e.classList.add('is-oculto');
  return v;
}

export function textos(v: Vista) {
  const m = v.m;
  v.tEl.textContent = m.titulo;
  v.hEl.innerHTML = `<span class="sm-ini">${hm(m.ini)}</span><span class="sm-fin"> – ${hm(m.ini + m.dur)}</span>`;
  v.el.classList.toggle('is-corto', m.dur < 60);
  v.el.classList.toggle('is-diminuto', m.dur <= 30);
  v.el.classList.toggle('is-largo', m.dur >= 90);
  v.el.classList.toggle('is-hecha', m.hecha);
  v.el.querySelector('.sm-chk')?.setAttribute('aria-label', m.hecha ? 'Marcar pendiente' : 'Marcar hecha');
  v.el.classList.toggle('is-fija', m.fija);
  v.el.classList.toggle('is-vencida', !!m.t.vencida && !m.hecha);
  const f = deDias(v.pag.inicio + m.dia);
  v.el.setAttribute('aria-label', `${m.titulo}${m.hecha ? ' (hecha)' : ''}, ${DIAL[diaSemana(v.pag.inicio + m.dia)]} ${f.d} de ${MESES[f.m - 1]!.toLowerCase()}, de ${hm(m.ini)} a ${hm(m.ini + m.dur)}`);
  v.el.dataset.color = m.color;
}

/** El reparto en columnas de las que se solapan (el de Moxen). */
export function reparte(C: Ctx, p: Pagina) {
  const dias: Vista[][] = Array.from({ length: C.o.ndias }, () => []);
  p.vistas.forEach((v) => { if (!v.sale && !C.ocultos.has(v.m.color) && dias[v.m.dia]) dias[v.m.dia]!.push(v); });
  dias.forEach((lista) => {
    lista.sort((a, b) => a.m.ini - b.m.ini || b.m.dur - a.m.dur);
    let grupo: Vista[] = [], fin = -1;
    const cierra = () => {
      const cols: number[] = [];
      grupo.forEach((v) => {
        let c = cols.findIndex((f) => f <= v.m.ini);
        if (c < 0) { c = cols.length; cols.push(0); }
        cols[c] = v.m.ini + v.m.dur; v.col = c;
      });
      grupo.forEach((v) => { v.cols = cols.length; });
    };
    lista.forEach((v) => {
      if (grupo.length && v.m.ini >= fin) { cierra(); grupo = []; fin = -1; }
      grupo.push(v); fin = Math.max(fin, v.m.ini + v.m.dur);
    });
    if (grupo.length) cierra();
  });
  p.vistas.forEach((v) => coloca(C, v));
}

/** Medida de cada tarea. En Día no ocupa todo el ancho: deja una franja libre a la derecha para agendar al lado (Carlos). */
export function coloca(C: Ctx, v: Vista) {
  const m = v.m, libreDia = C.o.ndias === 1 ? Math.min(220, C.G.colW * 0.32) : 0;
  const total = C.G.colW - PAD * 2 - libreDia, sub = C.o.ndias === 1 ? Math.min(total / v.cols, 360) : total / v.cols;
  v.lx = m.dia * C.G.colW + PAD + v.col * sub; v.lw = sub - (v.cols > 1 ? GAP : 0);
  v.ly = C.yDe(m.ini) + 1; v.lh = m.dur * C.G.pxMin - 2;
  if (!v.libre) { v.x.meta = v.lx; v.y.meta = v.ly; }
  v.w.meta = v.libre ? Math.min(C.G.colW - PAD * 2, 360) : v.lw; v.h.meta = v.lh;
  const est = v.lw < 104;
  if (v._est !== est) { v._est = est; v.el.classList.toggle('is-estrecho', est); }
}

export function salta(p: Pagina) { p.vistas.forEach((v) => { [v.x, v.y, v.w, v.h, v.s].forEach((r) => { r.x = r.meta; r.v = 0; }); }); }

/** Dibujar: solo transform y opacity, y el tamaño del que cambia. */
export function dibuja(C: Ctx, p: Pagina) {
  p.vistas.forEach((v) => {
    const rt = v.libre && !C.reduce ? acota(v.x.v / 260, -4, 4) : 0;
    v.r += (rt - v.r) * 0.22;
    const tr = `translate(${v.x.x.toFixed(2)}px,${v.y.x.toFixed(2)}px)${Math.abs(v.r) > 0.02 ? ` rotate(${v.r.toFixed(2)}deg)` : ''}${Math.abs(v.s.x - 1) > 0.0005 ? ` scale(${v.s.x.toFixed(4)})` : ''}`;
    if (v._t !== tr) { v.el.style.transform = tr; v._t = tr; }
    const w = Math.max(0, v.w.x), ht = Math.max(0, v.h.x);
    if (v._w === undefined || Math.abs(w - v._w) > 0.08) { v.el.style.width = `${w.toFixed(2)}px`; v._w = w; }
    if (v._h === undefined || Math.abs(ht - v._h) > 0.08) { v.el.style.height = `${ht.toFixed(2)}px`; v._h = ht; }
  });
}

/** Datos nuevos de la API: lo que cambió se reacomoda con su resorte, lo nuevo entra y lo que ya no está sale. */
export function sincroniza(C: Ctx, p: Pagina, enGesto: Vista | null) {
  const nuevos = modelos(C, p.inicio), vivos = new Set<number>();
  for (const m of nuevos) {
    vivos.add(m.id);
    const v = p.vistas.find((x) => x.m.id === m.id && !x.sale);
    if (!v) { const n = creaVista(C, p, m); n.el.classList.add('is-entra'); continue; }
    if (v === enGesto) continue;
    v.m = m; textos(v);
  }
  for (const v of p.vistas) if (v.m.id > 0 && !vivos.has(v.m.id) && !v.sale && v !== enGesto) {
    v.sale = true; v.el.classList.add('is-sale');
    C.luego(() => { v.el.remove(); const k = p.vistas.indexOf(v); if (k >= 0) p.vistas.splice(k, 1); }, C.reduce ? 0 : 260);
  }
  reparte(C, p);
  p.vistas.filter((v) => v.el.classList.contains('is-entra')).forEach((v) => { [v.x, v.y, v.w, v.h].forEach((r) => { r.x = r.meta; r.v = 0; }); });
  pintaSinHora(C, p);
}
