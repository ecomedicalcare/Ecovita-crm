import { z } from 'zod';
import { convertir, convertibles, numeroInforme, UNIDADES_PACS, type UnidadPacs } from './unidades.js';
import { mapearCampos } from './hoja.js';
import { datosDicomSchema } from './puente.js';

/**
 * pacs-d3c: las medidas que el médico toma en el ecógrafo llegan en un DICOM SR (Structured Report). El puente las lee
 * (nombre, código, valor, unidad UCUM y grupo) y Ecognia las guarda con el estudio. En el informe, «Llenar campos» pone
 * cada medida en el campo numérico de la plantilla que lleva su nombre (DBP, LF, CC…), en la unidad del campo.
 */
export const medidaEquipoSchema = z.object({
  nombre: z.string().trim().min(1).max(120),
  codigo: z.string().trim().max(40).optional().default(''),
  valor: z.number().finite(),
  unidad: z.string().trim().max(24).optional().default(''),
  grupo: z.string().trim().max(120).optional().default(''),
});
export type MedidaEquipo = z.infer<typeof medidaEquipoSchema>;
export const medidasEquipoSchema = datosDicomSchema.extend({ medidas: z.array(medidaEquipoSchema).min(1).max(300) });
export type DatosMedidasEquipo = z.infer<typeof medidasEquipoSchema>;
/** Un SR del equipo ya guardado en el estudio. */
export interface InformeEquipo { equipo: string; fecha: string; medidas: MedidaEquipo[] }

/** Unidad UCUM del SR → unidad de los campos del informe (las demás se muestran tal cual y no llenan campos). */
const UCUM: Record<string, UnidadPacs> = { mm: 'mm', cm: 'cm', ml: 'ml', mL: 'ml', cm3: 'cc', 'cm/s': 'cm/s', 'm/s': 'm/s', s: 's', ms: 'ms', '%': '%', deg: '°', '/min': 'lpm', '{H.B.}/min': 'lpm', '{beats}/min': 'lpm' };
const VISIBLE: Record<string, string> = { wk: 'sem', d: 'días', g: 'g', kg: 'kg', 'mm[Hg]': 'mmHg', cm2: 'cm²', mm2: 'mm²', '1': '', '{ratio}': '' };
export const unidadDeUcum = (u: string): UnidadPacs | null => UCUM[u] ?? (u in UNIDADES_PACS ? (u as UnidadPacs) : null);
export const unidadVisible = (u: string) => unidadDeUcum(u) ?? VISIBLE[u] ?? u;
export const textoMedida = (m: MedidaEquipo) => `${numeroInforme(m.valor)} ${unidadVisible(m.unidad)}`.trim();

/** Nombres con los que una medida se reconoce en los campos (código LOINC del SR → siglas en español e inglés). */
const ALIAS: Record<string, string[]> = {
  '11820-8': ['dbp', 'diametro biparietal', 'bpd'], '11984-2': ['cc', 'circunferencia cefalica', 'perimetro cefalico', 'hc'],
  '11979-2': ['ca', 'circunferencia abdominal', 'perimetro abdominal', 'ac'], '11963-6': ['lf', 'longitud femoral', 'fl'],
  '11957-8': ['lcc', 'longitud craneo caudal', 'crl'], '11727-5': ['pfe', 'peso fetal estimado', 'efw'],
  '11851-3': ['dof', 'diametro occipito frontal', 'ofd'], '11967-7': ['lh', 'longitud humeral', 'hl'], '11850-5': ['sg', 'saco gestacional', 'gs'],
};
export const claveMedida = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const nombresDe = (m: MedidaEquipo) => new Set([claveMedida(m.nombre), ...(ALIAS[m.codigo] ?? [])]);

/**
 * Llena los campos numéricos vacíos cuyo nombre coincide con una medida (por su nombre o sus siglas) y cuya unidad se
 * puede convertir. Lo que el médico ya escribió no se toca. Devuelve el HTML y cuántos campos llenó.
 */
export function llenarConMedidas(html: string, medidas: MedidaEquipo[]): { html: string; llenados: number } {
  let llenados = 0;
  const out = mapearCampos(html, (c) => {
    if (c.t !== 'numero' || c.v !== null || !c.et) return c;
    const k = claveMedida(c.et), m = medidas.find((x) => nombresDe(x).has(k)), de = m ? unidadDeUcum(m.unidad) : null;
    if (!m || !de || !convertibles(de, c.un)) return c;
    const v = convertir(m.valor, de, c.un, c.dec ?? 2);
    if (v === null) return c;
    llenados += 1;
    return { ...c, v };
  });
  return { html: out, llenados };
}
