import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ErrorApi } from './api';

/**
 * Caché de datos en memoria (solo en memoria: al cerrar la pestaña o la sesión desaparece; nunca en localStorage, por
 * los datos de pacientes). Estrategia «mostrar lo guardado y actualizar por detrás»:
 *   const { datos, cargando, error, recargar } = useConsulta('perfil', (señal) => leerPerfil(señal));
 * - Si ya hay un dato para esa clave se muestra al instante y, si tiene más de `frescoMs`, se vuelve a pedir sin
 *   esqueleto. `cargando` solo es true la primera vez (cuando todavía no hay nada que mostrar).
 * - Dos pantallas que piden la misma clave a la vez comparten una sola petición.
 * - invalidar('perfil') marca como viejas todas las claves que empiezan así (se vuelven a pedir si están en pantalla).
 * - precargar(clave, pedir) la trae por adelantado (al pasar el cursor por el menú).
 * - limpiarConsultas() la vacía al cerrar sesión. Guarda como máximo MAX entradas (se descartan las menos usadas).
 */
interface Entrada {
  datos: unknown;
  error: string | null;
  /** Cuándo llegó el dato (0 = viejo: hay que volver a pedirlo). */
  en: number;
  uso: number;
  /** Sube cuando el dato cambia en el sitio (editarConsultas), para que la pantalla se vuelva a pintar. */
  cambio: number;
  vuelo: Promise<void> | null;
  /** Se invalidó con la petición en camino: lo que traiga puede ser viejo y se vuelve a pedir. */
  sucia?: boolean;
  oyentes: Set<() => void>;
}
type Pedir<T> = (senal?: AbortSignal) => Promise<T>;

const MAX = 60;
const FRESCO_MS = 15_000;
const cache = new Map<string, Entrada>();
let reloj = 0;

function entrada(clave: string): Entrada {
  let e = cache.get(clave);
  if (!e) {
    e = { datos: undefined, error: null, en: 0, uso: ++reloj, cambio: 0, vuelo: null, oyentes: new Set() };
    cache.set(clave, e);
    if (cache.size > MAX) {
      // Se va la menos usada que nadie está mirando
      const sobra = [...cache.entries()].filter(([, x]) => x.oyentes.size === 0 && !x.vuelo).sort((a, b) => a[1].uso - b[1].uso)[0];
      if (sobra) cache.delete(sobra[0]);
    }
  }
  e.uso = ++reloj;
  return e;
}
/** Mensajes de error que vinieron de un 403: con ellos `Vacio` no ofrece «Reintentar» (EST-005). */
export const sinPermiso = new Set<string>();
const avisar = (e: Entrada) => e.oyentes.forEach((f) => f());

function traer<T>(clave: string, pedir: Pedir<T>): Promise<void> {
  const e = entrada(clave);
  if (e.vuelo) return e.vuelo;
  e.vuelo = pedir()
    .then((d) => {
      e.datos = d;
      e.error = null;
      e.en = Date.now();
    })
    .catch((x: unknown) => {
      e.error = x instanceof Error ? x.message : 'No se pudo cargar.';
      // EST-005: sin permiso, reintentar no sirve; la pantalla lo sabe por esta marca
      if (x instanceof ErrorApi && x.status === 403) sinPermiso.add(e.error);
    })
    .finally(() => {
      e.vuelo = null;
      avisar(e);
      if (e.sucia) {
        e.sucia = false;
        e.en = 0;
        revalidadores.get(clave)?.forEach((f) => f());
      }
    });
  return e.vuelo;
}

/** Trae una clave por adelantado si no está o está vieja (no hace nada si ya viene en camino). */
export function precargar<T>(clave: string, pedir: Pedir<T>, frescoMs = FRESCO_MS) {
  const e = entrada(clave);
  if (e.datos === undefined || Date.now() - e.en > frescoMs) void traer(clave, pedir);
}

const revalidadores = new Map<string, Set<() => void>>();
/** Marca como viejas las claves que empiezan por el prefijo; las que están en pantalla se vuelven a pedir.
 *  `excepto` deja fuera uno o varios prefijos (la ficha de un registro recién borrado, que daría 404; los catálogos). */
export function invalidar(prefijo: string, excepto?: string | string[]) {
  const fuera = excepto === undefined ? [] : Array.isArray(excepto) ? excepto : [excepto];
  for (const [k, e] of cache) {
    if (!k.startsWith(prefijo) || fuera.some((x) => k === x || k.startsWith(`${x}/`) || k.startsWith(`${x}?`))) continue;
    e.en = 0;
    e.sucia = !!e.vuelo;
    revalidadores.get(k)?.forEach((f) => f());
  }
}

// ui-3 D5: al volver a la pestaña, lo que está en pantalla y ya no está fresco se vuelve a pedir (sin «tirar para refrescar»).
if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    for (const [k, set] of revalidadores) {
      const e = cache.get(k);
      if (e && Date.now() - e.en > FRESCO_MS) set.forEach((f) => f());
    }
  });
// Al volver la red se pide de nuevo lo que quedó en error o viejo: antes la pantalla seguía en «Sin conexión» (EST-003)
if (typeof window !== 'undefined')
  window.addEventListener('online', () => {
    for (const [k, set] of revalidadores) {
      const e = cache.get(k);
      if (!e || e.error || Date.now() - e.en > FRESCO_MS) set.forEach((f) => f());
    }
  });

/**
 * cap-2 (LAT-005): una sola petición que trae varias claves a la vez (p. ej. /api/agenda/pantalla). Se pide solo si
 * faltan o están viejas al menos `minimo` de las claves; las que ya vienen en camino o están al día no se tocan. Cada
 * clave queda «en vuelo» con esa petición, así la pantalla que la lee espera en vez de pedirla aparte. Si la petición
 * falla o una parte no viene (sin permiso), esa clave se pide sola como siempre: nunca se queda cargando.
 */
export function sembrar(claves: string[], pedir: () => Promise<Record<string, unknown>>, minimo = 2, frescoMs = FRESCO_MS): boolean {
  const faltan = [...new Set(claves)].filter((k) => {
    const e = entrada(k);
    return !e.vuelo && (e.datos === undefined || Date.now() - e.en > frescoMs);
  });
  if (faltan.length < minimo) return false;
  const todo = pedir();
  for (const k of faltan) {
    const e = entrada(k);
    let vino = false;
    e.vuelo = todo
      .then((r) => {
        if (r[k] === undefined || r[k] === null) return;
        vino = true;
        e.datos = r[k];
        e.error = null;
        e.en = Date.now();
      })
      .catch(() => undefined)
      .finally(() => {
        e.vuelo = null;
        avisar(e);
        if (!vino) revalidadores.get(k)?.forEach((f) => f());
      });
  }
  return true;
}

/**
 * LAT-018 (cap-2): cambia en el sitio lo guardado de todas las claves que empiezan por el prefijo (la fila que se acaba
 * de mover o marcar), sin volver a pedir la pantalla. `fn` devuelve el dato nuevo o undefined para dejarlo igual.
 */
export function editarConsultas<T>(prefijo: string, fn: (datos: T) => T | undefined) {
  for (const [k, e] of cache) {
    if (!k.startsWith(prefijo) || e.datos === undefined) continue;
    const nuevo = fn(e.datos as T);
    if (nuevo === undefined) continue;
    e.datos = nuevo;
    e.cambio++;
    avisar(e);
  }
}

/** Lee lo guardado sin pedirlo (p. ej. la identidad de los impresos, que llega con el marco). */
export const leerConsulta = <T,>(clave: string): T | undefined => cache.get(clave)?.datos as T | undefined;

/** Escribe un dato directamente (p. ej. la respuesta de guardar ya trae el registro actualizado). */
export function ponerConsulta<T>(clave: string, datos: T) {
  const e = entrada(clave);
  e.datos = datos;
  e.error = null;
  e.en = Date.now();
  avisar(e);
}

export function limpiarConsultas() {
  for (const e of cache.values()) {
    e.datos = undefined;
    e.error = null;
    e.en = 0;
    avisar(e);
  }
  for (const [k, e] of cache) if (e.oyentes.size === 0) cache.delete(k);
}

interface Opciones {
  /** Tiempo durante el cual el dato se considera al día y no se vuelve a pedir al entrar (15 s por defecto). */
  frescoMs?: number;
  /** Vuelve a pedirlo cada tantos ms mientras la pantalla está abierta y visible (y no hay un modal abierto). */
  cadaMs?: number;
  /** false = todavía no pedir (falta un dato del que depende). */
  activa?: boolean;
  /** Listas con filtros: mientras llega la clave nueva se sigue viendo lo anterior (sin parpadeo al buscar o paginar). */
  mantener?: boolean;
}

export function useConsulta<T>(clave: string, pedir: Pedir<T>, o: Opciones = {}) {
  const { frescoMs = FRESCO_MS, cadaMs, activa = true, mantener = false } = o;
  const previo = useRef<unknown>(undefined);
  const fn = useRef(pedir);
  fn.current = pedir;
  const suscribir = useCallback(
    (alCambiar: () => void) => {
      const e = entrada(clave);
      e.oyentes.add(alCambiar);
      return () => void e.oyentes.delete(alCambiar);
    },
    [clave],
  );
  const e = useSyncExternalStore(suscribir, () => {
    const x = entrada(clave);
    return `${x.en}|${x.cambio}|${x.error ?? ''}|${x.vuelo ? 1 : 0}|${x.datos === undefined ? 0 : 1}`;
  });
  void e;
  const actual = entrada(clave);

  const recargar = useCallback(() => traer(clave, (s) => fn.current(s)), [clave]);
  useEffect(() => {
    if (!activa) return;
    const x = entrada(clave);
    if (x.datos === undefined || Date.now() - x.en > frescoMs) void recargar();
    const set = revalidadores.get(clave) ?? new Set();
    revalidadores.set(clave, set);
    const re = () => void recargar();
    set.add(re);
    // No refresca con un modal abierto (no cambia lo que la persona está mirando o editando), como el PHP
    const id = cadaMs ? window.setInterval(() => !document.hidden && !document.querySelector('.ck-modal-ov') && void recargar(), cadaMs) : 0;
    return () => {
      set.delete(re);
      if (!set.size) revalidadores.delete(clave);
      if (id) window.clearInterval(id);
    };
  }, [clave, activa, frescoMs, cadaMs, recargar]);

  if (actual.datos !== undefined) previo.current = actual.datos;
  const datos = (actual.datos ?? (mantener ? previo.current : undefined)) as T | undefined;
  return {
    datos,
    /** Solo la primera vez: aún no hay nada guardado que mostrar. */
    cargando: datos === undefined && !actual.error,
    /** Hay una petición en curso (también cuando se actualiza por detrás). */
    actualizando: !!actual.vuelo,
    error: datos === undefined ? actual.error : null,
    /** Hora (ms) de la última respuesta, para «Actualizado hace…» (0 si aún no llegó ninguna). */
    en: actual.en,
    recargar,
  };
}

/** Estado de una vista (filtros, búsqueda, página) que se conserva al salir del módulo y volver, durante la sesión. */
const vistas = new Map<string, unknown>();
export function estadoVista<T>(clave: string, inicial: T): T {
  return vistas.has(clave) ? (vistas.get(clave) as T) : inicial;
}
export const guardarVista = <T,>(clave: string, valor: T) => void vistas.set(clave, valor);
export const limpiarVistas = () => vistas.clear();

/** useState que recuerda su valor por clave: const [f, setF] = useVista('pacientes', { q: '', pagina: 1 }). */
export function useVista<T>(clave: string, inicial: T): [T, (v: T | ((a: T) => T)) => void] {
  const [v, setV] = useState<T>(() => estadoVista(clave, inicial));
  const poner = useCallback(
    (n: T | ((a: T) => T)) =>
      setV((a) => {
        const x = typeof n === 'function' ? (n as (a: T) => T)(a) : n;
        guardarVista(clave, x);
        return x;
      }),
    [clave],
  );
  return [v, poner];
}
