import { z } from 'zod';
import type { PropuestaMapa } from './mapa-calculos.js';

/**
 * map-5 · abdomen (decisiones de Carlos del 22-dic-2026: criterios de las guías vigentes y paso propio «Diámetros»). El
 * sistema propone con su criterio y el médico decide (P0). Diámetros en cm; velocidades en cm/s.
 */
const cm = z.number().min(0).max(15).nullable().optional();
export const diametroAbZ = z.object({ ap: cm, tr: cm }).partial();
export const PUNTOS_DIAMETRO = [
  { k: 'ao1', t: 'Aorta · proximal', vaso: 'aorta' }, { k: 'ao2', t: 'Aorta · media', vaso: 'aorta' }, { k: 'ao3', t: 'Aorta · distal', vaso: 'aorta' },
  { k: 'aicD', t: 'Ilíaca común derecha', vaso: 'iliaca' }, { k: 'aicI', t: 'Ilíaca común izquierda', vaso: 'iliaca' },
] as const;
export type PuntoDiametro = (typeof PUNTOS_DIAMETRO)[number]['k'];
export const diametrosAbZ = z.object(Object.fromEntries(PUNTOS_DIAMETRO.map((p) => [p.k, diametroAbZ.optional()])) as Record<PuntoDiametro, z.ZodOptional<typeof diametroAbZ>>);
export type DiametrosAb = z.infer<typeof diametrosAbZ>;

export type GradoDiametro = 'normal' | 'ectasia' | 'aneurisma';
/** El mayor de los dos diámetros medidos, o null. */
export const mayorDiametro = (m: { ap?: number | null; tr?: number | null } | undefined) =>
  m && (m.ap != null || m.tr != null) ? Math.max(m.ap ?? 0, m.tr ?? 0) : null;

/** Aorta: ectasia de 2,5 a 2,9 cm y aneurisma desde 3,0 cm (SVS 2018). Ilíaca común: aneurisma desde 1,85 cm. */
export function diametroAb(vaso: 'aorta' | 'iliaca', cmMax: number | null): (PropuestaMapa<GradoDiametro> & { cm: number }) | null {
  if (cmMax == null || cmMax <= 0) return null;
  if (vaso === 'iliaca') {
    const grado: GradoDiametro = cmMax >= 1.85 ? 'aneurisma' : 'normal';
    return { grado, cm: cmMax, texto: grado === 'aneurisma' ? 'Aneurisma de la ilíaca común' : 'Calibre normal', criterio: 'Ilíaca común: aneurisma desde 1,85 cm' };
  }
  const grado: GradoDiametro = cmMax >= 3 ? 'aneurisma' : cmMax >= 2.5 ? 'ectasia' : 'normal';
  const texto = { normal: 'Calibre normal', ectasia: 'Ectasia aórtica', aneurisma: 'Aneurisma de la aorta abdominal' }[grado];
  return { grado, cm: cmMax, texto, criterio: 'SVS 2018: ectasia de 2,5 a 2,9 cm; aneurisma desde 3,0 cm' };
}

/** Renal: estenosis del 60 % o más con VPS mayor de 200 cm/s y cociente renal/aorta mayor de 3,5; IR alto si pasa de 0,80. */
export function estenosisRenal(m: { vps?: number | null; vpsAo?: number | null; ir?: number | null }): (PropuestaMapa<'normal' | '60'> & { cociente: number | null }) | null {
  if (m.vps == null && m.ir == null) return null;
  const cociente = m.vps != null && m.vpsAo ? Math.round((m.vps / m.vpsAo) * 10) / 10 : null;
  const sig = m.vps != null && m.vps > 200 && (cociente == null || cociente > 3.5);
  const xs = [sig ? 'Estenosis de la arteria renal del 60 % o más' : 'Sin estenosis significativa de la arteria renal'];
  if (sig && cociente == null) xs.push('falta la VPS de la aorta para el cociente');
  if (m.ir != null && m.ir > 0.8) xs.push('índice de resistencia intrarrenal elevado');
  return { grado: sig ? '60' : 'normal', cociente, texto: xs.join('; '), criterio: 'Estenosis del 60 % o más con VPS mayor de 200 cm/s y cociente renal/aorta mayor de 3,5; IR intrarrenal alto si pasa de 0,80' };
}

/** Mesentéricas (Moneta): tronco celíaco con VPS de 200 o más y mesentérica superior con VPS de 275 o más → 70 % o más. */
export function estenosisVisceral(vaso: 'tc' | 'ams', vps: number | null | undefined): PropuestaMapa<'normal' | '70'> | null {
  if (vps == null) return null;
  const corte = vaso === 'tc' ? 200 : 275, sig = vps >= corte;
  return { grado: sig ? '70' : 'normal', texto: sig ? 'Estenosis del 70 % o más' : 'Sin estenosis significativa',
    criterio: `Moneta: ${vaso === 'tc' ? 'tronco celíaco' : 'mesentérica superior'} con VPS de ${corte} cm/s o más indica estenosis del 70 % o más` };
}

/** Porta: sugiere hipertensión portal con calibre mayor de 13 mm, velocidad menor de 16 cm/s o flujo hepatófugo. */
export function hipertensionPortal(m: { mm?: number | null; vel?: number | null; flujo?: string }): PropuestaMapa<'normal' | 'hipertension'> | null {
  if (m.mm == null && m.vel == null && !m.flujo) return null;
  const xs: string[] = [];
  if (m.mm != null && m.mm > 13) xs.push('porta dilatada');
  if (m.vel != null && m.vel < 16) xs.push('velocidad disminuida');
  if (m.flujo === 'retrogrado' || m.flujo === 'bidireccional') xs.push(m.flujo === 'retrogrado' ? 'flujo hepatófugo' : 'flujo bidireccional');
  if (m.flujo === 'ausente') return { grado: 'hipertension', texto: 'Sin flujo en la porta: valorar trombosis', criterio: CRIT_PORTA };
  return xs.length ? { grado: 'hipertension', texto: `Sugiere hipertensión portal (${xs.join(', ')})`, criterio: CRIT_PORTA }
    : { grado: 'normal', texto: 'Porta de calibre y flujo normales', criterio: CRIT_PORTA };
}
const CRIT_PORTA = 'Sugiere hipertensión portal: calibre mayor de 13 mm, velocidad menor de 16 cm/s o flujo hepatófugo';

/** Gonadal: congestión pélvica con calibre de 6 mm o más y reflujo. */
export function congestionPelvica(mm: number | null | undefined, reflujo: boolean): PropuestaMapa<'normal' | 'congestion'> | null {
  if (mm == null) return null;
  const sig = mm >= 6 && reflujo;
  return { grado: sig ? 'congestion' : 'normal', texto: sig ? 'Sugiere síndrome de congestión pélvica' : 'Sin signos de congestión pélvica',
    criterio: 'Vena gonadal de 6 mm o más con reflujo sugiere congestión pélvica' };
}

export const CRITERIOS_DIAMETRO_TXT = 'Se usa el mayor de los dos diámetros. Aorta: ectasia de 2,5 a 2,9 cm y aneurisma desde 3,0 cm (SVS 2018); ilíaca común: aneurisma desde 1,85 cm';
