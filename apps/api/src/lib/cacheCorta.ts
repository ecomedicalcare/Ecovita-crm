/**
 * cap-2 (docs/plan-capacidad.md, LAT-011): caché corta, en la memoria del proceso, para lecturas que son IGUALES para
 * todos los usuarios de la clínica (catálogos, opciones de filtros, conteos generales). Reglas:
 * - Solo para datos que no dependen de quién pide: nada filtrado por usuario, permiso, médico ni dueño. El permiso de la
 *   ruta lo revisa conAuth ANTES de leer la caché, así que nadie ve lo que su permiso no le deja.
 * - La clave empieza por el módulo («pacientes:stats:12s»). CUALQUIER escritura que responda bien en la API borra
 *   toda la caché (conAuth → olvidarPorEscritura): un cobro en Ventas cambia la Agenda, una HC cambia los conteos de
 *   Pacientes… y equivocarse ahí es peor que recalcular (P0, seguridad del paciente). Lo que entra por otro camino (una
 *   reserva pública, una tarea programada u otro proceso en cap-3) se ve como mucho `ms` después.
 * - No cambia el «no-store» de las respuestas: esto es memoria del servidor, nunca caché del navegador ni de un proxy.
 * - Varias peticiones a la vez comparten un mismo cálculo; un error no se guarda.
 * - Hoy cada instalación tiene una sola empresa (una base). Si llega el multiempresa (plan-escritorio-offline §6), la
 *   clave tiene que llevar la empresa para no mezclar sus datos.
 */
const guardado = new Map<string, { hasta: number; v: unknown }>();
const enVuelo = new Map<string, Promise<unknown>>();
const MAX = 500;
/** Sube con cada escritura: una lectura que empezó antes de un cambio no deja guardado el dato viejo. */
let generacion = 0;

export async function cacheCorta<T>(clave: string, ms: number, fn: () => Promise<T>): Promise<T> {
  if (!clave.includes(':')) throw new Error('cacheCorta: la clave empieza por «módulo:»');
  const g = guardado.get(clave);
  if (g && g.hasta > Date.now()) return g.v as T;
  const vuelo = enVuelo.get(clave);
  if (vuelo) return vuelo as Promise<T>;
  const gen = generacion;
  const p: Promise<T> = fn().then((v) => {
    if (gen === generacion) {
      if (guardado.size >= MAX) guardado.delete(guardado.keys().next().value as string);
      guardado.set(clave, { hasta: Date.now() + ms, v });
    }
    return v;
  }).finally(() => { if (enVuelo.get(clave) === p) enVuelo.delete(clave); });
  enVuelo.set(clave, p);
  return p;
}

/** Lo llama conAuth después de una escritura que salió bien: todo se vuelve a calcular en la próxima lectura. */
export function olvidarPorEscritura() {
  generacion++;
  guardado.clear();
  enVuelo.clear();
}
