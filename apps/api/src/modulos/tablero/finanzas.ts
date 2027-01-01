import type { DatosRep, FinanzasDash, Hallazgo, RangoInfo } from '@ecovita/shared';
import { resumenError } from '@/lib/http';
import { uno } from '@/lib/pg';
import { movimientos } from '../agenda/dinero';
import { bloqueFinanzas } from '../reportes/finanzas';
import { delta } from '../reportes/rango';
import { exploraFinanzas } from './explora';

/**
 * Bloque Dinero del Dashboard (dashboard-data.php › FINANZAS). Los números del período son los de Reportes
 * (`bloqueFinanzas`: ingresos = lo cobrado de verdad en Agenda, Ventas y POS; gastos vigentes de Contabilidad), así el
 * panel, Reportes y el Tablero de Finanzas (fin-11) dan siempre la misma cifra. Se suman:
 * - cobrado hoy contra ayer;
 * - disponible en cajas chicas y bancos (saldo actual, sin números de cuenta);
 * - proyectado: lo agendado (pendiente o confirmado) de los próximos 30 días.
 */
const r2 = (v: number) => Math.round(v * 100) / 100;
const masDias = (s: string, n: number) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export async function bloqueFinanzasDash(R: RangoInfo, keys: string[], kpis: DatosRep['kpis'], hallazgos: Hallazgo[]): Promise<FinanzasDash> {
  const ayer = masDias(R.hoy, -1);
  const [base, movHoy, movAyer, disp, proy, explora] = await Promise.all([
    bloqueFinanzas(R, keys, kpis, hallazgos),
    movimientos(R.hoy, R.hoy),
    movimientos(ayer, ayer),
    uno<{ cajas: number | null; bancos: number | null }>(`SELECT
        (SELECT sum(saldo_actual)::float FROM contabilidad.caja_chica WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado') AS cajas,
        (SELECT sum(saldo_actual)::float FROM contabilidad.bancos WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado') AS bancos`, {}),
    uno<{ t: number; n: number }>(`SELECT coalesce(sum(costo_final), 0)::float AS t, count(*)::int AS n FROM agenda.citas
      WHERE deleted_at IS NULL AND estado IN ('pendiente', 'confirmada') AND fecha > now() AND fecha <= now() + interval '30 days'`, {}),
    // Si falla Explorar, el resto del bloque Dinero se ve igual
    exploraFinanzas(R.desde, R.hasta_calc).catch((e) => { console.error('[dashboard] explorar', resumenError(e)); return null; }),
  ]);
  const suma = (xs: { monto: number }[]) => r2(xs.reduce((a, x) => a + x.monto, 0));
  const h = suma(movHoy), a = suma(movAyer);
  const hayCuentas = disp && (disp.cajas !== null || disp.bancos !== null);
  return {
    ...base,
    hoy: { v: h, ayer: a, delta: delta(h, a) },
    disponible: hayCuentas ? { total: r2((disp.cajas ?? 0) + (disp.bancos ?? 0)), cajas: r2(disp.cajas ?? 0), bancos: r2(disp.bancos ?? 0) } : null,
    proyectado: { t: r2(proy?.t ?? 0), n: proy?.n ?? 0 },
    explora,
  };
}
