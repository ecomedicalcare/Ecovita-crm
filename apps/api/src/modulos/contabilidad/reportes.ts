import { redondear2 } from '@ecovita/shared';
import type { Balance, Balanza, CuentaMonto, Resultados } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { exigir, type Quien } from '../tesoreria/comun';

/**
 * Reportes contables I (fin-8b2 = reporte_balanza / reporte_resultados / reporte_balance del CRM): solo asientos
 * confirmados y no borrados. El asiento de cierre anual (referencia «cierre:») no cuenta en Resultados ni en Centros: si
 * no, el año saldría en cero. El balance suma el saldo de apertura de cada cuenta.
 */
export const SIN_CIERRE = `AND coalesce(a.referencia, '') NOT LIKE 'cierre:%'`;
const OK = `a.estado = 'confirmado' AND a.deleted_at IS NULL AND det.deleted_at IS NULL`;
const r2 = redondear2; // redondeo único (packages/shared/src/ventas.ts)
const fecha = (v: string | null, d: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : d);
const hoyRd = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
/** Rango del reporte (por defecto, el mes en curso) siempre en orden. */
export function rango(sp: URLSearchParams): [string, string] {
  const h = fecha(sp.get('hasta'), hoyRd()), d = fecha(sp.get('desde'), `${h.slice(0, 7)}-01`);
  return d <= h ? [d, h] : [h, d];
}
const finMes = (f: string) => new Date(Date.UTC(Number(f.slice(0, 4)), Number(f.slice(5, 7)), 0)).toISOString().slice(0, 10);
const masMeses = (f: string, n: number) => { const x = new Date(`${f.slice(0, 7)}-01T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() + n); return x.toISOString().slice(0, 10); };
const menosAnio = (f: string) => `${Number(f.slice(0, 4)) - 1}${f.slice(4)}`;

export async function balanza(q: Quien, sp: URLSearchParams): Promise<Balanza & { desde: string; hasta: string }> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const [d, h] = rango(sp);
  const rows = await sel<{ id: number; codigo: string; nombre: string; tipo: string; naturaleza: string; debe: number; haber: number }>(`SELECT cu.id::int AS id, coalesce(cu.codigo, '') AS codigo,
      cu.nombre, cu.tipo, coalesce(cu.naturaleza, 'deudora') AS naturaleza, coalesce(m.debe, 0)::float AS debe, coalesce(m.haber, 0)::float AS haber
    FROM contabilidad.cuentas cu JOIN (SELECT det.cuenta_id, sum(det.debe) AS debe, sum(det.haber) AS haber FROM contabilidad.asientos_detalle det
      JOIN contabilidad.asientos a ON a.id = det.asiento_id WHERE ${OK} AND a.fecha BETWEEN :d AND :h GROUP BY det.cuenta_id) m ON m.cuenta_id = cu.id
    ORDER BY cu.codigo, cu.nombre`, { d, h });
  const cuentas = rows.map((r) => ({ ...r, saldo: r2(r.naturaleza === 'deudora' ? r.debe - r.haber : r.haber - r.debe) }));
  const td = r2(rows.reduce((s, r) => s + r.debe, 0)), th = r2(rows.reduce((s, r) => s + r.haber, 0));
  return { cuentas, total_debe: td, total_haber: th, cuadra: Math.abs(td - th) < 0.01, desde: d, hasta: h };
}

/** Totales de resultados de un rango (también para la utilidad de la bonificación, nom-7). */
export async function res(d: string, h: string) {
  const rows = await sel<{ id: number; codigo: string; nombre: string; tipo: 'ingreso' | 'costo' | 'gasto'; neto: number }>(`SELECT cu.id::int AS id, coalesce(cu.codigo, '') AS codigo, cu.nombre, cu.tipo,
      round(sum(det.haber - det.debe), 2)::float AS neto FROM contabilidad.asientos_detalle det JOIN contabilidad.asientos a ON a.id = det.asiento_id
      JOIN contabilidad.cuentas cu ON cu.id = det.cuenta_id WHERE cu.tipo IN ('ingreso', 'costo', 'gasto') AND ${OK} AND a.fecha BETWEEN :d AND :h ${SIN_CIERRE}
    GROUP BY cu.id, cu.codigo, cu.nombre, cu.tipo ORDER BY cu.codigo`, { d, h });
  const det: Resultados['detalle'] = { ingreso: [], costo: [], gasto: [] }, t = { ingreso: 0, costo: 0, gasto: 0 };
  for (const r of rows) {
    const m = r.tipo === 'ingreso' ? r.neto : -r.neto;
    if (Math.abs(m) < 0.005) continue;
    det[r.tipo].push({ id: r.id, codigo: r.codigo, nombre: r.nombre, monto: r2(m), anterior: 0 });
    t[r.tipo] += m;
  }
  const ing = r2(t.ingreso), cos = r2(t.costo), gas = r2(t.gasto);
  return { ingresos: ing, costos: cos, gastos: gas, utilidad_bruta: r2(ing - cos), utilidad_neta: r2(ing - cos - gas), margen: ing > 0 ? Math.round(((ing - cos - gas) / ing) * 1000) / 10 : null, detalle: det };
}

/** Resultados: cuenta por cuenta contra el mes anterior (si el rango es un mes completo) o las mismas fechas del año pasado, y mes a mes. */
export async function resultados(q: Quien, sp: URLSearchParams): Promise<Resultados> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const [d, h] = rango(sp), act = await res(d, h), mesCompleto = d.endsWith('-01') && h === finMes(d);
  const antD = mesCompleto ? masMeses(d, -1) : menosAnio(d), antH = mesCompleto ? finMes(antD) : menosAnio(h), ant = await res(antD, antH);
  const prev = new Map<number, number>();
  for (const l of Object.values(ant.detalle)) for (const c of l) prev.set(c.id, c.monto);
  for (const l of Object.values(act.detalle)) for (const c of l as CuentaMonto[]) c.anterior = prev.get(c.id) ?? 0;
  for (const [tipo, l] of Object.entries(ant.detalle) as [keyof Resultados['detalle'], CuentaMonto[]][])
    for (const c of l) if (!act.detalle[tipo].some((x) => x.id === c.id)) act.detalle[tipo].push({ ...c, monto: 0, anterior: c.monto });
  const serie: Resultados['serie'] = [];
  for (let cur = `${d.slice(0, 7)}-01`, i = 0; cur <= h && i < 24; cur = masMeses(cur, 1), i++) {
    const r = await res(cur > d ? cur : d, finMes(cur) < h ? finMes(cur) : h);
    serie.push({ mes: cur.slice(0, 7), ingresos: r.ingresos, egresos: r2(r.costos + r.gastos), utilidad: r.utilidad_neta });
  }
  return { desde: d, hasta: h, ...act, anterior: { desde: antD, hasta: antH, criterio: mesCompleto ? 'mes_anterior' : 'anio_anterior', ingresos: ant.ingresos, costos: ant.costos, gastos: ant.gastos, utilidad_neta: ant.utilidad_neta }, serie };
}

async function bal(hasta: string) {
  const rows = await sel<{ id: number; codigo: string; nombre: string; tipo: string; naturaleza: string; si: number; neto: number }>(`SELECT cu.id::int AS id, coalesce(cu.codigo, '') AS codigo, cu.nombre,
      cu.tipo, coalesce(cu.naturaleza, 'deudora') AS naturaleza, coalesce(cu.saldo_inicial, 0)::float AS si, coalesce(m.neto, 0)::float AS neto
    FROM contabilidad.cuentas cu LEFT JOIN (SELECT det.cuenta_id, sum(det.debe - det.haber) AS neto FROM contabilidad.asientos_detalle det
      JOIN contabilidad.asientos a ON a.id = det.asiento_id WHERE ${OK} AND a.fecha <= :h GROUP BY det.cuenta_id) m ON m.cuenta_id = cu.id
    WHERE cu.deleted_at IS NULL OR m.neto IS NOT NULL ORDER BY cu.codigo`, { h: hasta });
  const g: Balance['grupos'] = { activo: [], pasivo: [], patrimonio: [] }, t = { activo: 0, pasivo: 0, patrimonio: 0 };
  let resultado = 0;
  for (const c of rows) {
    const deudor = c.si * (c.naturaleza === 'acreedora' ? -1 : 1) + c.neto;
    if (['ingreso', 'costo', 'gasto'].includes(c.tipo)) { resultado -= deudor; continue; }
    if (!(c.tipo in g)) continue;
    const m = c.tipo === 'activo' ? deudor : -deudor;
    if (Math.abs(m) < 0.005) continue;
    g[c.tipo as keyof typeof g].push({ id: c.id, codigo: c.codigo, nombre: c.nombre, monto: r2(m), anterior: 0 });
    t[c.tipo as keyof typeof t] += m;
  }
  const pp = r2(t.pasivo + t.patrimonio + resultado);
  return { grupos: g, activo: r2(t.activo), pasivo: r2(t.pasivo), patrimonio: r2(t.patrimonio), resultado: r2(resultado), pasivo_patrimonio: pp, diferencia: r2(t.activo - pp) };
}

/** Balance general acumulado a una fecha; con «comparar», cada cuenta muestra también su saldo a esa otra fecha. */
export async function balance(q: Quien, sp: URLSearchParams): Promise<Balance> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const h = fecha(sp.get('hasta'), hoyRd()), cmp = sp.get('comparar') && /^\d{4}-\d{2}-\d{2}$/.test(sp.get('comparar')!) ? sp.get('comparar')! : null;
  const b = await bal(h);
  if (!cmp) return { hasta: h, comparar: null, ...b, antes: null };
  const c = await bal(cmp), prev = new Map<number, number>();
  for (const l of Object.values(c.grupos)) for (const x of l) prev.set(x.id, x.monto);
  for (const l of Object.values(b.grupos)) for (const x of l) x.anterior = prev.get(x.id) ?? 0;
  return { hasta: h, comparar: cmp, ...b, antes: { activo: c.activo, pasivo: c.pasivo, patrimonio: c.patrimonio, resultado: c.resultado } };
}
