import type { Tarea } from '@ecovita/shared';
import type { Resorte } from './base';

/** Lo que el calendario le pide a la página (los mismos «manos» que tenía Época: crear, abrir, mover y acciones). */
export interface Manos {
  alAbrir: (t: Tarea, rect: DOMRect) => void;
  /** Crear con el formulario completo (botón Nueva, tecla N). */
  alCrear: (fecha: string, hora: string | null, dur?: number) => void;
  /** Crear en el sitio (como el CRM): la tarjeta ya está en el calendario con su nombre; solo falta guardarla. */
  alCrearRapido: (fecha: string, hora: string | null, dur: number, titulo: string, categoria: string) => Promise<unknown>;
  alMover: (t: Tarea, fecha: string, hora: string | null | undefined, dur?: number) => Promise<unknown>;
  /** Teclado sobre la tarea elegida: Espacio = hecha / reabrir, Supr = eliminar. */
  alAccion: (t: Tarea, a: 'hecha' | 'eliminar') => void;
}

/** Una tarea en la rejilla: día (columna), inicio y duración en minutos, título y categoría (el color). */
export interface Modelo { id: number; t: Tarea; dia: number; ini: number; dur: number; titulo: string; color: string; hecha: boolean; fija: boolean }

export interface Vista {
  m: Modelo; el: HTMLElement; tEl: HTMLElement; hEl: HTMLElement; pag: Pagina;
  x: Resorte; y: Resorte; w: Resorte; h: Resorte; s: Resorte;
  r: number; col: number; cols: number; libre: boolean; sale: boolean;
  lx: number; ly: number; lw: number; lh: number;
  _t?: string; _w?: number; _h?: number; _est?: boolean;
}

export interface Pagina {
  inicio: number; el: HTMLElement; cuerpo: HTMLElement; eventos: HTMLElement; sitio: HTMLElement; fantasma: HTMLElement; globo: HTMLElement;
  sinHora: HTMLElement; vistas: Vista[]; ahora: HTMLElement | null; ahoraSobre: HTMLElement | null; idxHoy: number;
  _gt?: number;
}

export interface Gesto {
  tipo: 'mueve' | 'estira' | 'crea'; v: Vista | null; id: number; x0: number; y0: number; activo: boolean; touch: boolean;
  ox: number; oy: number; dy0: number; dia: number; m0: number; timer: number; orig: { dia: number; ini: number; dur: number } | null;
  /** Al crear: el fantasma del dibujo (ini y dur en minutos). */
  nuevo?: { ini: number; dur: number };
}

export interface Opciones {
  /** 1 = Día · 7 = Semana. */
  ndias: 1 | 7;
  abre: number; cierra: number; paso: number; minimo: number;
  manos: Manos;
  /** Al cambiar de período (para la cabecera de React). */
  alPeriodo: (inicio: number, ndias: number) => void;
}

/** El estado compartido por las piezas del motor (pagina.ts, efectos.ts, gestos.ts y motor.ts). */
export interface Ctx {
  o: Opciones; raiz: HTMLElement; viewport: HTMLElement; vivo: HTMLElement;
  G: { pxMin: number; colW: number; ancho: number };
  MIN0: number; MIN1: number; reduce: boolean; hoyN: number;
  pag: Pagina | null; inicio: number; trans: boolean; ocultos: Set<string>; g: Gesto | null;
  tareas: Tarea[];
  anuncia: (s: string) => void; luego: (fn: () => void, ms: number) => number;
  yDe: (min: number) => number;
}
