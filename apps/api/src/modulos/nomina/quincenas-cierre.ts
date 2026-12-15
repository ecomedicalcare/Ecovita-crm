import type { PoolClient } from 'pg';
import type { TipoPeriodo } from '@ecovita/shared';
import { uno } from '@/lib/pg';

/**
 * Frenos de cierre (nom-9, aprobados por Carlos el 15-dic-2026), para que lo aprobado no se mueva después de declararlo
 * o de liquidar a alguien:
 * - FIN-1: con el IR-3 o la TSS del mes presentados, ninguna corrida de ese mes se aprueba ni se reabre.
 * - FIN-3: la regalía no se reabre si alguien de ella ya tiene su liquidación aprobada ese año (quedaría sin regalía).
 * - FIN-4: la quincena no se reabre si alguien de ella tiene una liquidación aprobada del mismo mes que cerró con ella.
 */
export async function frenoCierre(c: PoolClient, per: { id: number; quincena: string; tipo: TipoPeriodo; anio: number | null }, reabrir: boolean) {
  const dec = await uno<{ tipo: string }>(`SELECT tipo FROM nomina.declaraciones WHERE deleted_at IS NULL AND tipo IN ('ir3', 'tss_am')
      AND estado IN ('presentada', 'pagada') AND periodo = date_trunc('month', :q::date)::date LIMIT 1`, { q: per.quincena }, c);
  if (dec) return `${dec.tipo === 'ir3' ? 'El IR-3' : 'La TSS'} de ese mes ya se presentó: la corrección va como novedad en el mes siguiente.`;
  if (!reabrir || (per.tipo !== 'regalia' && per.tipo !== 'quincena')) return null;
  const liq = await uno<{ nombre: string }>(`SELECT e.nombres || ' ' || e.apellidos AS nombre FROM nomina.recibos r
      JOIN nomina.liquidaciones l ON l.empleado_id = r.empleado_id AND l.deleted_at IS NULL
      JOIN nomina.periodos lp ON lp.id = l.periodo_id AND lp.estado IN ('aprobada', 'pagada')
      JOIN nomina.empleados e ON e.id = r.empleado_id
    WHERE r.periodo_id = :id AND (CASE WHEN :tipo = 'regalia' THEN extract(year FROM lp.quincena)::int = :anio
      ELSE date_trunc('month', lp.quincena) = date_trunc('month', :q::date) AND lp.quincena >= :q::date END) LIMIT 1`,
  { id: per.id, tipo: per.tipo, anio: per.anio ?? 0, q: per.quincena }, c);
  if (!liq) return null;
  return per.tipo === 'regalia'
    ? `La liquidación de ${liq.nombre} ya se aprobó contando esta regalía: no se reabre (quedaría sin regalía).`
    : `La liquidación de ${liq.nombre} ya se aprobó cerrando el mes con esta quincena: no se reabre.`;
}
