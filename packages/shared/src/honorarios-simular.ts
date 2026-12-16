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

export interface FilaSimulada extends EstudioCobrado { actual: number; prueba: number | null; motivo: string; motivo_prueba: string | null }
export interface Simulacion { filas: FilaSimulada[]; base: number; actual: number; prueba: number | null; diferencia: number | null; estudios: number }

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Simula el período: la regla vigente gana por precisión (H2) y el escalonado sube desde el estudio N (H3). */
export function simularHonorarios(d: DatosSimulacion, prueba: ReglaHonorario | null): Simulacion {
  const conPrueba = prueba ? [prueba, ...d.reglas] : null;
  let n = 0;
  const filas = [...d.estudios].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id)).map((e): FilaSimulada => {
    if (e.base > 0) n += 1;
    const puntos = puntosTramo(d.tramos, n);
    const s = { medico_id: d.medico_id, especialidad_id: d.especialidad_id, item_id: e.item_id, categoria_id: e.categoria_id, rol: 'realiza' as const };
    const monto = (r: ReglaHonorario | undefined) => (r ? montoHonorario(r, e.base, Math.sign(e.base) * e.cantidad, puntos) : 0);
    const a = reglaAplicable(d.reglas, s);
    const p = conPrueba ? reglaAplicable(conPrueba, s) : null;
    return {
      ...e, actual: d.cobra ? monto(a?.regla) : 0, motivo: !d.cobra ? 'No cobra honorarios' : a?.motivo ?? 'Sin regla: no cobra',
      prueba: conPrueba ? monto(p?.regla) : null, motivo_prueba: conPrueba ? (p?.regla.id === 0 ? 'Regla de prueba' : p?.motivo ?? 'Sin regla: no cobra') : null,
    };
  });
  const suma = (f: (x: FilaSimulada) => number) => r2(filas.reduce((t, x) => t + f(x), 0));
  const actual = suma((x) => x.actual), pr = prueba ? suma((x) => x.prueba ?? 0) : null;
  return { filas, base: suma((x) => x.base), actual, prueba: pr, diferencia: pr == null ? null : r2(pr - actual), estudios: n };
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
