import { useSyncExternalStore } from 'react';
import { hora12 } from '../../lib/horas';
import { INGLES, PATRONES_INGLES } from './ingles';

/**
 * Tanda L (29-dic-2026): la reserva pública en español o en inglés. El texto se escribe en español, como siempre, y
 * `t()` lo cambia por su traducción de `ingles.ts` cuando el paciente elige English (si falta, queda en español).
 * Se recuerda en este equipo; `?lang=en` o un navegador en inglés lo abren en inglés la primera vez.
 */
export type Idioma = 'es' | 'en';
const CLAVE = 'ecognia:reserva:idioma';

function inicial(): Idioma {
  if (typeof window === 'undefined') return 'es';
  const q = new URLSearchParams(window.location.search).get('lang');
  if (q === 'en' || q === 'es') return q;
  try {
    const g = localStorage.getItem(CLAVE);
    if (g === 'en' || g === 'es') return g;
  } catch {
    /* sin almacenamiento: se usa el del navegador */
  }
  return navigator.language?.toLowerCase().startsWith('en') ? 'en' : 'es';
}

/** La prueba de Configuración usa estas piezas dentro del CRM: ahí siempre en español, sin tocar el idioma de la página. */
const EN_CRM = typeof window !== 'undefined' && window.location.pathname.startsWith('/configuracion');
let actual: Idioma = EN_CRM ? 'es' : inicial();
if (typeof document !== 'undefined' && !EN_CRM) document.documentElement.lang = actual;
const avisos = new Set<() => void>();

export const idioma = () => actual;
export const enIngles = () => actual === 'en';

export function ponerIdioma(i: Idioma) {
  actual = i;
  try {
    localStorage.setItem(CLAVE, i);
  } catch {
    /* sin almacenamiento: vale solo en esta visita */
  }
  if (typeof document !== 'undefined') document.documentElement.lang = i;
  avisos.forEach((f) => f());
}

/** El idioma elegido; el componente que lo usa (la página) se vuelve a pintar entera al cambiarlo. */
export function useIdioma() {
  return useSyncExternalStore(
    (f) => {
      avisos.add(f);
      return () => avisos.delete(f);
    },
    () => actual,
  );
}

/** El texto en el idioma elegido. `{x}` se cambia por `v.x`. */
export function t(es: string, v?: Record<string, string | number>): string;
export function t(es: string | null | undefined, v?: Record<string, string | number>): string | undefined;
export function t(es: string | null | undefined, v?: Record<string, string | number>) {
  if (es == null) return undefined;
  const base = actual === 'en' ? ingles(es) : es;
  return v ? base.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? '')) : base;
}

/** Por texto exacto, por forma (mensajes con números) o, si son varias líneas («- …»), línea por línea. */
function ingles(es: string): string {
  const exacto = INGLES[es];
  if (exacto) return exacto;
  for (const [re, en] of PATRONES_INGLES) if (re.test(es)) return es.replace(re, en);
  if (!es.includes('\n')) return es;
  return es
    .split('\n')
    .map((l) => (l.startsWith('- ') ? `- ${ingles(l.slice(2))}` : ingles(l)))
    .join('\n');
}

/** «1:30 p. m.» o «1:30 PM». */
export const hora = (h: string) => (actual === 'en' ? hora12(h).replace(' a. m.', ' AM').replace(' p. m.', ' PM') : hora12(h));
/** Formato de fechas del idioma elegido. */
export const localeFechas = () => (actual === 'en' ? 'en-US' : 'es-DO');
