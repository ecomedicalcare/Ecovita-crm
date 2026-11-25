import type { MonedaExt, TasaCambio, TasasHoy } from '@ecovita/shared';
import { ej, sel, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { err, exigir, s, type Quien } from './comun';

/**
 * Tasas de cambio (fin-7d2): una por día y moneda (USD, EUR) con compra y venta. La vigente en una fecha es la última
 * registrada en o antes de ese día. Ver «Ver contabilidad»; registrar o quitar «Editar movimientos»; todo a la bitácora.
 */
const FILA = `t.id::int AS id, t.fecha::text AS fecha, t.moneda, t.compra::float AS compra, t.venta::float AS venta, t.fuente, coalesce(t.notas, '') AS notas,
  coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = t.creado_por), '') AS por`;
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);

/** La tasa de venta vigente en una fecha (null si nunca se registró una). */
export async function tasaDe(moneda: string, fecha: string, c?: Cliente): Promise<{ venta: number; fecha: string } | null> {
  if (moneda === 'DOP') return { venta: 1, fecha };
  return (await uno<{ venta: number; fecha: string }>(`SELECT venta::float AS venta, fecha::text AS fecha FROM finanzas.tasas_cambio WHERE moneda = :moneda AND fecha <= :fecha::date
    AND deleted_at IS NULL ORDER BY fecha DESC LIMIT 1`, { moneda, fecha }, c)) ?? null;
}

export async function tasasHoy(q: Quien): Promise<TasasHoy> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const actual = {} as TasasHoy['actual'];
  for (const m of ['USD', 'EUR'] as MonedaExt[]) {
    const [a, b] = await sel<TasaCambio>(`SELECT ${FILA} FROM finanzas.tasas_cambio t WHERE t.moneda = :m AND t.deleted_at IS NULL AND t.fecha <= :h::date ORDER BY t.fecha DESC LIMIT 2`, { m, h: hoy() });
    actual[m] = a ? { ...a, anterior: b?.venta ?? null, dias: Math.round((Date.parse(`${hoy()}T12:00:00Z`) - Date.parse(`${a.fecha}T12:00:00Z`)) / 86400_000) } : null;
  }
  return { actual, historial: await sel<TasaCambio>(`SELECT ${FILA} FROM finanzas.tasas_cambio t WHERE t.deleted_at IS NULL ORDER BY t.fecha DESC, t.moneda LIMIT 90`) };
}

export async function guardarTasa(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para registrar tasas.');
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(s(i.fecha)) ? s(i.fecha) : '', moneda = s(i.moneda), compra = Number(i.compra) || 0, venta = Number(i.venta) || 0;
  if (!fecha || fecha > hoy()) throw err('La fecha no es válida (no puede ser futura).');
  if (!['USD', 'EUR'].includes(moneda)) throw err('Elige la moneda.');
  if (!(compra > 0 && venta > 0)) throw err('Escribe la tasa de compra y la de venta.');
  if (compra > venta) throw err('La tasa de compra no puede ser mayor que la de venta.');
  if (venta > 1000 || venta < 1) throw err('Esa tasa no parece correcta (pesos por 1 ' + moneda + ').');
  const fuente = ['manual', 'bcrd', 'banco'].includes(s(i.fuente)) ? s(i.fuente) : 'manual', notas = s(i.notas).trim().slice(0, 200) || null;
  const ya = await uno<{ id: number }>(`UPDATE finanzas.tasas_cambio SET compra = :compra, venta = :venta, fuente = :fuente, notas = :notas, creado_por = :u, creado_en = now()
    WHERE fecha = :fecha AND moneda = :moneda AND deleted_at IS NULL RETURNING id::int AS id`, { fecha, moneda, compra, venta, fuente, notas, u: q.uid });
  if (!ya) await ej(`INSERT INTO finanzas.tasas_cambio (fecha, moneda, compra, venta, fuente, notas, creado_por) VALUES (:fecha, :moneda, :compra, :venta, :fuente, :notas, :u)`, { fecha, moneda, compra, venta, fuente, notas, u: q.uid });
  await registrarLog(q.uid, 'tasa_cambio', 'tesoreria', `${ya ? 'Cambió' : 'Registró'} la tasa del ${moneda} del ${fecha}: compra ${compra} · venta ${venta}`, p);
  return { mensaje: ya ? 'Tasa actualizada.' : 'Tasa registrada.' };
}

export async function borrarTasa(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso.');
  const id = Number(i.id) || 0, t = await uno<{ moneda: string; fecha: string }>(`UPDATE finanzas.tasas_cambio SET deleted_at = now(), deleted_by = :u WHERE id = :id AND deleted_at IS NULL
    RETURNING moneda, fecha::text AS fecha`, { id, u: q.uid });
  if (!t) throw err('Esa tasa ya no existe.', 404, 'no_encontrado');
  await registrarLog(q.uid, 'tasa_cambio_borrar', 'tesoreria', `Quitó la tasa del ${t.moneda} del ${t.fecha}`, p, { referencia: id });
  return { mensaje: 'Tasa quitada.' };
}
