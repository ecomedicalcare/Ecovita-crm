import type { LadoMapa, RegionMapa } from '@ecovita/shared';
import { ORGANOS_AB, PIEL_AB, TRAZOS_AB_D, TRAZOS_AB_I, TRAZOS_AB_U } from './dibujo-ab';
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
  /** map-5 · trazos propios de cada lado (abdomen, que no es simétrico) y de los vasos únicos (U), y órganos de fondo. */
  trazosPor?: Partial<Record<LadoMapa, Record<string, { p: Punto[]; post?: boolean }>>>;
  organos?: string[];
  /** Carlos (23-dic-2026): columna (x) de las siglas de cada lado, cuando la figura deja un hueco para ellas. */
  rotulos?: Record<'D' | 'I', number>;
}

/** Los trazos de un lado: los propios si la figura los tiene; si no, los del derecho en espejo (U: ninguno). */
export const trazosDe = (f: FiguraMapa, l: LadoMapa) => f.trazosPor?.[l] ?? (l === 'U' ? {} : f.trazos);
export const transformDe = (f: FiguraMapa, l: LadoMapa) => (l === 'U' || f.trazosPor ? '' : f.lado[l]);

export const FIGURAS: Partial<Record<RegionMapa, FiguraMapa>> = {
  mi: {
    vb: [360, 600], aria: 'Ambas piernas, vista frontal, con los hallazgos marcados', pielLado: PIEL_MI,
    lado: { D: 'translate(-10,0)', I: 'translate(370,0) scale(-1,1)' }, trazos: TRAZOS_MI, fondoVen: FONDO_VEN_MI,
    etiquetas: [{ x: 70, y: 590, t: 'Derecho' }, { x: 290, y: 590, t: 'Izquierdo' }], perforante: puntoPerforante, rotulos: { D: 130, I: 230 },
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
  abdomen: {
    vb: [240, 340], aria: 'Abdomen, vista frontal, con los hallazgos marcados', piel: PIEL_AB, organos: ORGANOS_AB,
    lado: { D: '', I: '' }, trazos: {}, fondoVen: [], trazosPor: { U: TRAZOS_AB_U, D: TRAZOS_AB_D, I: TRAZOS_AB_I },
    etiquetas: [{ x: 34, y: 334, t: 'Der.' }, { x: 206, y: 334, t: 'Izq.' }],
  },
};
