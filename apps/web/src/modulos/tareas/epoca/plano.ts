/*
 * Época — el plano del año y la cámara. Basado en «Época» de Moxen (moxen.cl/recursos), adaptado para las Tareas de
 * Ecognia: año y «hoy» reales, seis categorías, tareas sin hora y arrastre. Licencia de Moxen: uso en esta aplicación
 * permitido; no se redistribuye como recurso.
 *
 * El año entero es UN plano (doce meses de siete columnas) y la vista es una cámara con zoom independiente en cada eje:
 * Año → Mes zoom uniforme · Mes → Semana solo vertical · Semana → Día solo horizontal. Un solo número, z (0 a 3), con un
 * resorte, decide todo; la cámara interpola el centro con 1/escala para que lo que apuntas se quede en su sitio.
 */
import type { Tarea } from '@ecovita/shared';
import { CATEGORIAS_TAREA } from '@ecovita/shared';

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const DIAS_C = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
export const DIAS_L = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export const INI = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
// el plano, en unidades: una celda mide 7 × 4,5; un mes es su cabecera + 6 filas de 7
export const CW = 7, CH = 4.5, TIT = 3, HH = 4.6, MW = CW * 7, MH = HH + CH * 6, GX = 6, GY = 5;
export const H0 = 6, H1 = 21; // horas que ve la escala de día
export const RESORTES = { zoom: [125, 17.8], foco: [150, 21], filtro: [180, 26] } as const;

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const suave = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export interface Resorte { x: number; v: number; meta: number; k: number; c: number }
export const resorte = (x: number, [k, c]: readonly [number, number]): Resorte => ({ x, v: 0, meta: x, k, c });
export function avanza(r: Resorte, h: number) { r.v += (r.k * (r.meta - r.x) - r.c * r.v) * h; r.x += r.v * h; }
export const reposo = (r: Resorte) => Math.abs(r.v) < 0.002 && Math.abs(r.meta - r.x) < 0.0008;
export const dosd = (n: number) => String(n).padStart(2, '0');
export const hora = (h: number) => `${dosd(Math.floor(h + 1e-6))}:${dosd(Math.round((h % 1) * 60) % 60)}`;
export const h12 = (h: number) => { const H = Math.floor(h + 1e-6), M = Math.round((h % 1) * 60) % 60; return `${((H + 11) % 12) + 1}:${dosd(M)} ${H < 12 ? 'a. m.' : 'p. m.'}`; };
export const plural = (n: number, s: string, p: string) => (n === 0 ? 'Sin tareas' : `${n} ${n === 1 ? s : p}`);
/** «#rrggbb» o «rgb(r, g, b)» → [r, g, b] */
export const rgb = (h: string): [number, number, number] => {
  const m = h.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
  if (m) return [Math.round(Number(m[1])), Math.round(Number(m[2])), Math.round(Number(m[3]))];
  const c = h.match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/); // así devuelve el navegador un color-mix()
  if (c) return [Math.round(Number(c[1]) * 255), Math.round(Number(c[2]) * 255), Math.round(Number(c[3]) * 255)];
  return [parseInt(h.slice(1, 3), 16) || 0, parseInt(h.slice(3, 5), 16) || 0, parseInt(h.slice(5, 7), 16) || 0];
};
/** Cualquier color resuelto → «rgb(r, g, b)» (el canvas no siempre entiende color(srgb …)). */
export const aRgb = (h: string) => { const a = h.match(/(?:\/|,)\s*([\d.]+)\s*\)$/); const [r, g, b] = rgb(h); return a && Number(a[1]) < 1 ? `rgba(${r},${g},${b},${a[1]})` : `rgb(${r},${g},${b})`; };
/** Hora corta para el eje: «6 a. m.» (o «6a» si no cabe) */
export const hEje = (h: number, corto = false) => { const H = Math.floor(h); return corto ? `${H % 12 || 12}${H < 12 ? 'a' : 'p'}` : `${H % 12 || 12} ${H < 12 ? 'a. m.' : 'p. m.'}`; };
export const mezcla = (a: number[], b: number[], t: number) => `rgb(${Math.round(lerp(a[0]!, b[0]!, t))},${Math.round(lerp(a[1]!, b[1]!, t))},${Math.round(lerp(a[2]!, b[2]!, t))})`;

/** Un evento en el plano: la tarea con su categoría (0–5), horas en decimales (null = sin hora) y su columna si se solapa. */
export interface Ev { id: number; c: number; t: string; ini: number | null; fin: number; lugar: string; hecha: boolean; alta: boolean; col: number; cols: number; tarea: Tarea }
export interface Dia { m: number; d: number; wd: number; ev: Ev[] }

/** El calendario de un año: días por mes y la columna (lunes = 0) del día 1. */
export function calendario(anio: number) {
  const ndias = Array.from({ length: 12 }, (_, m) => new Date(anio, m + 1, 0).getDate());
  const prim = Array.from({ length: 12 }, (_, m) => (new Date(anio, m, 1).getDay() + 6) % 7);
  return { anio, ndias, prim };
}
export type Cal = ReturnType<typeof calendario>;

/** Tareas → días del año, con las columnas de las que se solapan (para repartirse el ancho en el bloque). */
export function creaDias(cal: Cal, tareas: Tarea[]): Dia[][] {
  const por = new Map<string, Tarea[]>();
  for (const t of tareas) { if (Number(t.fecha.slice(0, 4)) !== cal.anio) continue; const k = t.fecha; por.set(k, [...(por.get(k) ?? []), t]); }
  return cal.ndias.map((nd, m) => Array.from({ length: nd }, (_, i) => {
    const d = i + 1, k = `${cal.anio}-${dosd(m + 1)}-${dosd(d)}`;
    const ev: Ev[] = (por.get(k) ?? []).map((t) => {
      const ini = t.hora ? Number(t.hora.slice(0, 2)) + Number(t.hora.slice(3, 5)) / 60 : null;
      return { id: t.id, c: Math.max(0, (CATEGORIAS_TAREA as readonly string[]).indexOf(t.categoria)), t: t.titulo, ini, fin: (ini ?? 0) + (t.duracion || 30) / 60,
        lugar: t.paciente ?? t.asignado_nombre ?? '', hecha: t.completada, alta: t.prioridad === 'alta', col: 0, cols: 1, tarea: t };
    });
    ev.sort((a, b) => (a.ini ?? -1) - (b.ini ?? -1));
    // columnas: las con hora se reparten si se solapan; las sin hora van lado a lado en su franja de arriba
    const sin = ev.filter((e) => e.ini == null);
    sin.forEach((e, j) => { e.col = j; e.cols = sin.length; });
    let grupo: Ev[] = [], fin = -1;
    const ult: number[] = [];
    const cierra = () => { const kk = grupo.reduce((x, e) => Math.max(x, e.col + 1), 1); grupo.forEach((e) => { e.cols = kk; }); grupo = []; };
    for (const e of ev.filter((x) => x.ini != null)) {
      if (e.ini! >= fin) { cierra(); ult.length = 0; }
      let c = ult.findIndex((f) => f <= e.ini!); if (c < 0) c = ult.length;
      ult[c] = e.fin; e.col = c; grupo.push(e); fin = Math.max(fin, e.fin);
    }
    cierra();
    return { m, d, wd: (cal.prim[m]! + d - 1) % 7, ev };
  }));
}

/** Medidas del lienzo y del plano (en pantallas estrechas, los meses van en dos columnas). */
export interface Vista { Vw: number; Vh: number; cols: number; PW: number; PH: number }
export const bloque = (V: Vista, m: number) => ({ x: (m % V.cols) * (MW + GX), y: Math.floor(m / V.cols) * (MH + GY) });
export const izq = (V: Vista) => (V.Vw < 700 ? 40 : 66);
export const der = (V: Vista) => (V.Vw < 700 ? 8 : 24);
export const celdaDe = (cal: Cal, f: { m: number; d: number }) => { const i = cal.prim[f.m]! + f.d - 1; return { col: i % 7, row: Math.floor(i / 7) }; };
export interface Cam { sx: number; sy: number; cx: number; cy: number; ox: number; oy: number }

// el encuadre de cada escala para un día de foco
export function nivelCam(V: Vista, cal: Cal, l: number, f: { m: number; d: number }): Cam {
  const b = bloque(V, f.m), { col, row } = celdaDe(cal, f);
  if (l === 0) { const s = Math.min((V.Vw - 36) / V.PW, (V.Vh - 28) / V.PH); return { sx: s, sy: s, cx: V.PW / 2, cy: V.PH / 2, ox: 0, oy: 0 }; }
  if (l === 1) { const s = Math.min((V.Vw - 60) / MW, (V.Vh - 24) / MH); return { sx: s, sy: s, cx: b.x + MW / 2, cy: b.y + MH / 2, ox: 0, oy: 0 }; }
  const util = V.Vw - izq(V) - der(V), sy = (V.Vh - 30) / CH, ox = (izq(V) - der(V)) / 2;
  if (l === 2) return { sx: util / MW, sy, cx: b.x + MW / 2, cy: b.y + HH + (row + 0.5) * CH, ox, oy: 0 };
  return { sx: util / CW, sy, cx: b.x + (col + 0.5) * CW, cy: b.y + HH + (row + 0.5) * CH, ox, oy: 0 };
}
const peso = (a: number, b: number, s: number, t: number) => (Math.abs(1 / a - 1 / b) < 1e-4 ? t : (1 / a - 1 / s) / (1 / a - 1 / b));
export function camara(V: Vista, cal: Cal, z: number, foco: { m: number; d: number }, offX: number, offY: number): Cam {
  const i = clamp(Math.floor(z), 0, 2), t = z - i;
  const a = nivelCam(V, cal, i, foco), b = nivelCam(V, cal, i + 1, foco);
  const sx = Math.exp(lerp(Math.log(a.sx), Math.log(b.sx), t)), sy = Math.exp(lerp(Math.log(a.sy), Math.log(b.sy), t));
  return { sx, sy, cx: lerp(a.cx, b.cx, peso(a.sx, b.sx, sx, t)) + offX, cy: lerp(a.cy, b.cy, peso(a.sy, b.sy, sy, t)) + offY, ox: lerp(a.ox, b.ox, t), oy: lerp(a.oy, b.oy, t) };
}

/** Qué día hay bajo un punto de la pantalla. */
export function bajo(V: Vista, cal: Cal, px: number, py: number, c: Cam) {
  const x = (px - V.Vw / 2 - c.ox) / c.sx + c.cx, y = (py - V.Vh / 2 - c.oy) / c.sy + c.cy;
  let mejor = 0, dm = 1e9;
  for (let m = 0; m < 12; m++) { const b = bloque(V, m), dx = Math.max(b.x - x, 0, x - b.x - MW), dy = Math.max(b.y - y, 0, y - b.y - MH), d = dx * dx + dy * dy; if (d < dm) { dm = d; mejor = m; } }
  const b = bloque(V, mejor), cx = (x - b.x) / CW, cy = (y - b.y - HH) / CH;
  const col = clamp(Math.floor(cx), 0, 6), row = clamp(Math.floor(cy), 0, 5);
  const n = row * 7 + col - cal.prim[mejor]! + 1, val = n >= 1 && n <= cal.ndias[mejor]!;
  return { m: mejor, d: clamp(n, 1, cal.ndias[mejor]!), dentro: dm === 0 && cx >= 0 && cx < 7 && cy >= 0 && cy < 6 && val };
}
