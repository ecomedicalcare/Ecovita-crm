import { SECCIONES_EVAL } from '@ecovita/shared';
import { sinMovimiento } from '@/kit';

/** Título de cada sección por su clave y el salto a ella (la altura que tapa la cabecera la pone `scroll-mt` en Seccion). */
export const TITULO_SEC: Record<string, string> = Object.fromEntries(SECCIONES_EVAL.map(([id, t]) => [id, t]));
export const irSeccion = (id: string) => document.getElementById(`sec-${id}`)?.scrollIntoView({ behavior: sinMovimiento() ? 'auto' : 'smooth', block: 'start' });
