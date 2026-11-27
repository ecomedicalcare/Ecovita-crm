import { tienePermiso, type AccessClaims, type PermisoPedido, type TipoCuentaTes, redondear2 } from '@ecovita/shared';
import { HttpError } from '@/lib/http';

/**
 * Tesorería (fin-7a): mismas reglas y permisos de la Contabilidad del CRM: ver «Ver contabilidad», crear cuentas
 * «Registrar movimientos», editar, mover dinero y contabilizar «Editar movimientos».
 */
export interface Quien { uid: number; claims: AccessClaims }
export const puede = (q: Quien, p: PermisoPedido) => tienePermiso(q.claims.permisos, q.claims.rol, p);
export function exigir(q: Quien, p: PermisoPedido, msg: string) { if (!puede(q, p)) throw new HttpError(403, msg, 'sin_permiso'); }
export const err = (m: string, st = 400, c = 'validacion') => new HttpError(st, m, c);
export const s = (v: unknown) => (v == null ? '' : String(v));
export const tipoDe = (v: unknown): TipoCuentaTes => (v === 'banco' ? 'banco' : 'caja');
export const T = {
  banco: { tabla: 'contabilidad.bancos', mov: 'contabilidad.banco_movimientos', padre: 'banco_id', nombre: `b.nombre_banco || ' · ' || right(coalesce(b.numero_cuenta, ''), 4)` },
  caja: { tabla: 'contabilidad.caja_chica', mov: 'contabilidad.caja_chica_movimientos', padre: 'caja_chica_id', nombre: 'b.nombre' },
} as const;
export const VIVO = `b.deleted_at IS NULL AND coalesce(b.estatus, 'activo') <> 'eliminado'`;
export const r2 = redondear2; // redondeo único (packages/shared/src/ventas.ts)
export const dinero = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** Movimiento que creó el sistema (cobro de cita, pago o reversión de gasto): no se contabiliza a mano (ctbMovEsAuto del CRM). */
export const AUTO = (m: string) => `(${m}.origen IN ('auto', 'cobro') OR coalesce(${m}.descripcion, '') ~ '^(Ingreso por cita #|Reversión cita #|Pago de gasto #|Reversión gasto #)')`;
/** ag-2c §4.6: el gasto, depósito o reposición de una caja con turno abierto queda en ese turno (cuenta en lo esperado). */
export const TURNO_CAJA = `(SELECT s.id FROM ventas.caja_sesiones s WHERE s.caja_chica_id = :id AND s.estado = 'abierta' LIMIT 1)`;
