import type { Punto } from './dibujo-mi';

/**
 * map-3 · dibujo del cuello (maqueta map-0 §3, decisiones M1 y M4): vista frontal en coordenadas de 240 × 320. Se
 * trazan los vasos del lado derecho del paciente (a la izquierda del dibujo); el izquierdo es su espejo. La vertebral va
 * punteada porque corre por detrás, dentro de los agujeros transversos.
 */
export const PIEL_CU = 'M60,20 C60,-10 180,-10 180,20 C190,70 170,100 160,115 L165,175 C200,185 230,200 236,230 L236,300 L4,300 L4,230 C10,200 40,185 75,175 L80,115 C70,100 50,70 60,20 Z';

export const TRAZOS_CU: Record<string, { p: Punto[]; post?: boolean }> = {
  'cu-acc': { p: [[120, 296], [108, 283], [101, 270], [100, 262], [100, 175]] },
  'cu-bul': { p: [[100, 175], [96, 160]] },
  'cu-aci': { p: [[96, 160], [88, 120]] },
  'cu-ace': { p: [[96, 160], [106, 128]] },
  'cu-asub': { p: [[120, 296], [100, 290], [70, 280], [40, 276]] },
  'cu-ver': { p: [[70, 279], [112, 240], [114, 120]], post: true },
  'cu-vyi': { p: [[78, 112], [76, 250], [94, 286]] },
  'cu-vsub': { p: [[94, 286], [64, 292], [24, 294]] },
};
