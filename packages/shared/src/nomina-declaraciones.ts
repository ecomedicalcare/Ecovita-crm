import { z } from 'zod';
import { feriadosOficialesRD } from './configuracion-horarios.js';
import { plantillaArchivoSchema } from './nomina-plantilla.js';

/**
 * Declaraciones de la nómina (nom-7d, aprobada por Carlos el 15-dic-2026 con lo recomendado, D1–D8): TSS
 * (autodeterminación mensual y novedades) para el SUIR+, IR-3 e IR-13 de la DGII y DGT-3 y DGT-4 del Ministerio de
 * Trabajo (SIRLA). D3: el IR-3 no lleva archivo propio (la DGII toma el detalle del archivo de la TSS); se muestra el
 * total retenido y se registra el pago. D6: los vencimientos se cambian en Parámetros.
 */
export const TIPOS_DECL = ['tss_am', 'tss_nv', 'ir3', 'ir13', 'dgt3', 'dgt4', 'ir17'] as const;
export type TipoDecl = (typeof TIPOS_DECL)[number];
export const NOMBRE_DECL: Record<TipoDecl, string> = {
  tss_am: 'TSS · Autodeterminación',
  tss_nv: 'TSS · Novedades',
  ir3: 'IR-3 · Retenciones',
  ir13: 'IR-13 · Resumen anual',
  dgt3: 'DGT-3 · Planilla de personal',
  dgt4: 'DGT-4 · Cambios en la planilla',
  ir17: 'IR-17 · Retenciones de ISR',
};
/** Las que se presentan una vez al año (período = 1.º de enero). */
export const ANUALES: readonly TipoDecl[] = ['ir13', 'dgt3'];
/** Las que tienen archivo para subir (el IR-3 no; el IR-13 sale en Excel y PDF). */
export const CON_ARCHIVO: readonly TipoDecl[] = ['tss_am', 'tss_nv', 'dgt3', 'dgt4'];
/** Las que se pagan (D7). */
export const CON_PAGO: readonly TipoDecl[] = ['tss_am', 'ir3', 'ir17'];
/** Las que se presentan sin archivo (en la Oficina Virtual de la DGII). */
export const SIN_ARCHIVO: readonly TipoDecl[] = ['ir3', 'ir17'];

export type EstadoDecl = 'pendiente' | 'exportada' | 'presentada' | 'pagada';
export interface FilaDeclaracion {
  id: number | null;
  tipo: TipoDecl;
  periodo: string; // AAAA-MM-01
  vence: string; // AAAA-MM-DD
  estado: EstadoDecl;
  monto: number;
  empleados: number;
  confirmacion: string | null;
  presentadaEn: string | null;
  pagadoEn: string | null;
  /** la presentó quien consulta: el pago lo hace otra persona */
  propia: boolean;
  /** por qué todavía no se puede bajar (quincenas sin aprobar, sin empleados…) */
  motivo: string | null;
}
export interface NovedadTss {
  clave: string; // ingreso:12, salida:12, salario:345, licencia:7
  tipo: 'ingreso' | 'salida' | 'salario' | 'licencia';
  fecha: string;
  empleado: string;
  documento: string;
  salario: number;
  excluida: { motivo: string } | null;
}
export interface DatosDeclaraciones {
  mes: string; // AAAA-MM-01 del mes mostrado
  filas: FilaDeclaracion[];
  novedades: NovedadTss[];
  proxima: { tipo: TipoDecl; periodo: string; vence: string; dias: number } | null;
  permisos: { declarar: boolean; pagar: boolean };
}

// ── Configuración por centro (D1, D5 y D6) ──
export const vencimientosSchema = z.object({
  tssDiaHabil: z.coerce.number({ message: 'Escribe un número.' }).int('Escribe un número entero.').min(1, 'Elige un día del 1 al 10.').max(10, 'Elige un día del 1 al 10.').default(3),
  ir3Dia: z.coerce.number({ message: 'Escribe un número.' }).int('Escribe un número entero.').min(1, 'Elige un día del 1 al 28.').max(28, 'Elige un día del 1 al 28.').default(10),
  dgt4Dia: z.coerce.number({ message: 'Escribe un número.' }).int('Escribe un número entero.').min(1, 'Elige un día del 1 al 28.').max(28, 'Elige un día del 1 al 28.').default(15),
  ir17Dia: z.coerce.number({ message: 'Escribe un número.' }).int('Escribe un número entero.').min(1, 'Elige un día del 1 al 28.').max(28, 'Elige un día del 1 al 28.').default(10),
  ir13: z.string().regex(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'Escribe la fecha como MM-DD.').default('03-15'),
  dgt3: z.string().regex(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'Escribe la fecha como MM-DD.').default('01-15'),
  avisoDias: z.coerce.number({ message: 'Escribe un número.' }).int('Escribe un número entero.').min(1, 'Avisa con 1 a 30 días de anticipación.').max(30, 'Avisa con 1 a 30 días de anticipación.').default(5),
});
export type Vencimientos = z.infer<typeof vencimientosSchema>;
export const VENCIMIENTOS_DEF: Vencimientos = vencimientosSchema.parse({});

export const FORMATOS_DECL = ['tss_am', 'tss_nv', 'dgt3', 'dgt4'] as const;
export type FormatoDecl = (typeof FORMATOS_DECL)[number];
export const configDeclSchema = z.object({
  formatos: z.object({
    tss_am: plantillaArchivoSchema.nullable().default(null),
    tss_nv: plantillaArchivoSchema.nullable().default(null),
    dgt3: plantillaArchivoSchema.nullable().default(null),
    dgt4: plantillaArchivoSchema.nullable().default(null),
  }).default({ tss_am: null, tss_nv: null, dgt3: null, dgt4: null }),
  vencimientos: vencimientosSchema.default(VENCIMIENTOS_DEF),
});
export type ConfigDecl = z.infer<typeof configDeclSchema>;

// ── Acciones ──
const periodo = z.string().regex(/^\d{4}-\d{2}-01$/, 'Período no válido.');
export const declSchema = z.object({ tipo: z.enum(TIPOS_DECL), periodo });
export const presentarDeclSchema = declSchema.extend({
  confirmacion: z.string().trim().min(3, 'Escribe el número de confirmación.').max(40),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida.'),
});
export const pagarDeclSchema = declSchema.extend({
  origen: z.string().regex(/^(caja|banco):\d+$/, 'Elige de dónde sale el dinero.'),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida.'),
  referencia: z.string().trim().max(40).default(''),
});
export const excluirNovedadSchema = z.object({
  periodo,
  clave: z.string().regex(/^(ingreso|salida|salario):\d+$/),
  motivo: z.string().trim().max(200).default(''), // vacío = volver a incluirla
});

// ── Vencimientos (D6) ──
const iso = (d: Date) => d.toISOString().slice(0, 10);
const feriados = new Map<number, Set<string>>();
function esHabil(f: string): boolean {
  const d = new Date(`${f}T00:00:00Z`), y = d.getUTCFullYear(), w = d.getUTCDay();
  if (w === 0 || w === 6) return false;
  if (!feriados.has(y)) feriados.set(y, new Set(feriadosOficialesRD(y).map((x) => x.fecha)));
  return !feriados.get(y)!.has(f);
}
/** La misma fecha si es hábil; si no, el siguiente día hábil. */
export function habilDesde(f: string): string {
  const d = new Date(`${f}T00:00:00Z`);
  while (!esHabil(iso(d))) d.setUTCDate(d.getUTCDate() + 1);
  return iso(d);
}
/** El n-ésimo día hábil del mes (AAAA-MM). */
export function diaHabil(mes: string, n: number): string {
  const d = new Date(`${mes}-01T00:00:00Z`);
  let k = 0;
  for (;;) {
    if (esHabil(iso(d)) && ++k === n) return iso(d);
    d.setUTCDate(d.getUTCDate() + 1);
  }
}
const mesSiguiente = (p: string) => {
  const d = new Date(`${p.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return iso(d).slice(0, 7);
};
const dd = (n: number) => String(n).padStart(2, '0');

/** Fecha límite de una declaración del período (las anuales, al año siguiente). */
export function vencimiento(tipo: TipoDecl, periodo: string, v: Vencimientos = VENCIMIENTOS_DEF): string {
  const sig = mesSiguiente(periodo), anio = Number(periodo.slice(0, 4)) + 1;
  switch (tipo) {
    case 'tss_am':
    case 'tss_nv':
      return diaHabil(sig, v.tssDiaHabil);
    case 'ir3':
      return habilDesde(`${sig}-${dd(v.ir3Dia)}`);
    case 'ir17':
      return habilDesde(`${sig}-${dd(v.ir17Dia)}`);
    case 'dgt4':
      return habilDesde(`${sig}-${dd(v.dgt4Dia)}`);
    case 'ir13':
      return habilDesde(`${anio}-${v.ir13}`);
    case 'dgt3':
      return habilDesde(`${anio}-${v.dgt3}`);
  }
}

/** Días entre dos fechas AAAA-MM-DD (negativo si ya pasó). */
export const diasHasta = (hoy: string, f: string) =>
  Math.round((Date.parse(`${f}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)) / 86_400_000);
