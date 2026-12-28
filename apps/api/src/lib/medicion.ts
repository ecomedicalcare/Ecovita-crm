import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * cap-1 (docs/plan-capacidad.md, LAT-014): cuánto tarda cada petición y en qué se va el tiempo, también en producción.
 * - Cada consulta a PostgreSQL suma su tiempo a la petición que la hizo (AsyncLocalStorage: no se mezclan peticiones
 *   que corren a la vez) y la respuesta lleva `Server-Timing` (auth, db con el número de consultas, total), que se ve en
 *   F12 → Red → Tiempos. Solo tiempos: nunca datos, rutas con ids ni nombres de tablas.
 * - Las últimas 200 peticiones de cada ruta quedan en memoria para el resumen de /api/health (p50, p95, lentas).
 */
export interface Medida { db: number; n: number }
const almacen = new AsyncLocalStorage<Medida>();

export const conMedida = <T,>(m: Medida, fn: () => Promise<T>) => almacen.run(m, fn);

/** Lo llama lib/pg.ts al terminar cada consulta. */
export function anotarConsulta(ms: number) {
  const m = almacen.getStore();
  if (m) { m.db += ms; m.n++; }
}

export const encabezadoTiempos = (auth: number, m: Medida, total: number) =>
  `auth;dur=${auth.toFixed(1)}, db;dur=${m.db.toFixed(1)};desc="${m.n} consultas", total;dur=${total.toFixed(1)}`;

/** Ruta sin ids (/api/pacientes/123/ficha → /api/pacientes/:id/ficha), para agrupar y para no guardar datos. */
export const rutaGenerica = (ruta: string) => ruta.replace(/\/\d+(?=\/|$)/g, '/:id').replace(/\/[0-9a-f-]{32,36}(?=\/|$)/gi, '/:uuid');

const VENTANA = 200, MAX_RUTAS = 400;
const tiempos = new Map<string, { ms: number[]; i: number; lentas: number }>();
export const UMBRAL_LENTA_MS = 500;

export function registrarTiempo(clave: string, ms: number) {
  let t = tiempos.get(clave);
  if (!t) {
    if (tiempos.size >= MAX_RUTAS) return;
    t = { ms: [], i: 0, lentas: 0 };
    tiempos.set(clave, t);
  }
  if (t.ms.length < VENTANA) t.ms.push(ms); else { t.ms[t.i] = ms; t.i = (t.i + 1) % VENTANA; }
  if (ms > UMBRAL_LENTA_MS) t.lentas++;
}

const percentil = (orden: number[], p: number) => orden[Math.min(orden.length - 1, Math.floor(orden.length * p))] ?? 0;

/** Resumen por ruta, de la más lenta (p95) a la más rápida. */
export function resumenTiempos(limite = 30) {
  const filas = [...tiempos.entries()].map(([ruta, t]) => {
    const o = [...t.ms].sort((a, b) => a - b);
    return { ruta, n: o.length, p50: Math.round(percentil(o, 0.5)), p95: Math.round(percentil(o, 0.95)), lentas: t.lentas };
  });
  return filas.sort((a, b) => b.p95 - a.p95).slice(0, limite);
}
