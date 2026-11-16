/* Época — el dibujo (basado en Época de Moxen; ver plano.ts). Cada tarea decide cómo dibujarse por el tamaño de su celda
   en pantalla y las tres formas se funden sin saltos: PUNTO (celda pequeña), BARRA con título (celda ancha) y BLOQUE en su
   hora (celda alta). Las tareas sin hora van en una franja arriba del bloque. Guarda dónde quedó cada tarea (para tocarla
   y arrastrarla) y pinta el fantasma del arrastre. */
import { CH, CW, H0, H1, HH, INI, MESES, MH, MW, DIAS_C, DIAS_L, TIT, bloque, cap, celdaDe, clamp, h12, hEje, izq, der, lerp, mezcla, plural, suave, type Cal, type Cam, type Dia, type Ev, type Resorte, type Vista } from './plano';

export interface Colores { [k: string]: string | Cat[]; cat: Cat[] }
export interface Cat { f: number[]; t: string; p: number[]; ps: string }
export interface Hit { ev: Ev; m: number; d: number; x: number; y: number; w: number; h: number; forma: 'barra' | 'bloque' }
export interface Fantasma { m: number; d: number; ini: number | null; fin: number; c: number; bloq: boolean }
export interface Lienzo {
  ctx: CanvasRenderingContext2D; V: Vista; cal: Cal; dias: Dia[][]; C: Colores; z: number; cam: Cam; foco: { m: number; d: number };
  hover: { m: number; d: number } | null; teclado: boolean; catS: Resorte[]; mesS: Resorte[]; hoy: { m: number; d: number } | null; ahora: number;
  hits: Hit[]; fant: Fantasma | null; arrastrado: number | null; sel: number | null; sans: string; num: string;
}
const col = (L: Lienzo, k: string) => L.C[k] as string;

/** Geometría vertical del bloque dentro de una celda (la comparten el dibujo y el arrastre). */
export function geom(rw: number, rh: number) {
  const grande = suave(420, 760, rw), hdr = lerp(52, 86, grande) + 22; // + la franja de «sin hora»
  return { grande, hdr, span: Math.max(40, rh - hdr - 12) };
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r); ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r); ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath();
}
const fuente = (L: Lienzo, peso: number, px: number, fam?: string) => `${peso} ${px.toFixed(1)}px ${fam ?? L.sans}`;

function pintaEventos(L: Lienzo, dia: Dia, x: number, y: number, w: number, h: number, alfa: number) {
  const { ctx, C } = L, evs = dia.ev; if (!evs.length) return;
  const u2 = suave(150, 300, h), u1 = Math.max(suave(40, 76, w), u2), { grande, hdr, span } = geom(w, h);
  const dd = clamp(h * 0.2, 3.4, 5.6), n = evs.length, nd = Math.min(n, 4);
  const sup = y + clamp(h * 0.34, 14, 38), bh = clamp(h * 0.16, 10, 17), sep = clamp(h * 0.025, 1.4, 3);
  const carriles = Math.max(1, Math.floor((y + h - 5 - sup) / (bh + sep)));
  const tTop = y + hdr, pad = clamp(w * 0.05, 2, 7);
  const oculto = u1 * (1 - u2), cupo = n > carriles ? carriles - 1 : carriles;
  for (let i = 0; i < n; i++) {
    const e = evs[i]!, cat = C.cat[e.c] ?? C.cat[0]!, a = alfa * clamp(L.catS[e.c]?.x ?? 1, 0, 1) * (L.arrastrado === e.id ? 0.35 : 1) * (e.hecha ? 0.55 : 1);
    const extra = i >= cupo ? 1 - oculto : 1, aa = a * extra;
    if (aa < 0.02 || (i >= 4 && u1 < 0.5 && u2 < 0.5)) continue;
    const di = Math.min(i, nd - 1), sepd = Math.min(dd * 1.75, (w - 8) / (nd + 0.4));
    const rd = { x: x + w / 2 + (di - (nd - 1) / 2) * sepd - dd / 2, y: y + h * 0.76 - dd / 2, w: dd, h: dd };          // punto
    const li = Math.min(i, Math.max(0, cupo - 1));
    const rb = { x: x + pad, y: sup + li * (bh + sep), w: w - pad * 2, h: bh };                                       // barra
    const cw = (w - pad * 2) / e.cols;
    const rk = e.ini == null                                                                                           // bloque
      ? { x: x + pad + cw * e.col, y: tTop - 24, w: cw - (e.cols > 1 ? 2 : 0), h: 19 }
      : (() => { const i0 = clamp(e.ini, H0, H1), f0 = clamp(e.fin, H0, H1); return { x: x + pad + cw * e.col, y: tTop + ((i0 - H0) / (H1 - H0)) * span, w: cw - (e.cols > 1 ? 2 : 0), h: Math.max(17, ((f0 - i0) / (H1 - H0)) * span - 2) }; })();
    const r1 = { x: lerp(rd.x, rb.x, u1), y: lerp(rd.y, rb.y, u1), w: lerp(rd.w, rb.w, u1), h: lerp(rd.h, rb.h, u1) };
    const r = { x: lerp(r1.x, rk.x, u2), y: lerp(r1.y, rk.y, u2), w: lerp(r1.w, rk.w, u2), h: lerp(r1.h, rk.h, u2) };
    if (r.w < 1 || r.h < 1) continue;
    if (u1 > 0.55 && aa > 0.3) L.hits.push({ ev: e, m: dia.m, d: dia.d, ...r, forma: u2 > 0.6 ? 'bloque' : 'barra' });
    const rad = lerp(lerp(dd / 2, 4.5, u1), 8, u2);
    ctx.globalAlpha = clamp(aa, 0, 1); ctx.fillStyle = mezcla(cat.p, cat.f, u1);
    if (u2 > 0.4) { ctx.shadowColor = `rgba(${cat.p.join(',')},${(0.45 * u2).toFixed(2)})`; ctx.shadowBlur = 12 * u2; ctx.shadowOffsetY = 5 * u2; } // la sombra tintada de semana.css
    rr(ctx, r.x, r.y, r.w, r.h, rad); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    if (u2 > 0.2 && r.w > 14) { ctx.globalAlpha = clamp(aa * u2, 0, 1); ctx.fillStyle = cat.ps; rr(ctx, r.x, r.y + 3, 3, r.h - 6, 1.5); ctx.fill(); } // el filo de color
    if (L.sel === e.id && u1 > 0.5) { ctx.globalAlpha = 1; ctx.strokeStyle = col(L, 'acento'); ctx.lineWidth = 2; rr(ctx, r.x - 1.5, r.y - 1.5, r.w + 3, r.h + 3, rad + 1.5); ctx.stroke(); } // la elegida
    const ta = suave(0.5, 0.92, u1) * clamp((r.w - 38) / 26, 0, 1) * clamp((r.h - 9) / 5, 0, 1);
    if (ta > 0.02) {
      ctx.save(); rr(ctx, r.x, r.y, r.w, r.h, rad); ctx.clip();
      ctx.globalAlpha = clamp(aa * ta, 0, 1); ctx.fillStyle = cat.t; ctx.textBaseline = 'alphabetic';
      const tf = lerp(lerp(11, 11.5, u1), lerp(12.5, 16, grande), u2), tx = r.x + lerp(7, 11, u2);
      ctx.font = fuente(L, 600, tf);
      const doble = u2 > 0.3 && r.h >= 36 && e.ini != null, ancho = grande > 0.25 && r.w > 420;
      const titulo = `${e.hecha ? '✓ ' : e.alta ? '! ' : ''}${e.t}`;
      const ty = r.y + (doble ? 6 + tf : r.h / 2 + tf * 0.35 + 0.5 * (1 - u2));
      ctx.fillText(titulo, tx, ty);
      if (e.hecha) { const tw = ctx.measureText(titulo).width; ctx.fillRect(tx, ty - tf * 0.32, tw, 1.2); }
      if (doble) {
        ctx.globalAlpha = clamp(aa * ta * suave(0.3, 0.8, u2), 0, 1); ctx.font = fuente(L, 400, lerp(10.5, 13, grande), L.num);
        ctx.fillText(`${h12(e.ini!)} – ${h12(e.fin)}`, tx, r.y + 10 + tf + lerp(11, 14, grande));
        if (grande > 0.2 && r.h >= 64 && !ancho && e.lugar) { ctx.globalAlpha = clamp(aa * grande, 0, 1); ctx.font = fuente(L, 500, 13); ctx.fillText(e.lugar, tx, r.y + 14 + tf + 30 * lerp(0.75, 1, grande) + 4); }
      }
      if (ancho) { // en el día, lo secundario va a la derecha
        ctx.globalAlpha = clamp(aa * grande, 0, 1) * 0.8; ctx.textAlign = 'right'; ctx.font = fuente(L, 400, 12.5, L.num);
        ctx.fillText(`${doble || e.ini == null ? '' : `${h12(e.ini)} – ${h12(e.fin)}   `}${e.lugar}`, r.x + r.w - 14, ty);
        ctx.textAlign = 'left';
      }
      ctx.restore();
    }
  }
  if (n > cupo && oculto > 0.05) { // «+n»: lo que no cabe en las barras
    ctx.globalAlpha = clamp(oculto * alfa, 0, 1); ctx.fillStyle = col(L, 'suave'); ctx.font = fuente(L, 600, 10.5); ctx.textBaseline = 'alphabetic';
    ctx.fillText(`+${n - cupo}`, x + pad + 6, sup + cupo * (bh + sep) + bh * 0.72);
  }
}

function pintaFantasma(L: Lienzo, x: number, y: number, w: number, h: number) {
  const f = L.fant!, { ctx } = L, u2 = suave(150, 300, h), { hdr, span } = geom(w, h), pad = clamp(w * 0.05, 2, 7);
  const r = u2 > 0.5 && f.ini != null
    ? { x: x + pad, y: y + hdr + ((clamp(f.ini, H0, H1) - H0) / (H1 - H0)) * span, w: w - pad * 2, h: Math.max(17, ((clamp(f.fin, H0, H1) - clamp(f.ini, H0, H1)) / (H1 - H0)) * span - 2) }
    : u2 > 0.5 ? { x: x + pad, y: y + hdr - 24, w: w - pad * 2, h: 19 } : { x: x + 3, y: y + 3, w: w - 6, h: h - 6 };
  const color = f.bloq ? '#ef4444' : col(L, 'acento');
  ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = color; rr(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
  ctx.globalAlpha = 0.9; ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); rr(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 8); ctx.stroke(); ctx.restore();
}

function pintaCelda(L: Lienzo, dia: Dia, c: number, x: number, y: number, w: number, h: number, fuera: boolean, mesAlfa: number) {
  const { ctx } = L;
  let vis = mesAlfa;
  if (fuera) { vis = suave(70, 130, w) * 0.62 * mesAlfa; if (vis < 0.02) return; }
  // sm = «piel de Semana» (semana.css de Moxen, como el tareas.php del CRM): al acercarse a Semana / Día las celdas se
  // juntan en una rejilla continua sobre la tarjeta, con el fin de semana rayado y la columna de hoy teñida
  const sm = suave(200, 320, h);
  const pad = lerp(clamp(Math.min(w, h) * 0.07, 0.8, 5), 0, sm), rx = x + pad / 2, ry = y + pad / 2, rw = w - pad, rh = h - pad;
  if (rw < 2.5 || rh < 2.5) return;
  const r = lerp(clamp(Math.min(rw, rh) * 0.14, 1.5, 15), 0, sm);
  const esHoy = !fuera && !!L.hoy && dia.m === L.hoy.m && dia.d === L.hoy.d;
  const esHover = !fuera && !!L.hover && L.hover.m === dia.m && L.hover.d === dia.d;
  const esFoco = !fuera && L.teclado && L.foco.m === dia.m && L.foco.d === dia.d;
  ctx.globalAlpha = vis * (1 - sm);
  ctx.fillStyle = esHover ? col(L, 'celda-hover') : fuera ? col(L, 'celda-fuera') : c >= 5 ? col(L, 'celda-fin') : col(L, 'celda');
  rr(ctx, rx, ry, rw, rh, r); ctx.fill();
  if (sm > 0.01) pintaFondoSemana(L, c, rx, ry, rw, rh, vis * sm, esHoy, esHover);
  ctx.globalAlpha = vis * (1 - sm);
  if (esHoy) { ctx.strokeStyle = col(L, 'acento'); ctx.lineWidth = clamp(Math.min(rw, rh) * 0.06, 1, 2.2); rr(ctx, rx + 0.5, ry + 0.5, rw - 1, rh - 1, r); ctx.stroke(); }
  ctx.globalAlpha = vis;
  const gr = suave(190, 300, rh), { grande, hdr, span } = geom(rw, rh);
  if (gr > 0.02 && dia.m >= 0) { // la cuadrícula de horas, solo cuando la celda es alta
    ctx.strokeStyle = col(L, 'linea'); ctx.lineWidth = 1; ctx.globalAlpha = vis * suave(240, 340, rh);
    ctx.beginPath();
    const m0 = lerp(8, 0, sm); for (let k = 0; k <= H1 - H0; k++) { const yy = Math.round(y + hdr + (k / (H1 - H0)) * span) + 0.5; ctx.moveTo(rx + m0, yy); ctx.lineTo(rx + rw - m0, yy); }
    ctx.stroke(); ctx.globalAlpha = vis;
    if (esHoy && gr > 0.4 && L.ahora >= H0 && L.ahora <= H1) { // la línea de «ahora»
      const yy = y + hdr + ((L.ahora - H0) / (H1 - H0)) * span;
      ctx.globalAlpha = vis * suave(280, 360, rh); ctx.strokeStyle = col(L, 'acento'); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(rx + 4, yy); ctx.lineTo(rx + rw - 4, yy); ctx.stroke();
      ctx.fillStyle = col(L, 'acento'); ctx.beginPath(); ctx.arc(rx + 6, yy, 3.6, 0, 6.2832); ctx.fill(); ctx.globalAlpha = vis;
    }
  }
  if (sm > 0.01 && rw >= 40) pintaCabSemana(L, dia, c, rx, ry, rw, hdr, vis * sm, esHoy, fuera);
  if (rw >= 13 && rh >= 11 && sm < 0.99) { // el número del día (en Mes y Año)
    const va = vis * (1 - sm);
    let fs = clamp(Math.min(rh * 0.36, rw * 0.3), 7.5, 19);
    fs = lerp(lerp(fs, 22, gr), 34, grande);
    const nx = rx + clamp(rw * 0.1, 3, 14) + grande * 6, ny = ry + clamp(rh * 0.1, 2, 13) + fs * 0.8 + gr * 4;
    const s = String(dia.d);
    ctx.font = fuente(L, 600, fs); ctx.textBaseline = 'alphabetic';
    const tw = ctx.measureText(s).width;
    ctx.globalAlpha = va;
    if (esHoy) { ctx.fillStyle = col(L, 'acento'); ctx.beginPath(); ctx.arc(nx + tw / 2, ny - fs * 0.33, Math.max(tw / 2, fs * 0.5) + fs * 0.26, 0, 6.2832); ctx.fill(); }
    ctx.fillStyle = esHoy ? col(L, 'acento-t') : fuera ? col(L, 'tenue') : col(L, 'tinta'); ctx.globalAlpha = va * (esHoy ? 1 : lerp(0.78, 1, gr));
    ctx.fillText(s, nx, ny);
    if (gr > 0.08 && rw > 68) {
      ctx.globalAlpha = va * gr; ctx.fillStyle = col(L, 'suave'); ctx.font = fuente(L, 500, lerp(13, 17, grande));
      ctx.fillText(rw >= 300 ? cap(DIAS_L[c]!) : DIAS_C[c]!, nx + tw + fs * 0.5 + (esHoy ? fs * 0.3 : 0), ny - fs * 0.1);
      if (grande > 0.05) {
        const pend = dia.ev.filter((e) => !e.hecha).length;
        ctx.globalAlpha = va * grande; ctx.font = fuente(L, 500, 14);
        ctx.fillText(`${plural(dia.ev.length, 'tarea', 'tareas')}${dia.ev.length ? ` · ${pend} pendiente${pend === 1 ? '' : 's'}` : ''}`, nx + 2, ny + 26);
      }
    }
    ctx.globalAlpha = vis;
  }
  pintaEventos(L, dia, rx, ry, rw, rh, vis);
  if (L.fant && !fuera && L.fant.m === dia.m && L.fant.d === dia.d) pintaFantasma(L, rx, ry, rw, rh);
  if (esFoco) { ctx.globalAlpha = 1; ctx.strokeStyle = col(L, 'acento'); ctx.lineWidth = 2; rr(ctx, rx - 1, ry - 1, rw + 2, rh + 2, r + 1); ctx.stroke(); }
  ctx.globalAlpha = 1;
}

/** Fondo de una columna en la piel de Semana: la tarjeta, el filo izquierdo, el fin de semana rayado y hoy teñido. */
function pintaFondoSemana(L: Lienzo, c: number, x: number, y: number, w: number, h: number, a: number, esHoy: boolean, esHover: boolean) {
  const { ctx } = L;
  ctx.globalAlpha = a; ctx.fillStyle = col(L, esHover ? 'celda-hover' : 'ventana'); ctx.fillRect(x, y, w, h);
  if (c >= 5) { // el fin de semana, rayado como .sm-finde
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.strokeStyle = col(L, 'celda-fin'); ctx.lineWidth = 5; ctx.globalAlpha = a * 0.9;
    ctx.beginPath(); for (let k = -h; k < w + h; k += 12) { ctx.moveTo(x + k, y + h); ctx.lineTo(x + k + h, y); } ctx.stroke(); ctx.restore();
  }
  if (esHoy) { const g = ctx.createLinearGradient(0, y, 0, y + h * 0.85); const k = col(L, 'acento').match(/\d+(\.\d+)?/g) ?? ['0', '0', '0']; g.addColorStop(0, `rgba(${k[0]},${k[1]},${k[2]},.10)`); g.addColorStop(1, `rgba(${k[0]},${k[1]},${k[2]},0)`); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(x, y, w, h); }
  ctx.globalAlpha = a; ctx.fillStyle = col(L, 'linea'); ctx.fillRect(Math.round(x), y, 1, h); // la línea entre días
}

/** Cabecera de un día en la piel de Semana: «LUN» pequeño y espaciado, el número grande; hoy en su píldora de acento. */
function pintaCabSemana(L: Lienzo, dia: Dia, c: number, x: number, y: number, w: number, hdr: number, a: number, esHoy: boolean, fuera: boolean) {
  const { ctx } = L, cx = x + w / 2, cab = Math.max(40, hdr - 24);
  ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = fuente(L, 600, 11); ctx.fillStyle = esHoy ? col(L, 'acento') : col(L, 'tenue');
  const nom = (w >= 300 ? DIAS_L[c]! : DIAS_C[c]!).toUpperCase();
  ctx.fillText(nom.split('').join(String.fromCharCode(8202)), cx, y + cab * 0.36);
  ctx.font = fuente(L, 700, w >= 300 ? 26 : 21); const s = String(dia.d), tw = ctx.measureText(s).width, ny = y + cab * 0.8;
  if (esHoy) { ctx.fillStyle = col(L, 'acento'); rr(ctx, cx - Math.max(tw / 2 + 8, 16), ny - 22, Math.max(tw + 16, 32), 30, 15); ctx.fill(); }
  ctx.fillStyle = esHoy ? col(L, 'acento-t') : fuera ? col(L, 'tenue') : c >= 5 ? col(L, 'suave') : col(L, 'tinta');
  ctx.fillText(s, cx, ny); ctx.textAlign = 'left';
  ctx.fillStyle = col(L, 'linea'); ctx.fillRect(x, y + cab, w, 1); // la línea bajo los días
  ctx.globalAlpha = 1;
}

export function dibuja(L: Lienzo) {
  const { ctx, V, cal, cam: c } = L;
  ctx.clearRect(0, 0, V.Vw, V.Vh);
  L.hits = [];
  const X = (p: number) => V.Vw / 2 + c.ox + (p - c.cx) * c.sx, Y = (p: number) => V.Vh / 2 + c.oy + (p - c.cy) * c.sy;
  ctx.textBaseline = 'alphabetic';
  for (let m = 0; m < 12; m++) {
    const b = bloque(V, m), x0 = X(b.x), y0 = Y(b.y), bw = MW * c.sx, bh = MH * c.sy;
    if (x0 > V.Vw + 4 || x0 + bw < -4 || y0 > V.Vh + 4 || y0 + bh < -4) continue;
    // al acercarse, los meses que no son el del centro se apagan: quedan de contexto y luego desaparecen
    const mesAlfa = 1 - (1 - clamp(L.mesS[m]!.x, 0, 1)) * (suave(0.15, 1, L.z) * 0.78 + suave(1.2, 1.8, L.z) * 0.22);
    if (mesAlfa < 0.02) continue;
    const zT = TIT * c.sy, ta = (1 - suave(70, 120, zT)) * mesAlfa;
    if (ta > 0.02 && bw > 80) { // título del mes y letras de los días
      const tf = clamp(Math.min(c.sx, c.sy) * 2.3, 10.5, 30), activo = (L.hover && L.hover.m === m) || (!L.hover && L.foco.m === m);
      ctx.globalAlpha = ta; ctx.font = fuente(L, 600, tf); ctx.fillStyle = activo && L.z < 0.7 ? col(L, 'acento') : col(L, 'tinta');
      ctx.fillText(cap(MESES[m]!), x0 + 3, y0 + zT * 0.5 + tf * 0.36);
      const wf = clamp(c.sx * 0.72, 0, 13);
      if (wf >= 8) { ctx.font = fuente(L, 500, wf); ctx.fillStyle = col(L, 'tenue'); ctx.textAlign = 'center'; for (let k = 0; k < 7; k++) ctx.fillText(INI[k]!, X(b.x + (k + 0.5) * CW), Y(b.y + TIT + (HH - TIT) * 0.7)); ctx.textAlign = 'left'; }
      ctx.globalAlpha = 1;
    }
    const f0 = cal.prim[m]!, nm = cal.ndias[m]!, w = CW * c.sx, h = CH * c.sy;
    for (let i = 0; i < 42; i++) {
      const cc = i % 7, row = (i / 7) | 0, cx0 = X(b.x + cc * CW), cy0 = Y(b.y + HH + row * CH);
      if (cx0 > V.Vw || cx0 + w < 0 || cy0 > V.Vh || cy0 + h < 0) continue;
      const n = i - f0 + 1;
      let dia: Dia, fuera = false;
      if (n < 1) { fuera = true; const pm = m - 1, d = pm < 0 ? 31 + n : cal.ndias[pm]! + n; dia = pm < 0 ? { m: -1, d, wd: cc, ev: [] } : L.dias[pm]![d - 1]!; }
      else if (n > nm) { fuera = true; const nx = m + 1, d = n - nm; dia = nx > 11 ? { m: -1, d, wd: cc, ev: [] } : L.dias[nx]![d - 1]!; }
      else dia = L.dias[m]![n - 1]!;
      pintaCelda(L, dia, cc, cx0, cy0, w, h, fuera, mesAlfa);
    }
  }
  const ba = suave(1.6, 2.4, L.z); // en el día, las bandas de los lados tapan a los vecinos
  if (ba > 0.02) { ctx.globalAlpha = ba; ctx.fillStyle = col(L, 'ventana'); ctx.fillRect(0, 0, izq(V) - 4, V.Vh); ctx.fillRect(V.Vw - der(V) + 3, 0, der(V), V.Vh); ctx.globalAlpha = 1; }
  const fc = celdaDe(cal, L.foco), fb = bloque(V, L.foco.m), fy = Y(fb.y + HH + fc.row * CH), fh = CH * c.sy, ga = suave(240, 340, fh);
  if (ga > 0.02) { // el eje de las horas
    const { hdr, span } = geom(CW * c.sx, fh), estrecho = izq(V) < 50;
    ctx.globalAlpha = ga; ctx.fillStyle = col(L, 'tenue'); ctx.font = fuente(L, 400, 11, L.num); ctx.textAlign = 'right';
    for (let k = 0; k <= H1 - H0; k++) { const yy = fy + hdr + (k / (H1 - H0)) * span; if (yy > 6 && yy < V.Vh - 4) ctx.fillText(hEje(H0 + k, estrecho), izq(V) - 10, yy + 4); }
    const ys = fy + hdr - 14; if (ys > 6) ctx.fillText(estrecho ? '—' : 'Sin hora', izq(V) - 10, ys);
    // la hora de «ahora» en su píldora, sobre el eje (si la semana o el día que se ven tienen hoy)
    if (L.hoy && L.hoy.m === L.foco.m && celdaDe(cal, L.hoy).row === fc.row && L.ahora >= H0 && L.ahora <= H1) {
      const yy = fy + hdr + ((L.ahora - H0) / (H1 - H0)) * span, t = h12(L.ahora).replace(' a. m.', 'a').replace(' p. m.', 'p');
      ctx.font = fuente(L, 700, 10.5); const tw = ctx.measureText(t).width;
      ctx.fillStyle = col(L, 'acento'); rr(ctx, izq(V) - tw - 16, yy - 9, tw + 12, 18, 9); ctx.fill();
      ctx.fillStyle = col(L, 'acento-t'); ctx.textAlign = 'right'; ctx.fillText(t, izq(V) - 10, yy + 4);
    }
    ctx.textAlign = 'left'; ctx.globalAlpha = 1;
  }
}
