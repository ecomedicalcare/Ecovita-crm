import type { IdentidadEco, SitiosEco } from '@ecovita/shared';
import { api } from '@/lib/api';
import { useMedia } from '@/kit/useMedia';
import { leerConsulta, useConsulta } from '@/lib/consulta';

/**
 * eco-9 · El nombre y la voz que se eligieron en Configuraciones. El nombre se recuerda en el equipo (no es un dato de nadie)
 * para que el botón no diga «Eco» un instante antes de llegar la respuesta.
 */
export const CLAVE_IDENTIDAD = '/api/eco/identidad';
const LLAVE = 'eco-nombre', LLAVE_SITIO = 'eco-sitio';
export const pedirIdentidad = () => api<IdentidadEco>(CLAVE_IDENTIDAD);

function ultimo(): string {
  try { return localStorage.getItem(LLAVE) || 'Eco'; } catch { return 'Eco'; }
}
export function nombreEco(): string {
  const n = leerConsulta<IdentidadEco>(CLAVE_IDENTIDAD)?.nombre;
  if (!n) return ultimo();
  try { if (n !== localStorage.getItem(LLAVE)) localStorage.setItem(LLAVE, n); } catch { /* sin almacenamiento: no se recuerda */ }
  return n;
}
export function useNombreEco(): string {
  useConsulta(CLAVE_IDENTIDAD, pedirIdentidad, { frescoMs: 5 * 60_000 });
  return nombreEco();
}

/** eco-13 · ¿La clínica deja hablarle con el micrófono? */
export const useConOido = (): boolean => useConsulta(CLAVE_IDENTIDAD, pedirIdentidad, { frescoMs: 5 * 60_000 }).datos?.oido ?? false;

/** eco-10 · Dónde vive la esfera en cada equipo. Se recuerda como el nombre, para que no salte de lugar al cargar. */
function useSitioEco(): SitiosEco | null {
  const s = useConsulta(CLAVE_IDENTIDAD, pedirIdentidad, { frescoMs: 5 * 60_000, cadaMs: 5 * 60_000 }).datos?.sitio;
  try {
    if (s) localStorage.setItem(LLAVE_SITIO, JSON.stringify(s));
    return s ?? (JSON.parse(localStorage.getItem(LLAVE_SITIO) ?? 'null') as SitiosEco | null);
  } catch { return s ?? null; }
}
/** ¿Se ve ahí en este equipo? Un celular acostado sigue siendo celular. Mientras no se sepa, abajo a la derecha (lo de fábrica). */
export function useViveEn(lugar: 'abajo' | 'cabecera'): boolean {
  const s = useSitioEco(), celular = useMedia('(width < 48rem), (max-height: 500px) and (orientation: landscape)'), ancho = useMedia('(width >= 80rem)');
  const x = s?.[celular ? 'celular' : ancho ? 'computadora' : 'tablet'] ?? 'abajo';
  return x === lugar || x === 'ambos';
}
