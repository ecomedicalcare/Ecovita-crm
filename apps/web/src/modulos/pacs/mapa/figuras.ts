import type { RegionMapa } from '@ecovita/shared';
import { PIEL_CU, TRAZOS_CU } from './dibujo-cuello';
import { FONDO_VEN_MI, PIEL_MI, TRAZOS_MI, puntoPerforante, type Punto } from './dibujo-mi';
import { PIEL_MS, TRAZOS_MS } from './dibujo-ms';

/**
 * map-3 · la figura de cada región, la misma para la pantalla y para la hoja impresa. Los trazos están en las
 * coordenadas del lado derecho del paciente; el izquierdo se dibuja con la transformación de `lado` (espejo). La piel va
 * por lado (`pielLado`, piernas) o una sola vez para toda la figura (`piel`, cuello).
 */
export interface FiguraMapa {
  vb: readonly [number, number];
  aria: string;
  pielLado?: string;
  piel?: string;
  lado: Record<'D' | 'I', string>;
  trazos: Record<string, { p: Punto[]; post?: boolean }>;
  fondoVen: Punto[][];
  etiquetas: readonly { x: number; y: number; t: string }[];
  perforante?: (alturaCm: number | null | undefined) => Punto;
}

export const FIGURAS: Partial<Record<RegionMapa, FiguraMapa>> = {
  mi: {
    vb: [360, 600], aria: 'Ambas piernas, vista frontal, con los hallazgos marcados', pielLado: PIEL_MI,
    lado: { D: 'translate(-10,0)', I: 'translate(370,0) scale(-1,1)' }, trazos: TRAZOS_MI, fondoVen: FONDO_VEN_MI,
    etiquetas: [{ x: 70, y: 590, t: 'Derecho' }, { x: 290, y: 590, t: 'Izquierdo' }], perforante: puntoPerforante,
  },
  cuello: {
    vb: [240, 320], aria: 'Cuello, vista frontal, con los hallazgos marcados', piel: PIEL_CU,
    lado: { D: '', I: 'translate(240,0) scale(-1,1)' }, trazos: TRAZOS_CU, fondoVen: [],
    etiquetas: [{ x: 60, y: 314, t: 'Derecho' }, { x: 180, y: 314, t: 'Izquierdo' }],
  },
  ms: {
    vb: [440, 420], aria: 'Ambos brazos, vista frontal con la palma al frente, con los hallazgos marcados', pielLado: PIEL_MS,
    lado: { D: 'translate(220,0) scale(-1,1)', I: 'translate(220,0)' }, trazos: TRAZOS_MS, fondoVen: [],
    etiquetas: [{ x: 75, y: 412, t: 'Derecho' }, { x: 365, y: 412, t: 'Izquierdo' }],
  },
};
