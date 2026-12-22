/**
 * map-1 (plan-informe-pacs §5, decisiones de Carlos 22-dic-2026): catálogo único del mapa vascular. Cada segmento dice su
 * región, su sistema (arterial o venoso), su etapa y si es par (derecho e izquierdo) o único. El orden de la lista es el
 * del recorrido: de proximal a distal dentro de cada etapa, y las etapas en el orden en que se recorren (M3: en miembros
 * inferiores, venoso primero).
 */
export type RegionMapa = 'mi' | 'cuello' | 'ms' | 'abdomen';
export type SistemaVaso = 'arterial' | 'venoso';
export type LadoMapa = 'D' | 'I' | 'U';

export interface RegionMapaDef { k: RegionMapa; t: string; porLado: boolean }
/** `medidas`: paso sin vasos, con sus propias medidas (ITB, grosor íntima-media). */
export interface EtapaMapa { k: string; t: string; region: RegionMapa; sistema: SistemaVaso | null; opcional?: boolean; medidas?: boolean; /** Solo con el mapeo para fístula (map-4). */ fistula?: boolean }
export interface SegmentoMapa {
  k: string; t: string; region: RegionMapa; etapa: string; sistema: SistemaVaso; par: boolean;
  /** Corte de reflujo patológico en segundos (venoso; SVS/AVF 2011). */ reflujo?: number;
  /** Se repite con su altura (perforantes). */ multiple?: boolean;
  /** Pide flujo anterógrado/retrógrado (vertebral). */ flujo?: boolean;
  /** Pide VPS y VDF para los criterios de la SRU (carótida interna). */ carotida?: boolean;
  /** map-5 · abdomen: qué criterio usa el vaso (renal, mesentéricas, porta, gonadal) y si pide la onda (hepáticas). */
  abd?: 'renal' | 'tc' | 'ams' | 'porta' | 'gonadal'; onda?: boolean;
}

/** porLado (M2): el recorrido hace todas las etapas de un lado y después las del otro. En abdomen casi todo es único. */
export const REGIONES_MAPA: readonly RegionMapaDef[] = [
  { k: 'mi', t: 'Miembros inferiores', porLado: true },
  { k: 'cuello', t: 'Cuello', porLado: true },
  { k: 'ms', t: 'Miembros superiores', porLado: true },
  { k: 'abdomen', t: 'Abdomen', porLado: false },
];

export const ETAPAS_MAPA: readonly EtapaMapa[] = [
  { k: 'mi-vp', t: 'Venoso profundo', region: 'mi', sistema: 'venoso' },
  { k: 'mi-vs', t: 'Venoso superficial', region: 'mi', sistema: 'venoso' },
  { k: 'mi-pf', t: 'Perforantes', region: 'mi', sistema: 'venoso' },
  { k: 'mi-a', t: 'Arterial', region: 'mi', sistema: 'arterial' },
  { k: 'mi-itb', t: 'Índice tobillo-brazo', region: 'mi', sistema: 'arterial', opcional: true, medidas: true },
  { k: 'cu-car', t: 'Carotídeo', region: 'cuello', sistema: 'arterial' },
  { k: 'cu-gim', t: 'Grosor íntima-media', region: 'cuello', sistema: 'arterial', opcional: true, medidas: true },
  { k: 'cu-ver', t: 'Vertebral y subclavia', region: 'cuello', sistema: 'arterial' },
  { k: 'cu-v', t: 'Yugular', region: 'cuello', sistema: 'venoso' },
  { k: 'ms-vp', t: 'Venoso profundo', region: 'ms', sistema: 'venoso' },
  { k: 'ms-vs', t: 'Venoso superficial', region: 'ms', sistema: 'venoso' },
  { k: 'ms-a', t: 'Arterial', region: 'ms', sistema: 'arterial' },
  { k: 'ms-fav', t: 'Fístula', region: 'ms', sistema: null, medidas: true, fistula: true },
  { k: 'ab-ao', t: 'Aorta y ramas viscerales', region: 'abdomen', sistema: 'arterial' },
  { k: 'ab-ren', t: 'Arterias renales', region: 'abdomen', sistema: 'arterial' },
  { k: 'ab-il', t: 'Ilíacas', region: 'abdomen', sistema: 'arterial' },
  { k: 'ab-dia', t: 'Diámetros', region: 'abdomen', sistema: 'arterial', medidas: true },
  { k: 'ab-po', t: 'Portal y hepáticas', region: 'abdomen', sistema: 'venoso' },
  { k: 'ab-vc', t: 'Cava y renales', region: 'abdomen', sistema: 'venoso' },
  { k: 'ab-pe', t: 'Venoso pélvico', region: 'abdomen', sistema: 'venoso' },
];
/** La conclusión cierra cada región (por lado donde aplica); no es una etapa del catálogo de vasos. */
export const CONCLUSION_MAPA = { k: 'conclusion', t: 'Conclusión' } as const;

type Extra = Omit<SegmentoMapa, 'k' | 't' | 'region' | 'etapa' | 'sistema' | 'par'>;
const grupo = (region: RegionMapa, etapa: string, sistema: SistemaVaso, par: boolean, filas: [string, string, Extra?][]): SegmentoMapa[] =>
  filas.map(([k, t, x]) => ({ k, t, region, etapa, sistema, par, ...x }));
const R1 = { reflujo: 1 }, R05 = { reflujo: 0.5 };

export const SEGMENTOS_MAPA: readonly SegmentoMapa[] = [
  ...grupo('mi', 'mi-vp', 'venoso', true, [['mi-vfc', 'Femoral común', R1], ['mi-vfp', 'Femoral profunda', R05], ['mi-vf', 'Femoral', R1],
    ['mi-vpop', 'Poplítea', R1], ['mi-vtp', 'Tibiales posteriores', R05], ['mi-vper', 'Peroneas', R05], ['mi-vgem', 'Gemelares', R05], ['mi-vsol', 'Sóleas', R05]]),
  ...grupo('mi', 'mi-vs', 'venoso', true, [['mi-usf', 'Unión safenofemoral', R05], ['mi-vsm1', 'Safena mayor · muslo proximal', R05],
    ['mi-vsm2', 'Safena mayor · muslo medio', R05], ['mi-vsm3', 'Safena mayor · muslo distal', R05], ['mi-vsm4', 'Safena mayor · pierna', R05],
    ['mi-vsaa', 'Safena anterior accesoria', R05], ['mi-usp', 'Unión safenopoplítea', R05], ['mi-vsme', 'Safena menor', R05]]),
  ...grupo('mi', 'mi-pf', 'venoso', true, [['mi-perf', 'Perforante', { reflujo: 0.5, multiple: true }]]),
  ...grupo('mi', 'mi-a', 'arterial', true, [['mi-aie', 'Ilíaca externa'], ['mi-afc', 'Femoral común'], ['mi-afp', 'Femoral profunda'],
    ['mi-afs1', 'Femoral superficial · tercio proximal'], ['mi-afs2', 'Femoral superficial · tercio medio'], ['mi-afs3', 'Femoral superficial · tercio distal'],
    ['mi-apop', 'Poplítea'], ['mi-ttp', 'Tronco tibioperoneo'], ['mi-ata', 'Tibial anterior'], ['mi-atp', 'Tibial posterior'], ['mi-aper', 'Peronea'], ['mi-aped', 'Pedia']]),
  ...grupo('cuello', 'cu-car', 'arterial', true, [['cu-acc', 'Carótida común'], ['cu-bul', 'Bulbo carotídeo'], ['cu-aci', 'Carótida interna', { carotida: true }],
    ['cu-ace', 'Carótida externa']]),
  ...grupo('cuello', 'cu-ver', 'arterial', true, [['cu-ver', 'Vertebral', { flujo: true }], ['cu-asub', 'Subclavia']]),
  ...grupo('cuello', 'cu-v', 'venoso', true, [['cu-vyi', 'Yugular interna'], ['cu-vsub', 'Subclavia (vena)']]),
  ...grupo('ms', 'ms-vp', 'venoso', true, [['ms-vsub', 'Subclavia'], ['ms-vax', 'Axilar'], ['ms-vbr', 'Braquiales'], ['ms-vra', 'Radiales'], ['ms-vcu', 'Cubitales']]),
  ...grupo('ms', 'ms-vs', 'venoso', true, [['ms-vce1', 'Cefálica · brazo'], ['ms-vce2', 'Cefálica · antebrazo'], ['ms-vba1', 'Basílica · brazo'],
    ['ms-vba2', 'Basílica · antebrazo'], ['ms-vmc', 'Mediana cubital']]),
  ...grupo('ms', 'ms-a', 'arterial', true, [['ms-asub', 'Subclavia'], ['ms-aax', 'Axilar'], ['ms-abr', 'Braquial'], ['ms-ara', 'Radial'], ['ms-acu', 'Cubital']]),
  ...grupo('abdomen', 'ab-ao', 'arterial', false, [['ab-ao1', 'Aorta · proximal'], ['ab-ao2', 'Aorta · media'], ['ab-ao3', 'Aorta · distal'],
    ['ab-tc', 'Tronco celíaco', { abd: 'tc' }], ['ab-ams', 'Mesentérica superior', { abd: 'ams' }]]),
  ...grupo('abdomen', 'ab-ren', 'arterial', true, [['ab-are', 'Renal', { abd: 'renal' }]]),
  ...grupo('abdomen', 'ab-il', 'arterial', true, [['ab-aic', 'Ilíaca común'], ['ab-aii', 'Ilíaca interna'], ['ab-aie', 'Ilíaca externa']]),
  ...grupo('abdomen', 'ab-po', 'venoso', false, [['ab-vp', 'Porta', { abd: 'porta', flujo: true }], ['ab-ves', 'Esplénica', { flujo: true }], ['ab-vhd', 'Hepática derecha', { onda: true }], ['ab-vhm', 'Hepática media', { onda: true }], ['ab-vhi', 'Hepática izquierda', { onda: true }]]),
  ...grupo('abdomen', 'ab-vc', 'venoso', false, [['ab-vci', 'Cava inferior']]),
  ...grupo('abdomen', 'ab-vc', 'venoso', true, [['ab-vre', 'Renal (vena)']]),
  ...grupo('abdomen', 'ab-pe', 'venoso', true, [['ab-vgo', 'Gonadal', { reflujo: 1, abd: 'gonadal' }], ['ab-vii', 'Ilíaca interna (vena)', R05]]),
];

const POR_K = new Map(SEGMENTOS_MAPA.map((s) => [s.k, s]));
export const segmentoMapa = (k: string): SegmentoMapa | undefined => POR_K.get(k);
export const regionMapa = (k: string): RegionMapaDef | undefined => REGIONES_MAPA.find((r) => r.k === k);
export const etapaMapa = (k: string): EtapaMapa | undefined => ETAPAS_MAPA.find((e) => e.k === k);
