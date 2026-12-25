/**
 * Quincenas de nómina (nom-3): lo que viaja entre la API y la pantalla «Quincenas», y las entradas validadas.
 * El cálculo está en nomina-calculo.ts; aquí, la forma de las filas guardadas.
 */
import { z } from 'zod';
import type { AvisoRecibo, TipoLinea } from './nomina-calculo.js';
import type { FormaPago } from './nomina-empleados.js';
import type { DetalleEspecial, TipoPeriodo } from './nomina-regalia.js';
import type { DetalleLiquidacion } from './nomina-liquidacion.js';

export type EstadoPeriodo = 'calculada' | 'aprobada' | 'pagada';
export const NOMBRE_ESTADO_PERIODO: Record<EstadoPeriodo, string> = { calculada: 'Calculada', aprobada: 'Aprobada', pagada: 'Pagada' };

/** Avisos que impiden aprobar aunque haya nota: escala «Por confirmar» (D3), neto negativo, 1.ª quincena sin aprobar (D2). */
export const AVISOS_DUROS = ['escala', 'negativo', 'primera', 'parametro_falta'] as const;
/** Se aprueban solo con una nota: salario bajo el mínimo (D6) y 1.ª quincena que no está en Ecognia (D2: se simuló). */
export const AVISOS_CON_NOTA = ['minimo', 'simulada'] as const;

export interface PeriodoFila {
  id: number; quincena: string; nombre: string; estado: EstadoPeriodo; empleados: number;
  tipo: TipoPeriodo; anio: number | null; // nom-7: quincena, regalía o bonificación
  bruto: number; descuentos: number; neto: number; costo: number;
  calculadoPor: string; calculadoEn: string | null; aprobadoPor: string; aprobadoEn: string | null;
  bloqueos: number; // avisos que impiden aprobar (con o sin nota)
}
export interface ListaPeriodos {
  filas: PeriodoFila[];
  siguiente: string; // la quincena que toca calcular (o recalcular)
  especiales: { regalia: number; bonificacion: number; aviso: string | null }; // años que tocan (nom-7) y el aviso del 20-dic
  liquidaciones: string[]; // nom-8: plazos de pago y de la comunicación a Trabajo por vencer o vencidos
}

export interface ReciboFila {
  id: number; empleadoId: number; codigo: string; nombre: string; dias: number | null;
  bruto: number; tss: number; isr: number; otros: number; neto: number; costo: number;
  avisos: AvisoRecibo[]; suyo: boolean;
  pago: PagoRecibo | null; // null mientras no se ha pagado (nom-4, D6)
}

/** Pago de un recibo (nom-4, D4): la transferencia y el cheque salen de un banco; el efectivo, de una caja. */
export interface PagoRecibo { forma: FormaPago; fecha: string; referencia: string; origen: string; pagadoPor: string }

export interface PermisosPeriodo { calcular: boolean; aprobar: boolean; reabrir: boolean; exportar: boolean; pagar: boolean; banco: boolean; volantes: boolean }

export interface DetallePeriodo {
  periodo: PeriodoFila & { nota: string | null; notaReabrir: string | null; reabiertoPor: string; reabiertoEn: string | null };
  avisos: AvisoRecibo[]; // de la quincena
  recibos: ReciboFila[];
  permisos: PermisosPeriodo;
  motivo: string | null; // por qué no puede aprobar quien mira, si no puede
  motivoPagar: string | null; // por qué no puede pagar quien tiene el permiso (D8), si no puede
  pideNota: boolean; // hay un salario bajo el mínimo: aprobar pide nota (D6)
  especial: DetalleEspecial | null; // nom-7: la base de la regalía o el reparto de la bonificación
  liquidacion: DetalleLiquidacion | null; // nom-8: el desglose de la liquidación
  permisosLiquidacion: { editar: boolean; anular: boolean } | null;
}

export interface LineaGuardada {
  clave: string; nombre: string; tipo: TipoLinea; monto: number; explica: string;
  origen: { tipo: 'novedad' | 'cuota'; id: number; numero: number | null } | null;
}
export interface ReciboDetalle {
  recibo: ReciboFila & {
    quincena: string; salarioMensual: number; cotizable: number; gravable: number;
    afp: number; sfs: number; dependientes: number; afpEmpleador: number; sfsEmpleador: number; srl: number; infotep: number;
  };
  lineas: LineaGuardada[];
}

const QUINCENA = z.string().regex(/^\d{4}-\d{2}-(01|16)$/, 'Elige una quincena (día 1 o 16).');
export const calcularQuincenaSchema = z.object({ quincena: QUINCENA });
export const aprobarQuincenaSchema = z.object({
  id: z.coerce.number().int().positive(),
  nota: z.string().trim().max(500).optional().default(''),
});
export const reabrirQuincenaSchema = z.object({
  id: z.coerce.number().int().positive(),
  nota: z.string().trim().min(10, 'Explica por qué se reabre (mínimo 10 letras).').max(500, 'La nota es de hasta 500 letras.'),
});

const FECHA = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida.');
/** Pago de uno o varios recibos de una quincena aprobada (nom-4, D4–D6, D8). */
export const pagarRecibosSchema = z.object({
  periodo: z.coerce.number().int().positive(),
  ids: z.array(z.coerce.number().int().positive()).min(1, 'Elige al menos un recibo.').max(500),
  origen: z.string().regex(/^(caja|banco):\d+$/, 'Elige de qué caja o banco sale el dinero.'),
  forma: z.enum(['transferencia', 'cheque', 'efectivo'], { message: 'Elige la forma de pago.' }),
  referencia: z.string().trim().max(60).optional().default(''),
  fecha: FECHA,
}).superRefine((d, x) => {
  const caja = d.origen.startsWith('caja:');
  if (d.forma === 'efectivo' && !caja) x.addIssue({ code: 'custom', path: ['origen'], message: 'El efectivo sale de una caja chica.' });
  if (d.forma !== 'efectivo' && caja) x.addIssue({ code: 'custom', path: ['origen'], message: 'La transferencia y el cheque salen de un banco.' });
  if (d.forma === 'cheque' && !d.referencia) x.addIssue({ code: 'custom', path: ['referencia'], message: 'Escribe el número del cheque.' });
});
export type PagarRecibos = z.infer<typeof pagarRecibosSchema>;

/** Nueva vigencia de un parámetro legal o de la escala del ISR (D3, D7): no se borra lo anterior, se agrega con fecha. */
export const parametroNuevoSchema = z.object({
  clave: z.string().trim().regex(/^[a-z0-9_]{3,60}$/, 'Clave no válida.'),
  valor: z.coerce.number().min(0, 'El valor no puede ser negativo.').max(1e12),
  unidad: z.enum(['pct', 'rd', 'cantidad', 'dias', 'factor']),
  desde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida.')
    .refine((d) => !Number.isNaN(Date.parse(`${d}T12:00:00Z`)) && new Date(`${d}T12:00:00Z`).toISOString().startsWith(d), 'Fecha no válida.'),
  fuente: z.string().trim().min(3, 'Indica de dónde sale el valor (resolución, factura, enlace).').max(300),
  nota: z.string().trim().max(300).optional().default(''),
}).refine((p) => p.unidad !== 'pct' || p.valor <= 100, { message: 'Un porcentaje no pasa de 100.', path: ['valor'] });
export const escalaNuevaSchema = z.object({
  desde: z.string().regex(/^\d{4}-01-01$/, 'La escala del ISR rige desde el 1 de enero.'),
  fuente: z.string().trim().min(3, 'Indica de dónde sale la escala (resolución o publicación de la DGII).').max(300),
  tramos: z.array(z.object({
    desde: z.coerce.number().min(0), tasa: z.coerce.number().min(0).max(100), fijo: z.coerce.number().min(0),
  })).min(2, 'La escala lleva al menos el tramo exento y uno gravado.').max(8),
}).refine((e) => e.tramos.every((t, i) => i === 0 || t.desde > e.tramos[i - 1]!.desde), { message: 'Los tramos van de menor a mayor.', path: ['tramos'] })
  .refine((e) => e.tramos[0]!.desde === 0 && e.tramos[0]!.tasa === 0, { message: 'El primer tramo es el exento: desde 0 y tasa 0.', path: ['tramos'] });

/** CON-008 (hon-4c2): lo que manda la web al guardar un parámetro o una escala. */
export type ParametroEntrada = z.input<typeof parametroNuevoSchema>;
export type EscalaEntrada = z.input<typeof escalaNuevaSchema>;
