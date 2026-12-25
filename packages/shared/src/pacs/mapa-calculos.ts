import type { SegmentoMapa } from './mapa-catalogo.js';

/**
 * map-1 · cálculos del mapa vascular (plan-pacs-completo §C3, decisión D5). El sistema propone y el médico decide (P0):
 * cada resultado trae el criterio citado, para mostrarlo en la pantalla, y el médico puede cambiarlo. Los cortes son los
 * de fábrica; Configuración › PACS podrá ajustarlos (D5), por eso todos reciben `c` opcional.
 */
export interface CriteriosMapa {
  /** Reflujo patológico en venas superficiales, profundas de la pierna y perforantes (s). */ reflujoCorto: number;
  /** Reflujo patológico en femoral común, femoral y poplítea (s). */ reflujoLargo: number;
  /** Perforante patológica: reflujo (s) y diámetro (mm) mínimos. */ perforanteS: number; perforanteMm: number;
}
export const CRITERIOS_MAPA: CriteriosMapa = { reflujoCorto: 0.5, reflujoLargo: 1, perforanteS: 0.5, perforanteMm: 3.5 };

export interface PropuestaMapa<G extends string> { grado: G; texto: string; criterio: string }
const redondo = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
const num = (n: number) => String(redondo(n)).replace('.', ',');

/** Reflujo venoso: el corte de cada segmento sale del catálogo (1 s en femoropoplíteas, 0,5 s en el resto). */
export function reflujoPatologico(seg: Pick<SegmentoMapa, 'reflujo'>, segundos: number, c: CriteriosMapa = CRITERIOS_MAPA): PropuestaMapa<'patologico' | 'normal'> {
  const corte = (seg.reflujo ?? 0.5) >= 1 ? c.reflujoLargo : c.reflujoCorto;
  const mal = segundos > corte;
  return { grado: mal ? 'patologico' : 'normal', texto: mal ? `Reflujo patológico (${num(segundos)} s)` : `Reflujo no significativo (${num(segundos)} s)`,
    criterio: `Más de ${num(corte)} s en este segmento (SVS/AVF 2011)` };
}

/** Perforante patológica: reflujo de 0,5 s o más y diámetro de 3,5 mm o más (SVS/AVF 2011). */
export function perforantePatologica(segundos: number, mm: number, c: CriteriosMapa = CRITERIOS_MAPA): PropuestaMapa<'patologica' | 'normal'> {
  const mal = segundos >= c.perforanteS && mm >= c.perforanteMm;
  return { grado: mal ? 'patologica' : 'normal', texto: mal ? 'Perforante patológica' : 'Perforante sin criterio patológico',
    criterio: `Reflujo de ${num(c.perforanteS)} s o más y diámetro de ${num(c.perforanteMm)} mm o más (SVS/AVF 2011)` };
}

export type GradoPeriferico = 'menor50' | '50a74' | '75omas';
/** Estenosis arterial periférica por cociente de VPS (pico en la estenosis / pico previo): < 2,0 · 2,0–3,9 · ≥ 4,0. */
export function estenosisPeriferica(vps: number, vpsPrevia: number): (PropuestaMapa<GradoPeriferico> & { cociente: number }) | null {
  if (!(vps > 0) || !(vpsPrevia > 0)) return null;
  const cociente = redondo(vps / vpsPrevia, 1);
  const grado: GradoPeriferico = cociente < 2 ? 'menor50' : cociente < 4 ? '50a74' : '75omas';
  const texto = { menor50: 'Estenosis menor del 50 %', '50a74': 'Estenosis del 50–74 %', '75omas': 'Estenosis del 75 % o más' }[grado];
  return { grado, cociente, texto, criterio: `Cociente de VPS ${num(cociente)}: menos de 2,0 · 2,0 a 3,9 · 4,0 o más` };
}

export type GradoCarotida = 'normal' | 'menor50' | '50a69' | '70omas' | 'oclusion';
export interface MedidasCarotida { vps: number; vdf?: number; vpsAcc?: number; placa?: boolean; oclusion?: boolean }
/**
 * Estenosis de la carótida interna por el consenso de la SRU (2003). El parámetro principal es la VPS de la ACI con la
 * placa; el cociente ACI/ACC y la VDF apoyan. `apoyo` dice si los adicionales coinciden con el grado de la VPS. La
 * casi oclusión no se propone: la marca el médico.
 */
export function estenosisCarotida(m: MedidasCarotida): PropuestaMapa<GradoCarotida> & { cociente: number | null; apoyo: boolean } {
  const cociente = m.vpsAcc && m.vpsAcc > 0 && m.vps > 0 ? redondo(m.vps / m.vpsAcc, 1) : null;
  const crit = 'SRU 2003: VPS < 125 cm/s · 125–230 · > 230; apoyan cociente ACI/ACC (< 2 · 2–4 · > 4) y VDF (< 40 · 40–100 · > 100)';
  if (m.oclusion) return { grado: 'oclusion', texto: 'Oclusión de la carótida interna', criterio: 'Sin flujo detectable (SRU 2003)', cociente, apoyo: true };
  const grado: GradoCarotida = m.vps > 230 ? '70omas' : m.vps >= 125 ? '50a69' : m.placa ? 'menor50' : 'normal';
  const nivel = (v: number | null | undefined, a: number, b: number) => (v == null ? null : v < a ? 0 : v <= b ? 1 : 2);
  const esperado = grado === '70omas' ? 2 : grado === '50a69' ? 1 : 0;
  const apoyo = [nivel(cociente, 2, 4), nivel(m.vdf, 40, 100)].every((x) => x === null || x === esperado);
  const texto = { normal: 'Sin estenosis', menor50: 'Estenosis menor del 50 %', '50a69': 'Estenosis del 50–69 %', '70omas': 'Estenosis del 70 % o más', oclusion: '' }[grado];
  return { grado, texto, criterio: crit, cociente, apoyo };
}

export type GradoItb = 'no_compresible' | 'normal' | 'limitrofe' | 'leve' | 'moderada' | 'grave';
/** Índice tobillo-brazo de un lado: la mayor presión del tobillo (tibial posterior o pedia) sobre la mayor braquial de ambos brazos. */
export function indiceTobilloBrazo(tobillo: (number | null | undefined)[], braquiales: (number | null | undefined)[]): (PropuestaMapa<GradoItb> & { indice: number }) | null {
  const t = Math.max(0, ...tobillo.filter((x): x is number => typeof x === 'number' && x > 0));
  const b = Math.max(0, ...braquiales.filter((x): x is number => typeof x === 'number' && x > 0));
  if (!t || !b) return null;
  const indice = redondo(t / b);
  const grado: GradoItb = indice > 1.4 ? 'no_compresible' : indice >= 1 ? 'normal' : indice >= 0.91 ? 'limitrofe' : indice >= 0.7 ? 'leve' : indice >= 0.4 ? 'moderada' : 'grave';
  const texto = { no_compresible: 'Arterias no compresibles', normal: 'Normal', limitrofe: 'Limítrofe', leve: 'Enfermedad arterial leve',
    moderada: 'Enfermedad arterial moderada', grave: 'Enfermedad arterial grave' }[grado];
  return { grado, indice, texto: `ITB ${num(indice)} · ${texto}`, criterio: '> 1,40 no compresible · 1,00–1,40 normal · 0,91–0,99 limítrofe · 0,70–0,90 leve · 0,40–0,69 moderada · < 0,40 grave' };
}

export type GradoGim = 'normal' | 'engrosado' | 'placa';
/** Grosor íntima-media de la carótida común (map-3): más de 0,9 mm engrosado (ESH/ESC 2018); 1,5 mm o más es placa (Mannheim 2012). */
export function gimCarotida(mm: number | null | undefined): (PropuestaMapa<GradoGim> & { mm: number }) | null {
  if (!(typeof mm === 'number' && mm > 0)) return null;
  const grado: GradoGim = mm >= 1.5 ? 'placa' : mm > 0.9 ? 'engrosado' : 'normal';
  const texto = { normal: 'Grosor íntima-media normal', engrosado: 'Grosor íntima-media aumentado', placa: 'Grosor en rango de placa' }[grado];
  return { grado, mm, texto, criterio: 'Hasta 0,9 mm normal · más de 0,9 mm aumentado (ESH/ESC 2018) · 1,5 mm o más es placa (Mannheim 2012)' };
}

export type GradoFlujo = 'robo_completo' | 'robo_parcial' | 'ausente' | 'normal';
/** Sentido del flujo vertebral (map-3): retrógrado es robo de la subclavia completo; bidireccional, parcial. */
export function flujoVertebral(flujo: 'anterogrado' | 'retrogrado' | 'bidireccional' | 'ausente' | undefined): PropuestaMapa<GradoFlujo> | null {
  if (!flujo) return null;
  const grado: GradoFlujo = flujo === 'retrogrado' ? 'robo_completo' : flujo === 'bidireccional' ? 'robo_parcial' : flujo === 'ausente' ? 'ausente' : 'normal';
  const texto = { robo_completo: 'Robo de la subclavia completo', robo_parcial: 'Robo de la subclavia parcial', ausente: 'Sin flujo en la vertebral', normal: 'Flujo anterógrado' }[grado];
  return { grado, texto, criterio: 'Flujo retrógrado: robo completo · bidireccional (alternante): robo parcial · ausente: oclusión o hipoplasia' };
}
