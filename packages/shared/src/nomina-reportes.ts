/**
 * Reportes de Nómina (nom-9, docs/propuesta-nom-reportes.md, aprobada por Carlos el 15-dic-2026). Puro: agrupa lo que
 * la API lee de los recibos aprobados y calcula las provisiones al cierre de un mes.
 */
import { z } from 'zod';
import { antiguedadSalida, diasCesantia, diasPreaviso, type ParamsLiquidacion } from './nomina-liquidacion.js';

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const TIPOS_REPORTE_NOM = ['costo', 'provisiones', 'vacaciones', 'vencimientos'] as const;
export type TipoReporteNom = (typeof TIPOS_REPORTE_NOM)[number];
export const AGRUPAR_COSTO = ['departamento', 'centro', 'medico', 'empleado'] as const;
export type AgruparCosto = (typeof AGRUPAR_COSTO)[number];
export const NOMBRE_AGRUPAR: Record<AgruparCosto, string> = { departamento: 'Departamento', centro: 'Centro de costo', medico: 'Médico', empleado: 'Empleado' };
/** D5: estas agrupaciones muestran lo de cada persona; solo quien calcula o aprueba la nómina. */
export const AGRUPAR_PERSONAL: readonly AgruparCosto[] = ['medico', 'empleado'];

const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
export const reporteNomSchema = z.object({
  tipo: z.enum(TIPOS_REPORTE_NOM).default('costo'),
  desde: z.string().regex(MES, 'Mes no válido.'),
  hasta: z.string().regex(MES, 'Mes no válido.'),
  por: z.enum(AGRUPAR_COSTO).default('departamento'),
}).refine((d) => d.desde <= d.hasta, { path: ['hasta'], message: 'El mes final no puede ser antes del inicial.' })
  .refine((d) => (Number(d.hasta.slice(0, 4)) - Number(d.desde.slice(0, 4))) * 12 + Number(d.hasta.slice(5)) - Number(d.desde.slice(5)) < 24,
    { path: ['desde'], message: 'Elige un rango de hasta 24 meses.' });
export type FiltroReporteNom = z.infer<typeof reporteNomSchema>;

// ── D2 · Costo de la nómina ──
/** Un recibo de una corrida aprobada, como lo lee la API. */
export interface ReciboCosto {
  empleadoId: number; nombre: string; departamento: string | null; centro: string | null; medico: boolean; mes: string;
  bruto: number; salario: number; especiales: number; prestaciones: number;
  afp: number; sfs: number; srl: number; infotep: number;
}
export interface FilaCosto {
  clave: string; nombre: string; personas: number;
  salario: number; otros: number; especiales: number; prestaciones: number; bruto: number;
  afp: number; sfs: number; srl: number; infotep: number; aportes: number; costo: number; parte: number;
  /** Por mes del rango: costo = bruto + aportes (la gráfica de área apila los dos). */
  meses: { mes: string; costo: number; bruto: number; aportes: number }[];
}
export interface ReporteCosto { por: AgruparCosto; filas: FilaCosto[]; total: FilaCosto; meses: string[]; recibos: number }

const grupo = (r: ReciboCosto, por: AgruparCosto): [string, string] => {
  if (por === 'departamento') return [r.departamento ?? '', r.departamento ?? 'Sin departamento'];
  if (por === 'centro') return [r.centro ?? '', r.centro ?? 'Sin centro de costo'];
  if (por === 'medico') return r.medico ? [`e${r.empleadoId}`, r.nombre] : ['', 'Personal que no es médico'];
  return [`e${r.empleadoId}`, r.nombre];
};
const vacia = (clave: string, nombre: string): FilaCosto & { ids: Set<number>; porMes: Map<string, { b: number; a: number }> } => ({
  clave, nombre, personas: 0, salario: 0, otros: 0, especiales: 0, prestaciones: 0, bruto: 0, afp: 0, sfs: 0, srl: 0, infotep: 0, aportes: 0, costo: 0, parte: 0,
  meses: [], ids: new Set(), porMes: new Map(),
});

/** Lista de meses AAAA-MM del rango, incluidos los dos extremos. */
export function mesesEntre(desde: string, hasta: string): string[] {
  const out: string[] = [];
  for (let [y, m] = [Number(desde.slice(0, 4)), Number(desde.slice(5))]; `${y}-${String(m).padStart(2, '0')}` <= hasta; m === 12 ? (y++, m = 1) : m++)
    out.push(`${y}-${String(m).padStart(2, '0')}`);
  return out;
}

/** Suma los recibos por grupo; costo = bruto + aportes de la clínica. Ordena de mayor a menor costo. */
/** Nombre del grupo que junta los departamentos o centros chicos (SEG-4). */
export const GRUPO_OTROS = 'Otros (grupos de menos de 3 personas)';
/**
 * Junta el costo por grupo. Con `minPersonas` (SEG-4, Carlos 15-dic-2026), los grupos con menos personas van juntos a
 * «Otros», para que quien solo ve Nómina no deduzca el salario de una persona sola en su departamento.
 */
export function agruparCosto(recibos: readonly ReciboCosto[], por: AgruparCosto, desde: string, hasta: string, minPersonas = 0): ReporteCosto {
  const meses = mesesEntre(desde, hasta), mapa = new Map<string, ReturnType<typeof vacia>>(), tot = vacia('total', 'Total');
  const gente = new Map<string, Set<number>>();
  for (const r of recibos) { const k = grupo(r, por)[0]; gente.set(k, (gente.get(k) ?? new Set()).add(r.empleadoId)); }
  for (const r of recibos) {
    const chico = (gente.get(grupo(r, por)[0])?.size ?? 0) < minPersonas;
    const [k, n] = chico ? ['otros', GRUPO_OTROS] : grupo(r, por);
    const g = mapa.get(k) ?? vacia(k, n);
    mapa.set(k, g);
    for (const f of [g, tot]) {
      const aportes = r.afp + r.sfs + r.srl + r.infotep;
      f.ids.add(r.empleadoId);
      f.salario += r.salario; f.especiales += r.especiales; f.prestaciones += r.prestaciones; f.bruto += r.bruto;
      f.otros += r.bruto - r.salario - r.especiales - r.prestaciones;
      f.afp += r.afp; f.sfs += r.sfs; f.srl += r.srl; f.infotep += r.infotep; f.aportes += aportes; f.costo += r.bruto + aportes;
      const m = f.porMes.get(r.mes) ?? { b: 0, a: 0 };
      f.porMes.set(r.mes, { b: m.b + r.bruto, a: m.a + aportes });
    }
  }
  const cerrar = (f: ReturnType<typeof vacia>): FilaCosto => {
    const { ids, porMes, ...resto } = f;
    const n = Object.fromEntries(Object.entries(resto).map(([k, v]) => [k, typeof v === 'number' ? r2(v) : v])) as unknown as FilaCosto;
    return { ...n, personas: ids.size, parte: tot.costo ? r2((f.costo / tot.costo) * 100) : 0, meses: meses.map((mes) => {
      const m = porMes.get(mes) ?? { b: 0, a: 0 };
      return { mes, costo: r2(m.b + m.a), bruto: r2(m.b), aportes: r2(m.a) };
    }) };
  };
  const filas = [...mapa.values()].map(cerrar).sort((a, b) => b.costo - a.costo || a.nombre.localeCompare(b.nombre));
  return { por, filas, total: cerrar(tot), meses, recibos: recibos.length };
}

// ── D4 · Provisiones (solo reporte) ──
export interface EntradaProvision {
  empleadoId: number; nombre: string; ingreso: string; corte: string; salario: number; divisor: number;
  devengadoAnio: number; regaliaPagada: boolean; topeRegalia: number | null; vacDisponibles: number; pl: ParamsLiquidacion;
}
export interface FilaProvision {
  empleadoId: number; nombre: string; antiguedad: string; diario: number;
  regalia: number; vacDias: number; vacaciones: number; preDias: number; preaviso: number; cesDias: number; cesantia: number;
}
/** Lo que la clínica ya debe a la fecha de corte: regalía del año y vacaciones; preaviso y cesantía solo de referencia. */
export function provisionEmpleado(e: EntradaProvision): FilaProvision {
  const diario = r2(e.salario / e.divisor), ant = antiguedadSalida(e.ingreso, e.corte);
  const doceavo = r2(e.devengadoAnio / 12), regalia = e.regaliaPagada ? 0 : e.topeRegalia === null ? doceavo : Math.min(doceavo, e.topeRegalia);
  const preDias = diasPreaviso(ant.meses, e.pl), cesDias = diasCesantia(ant, e.pl).dias, vacDias = Math.max(0, e.vacDisponibles);
  return { empleadoId: e.empleadoId, nombre: e.nombre, antiguedad: ant.texto, diario, regalia, vacDias, vacaciones: r2(vacDias * diario),
    preDias, preaviso: r2(preDias * diario), cesDias, cesantia: r2(cesDias * diario) };
}
export interface ReporteProvisiones { corte: string; filas: FilaProvision[]; total: Omit<FilaProvision, 'empleadoId' | 'nombre' | 'antiguedad' | 'diario'> }
export function totalProvisiones(corte: string, filas: FilaProvision[]): ReporteProvisiones {
  const s = (k: keyof ReporteProvisiones['total']) => r2(filas.reduce((t, f) => t + f[k], 0));
  return { corte, filas, total: { regalia: s('regalia'), vacDias: s('vacDias'), vacaciones: s('vacaciones'), preDias: s('preDias'), preaviso: s('preaviso'),
    cesDias: s('cesDias'), cesantia: s('cesantia') } };
}

// ── Vacaciones y vencimientos ──
export interface FilaVacaciones { empleadoId: number; nombre: string; ingreso: string; anio: number; derecho: number; tomados: number; disponible: number; vencidos: number; pendientes: number }
export interface FilaVencimiento { empleadoId: number; nombre: string; tipo: string; descripcion: string; numero: string; vence: string; dias: number; estado: 'vencido' | 'por_vencer' }
/** D6: avisar desde 60 días antes. */
export const DIAS_AVISO_VENCE = 60;

export type ReporteNomina =
  | { tipo: 'costo'; desde: string; hasta: string; detalle: boolean; costo: ReporteCosto }
  | { tipo: 'provisiones'; desde: string; hasta: string; detalle: boolean; provisiones: ReporteProvisiones }
  | { tipo: 'vacaciones'; desde: string; hasta: string; detalle: boolean; vacaciones: FilaVacaciones[] }
  | { tipo: 'vencimientos'; desde: string; hasta: string; detalle: boolean; vencimientos: FilaVencimiento[] };
