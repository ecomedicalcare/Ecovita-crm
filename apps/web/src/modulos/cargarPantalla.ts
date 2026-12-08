import { createElement, lazy, type ComponentType } from 'react';

/**
 * Cada pantalla va en su propio archivo (la web inicial sigue siendo liviana). Se descarga de tres maneras
 * (docs/plan-rendimiento.md, fase 1):
 * - la pantalla que se abre, apenas arranca la app, en paralelo con la sesión (marco/arranque.ts);
 * - la del enlace que se señala con el cursor, el teclado o el dedo (marco/precarga.ts);
 * - las demás, de a tres y con el equipo libre, después de que la pantalla actual terminó de cargar (precargarModulos).
 * Así cada módulo abre al instante sin que la descarga de todos compita con el que se está abriendo.
 */
type Traer = () => Promise<unknown>;
const importadores: Traer[] = [];
const traerDe = new WeakMap<ComponentType, Traer>();

export function cargar<T extends Record<string, ComponentType>>(importar: () => Promise<T>, nombre: keyof T): ComponentType {
  let lista: ComponentType | null = null;
  let vuelo: Promise<ComponentType> | null = null;
  const traer = () => (vuelo ??= importar().then((m) => (lista = m[nombre] as ComponentType)).catch((e: unknown) => { vuelo = null; throw e; }));
  importadores.push(traer);
  const Perezosa = lazy(() => traer().then((c) => ({ default: c })));
  // Ya descargada (precarga): se dibuja directo, sin pasar por el esqueleto ni un cuadro en blanco
  function Pagina() {
    return createElement(lista ?? Perezosa);
  }
  traerDe.set(Pagina, traer);
  return Pagina;
}

/** Empieza a descargar la pantalla (si no está ya en camino o descargada). */
export function traerPantalla(Pagina: ComponentType) {
  void traerDe.get(Pagina)?.().catch(() => undefined);
}

type Ventana = Window & { requestIdleCallback?: (fn: () => void) => number };
type Conexion = { saveData?: boolean; effectiveType?: string };
/** Tiempo tras la carga de la página antes de empezar a bajar las demás pantallas: la actual pide sus datos primero. */
const ESPERA_MS = 1200;
/** Descargas simultáneas de la cola: pocas, para no quitarle la red a lo que se está usando. */
const A_LA_VEZ = 3;
let precargado = false;

/** Descarga las demás pantallas, en cola y con el equipo libre (una vez por sesión del navegador). */
export function precargarModulos() {
  if (precargado) return;
  precargado = true;
  // Ahorro de datos o red muy lenta: solo se baja lo que se abre o se señala
  const con = (navigator as Navigator & { connection?: Conexion }).connection;
  if (con?.saveData || /2g/.test(con?.effectiveType ?? '')) return;
  const ric = (window as Ventana).requestIdleCallback?.bind(window) ?? ((fn: () => void) => window.setTimeout(fn, 200));
  const cola = [...importadores];
  const siguiente = (): void => {
    const traer = cola.shift();
    if (traer) ric(() => void traer().catch(() => undefined).finally(siguiente));
  };
  const empezar = () => window.setTimeout(() => { for (let i = 0; i < A_LA_VEZ; i++) siguiente(); }, ESPERA_MS);
  if (document.readyState === 'complete') empezar();
  else window.addEventListener('load', empezar, { once: true });
}
