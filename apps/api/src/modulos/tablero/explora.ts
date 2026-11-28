import type { ExploraDash } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { CTE_DINERO } from '../agenda/dinero';
import { partesProduccion } from '../agenda/produccion';

/**
 * Lo que «Explorar» suma al bloque Dinero (dashboard-data.php › FINANZAS: cuentas, medicos, origen, movimientos y
 * asientos en borrador). Mismas reglas que el resto del panel:
 * - Ingresos por médico y origen = lo COBRADO del período (la misma fuente que Reportes y Producción), no lo agendado.
 * - Cada caja y banco con su saldo actual; del banco solo los 4 últimos dígitos de la cuenta (••••1234).
 * - Movimientos de cajas chicas y bancos del período, por tipo; «entrada» marca ingresos y depósitos.
 */
const r2 = (v: number) => Math.round(v * 100) / 100;
const ENTRADAS = ['ingreso', 'deposito', 'depósito', 'entrada', 'reposicion', 'reposición'];

export async function exploraFinanzas(desde: string, hasta: string): Promise<ExploraDash> {
  const p = { d: desde, h: hasta };
  const [partes, origen, cajas, bancos, movs, bor] = await Promise.all([
    partesProduccion(desde, hasta),
    sel<{ k: string; t: number; n: number }>(`WITH ${CTE_DINERO}
      SELECT coalesce(nullif(ci.origen, ''), 'admin') AS k, sum(mv.m)::float AS t, count(*) FILTER (WHERE mv.m > 0)::int AS n
      FROM mv LEFT JOIN ventas.documentos d ON d.id = mv.doc LEFT JOIN agenda.citas ci ON ci.id = coalesce(mv.cita, d.cita_id) GROUP BY 1 ORDER BY 2 DESC`, p),
    sel<{ nombre: string; saldo: number }>(`SELECT coalesce(nullif(trim(nombre), ''), 'Caja chica') AS nombre, coalesce(saldo_actual, 0)::float AS saldo FROM contabilidad.caja_chica
      WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado' ORDER BY nombre`, {}),
    sel<{ nombre: string; cta: string | null; saldo: number }>(`SELECT coalesce(nullif(trim(nombre_banco), ''), 'Banco') AS nombre,
      right(regexp_replace(coalesce(numero_cuenta, ''), '\\D', '', 'g'), 4) AS cta, coalesce(saldo_actual, 0)::float AS saldo FROM contabilidad.bancos
      WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado' ORDER BY nombre`, {}),
    sel<{ origen: string; tipo: string; t: number; n: number }>(`
      SELECT 'Caja chica' AS origen, coalesce(nullif(tipo, ''), 'otro') AS tipo, sum(monto)::float AS t, count(*)::int AS n FROM contabilidad.caja_chica_movimientos
        WHERE deleted_at IS NULL AND fecha BETWEEN :d::date AND :h::date GROUP BY 2
      UNION ALL SELECT 'Banco', coalesce(nullif(tipo, ''), 'otro'), sum(monto)::float, count(*)::int FROM contabilidad.banco_movimientos
        WHERE deleted_at IS NULL AND fecha BETWEEN :d::date AND :h::date GROUP BY 2 ORDER BY 3 DESC`, p),
    uno<{ n: number }>(`SELECT count(*)::int AS n FROM contabilidad.asientos WHERE deleted_at IS NULL AND estado = 'borrador'`, {}),
  ]);
  const porMed = new Map<string, { k: string; t: number; n: number }>();
  for (const x of partes) {
    const k = x.med ? [x.nombre, x.apellido].filter(Boolean).join(' ').trim() || 'Sin nombre' : 'Sin médico';
    const m = porMed.get(k) ?? { k, t: 0, n: 0 };
    m.t = r2(m.t + x.total); m.n += x.n; porMed.set(k, m);
  }
  return {
    medicos: [...porMed.values()].filter((m) => m.t > 0).sort((a, b) => b.t - a.t).slice(0, 6),
    origen: origen.map((o) => ({ k: o.k, t: r2(o.t), n: o.n })).filter((o) => o.t !== 0),
    cuentas: [...cajas.map((c) => ({ tipo: 'caja' as const, nombre: c.nombre, cuenta: '', saldo: r2(c.saldo) })),
      ...bancos.map((b) => ({ tipo: 'banco' as const, nombre: b.nombre, cuenta: b.cta ? `••••${b.cta}` : '', saldo: r2(b.saldo) }))],
    movimientos: movs.map((m) => ({ ...m, t: r2(m.t), entrada: ENTRADAS.includes(m.tipo.toLowerCase()) })),
    borradores: bor?.n ?? 0,
  };
}
