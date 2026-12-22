/**
 * map-2a · dibujo de miembros inferiores (maqueta map-0, decisiones M1 y M4): una pierna en vista frontal, en
 * coordenadas de 160 × 570, con lo medial a la derecha. La izquierda se dibuja en espejo. Cada segmento del catálogo es
 * una lista de puntos sobre el trazo de su vaso, así el hallazgo se pinta encima exactamente donde va.
 */
export type Punto = readonly [number, number];
export const PIEL_MI = 'M28,18 C26,120 38,222 50,272 C40,322 42,382 60,515 L56,542 C56,556 102,556 102,542 L95,515 C113,382 119,322 111,272 C123,222 135,120 133,18 Z';

const SAFENA_MAYOR: Punto[] = [[100, 46], [110, 60], [117, 85], [121, 120], [123, 170], [121, 220], [118, 262], [117, 280], [114, 330], [110, 390], [104, 450], [99, 500], [96, 528]];
const tramo = (p: Punto[], a: number, b: number) => p.slice(a, b + 1);

/** Trazo de cada segmento (las venas posteriores van punteadas). */
export const TRAZOS_MI: Record<string, { p: Punto[]; post?: boolean }> = {
  'mi-vfc': { p: [[101, 4], [100, 34], [98, 74]] },
  'mi-vfp': { p: [[98, 74], [78, 152]] },
  'mi-vf': { p: [[98, 74], [106, 182], [108, 252]] },
  'mi-vpop': { p: [[108, 252], [90, 302], [89, 332]], post: true },
  'mi-vtp': { p: [[89, 332], [96, 505]] },
  'mi-vper': { p: [[89, 332], [86, 492]] },
  'mi-vgem': { p: [[98, 290], [106, 330], [108, 365]], post: true },
  'mi-vsol': { p: [[92, 340], [99, 380], [101, 415]], post: true },
  'mi-usf': { p: [[100, 34], [100, 46], [110, 60]] },
  'mi-vsm1': { p: tramo(SAFENA_MAYOR, 1, 3) },
  'mi-vsm2': { p: tramo(SAFENA_MAYOR, 3, 5) },
  'mi-vsm3': { p: tramo(SAFENA_MAYOR, 5, 7) },
  'mi-vsm4': { p: tramo(SAFENA_MAYOR, 7, 12) },
  'mi-vsaa': { p: [[104, 52], [96, 95], [93, 140]] },
  'mi-usp': { p: [[106, 268], [99, 290]], post: true },
  'mi-vsme': { p: [[99, 290], [92, 330], [84, 380], [80, 440], [77, 485], [70, 526]], post: true },
  'mi-aie': { p: [[93, 2], [92, 18]] },
  'mi-afc': { p: [[92, 18], [91, 45], [90, 72]] },
  'mi-afp': { p: [[90, 72], [70, 150]] },
  'mi-afs1': { p: [[90, 72], [92, 110]] },
  'mi-afs2': { p: [[92, 110], [95, 150]] },
  'mi-afs3': { p: [[95, 150], [97, 195]] },
  'mi-apop': { p: [[97, 195], [100, 250], [82, 300]] },
  'mi-ttp': { p: [[82, 300], [80, 330]] },
  'mi-ata': { p: [[82, 300], [66, 332], [64, 500]] },
  'mi-atp': { p: [[80, 330], [88, 500]] },
  'mi-aper': { p: [[80, 330], [78, 490]] },
  'mi-aped': { p: [[64, 500], [70, 548]] },
};
/** Venas de fondo que no son segmentos del recorrido (tibiales anteriores). */
export const FONDO_VEN_MI: Punto[][] = [[[90, 302], [73, 334], [71, 498]]];

export const ruta = (p: readonly Punto[]) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');

/** Punto de una perforante por su altura desde la planta (cm): sobre la safena mayor, a escala de la pierna. */
export function puntoPerforante(alturaCm: number | null | undefined): Punto {
  const y = Math.min(528, Math.max(60, 548 - (alturaCm ?? 15) * 5.4));
  const i = SAFENA_MAYOR.findIndex(([, py]) => py >= y);
  const a = SAFENA_MAYOR[i - 1], b = SAFENA_MAYOR[i];
  if (i <= 0 || !a || !b) return [100, 46];
  const [x0, y0] = a, [x1, y1] = b;
  return [x0 + ((x1 - x0) * (y - y0)) / (y1 - y0), y];
}
