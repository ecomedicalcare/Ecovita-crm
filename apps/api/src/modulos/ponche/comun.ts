import { createHash } from 'node:crypto';
import { indiceDia, jornadaDe, type DiaTurno, type Jornada, type TipoTurno } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import { exigir, type Quien } from '../nomina/comun';

/** Lo común del ponche (pon-1 y pon-2a): permiso, el empleado de la sesión, la hora de Santo Domingo y la jornada del día. */
export const ZONA = 'America/Santo_Domingo';
export const exigirPonche = (q: Quien) => exigir(q, 'puede_gestionar_ponche', 'Solo quien gestiona el ponche puede hacer esto.');
export const huellaDe = (llave: string) => createHash('sha256').update(llave).digest('hex');

/** El empleado activo unido al usuario de la sesión (ficha › Datos › Usuario del CRM). */
export async function empleadoDe(uid: number): Promise<{ id: number; nombre: string } | null> {
  return (await uno<{ id: number; nombre: string }>(`SELECT id::int, nombres || ' ' || apellidos AS nombre FROM nomina.empleados
    WHERE usuario_id = :u AND estado = 'activo' AND deleted_at IS NULL ORDER BY id LIMIT 1`, { u: uid })) ?? null;
}
export async function exigirEmpleado(uid: number) {
  const e = await empleadoDe(uid);
  if (!e) throw new HttpError(403, 'Tu usuario no está unido a un empleado activo: pídele a RR. HH. que lo una en tu ficha.', 'sin_empleado');
  return e;
}

/** Fecha (YYYY-MM-DD) y minutos desde la medianoche, en Santo Domingo. */
export function ahoraRD(d = new Date()) {
  const f = d.toLocaleDateString('en-CA', { timeZone: ZONA });
  const [h, m] = d.toLocaleTimeString('en-GB', { timeZone: ZONA, hour12: false }).split(':').map(Number);
  return { fecha: f, min: (h! % 24) * 60 + m! };
}

export interface Asignacion { empleado_id: number; turno: string; tipo: TipoTurno; dias: DiaTurno[]; inicio_ciclo: string; sucursal_id: number | null }
/** El turno vigente de cada empleado en una fecha (de uno o de todos). */
export function asignaciones(fecha: string, empleado?: number) {
  return sel<Asignacion>(`SELECT a.empleado_id::int, t.nombre AS turno, t.tipo, t.dias, to_char(a.inicio_ciclo, 'YYYY-MM-DD') AS inicio_ciclo, a.sucursal_id::int
    FROM nomina.empleado_turnos a JOIN nomina.turnos t ON t.id = a.turno_id
    WHERE a.deleted_at IS NULL AND a.desde <= :f::date AND (a.hasta IS NULL OR a.hasta >= :f::date) ${empleado ? 'AND a.empleado_id = :e' : ''}`,
  { f: fecha, e: empleado ?? 0 });
}
export const jornadaEn = (a: Asignacion | undefined, fecha: string): Jornada | null =>
  (a ? jornadaDe(a.dias[indiceDia(a, a.inicio_ciclo, fecha)]!) : null);
