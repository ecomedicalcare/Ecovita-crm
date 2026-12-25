import { z } from 'zod';
import {
  MODELOS_HONORARIO, montoHonorario, puntosTramo, reglaAplicable, reglaHonorarioSchema,
  type ReglaHonorario, type TramoHonorario,
} from './honorarios.js';

/**
 * Simulador de honorarios (hon-1b, H10): estudio por estudio de un período ya pasado, cuánto cobraría el médico con sus
 * reglas de hoy y con una regla de prueba, lado a lado. No guarda nada. La base es lo cobrado sin ITBIS (la misma cifra
 * del recibo de cierre). Lo que todavía no entra, y llega en hon-2: lo que paga la ARS, la glosa, los insumos y el mínimo
 * del mes. Todo cuenta como «lo realiza».
 */
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Un cobro de un estudio del médico en el período (negativo si se anuló). */
export interface EstudioCobrado {
  id: string; fecha: string; servicio: string; item_id: number | null; categoria_id: number | null; cantidad: number; base: number;
  /** hon-2b: el estudio al que pertenece (cita y servicio). Un estudio cobrado en dos partes (paciente y ARS) cuenta una
   * vez para el escalonado, el monto fijo y los insumos. */
  clave?: string;
  /** hon-2b (H5): costo de los insumos del estudio (receta × costo); se descuenta solo con «Descontar insumos». */
  insumos?: number;
  /** hon-2b (A3): de dónde vino el dinero: lo pagó el paciente o la ARS (nombre). */
  origen?: 'paciente' | 'ars'; ars?: string | null;
  /** hon-2b (A3): no se le liquida (le factura él mismo a esa ARS), con el motivo. */
  excluida?: string | null;
  /** hon-3a (L3): llegó tarde a un mes ya liquidado (o cambió su monto): entra como ajuste y no cuenta para el mínimo. */
  ajuste?: boolean;
  /** hon-3a (L2): su estudio ya se contó en una liquidación anterior (escalonado y fijo); `insumos` trae lo que falta. */
  contado?: boolean;
  /** hon-3a: ya está en esta liquidación (número), para no contarla dos veces. */
  liquidada?: string | null;
}
/** Lo que la API entrega para simular: los cobros y lo que hace falta para elegir la regla. */
export interface DatosSimulacion {
  medico_id: number; nombre: string; especialidad_id: number | null; cobra: boolean; tramos: TramoHonorario[];
  desde: string; hasta: string; reglas: ReglaHonorario[]; estudios: EstudioCobrado[];
}

/** La regla de prueba: para todo o para una familia o un servicio, como excepción del médico. */
export const pruebaHonorarioSchema = z.object({
  alcance: z.enum(['todo', 'familia', 'servicio']).default('todo'),
  categoria_id: z.number().int().positive().nullable().default(null),
  item_id: z.number().int().positive().nullable().default(null),
  modelo: z.enum(MODELOS_HONORARIO).default('porcentaje'),
  porcentaje: z.number().min(0).max(100).nullable().default(null),
  fijo: z.number().min(0).max(9_999_999).nullable().default(null),
});
export type PruebaHonorario = z.input<typeof pruebaHonorarioSchema>;

/** La prueba como regla del médico (id 0); null si le falta algo, con el mensaje para la pantalla. */
export function reglaDePrueba(p: PruebaHonorario, medico_id: number, hoy: string): { regla: ReglaHonorario | null; error: string | null } {
  const r = reglaHonorarioSchema.safeParse({ ...pruebaHonorarioSchema.parse(p), medico_id, rol: 'realiza', desde: hoy });
  if (!r.success) return { regla: null, error: r.error.issues[0]?.message ?? 'Revisa la regla de prueba.' };
  return { regla: { ...r.data, id: 0, medico_id, hasta: null }, error: null };
}

export interface FilaSimulada extends EstudioCobrado { actual: number; prueba: number | null; motivo: string; motivo_prueba: string | null; descontado: number }
export interface Simulacion { filas: FilaSimulada[]; base: number; actual: number; prueba: number | null; diferencia: number | null; estudios: number }

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Lo que hace falta en cada fecha: las reglas, si cobra y su escalonado (hon-2b: las vigentes ese día). */
export interface ContextoHonorario { reglas: (fecha: string) => ReglaHonorario[]; cobra: (fecha: string) => boolean; tramos: (fecha: string) => TramoHonorario[] }

/**
 * El cálculo de cada parte (H2, H3, H5 y A3). Por estudio (`clave`): cuenta una vez para el escalonado y el fijo, y los
 * insumos se descuentan una sola vez entre sus partes (lo que no cupo en la primera, en la siguiente). Una anulación
 * devuelve en proporción lo que se había descontado. Lo excluido sale con 0 y su motivo.
 */
export function calcularPartes(estudios: EstudioCobrado[], medico: { medico_id: number; especialidad_id: number | null }, ctx: ContextoHonorario,
  prueba: ReglaHonorario | null = null): FilaSimulada[] {
  let n = 0;
  const vistos = new Set<string>(), resta = new Map<string, number>(), hecho = new Map<string, { base: number; ins: number }>();
  return [...estudios].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id)).map((e): FilaSimulada => {
    const k = e.clave ?? e.id;
    if (e.excluida) return { ...e, actual: 0, prueba: prueba ? 0 : null, motivo: e.excluida, motivo_prueba: prueba ? e.excluida : null, descontado: 0 };
    const primero = e.base > 0 && !vistos.has(k);
    if (primero) { vistos.add(k); resta.set(k, e.insumos ?? 0); if (!e.contado) n += 1; }
    const nuevo = primero && !e.contado;
    const cant = e.base > 0 ? (nuevo ? e.cantidad : 0) : -e.cantidad;
    const puntos = puntosTramo(ctx.tramos(e.fecha), n);
    // Insumos de esta parte: lo que queda del estudio (o, si se anula, la proporción de lo descontado)
    const h = hecho.get(k) ?? { base: 0, ins: 0 };
    const ins = e.base > 0 ? Math.min(e.base, resta.get(k) ?? 0) : -r2(h.base > 0 ? Math.min(h.ins, (h.ins * -e.base) / h.base) : 0);
    const s = { medico_id: medico.medico_id, especialidad_id: medico.especialidad_id, item_id: e.item_id, categoria_id: e.categoria_id, rol: 'realiza' as const };
    let usado = 0;
    const monto = (r: ReglaHonorario | undefined) => {
      if (!r) return 0;
      const d = r.descontar_insumos ? ins : 0;
      if (r.descontar_insumos) usado = d;
      return montoHonorario(r, e.base - d, Math.sign(e.base) * Math.abs(cant), puntos);
    };
    const reglas = ctx.reglas(e.fecha), cobra = ctx.cobra(e.fecha);
    const a = reglaAplicable(reglas, s);
    const actual = cobra ? monto(a?.regla) : 0;
    const descontado = cobra && a?.regla.descontar_insumos ? usado : 0;
    if (e.base > 0 && descontado) { resta.set(k, r2((resta.get(k) ?? 0) - descontado)); hecho.set(k, { base: h.base + e.base, ins: h.ins + descontado }); }
    else if (e.base > 0) hecho.set(k, { base: h.base + e.base, ins: h.ins });
    const conPrueba = prueba ? [prueba, ...reglas] : null;
    const p = conPrueba ? reglaAplicable(conPrueba, s) : null;
    return {
      ...e, actual, descontado, motivo: !cobra ? 'No cobra honorarios' : a?.motivo ?? 'Sin regla: no cobra',
      prueba: conPrueba ? monto(p?.regla) : null, motivo_prueba: conPrueba ? (p?.regla.id === 0 ? 'Regla de prueba' : p?.motivo ?? 'Sin regla: no cobra') : null,
    };
  });
}

/** Simula el período con las reglas de hoy (H10): la regla vigente gana por precisión (H2) y el escalonado sube desde el estudio N (H3). */
export function simularHonorarios(d: DatosSimulacion, prueba: ReglaHonorario | null): Simulacion {
  const filas = calcularPartes(d.estudios, d, { reglas: () => d.reglas, cobra: () => d.cobra, tramos: () => d.tramos }, prueba);
  const suma = (f: (x: FilaSimulada) => number) => r2(filas.reduce((t, x) => t + f(x), 0));
  const actual = suma((x) => x.actual), pr = prueba ? suma((x) => x.prueba ?? 0) : null;
  const estudios = new Set(filas.filter((x) => x.base > 0 && !x.excluida).map((x) => x.clave ?? x.id)).size;
  return { filas, base: suma((x) => (x.excluida ? 0 : x.base)), actual, prueba: pr, diferencia: pr == null ? null : r2(pr - actual), estudios };
}

/** Período por defecto (H10): la quincena anterior a la fecha dada. */
export function quincenaAnterior(hoy: string): { desde: string; hasta: string } {
  if (!FECHA.test(hoy)) throw new Error('Fecha inválida');
  const [y, m, d] = hoy.split('-').map(Number) as [number, number, number];
  if (d > 15) return { desde: `${hoy.slice(0, 8)}01`, hasta: `${hoy.slice(0, 8)}15` };
  const py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1;
  const ult = new Date(Date.UTC(py, pm, 0)).getUTCDate();
  const mm = String(pm).padStart(2, '0');
  return { desde: `${py}-${mm}-16`, hasta: `${py}-${mm}-${ult}` };
}
