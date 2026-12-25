import type { Punto } from './dibujo-mi';

/**
 * map-5 · dibujo del abdomen (maqueta map-0 §3): vista frontal en 240 × 340, con el derecho del paciente a la izquierda.
 * El abdomen no es simétrico (aorta a la izquierda del paciente, cava e hígado a la derecha), así que cada lado tiene sus
 * propios trazos en lugar de un espejo.
 */
type Trazos = Record<string, { p: Punto[]; post?: boolean }>;
export const PIEL_AB = 'M40,10 L200,10 C214,90 210,200 196,260 C190,300 170,330 150,336 L90,336 C70,330 50,300 44,260 C30,200 26,90 40,10 Z';
/** Hígado y riñones, de fondo. */
export const ORGANOS_AB = ['M52,34 C96,22 140,32 136,74 C118,98 78,94 50,84 Z', 'M58,138 a16,26 0 1,0 32,0 a16,26 0 1,0 -32,0 Z', 'M150,138 a16,26 0 1,0 32,0 a16,26 0 1,0 -32,0 Z'];

export const TRAZOS_AB_U: Trazos = {
  'ab-ao1': { p: [[124, 14], [124, 92]] }, 'ab-ao2': { p: [[124, 92], [124, 170]] }, 'ab-ao3': { p: [[124, 170], [124, 240]] },
  'ab-tc': { p: [[124, 94], [150, 84]] }, 'ab-ams': { p: [[124, 112], [142, 128], [146, 170]] },
  'ab-vci': { p: [[110, 22], [110, 250]] }, 'ab-vp': { p: [[118, 104], [104, 94], [90, 90]] }, 'ab-ves': { p: [[118, 104], [150, 100], [182, 92]] },
  'ab-vhd': { p: [[66, 50], [108, 36]] }, 'ab-vhm': { p: [[86, 62], [108, 40]] }, 'ab-vhi': { p: [[122, 62], [112, 42]] },
};
export const TRAZOS_AB_D: Trazos = {
  'ab-are': { p: [[124, 150], [92, 150]] }, 'ab-aic': { p: [[124, 240], [110, 278]] }, 'ab-aie': { p: [[110, 278], [96, 322]] },
  'ab-aii': { p: [[110, 278], [118, 312]] }, 'ab-vre': { p: [[110, 160], [90, 160]] }, 'ab-vgo': { p: [[108, 176], [98, 250]] },
  'ab-vii': { p: [[102, 270], [92, 306]] },
};
export const TRAZOS_AB_I: Trazos = {
  'ab-are': { p: [[124, 150], [150, 150]] }, 'ab-aic': { p: [[124, 240], [138, 278]] }, 'ab-aie': { p: [[138, 278], [150, 322]] },
  'ab-aii': { p: [[138, 278], [130, 312]] }, 'ab-vre': { p: [[110, 140], [150, 140]] }, 'ab-vgo': { p: [[146, 142], [150, 250]] },
  'ab-vii': { p: [[120, 270], [128, 306]] },
};
