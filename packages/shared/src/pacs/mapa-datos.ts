import { z } from 'zod';
import { diametrosAbZ } from './mapa-abdomen.js';
import { favZ } from './mapa-fistula.js';
import { CONCLUSION_MAPA, ETAPAS_MAPA, REGIONES_MAPA, SEGMENTOS_MAPA, regionMapa, segmentoMapa, type LadoMapa, type RegionMapa, type SistemaVaso } from './mapa-catalogo.js';

/**
 * map-1 · lo que se guarda del mapa (pacs.mapas.datos, validado con Zod en la API) y el recorrido por etapas.
 * Un hallazgo por segmento y lado; lo que no tiene hallazgo se informa como normal.
 */
export const ESTADOS_VENOSO = ['normal', 'reflujo', 'trombosis_aguda', 'trombosis_cronica', 'recanalizada', 'tratada', 'flujo_alterado', 'no_evaluable'] as const;
/** `flujo_alterado` solo en los vasos que piden el sentido del flujo (vertebral en map-3; porta y esplénica en map-5). */
export const ESTADOS_ARTERIAL = ['normal', 'placa', 'estenosis', 'oclusion', 'stent', 'injerto', 'aneurisma', 'flujo_alterado', 'no_evaluable'] as const;
export type EstadoVenoso = (typeof ESTADOS_VENOSO)[number];
export type EstadoArterial = (typeof ESTADOS_ARTERIAL)[number];

const medida = (max: number) => z.number().min(0).max(max).nullable().optional();
/** Máximos de cada medida del hallazgo: los mismos en la tarjeta (`max`) y en la API. */
export const LIMITES_HALLAZGO = { reflujo_s: 20, diametro_mm: 120, altura_cm: 120, vps: 800, vps_previa: 800, vdf: 500, vps_acc: 800, vps_ao: 800, ir: 1.5 } as const;
const L = LIMITES_HALLAZGO;
const NOMBRE_CAMPO: Record<string, string> = { reflujo_s: 'el tiempo de reflujo', diametro_mm: 'el diámetro', altura_cm: 'la altura', vps: 'la VPS', vps_previa: 'la VPS previa',
  vdf: 'la VDF', vps_acc: 'la VPS de la carótida común', vps_ao: 'la VPS de la aorta', ir: 'el IR intrarrenal' };
const corto = (max: number) => z.string().trim().max(max).optional();

export const hallazgoMapaZ = z.object({
  /** Único por mapa (las perforantes se repiten). */ id: z.string().min(1).max(40),
  seg: z.string().refine((k) => !!segmentoMapa(k), 'Segmento desconocido'),
  lado: z.enum(['D', 'I', 'U']),
  estado: z.enum([...new Set([...ESTADOS_VENOSO, ...ESTADOS_ARTERIAL])] as [string, ...string[]]),
  reflujo_s: medida(L.reflujo_s), diametro_mm: medida(L.diametro_mm), altura_cm: medida(L.altura_cm),
  extension: z.enum(['parcial', 'total']).optional(),
  tratamiento: z.enum(['ablacion', 'cirugia', 'escleroterapia']).optional(),
  vps: medida(L.vps), vps_previa: medida(L.vps_previa), vdf: medida(L.vdf),
  /** VPS de la carótida común del mismo lado, para el cociente ACI/ACC (SRU 2003; map-3). */ vps_acc: medida(L.vps_acc),
  /** map-5 · VPS de la aorta (cociente renal/aorta) e índice de resistencia intrarrenal. */ vps_ao: medida(L.vps_ao), ir: medida(L.ir),
  onda: z.enum(['trifasica', 'bifasica', 'monofasica']).optional(),
  placa: z.enum(['calcificada', 'fibrosa', 'mixta', 'blanda', 'ulcerada']).optional(),
  flujo: z.enum(['anterogrado', 'retrogrado', 'bidireccional', 'ausente']).optional(),
  /** Grado que eligió el médico cuando no coincide con el propuesto. */ grado: corto(40),
  nota: corto(300),
  /** Carlos (23-dic-2026): vena superficial con trayecto tortuoso (várices); el dibujo la traza ondulada. */ tortuosa: z.boolean().optional(),
});
export type HallazgoMapa = z.infer<typeof hallazgoMapaZ>;

const presion = z.number().min(0).max(300).nullable().optional();
export const datosMapaZ = z.object({
  region: z.enum(REGIONES_MAPA.map((r) => r.k) as [RegionMapa, ...RegionMapa[]]),
  sistemas: z.array(z.enum(['arterial', 'venoso'])).min(1).max(2),
  hallazgos: z.array(hallazgoMapaZ).max(300),
  /** Segmentos que el médico dio por normales («Resto de la etapa normal»), como `seg|lado`. */ normales: z.array(z.string().max(30)).max(300).default([]),
  itb: z.object({ braquialD: presion, braquialI: presion, tpD: presion, pediaD: presion, tpI: presion, pediaI: presion }).partial().optional(),
  /** Grosor íntima-media de la carótida común en mm, por lado (map-3; opcional). */ gim: z.object({ D: medida(5), I: medida(5) }).partial().optional(),
  conclusion: z.object({ D: corto(2000), I: corto(2000), U: corto(2000) }).partial().default({}),
  /** map-4 · mapeo para fístula: agrega la etapa «Fístula» por lado, con sus puntos, y el brazo dominante. */
  fistula: z.boolean().optional(), fav: favZ.optional(), dominante: z.enum(['D', 'I']).optional(),
  /** map-5 · diámetros de la aorta y de las ilíacas comunes en cm (paso «Diámetros»). */ diam: diametrosAbZ.optional(),
}).superRefine((d, ctx) => {
  const ids = new Set<string>();
  d.hallazgos.forEach((h, i) => {
    const s = segmentoMapa(h.seg)!;
    if (ids.has(h.id)) ctx.addIssue({ code: 'custom', path: ['hallazgos', i, 'id'], message: 'Hallazgo repetido' });
    ids.add(h.id);
    if (s.region !== d.region) ctx.addIssue({ code: 'custom', path: ['hallazgos', i, 'seg'], message: 'El segmento no es de esta región' });
    if (!d.sistemas.includes(s.sistema)) ctx.addIssue({ code: 'custom', path: ['hallazgos', i, 'seg'], message: 'El estudio no incluye ese sistema' });
    if (s.par === (h.lado === 'U')) ctx.addIssue({ code: 'custom', path: ['hallazgos', i, 'lado'], message: s.par ? 'Falta el lado' : 'Este vaso es único' });
    const validos: readonly string[] = s.sistema === 'venoso' ? ESTADOS_VENOSO : ESTADOS_ARTERIAL;
    if (!validos.includes(h.estado) || (h.estado === 'flujo_alterado' && !s.flujo)) ctx.addIssue({ code: 'custom', path: ['hallazgos', i, 'estado'], message: 'Hallazgo que no corresponde al vaso' });
  });
});
export type DatosMapa = z.infer<typeof datosMapaZ>;

/** map-5 · el primer error del mapa en español, con el vaso y el campo (la API lo devuelve al autoguardar). */
export function mensajeMapaInvalido(issue: z.ZodIssue | undefined, datos: unknown): string {
  const [a, i, campo] = issue?.path ?? [];
  if (a === 'hallazgos' && typeof i === 'number' && typeof campo === 'string' && NOMBRE_CAMPO[campo]) {
    const h = (datos as { hallazgos?: { seg?: string }[] })?.hallazgos?.[i], vaso = segmentoMapa(h?.seg ?? '')?.t ?? 'un vaso';
    const max = (LIMITES_HALLAZGO as Record<string, number>)[campo];
    return `Revisa ${NOMBRE_CAMPO[campo]} de ${vaso}: debe estar entre 0 y ${String(max).replace('.', ',')}.`;
  }
  return `El mapa tiene un dato que no es válido${issue?.path?.length ? ` (${issue.path.join(' › ')})` : ''}. Revísalo y vuelve a intentarlo.`;
}

export const mapaVacio = (region: RegionMapa, sistemas: SistemaVaso[], fistula = false): DatosMapa =>
  ({ region, sistemas, hallazgos: [], normales: [], conclusion: {}, ...(fistula && region === 'ms' ? { fistula: true } : {}) });

/** Un paso del recorrido: una etapa en un lado (U = vasos únicos), con sus segmentos en orden. */
export interface PasoMapa { etapa: string; t: string; lado: LadoMapa; segmentos: string[]; opcional?: boolean }

/**
 * Recorrido sistemático (plan §5 y M2/M3): solo las etapas de los sistemas del estudio. En las regiones por lado, todas
 * las etapas del derecho y después las del izquierdo, cada lado con su conclusión. En abdomen, etapa por etapa (únicos
 * primero, luego derecho e izquierdo) y una conclusión.
 */
export function recorridoMapa(region: RegionMapa, sistemas: SistemaVaso[], fistula = false): PasoMapa[] {
  const etapas = ETAPAS_MAPA.filter((e) => e.region === region && (!e.sistema || sistemas.includes(e.sistema)) && (!e.fistula || fistula));
  const segs = (etapa: string, par: boolean) => SEGMENTOS_MAPA.filter((s) => s.etapa === etapa && s.par === par).map((s) => s.k);
  const paso = (e: (typeof etapas)[number], lado: LadoMapa): PasoMapa => ({ etapa: e.k, t: e.t, lado, segmentos: e.medidas ? [] : segs(e.k, lado !== 'U'), ...(e.opcional ? { opcional: true } : {}) });
  if (regionMapa(region)?.porLado) {
    return (['D', 'I'] as const).flatMap((lado) => [...etapas.map((e) => paso(e, lado)), { etapa: CONCLUSION_MAPA.k, t: CONCLUSION_MAPA.t, lado, segmentos: [] }]);
  }
  const pasos = etapas.flatMap((e) => (['U', 'D', 'I'] as const).map((l) => paso(e, l)).filter((p) => p.segmentos.length || (e.medidas && p.lado === 'U')));
  return [...pasos, { etapa: CONCLUSION_MAPA.k, t: CONCLUSION_MAPA.t, lado: 'U', segmentos: [] }];
}

/** Avance de un paso: cuántos segmentos tienen hallazgo o se dieron por normales. */
export function avancePaso(p: PasoMapa, d: DatosMapa): { hechos: number; total: number } {
  const hechos = p.segmentos.filter((k) => d.normales.includes(`${k}|${p.lado}`) || d.hallazgos.some((h) => h.seg === k && h.lado === p.lado)).length;
  return { hechos, total: p.segmentos.length };
}

/** De dónde sale el derecho a hacer el mapa: el servicio «Mapeo vascular» en la orden o la factura del estudio. */
/** map-6: `sistemas`, con lo que empieza el mapa según el mapeo y su Doppler (null = lo elige el médico). */
export interface HabilitaMapa { region: RegionMapa; origen: 'factura' | 'orden'; servicio: string; sistemas?: ('venoso' | 'arterial')[] | null }
export interface MapaPacs { id: number; version: number; region: RegionMapa; cobro: 'orden' | 'pendiente'; congelado: boolean; datos: DatosMapa; actualizado: string }
/** Respuesta de mapa_obtener. */
/** map-2b: `cobroMapeo`, el cobro de la orden «Por facturar» del mapeo agregado (null sin ella o con fin-13 apagado). */
export interface RespMapaPacs { habilita: HabilitaMapa | null; mapa: MapaPacs | null; informeFirmado: boolean; versiones: number; cobroMapeo?: import('../cobro-clinico.js').CobroFila | null }
