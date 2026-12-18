import { z } from 'zod';
import { isrAnual, type TramoIsr } from './nomina.js';

/**
 * Nómina nom-2 (docs/propuesta-nom2.md, aprobada el 13-dic-2026): conceptos, novedades de la quincena y préstamos o
 * avances. Aquí van los tipos, los esquemas y los cálculos puros (quincenas, tabla de cuotas y topes de ley) que usan la
 * web y la API. Reglas: art. 201 del Código de Trabajo (cinco descuentos), art. 200 (embargo 1/3), sin intereses (D3) y
 * avance en una sola quincena (D4).
 */

export const BASES_LEGALES = [
  ['ley', 'Por ley (TSS e ISR)'], ['sindical', 'Cuota sindical (art. 201-2)'], ['anticipo', 'Anticipo del empleador (art. 201-3)'],
  ['credito_bancario', 'Crédito bancario con garantía (art. 201-4)'], ['pension_privada', 'Plan de pensión privado (art. 201-5)'],
  ['embargo_alimentario', 'Embargo por pensión alimentaria (art. 200)'],
] as const;
export type BaseLegal = (typeof BASES_LEGALES)[number][0];
export const ESTADOS_NOVEDAD = [['pendiente', 'Por aprobar'], ['aprobada', 'Aprobada'], ['rechazada', 'Rechazada']] as const;
export type EstadoNovedad = (typeof ESTADOS_NOVEDAD)[number][0];
export const ESTADOS_PRESTAMO = [
  ['registrado', 'Por aprobar'], ['aprobado', 'Por desembolsar'], ['activo', 'Activo'], ['saldado', 'Saldado'],
  ['rechazado', 'Rechazado'], ['anulado', 'Anulado'],
] as const;
export type EstadoPrestamo = (typeof ESTADOS_PRESTAMO)[number][0];
export const TIPOS_PRESTAMO = [['prestamo', 'Préstamo'], ['avance', 'Avance']] as const;
export type TipoPrestamo = (typeof TIPOS_PRESTAMO)[number][0];
/** Tope de la cuota sobre el neto de la quincena (Carlos, plan-nomina §8a). */
export const TOPE_CUOTA_PCT = 30;

export interface ConceptoNomina {
  id: number; clave: string | null; nombre: string; tipo: 'ingreso' | 'descuento'; forma: 'monto' | 'cantidad';
  cotiza_tss: boolean; grava_isr: boolean; regalia: boolean; base_legal: BaseLegal | null;
  manual: boolean; sistema: boolean; activo: boolean; cuenta_id: number | null; cuenta: string | null;
}
export interface NovedadFila {
  id: number; empleado_id: number; empleado: string; codigo: string; concepto_id: number; concepto: string;
  tipo: 'ingreso' | 'descuento'; repeticion: 'unica' | 'fija'; desde: string; hasta: string | null;
  cantidad: number | null; tarifa: number | null; monto: number; motivo: string; estado: EstadoNovedad;
  nota_estado: string | null; registrado_por: string | null; registrado_en: string; revisado_por: string | null;
  propia: boolean; documento_id: number | null;
  /** La novedad es del propio usuario (su ficha de empleado): no la revisa él. */
  suya: boolean;
}
export interface CuotaPrestamo { numero: number; quincena: string; monto: number; cobrado: number; estado: 'pendiente' | 'cobrada' | 'pausada' }
export interface MovimientoPrestamo {
  id: number; tipo: 'desembolso' | 'abono' | 'cuota' | 'anulacion'; fecha: string; monto: number; origen: string | null;
  asiento: string | null; nota: string; por: string | null;
}
export interface PrestamoFila {
  id: number; empleado_id: number; empleado: string; codigo: string; tipo: TipoPrestamo; monto: number; cuotas: number;
  primera: string; saldo: number; cuota: number; motivo: string; estado: EstadoPrestamo; nota_estado: string | null;
  registrado_por: string | null; registrado_en: string; propia: boolean;
  /** El préstamo es del propio usuario; `aprobo`: lo aprobó él (entonces no lo desembolsa). */
  suyo: boolean; aprobo: boolean; cobradas: number; proxima: string | null;
}
export interface PrestamoDetalle extends PrestamoFila { tabla: CuotaPrestamo[]; movimientos: MovimientoPrestamo[] }
export interface ListaNovedades { filas: NovedadFila[]; total: number; porPagina: number }
export interface ListaPrestamos { filas: PrestamoFila[]; total: number; porPagina: number }
/** Lo que cabe en la quincena de un empleado: salario vigente, neto estimado y cuota máxima (30 %). */
export interface TopeEmpleado { salario: number | null; neto: number; cuota_max: number; saldo_activo: number }
/** Opciones de los formularios de nom-2 (las cajas y bancos solo a quien paga la nómina). */
export interface CatalogoNomina { cuentas: { id: number; codigo: string; nombre: string }[]; origenes: { valor: string; nombre: string; saldo: number }[] }
export interface ResumenNovedades { por_aprobar: number; prestamos_activos: number; saldo_prestado: number; cuotas_quincena: number; quincena: string }

const red2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

// ── Quincenas: se nombran por su primer día (AAAA-MM-01 o AAAA-MM-16) ──
export function quincenaDe(fecha: string): string {
  return `${fecha.slice(0, 8)}${Number(fecha.slice(8, 10)) >= 16 ? '16' : '01'}`;
}
export function sumarQuincenas(q: string, n: number): string {
  const y = Number(q.slice(0, 4)), m = Number(q.slice(5, 7)) - 1, mitad = q.endsWith('16') ? 1 : 0;
  const total = (y * 12 + m) * 2 + mitad + n, mes = Math.floor(total / 2);
  return `${Math.floor(mes / 12)}-${String((mes % 12) + 1).padStart(2, '0')}-${total % 2 ? '16' : '01'}`;
}
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** «1.ª quincena de enero de 2027». */
export function nombreQuincena(q: string): string {
  return `${q.endsWith('16') ? '2.ª' : '1.ª'} quincena de ${MESES[Number(q.slice(5, 7)) - 1]} de ${q.slice(0, 4)}`;
}
/** ¿La novedad aplica en la quincena `q`? (única: solo la suya; fija: entre desde y hasta, o sin fin). */
export function novedadAplica(n: { repeticion: 'unica' | 'fija'; desde: string; hasta: string | null }, q: string): boolean {
  if (n.repeticion === 'unica') return n.desde === q;
  return n.desde <= q && (!n.hasta || q <= n.hasta);
}

// ── Préstamos ──
/** Tabla de cuotas iguales; el ajuste de centavos va en la última. Un avance es una sola cuota (D4). */
export function tablaCuotas(monto: number, cuotas: number, primera: string): { numero: number; quincena: string; monto: number }[] {
  const n = Math.max(1, Math.floor(cuotas)), cts = Math.round(monto * 100), base = Math.floor(cts / n) / 100;
  return Array.from({ length: n }, (_, i) => ({
    numero: i + 1, quincena: sumarQuincenas(primera, i), monto: i === n - 1 ? (cts - Math.floor(cts / n) * (n - 1)) / 100 : base,
  }));
}

/**
 * Neto estimado de una quincena con el salario mensual: salario − AFP − SFS − ISR, entre dos. Sirve para el tope de la
 * cuota antes de que exista la nómina calculada (nom-3); no cuenta topes de cotización ni otras novedades.
 */
export function netoEstimadoQuincena(salarioMensual: number, afpPct: number, sfsPct: number, escala: readonly TramoIsr[]): number {
  if (!(salarioMensual > 0)) return 0;
  const tss = (salarioMensual * (afpPct + sfsPct)) / 100;
  const isr = isrAnual((salarioMensual - tss) * 12, escala) / 12;
  return red2((salarioMensual - tss - isr) / 2);
}
export const cuotaMaxima = (netoQuincena: number, pct = TOPE_CUOTA_PCT) => red2((Math.max(0, netoQuincena) * pct) / 100);
/** Cuotas que hacen falta para que cada una quepa en el tope; null si el neto no deja espacio. */
export function cuotasNecesarias(monto: number, tope: number): number | null {
  if (!(tope > 0)) return null;
  return Math.max(1, Math.ceil(red2(monto / tope) - 1e-9));
}

// ── Topes de los descuentos (art. 200 y 201) ──
/**
 * Revisa un descuento antes de guardarlo; devuelve el aviso que impide guardarlo o null. Los topes son mensuales: una
 * novedad fija se cobra dos veces al mes.
 */
export function revisarDescuento(d: {
  base: BaseLegal | null; monto: number; repeticion: 'unica' | 'fija'; salarioMensual: number; autorizacion: boolean; ordenMenores: boolean;
}): string | null {
  if (!d.base) return 'Ese descuento no está entre los que permite el art. 201 del Código de Trabajo.';
  const mensual = d.repeticion === 'fija' ? d.monto * 2 : d.monto;
  if (d.base === 'sindical' && !d.autorizacion) return 'La cuota sindical necesita la autorización escrita del empleado (art. 201-2).';
  if (d.base === 'credito_bancario' && mensual > red2(d.salarioMensual / 6) + 0.004)
    return `El crédito bancario no puede pasar de 1/6 del salario mensual (art. 201-4): hasta RD$ ${red2(d.salarioMensual / 6).toFixed(2)} al mes.`;
  if (d.base === 'embargo_alimentario' && !d.ordenMenores && mensual > red2(d.salarioMensual / 3) + 0.004)
    return `El embargo no puede pasar de 1/3 del salario (art. 200) salvo orden por menores: hasta RD$ ${red2(d.salarioMensual / 3).toFixed(2)} al mes.`;
  return null;
}

// ── Esquemas de entrada ──
const fecha = z.string().regex(FECHA, 'Fecha no válida.');
const quincena = fecha.refine((f) => f.endsWith('-01') || f.endsWith('-16'), 'Elige la quincena.');
const dineroPos = (msg: string) => z.coerce.number().positive(msg).max(99_999_999, 'El monto es demasiado alto.').transform(red2);

export const conceptoSchema = z.object({
  id: z.number().int().positive().optional(),
  nombre: z.string().trim().min(2, 'Escribe el nombre del concepto.').max(80),
  tipo: z.enum(['ingreso', 'descuento']),
  forma: z.enum(['monto', 'cantidad']).default('monto'),
  cotiza_tss: z.boolean().default(false), grava_isr: z.boolean().default(true), regalia: z.boolean().default(false),
  base_legal: z.union([z.enum(['sindical', 'credito_bancario', 'pension_privada', 'embargo_alimentario']), z.null()]).default(null),
  activo: z.boolean().default(true),
  cuenta_id: z.union([z.number().int().positive(), z.null()]).default(null),
}).refine((c) => c.tipo === 'ingreso' || c.base_legal, { message: 'Elige en qué numeral del art. 201 cabe el descuento.', path: ['base_legal'] });

export const novedadSchema = z.object({
  id: z.number().int().positive().optional(),
  empleado_id: z.number({ message: 'Elige el empleado.' }).int().positive('Elige el empleado.'),
  concepto_id: z.number({ message: 'Elige el concepto.' }).int().positive('Elige el concepto.'),
  repeticion: z.enum(['unica', 'fija']).default('unica'),
  desde: quincena,
  hasta: z.union([quincena, z.literal(''), z.null()]).default(null).transform((v) => v || null),
  cantidad: z.union([z.coerce.number().positive('La cantidad debe ser mayor que cero.').max(9999), z.null()]).default(null),
  tarifa: z.union([z.coerce.number().positive('La tarifa debe ser mayor que cero.').max(9_999_999), z.null()]).default(null),
  monto: dineroPos('Escribe el monto.'),
  motivo: z.string().trim().max(300).default(''),
  autorizacion: z.boolean().default(false), orden_menores: z.boolean().default(false),
  documento_id: z.union([z.number().int().positive(), z.null()]).default(null),
}).refine((n) => !n.hasta || (n.repeticion === 'fija' && n.hasta >= n.desde), { message: 'La última quincena no puede ser antes de la primera.', path: ['hasta'] });

export const prestamoSchema = z.object({
  empleado_id: z.number({ message: 'Elige el empleado.' }).int().positive('Elige el empleado.'),
  tipo: z.enum(['prestamo', 'avance']),
  monto: dineroPos('Escribe el monto.'),
  cuotas: z.coerce.number().int('Las cuotas van en números enteros.').min(1, 'Al menos una cuota.').max(120, 'Hasta 120 cuotas (5 años).'),
  primera: quincena,
  motivo: z.string().trim().max(300).default(''),
}).transform((p) => (p.tipo === 'avance' ? { ...p, cuotas: 1 } : p));

const origen = z.string().regex(/^(caja|banco):\d+$/, 'Elige la caja o el banco.');
export const desembolsoSchema = z.object({ id: z.number().int().positive(), origen, fecha });
export const abonoSchema = z.object({
  id: z.number().int().positive(), origen, fecha,
  monto: dineroPos('Escribe el monto del abono.'), nota: z.string().trim().max(200).default(''),
});

/** CON-008 (hon-4c2): lo que manda la web al guardar. */
export type ConceptoEntrada = z.input<typeof conceptoSchema>;
export type NovedadEntrada = z.input<typeof novedadSchema>;
export type PrestamoEntrada = z.input<typeof prestamoSchema>;
