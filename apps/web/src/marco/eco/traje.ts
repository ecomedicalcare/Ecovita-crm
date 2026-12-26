import { useEffect } from 'react';
import { ESTILOS_ESFERA, type EsferaEco, type EstiloEsfera, type IdentidadEco } from '@ecovita/shared';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_IDENTIDAD, pedirIdentidad } from './identidad';

/**
 * eco-12 (Carlos, 26-dic-2026) · Cómo va vestida la esfera. Los tonos viven en tokens-eco-esfera.css: `ponerTraje` marca un
 * elemento con lo elegido (la página entera, o la muestra de Configuraciones) y el lienzo los lee de ahí con `leerTraje`.
 */
export type Color = readonly [number, number, number];
export interface Traje { luz: Color; luz2: Color; hondo: Color; hondo2: Color; pulso: Color; estilo: EstiloEsfera; tam: number; brillo: number; mov: number }

const PIEZAS = { ecoColor: 'color', ecoEstilo: 'estilo', ecoTamano: 'tamano' } as const;
export function ponerTraje(n: HTMLElement, e: EsferaEco) {
  for (const [k, v] of Object.entries(PIEZAS)) n.dataset[k] = e[v];
  n.toggleAttribute('data-eco-quieta', e.movimiento === 0);
  n.style.setProperty('--eco-brillo', String(e.brillo));
  n.style.setProperty('--eco-mov', String(e.movimiento));
  n.style.setProperty('--eco-giro', `${(9 / Math.max(e.movimiento, 0.1)).toFixed(1)}s`);
}

const color = (v: string): Color => { const n = parseInt(v.trim().slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export function leerTraje(n: Element): Traje {
  const de = n.closest<HTMLElement>('[data-eco-estilo]') ?? document.documentElement, s = getComputedStyle(de), v = (k: string) => s.getPropertyValue(`--eco-${k}`);
  const num = (k: string) => { const x = parseFloat(v(k)); return Number.isFinite(x) ? x : 1; };
  return { luz: color(v('luz')), luz2: color(v('luz2')), hondo: color(v('hondo')), hondo2: color(v('hondo2')), pulso: color(v('pulso')),
    estilo: ESTILOS_ESFERA.find((x) => x === de.dataset.ecoEstilo) ?? 'red', tam: num('tam'), brillo: num('brillo'), mov: num('mov') };
}

const LLAVE = 'eco-esfera';
/** Viste toda la página con lo de Configuraciones. Se recuerda en el equipo (no es un dato de nadie) para que no cambie de color al cargar. */
export function useTraje() {
  const e = useConsulta<IdentidadEco>(CLAVE_IDENTIDAD, pedirIdentidad, { frescoMs: 5 * 60_000 }).datos?.esfera, texto = e && JSON.stringify(e);
  useEffect(() => {
    try {
      const x = texto ?? localStorage.getItem(LLAVE);
      if (!x) return;
      ponerTraje(document.documentElement, JSON.parse(x) as EsferaEco);
      if (texto) localStorage.setItem(LLAVE, texto);
    } catch { /* sin almacenamiento: se viste cuando llega la respuesta */ }
  }, [texto]);
}
/** ¿Esta persona silenció la voz? ¿Y puede ajustar lo suyo? */
export function useMio(): { callada: boolean; ajusta: boolean; esfera: string } {
  const d = useConsulta<IdentidadEco>(CLAVE_IDENTIDAD, pedirIdentidad, { frescoMs: 5 * 60_000 }).datos;
  return { callada: !!d?.callada, ajusta: !!d?.personal, esfera: JSON.stringify(d?.esfera) };
}
