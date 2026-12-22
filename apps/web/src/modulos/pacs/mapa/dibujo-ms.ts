import type { Punto } from './dibujo-mi';

/**
 * map-4 · dibujo del miembro superior (maqueta map-0 §3, M1 y M4): un brazo en vista frontal con la palma al frente,
 * en coordenadas de 220 × 400, con el tórax a la izquierda (lo medial). Lo lateral, del lado del pulgar, va a la
 * derecha: la cefálica y la radial; lo medial: la basílica y la cubital. El otro brazo se dibuja en espejo.
 */
export const PIEL_MS = 'M70,20 C110,8 160,14 178,36 C176,120 168,190 162,220 C158,270 152,320 150,350 L158,392 L110,392 L116,350 C112,320 104,270 98,220 C88,170 78,100 70,20 Z';

export const TRAZOS_MS: Record<string, { p: Punto[]; post?: boolean }> = {
  'ms-vsub': { p: [[14, 56], [78, 62]] },
  'ms-vax': { p: [[78, 62], [108, 80]] },
  'ms-vbr': { p: [[110, 84], [120, 200], [125, 232]] },
  'ms-vra': { p: [[137, 240], [150, 356]] },
  'ms-vcu': { p: [[127, 240], [127, 356]] },
  'ms-vba1': { p: [[88, 72], [96, 100], [100, 150], [104, 220]] },
  'ms-vba2': { p: [[104, 220], [116, 358]] },
  'ms-vce1': { p: [[126, 74], [150, 110], [156, 170], [152, 220]] },
  'ms-vce2': { p: [[152, 220], [148, 358]] },
  'ms-vmc': { p: [[106, 226], [152, 214]] },
  'ms-asub': { p: [[14, 42], [80, 48]] },
  'ms-aax': { p: [[80, 48], [118, 70]] },
  'ms-abr': { p: [[118, 70], [128, 200], [132, 236]] },
  'ms-ara': { p: [[132, 236], [143, 358]] },
  'ms-acu': { p: [[132, 236], [122, 358]] },
};
