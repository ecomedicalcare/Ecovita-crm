import { createElement, lazy, type ComponentType } from 'react';
import { EVENTO_TELON, telonActivo } from '@/lib/telon';

/**
 * Cada pantalla va en su propio archivo (la web inicial sigue siendo liviana). Se descarga de tres maneras
 * (docs/plan-rendimiento.md, fase 1):
 * - la pantalla que se abre, apenas arranca la app, en paralelo con la sesión (marco/arranque.ts);
 * - la del enlace que se señala con el cursor, el teclado o el dedo (marco/precarga.ts);
 * - las demás, de a tres y con el equipo libre, después de que la pantalla actual terminó de cargar (precargarModulos).
 * Así cada módulo abre al instante sin que la descarga de todos compita con el que se está abriendo.
 */
type Traer = () => Promise<unknown>;
const traerDe = new WeakMap<ComponentType, Traer>();
const listaDe = new WeakMap<ComponentType, () => boolean>();

export function cargar<T extends Record<string, ComponentType>>(importar: () => Promise<T>, nombre: keyof T): ComponentType {
  let lista: ComponentType | null = null;
  let vuelo: Promise<ComponentType> | null = null;
  const traer = () => (vuelo ??= importar().then((m) => (lista = m[nombre] as ComponentType)).catch((e: unknown) => { vuelo = null; throw e; }));
  const Perezosa = lazy(() => traer().then((c) => ({ default: c })));
  // Ya descargada (precarga): se dibuja directo, sin pasar por el esqueleto ni un cuadro en blanco
  function Pagina() {
    return createElement(lista ?? Perezosa);
  }
  traerDe.set(Pagina, traer);
  listaDe.set(Pagina, () => lista !== null);
  return Pagina;
}

/** ¿La pantalla ya bajó? (se dibuja sin esqueleto: lo usa la transición de la fila a la ficha del paciente) */
export const pantallaLista = (Pagina: ComponentType) => listaDe.get(Pagina)?.() ?? false;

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

/**
 * Descarga en cola y con el equipo libre las pantallas dadas (una vez por sesión del navegador). REN-305: solo las que el
 * usuario puede abrir (modulos/precargables.ts) y solo en red rápida: con ahorro de datos o red 3g o peor se baja
 * únicamente lo que se abre o se señala. Sin el dato de la red (Safari, Firefox) se precarga como antes.
 */
export function precargarModulos(paginas: ComponentType[]) {
  if (precargado) return;
  precargado = true;
  const con = (navigator as Navigator & { connection?: Conexion }).connection;
  if (con?.saveData || (con?.effectiveType && con.effectiveType !== '4g')) return;
  const ric = (window as Ventana).requestIdleCallback?.bind(window) ?? ((fn: () => void) => window.setTimeout(fn, 200));
  const cola = paginas.map((p) => traerDe.get(p)).filter((t): t is Traer => !!t);
  const siguiente = (): void => {
    const traer = cola.shift();
    if (traer) ric(() => void traer().catch(() => undefined).finally(siguiente));
  };
  let ya = false;
  const arrancar = () => !ya && (ya = true) && window.setTimeout(() => { for (let i = 0; i < A_LA_VEZ; i++) siguiente(); }, ESPERA_MS);
  // Con el telón puesto se cuenta desde que termina de abrirse (28-dic-2026): antes la cola arrancaba justo cuando el
  // telón se iba y competía con la entrada al sistema y con lo primero que se tocaba
  const empezar = () => {
    if (!telonActivo()) return arrancar();
    const seguro = window.setTimeout(arrancar, 4000);
    window.addEventListener(EVENTO_TELON, () => { window.clearTimeout(seguro); arrancar(); }, { once: true });
  };
  if (document.readyState === 'complete') empezar();
  else window.addEventListener('load', empezar, { once: true });
}
