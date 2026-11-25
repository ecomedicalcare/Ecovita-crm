import type { ConcContable } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { exigir, r2, type Quien } from './comun';

/**
 * Conciliación con la contabilidad (conciliacion_get del CRM, ronda 27): el saldo de cada caja chica y banco al corte
 * contra el saldo de su cuenta en el mayor (saldo inicial de la cuenta + asientos confirmados) y por qué no cuadran:
 * movimientos hechos a mano sin asiento, una cuenta contable compartida entre varias cajas/bancos, o asientos manuales
 * que tocan la cuenta sin movimiento en la caja/banco. Además, la fecha de la última conciliación bancaria cerrada.
 */
const AUTO = `(m.origen = 'auto' OR coalesce(m.descripcion, '') ~ '^(Ingreso por cita #|Reversión cita #|Pago de gasto #|Reversión gasto #)')`;

export async function conciliacionContable(q: Quien, hasta0: string | null): Promise<{ hasta: string; items: ConcContable[] }> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const hasta = /^\d{4}-\d{2}-\d{2}$/.test(hasta0 ?? '') ? hasta0! : new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
  const vivo = `b.deleted_at IS NULL AND coalesce(b.estatus, 'activo') <> 'eliminado'`;
  const filas = await sel<Omit<ConcContable, 'diferencia' | 'compartida'> & { cta: number | null }>(`
    SELECT 'caja' AS tipo, b.id::int AS id, b.nombre AS nombre, b.cuenta_contable_id::int AS cta,
      (coalesce(b.saldo_actual, 0) - coalesce((SELECT sum(CASE WHEN m.tipo = 'gasto' THEN -m.monto ELSE m.monto END) FROM contabilidad.caja_chica_movimientos m WHERE m.caja_chica_id = b.id AND m.deleted_at IS NULL AND m.fecha > :h::date), 0))::float AS saldo,
      (SELECT count(*)::int FROM contabilidad.caja_chica_movimientos m WHERE m.caja_chica_id = b.id AND m.deleted_at IS NULL AND m.asiento_id IS NULL AND NOT ${AUTO} AND m.fecha <= :h::date) AS sin_asiento,
      coalesce((SELECT sum(CASE WHEN m.tipo = 'gasto' THEN -m.monto ELSE m.monto END) FROM contabilidad.caja_chica_movimientos m WHERE m.caja_chica_id = b.id AND m.deleted_at IS NULL AND m.asiento_id IS NULL AND NOT ${AUTO} AND m.fecha <= :h::date), 0)::float AS sin_asiento_monto,
      NULL::text AS ultima
    FROM contabilidad.caja_chica b WHERE ${vivo}
    UNION ALL
    SELECT 'banco', b.id::int, b.nombre_banco || ' · ' || right(coalesce(b.numero_cuenta, ''), 4), b.cuenta_contable_id::int,
      (coalesce(b.saldo_actual, 0) - coalesce((SELECT sum(CASE WHEN m.tipo IN ('retiro', 'cargo') THEN -m.monto ELSE m.monto END) FROM contabilidad.banco_movimientos m WHERE m.banco_id = b.id AND m.deleted_at IS NULL AND m.fecha > :h::date), 0))::float,
      (SELECT count(*)::int FROM contabilidad.banco_movimientos m WHERE m.banco_id = b.id AND m.deleted_at IS NULL AND m.asiento_id IS NULL AND NOT ${AUTO} AND m.fecha <= :h::date),
      coalesce((SELECT sum(CASE WHEN m.tipo IN ('retiro', 'cargo') THEN -m.monto ELSE m.monto END) FROM contabilidad.banco_movimientos m WHERE m.banco_id = b.id AND m.deleted_at IS NULL AND m.asiento_id IS NULL AND NOT ${AUTO} AND m.fecha <= :h::date), 0)::float,
      (SELECT max(hasta)::text FROM contabilidad.conciliaciones k WHERE k.banco_id = b.id AND k.estado = 'cerrada' AND k.deleted_at IS NULL)
    FROM contabilidad.bancos b WHERE ${vivo} ORDER BY 1 DESC, 3`, { h: hasta });
  const ctas = [...new Set(filas.map((f) => f.cta).filter(Boolean))] as number[];
  const mayor = ctas.length ? await sel<{ id: number; lbl: string; saldo: number; sin_mov: number; sin_mov_monto: number }>(`SELECT cu.id::int AS id, coalesce(cu.codigo, '') || ' — ' || cu.nombre AS lbl,
      (coalesce(cu.saldo_inicial, 0) * CASE WHEN cu.naturaleza = 'acreedora' THEN -1 ELSE 1 END + coalesce((SELECT sum(d.debe - d.haber) FROM contabilidad.asientos_detalle d JOIN contabilidad.asientos a ON a.id = d.asiento_id
        WHERE d.cuenta_id = cu.id AND a.estado = 'confirmado' AND a.deleted_at IS NULL AND a.fecha <= :h::date), 0))::float AS saldo,
      (SELECT count(DISTINCT a.id)::int FROM contabilidad.asientos_detalle d JOIN contabilidad.asientos a ON a.id = d.asiento_id WHERE d.cuenta_id = cu.id AND a.estado = 'confirmado' AND a.deleted_at IS NULL AND a.fecha <= :h::date
        AND NOT EXISTS (SELECT 1 FROM contabilidad.banco_movimientos m WHERE m.asiento_id = a.id) AND NOT EXISTS (SELECT 1 FROM contabilidad.caja_chica_movimientos m WHERE m.asiento_id = a.id)) AS sin_mov,
      coalesce((SELECT sum(d.debe - d.haber) FROM contabilidad.asientos_detalle d JOIN contabilidad.asientos a ON a.id = d.asiento_id WHERE d.cuenta_id = cu.id AND a.estado = 'confirmado' AND a.deleted_at IS NULL AND a.fecha <= :h::date
        AND NOT EXISTS (SELECT 1 FROM contabilidad.banco_movimientos m WHERE m.asiento_id = a.id) AND NOT EXISTS (SELECT 1 FROM contabilidad.caja_chica_movimientos m WHERE m.asiento_id = a.id)), 0)::float AS sin_mov_monto
    FROM contabilidad.cuentas cu WHERE cu.id = ANY(:ids::bigint[])`, { h: hasta, ids: ctas }) : [];
  const porCta = new Map(mayor.map((m) => [m.id, m])), uso = new Map<number, number>();
  for (const f of filas) if (f.cta) uso.set(f.cta, (uso.get(f.cta) ?? 0) + 1);
  return { hasta, items: filas.map(({ cta, ...f }) => {
    const m = cta ? porCta.get(cta) : undefined;
    return { ...f, saldo: r2(f.saldo), cuenta: m?.lbl ?? '', contable: m ? r2(m.saldo) : null, diferencia: m ? r2(f.saldo - m.saldo) : null, compartida: cta ? (uso.get(cta) ?? 1) - 1 : 0,
      asientos_sin_mov: m?.sin_mov ?? 0, asientos_sin_mov_monto: r2(m?.sin_mov_monto ?? 0) };
  }) };
}
