/* Semana · Moxen (semana.js del CRM) — piezas sueltas: resortes, fechas con enteros (días desde 1970, sin Date), nombres y
   formatos. Pedido de Carlos (19-nov-2026): el calendario de Tareas es el de Moxen, tal cual, más las vistas Día, Mes y Año. */

/* ── resortes ── */
export interface Resorte { x: number; v: number; meta: number; k: number; c: number }
export const resorte = (x: number, k: number, c: number): Resorte => ({ x, v: 0, meta: x, k, c });
export function avanza(r: Resorte, h: number) { r.v += (r.k * (r.meta - r.x) - r.c * r.v) * h; r.x += r.v * h; }
export const fija = (r: Resorte, p: readonly [number, number]) => { r.k = p[0]; r.c = p[1]; };
/** Las rigideces [k, c] de cada gesto (las de Moxen). */
export const P = {
  reparto: [250, 24], sigue: [780, 58], rebote: [250, 14], pop: [380, 15], alza: [340, 22], baja: [430, 13], firme: [520, 40],
} as const;

/** Un resorte convertido en curva CSS linear(), para lo que se mueve con CSS/WAAPI. */
export function muelle(k: number, c: number) {
  const pts = [0];
  let x = 0, v = 0, t = 0;
  while (t < 3) {
    v += (k * (1 - x) - c * v) / 240; x += v / 240; t += 1 / 240;
    pts.push(x);
    if (t > 0.15 && Math.abs(1 - x) < 0.001 && Math.abs(v) < 0.01) break;
  }
  const out: string[] = [];
  for (let i = 0; i <= 40; i++) out.push(pts[Math.round((i / 40) * (pts.length - 1))]!.toFixed(4));
  out[40] = '1';
  return `linear(${out.join(', ')})`;
}

/** Azar con semilla (para las chispas del destello: siempre las mismas para la misma tarea). */
export function mulberry32(s: number) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── fechas con enteros ── */
export function aDias(y: number, m: number, d: number) {
  y -= m <= 2 ? 1 : 0;
  const e = Math.floor(y / 400), ye = y - e * 400, doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  return e * 146097 + ye * 365 + Math.floor(ye / 4) - Math.floor(ye / 100) + doy - 719468;
}
export function deDias(z: number) {
  z += 719468;
  const e = Math.floor(z / 146097), doe = z - e * 146097;
  const ye = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * ye + Math.floor(ye / 4) - Math.floor(ye / 100)), mp = Math.floor((5 * doy + 2) / 153);
  const m = mp + (mp < 10 ? 3 : -9);
  return { y: ye + e * 400 + (m <= 2 ? 1 : 0), m, d: doy - Math.floor((153 * mp + 2) / 5) + 1 };
}
export const lunesDe = (n: number) => n - ((n + 3) % 7 + 7) % 7;   // el 1-1-1970 fue jueves
export const diaSemana = (n: number) => ((n + 3) % 7 + 7) % 7;     // 0 = lunes
export function semanaIso(n: number) {
  const jue = lunesDe(n) + 3, y = deDias(jue).y;
  return Math.floor((jue - aDias(y, 1, 1)) / 7) + 1;
}
const dos = (n: number) => String(n).padStart(2, '0');
export const isoDe = (n: number) => { const f = deDias(n); return `${f.y}-${dos(f.m)}-${dos(f.d)}`; };
export const deIso = (s: string) => aDias(Number(s.slice(0, 4)), Number(s.slice(5, 7)), Number(s.slice(8, 10)));
/** Hoy y el minuto actual en Santo Domingo (UTC−4, sin horario de verano). */
export function ahoraRd() {
  const t = new Date(Date.now() - 4 * 3600_000);
  return { dia: aDias(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()), min: t.getUTCHours() * 60 + t.getUTCMinutes() + t.getUTCSeconds() / 60 };
}

export const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
export const MES3 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const DIA3 = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
export const DIAL = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
/** 24 h → «9:30 a. m.» (como el resto del CRM). */
export function hm(min: number) {
  const h = Math.floor(min / 60) % 24, m = Math.round(min % 60);
  return `${h % 12 || 12}:${dos(m)} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}
export const hhmm = (min: number) => `${dos(Math.floor(min / 60))}:${dos(Math.round(min % 60))}`;
export const deHhmm = (s: string | null) => (s ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5)) : null);
export const durTxt = (d: number) => (d < 60 ? `${d} min` : `${Math.floor(d / 60)} h${d % 60 ? ` ${d % 60} min` : ''}`);
export const acota = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
