import { sinFormula, type CuentaCtb, type MayorCtb, type MovMayor } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { err, exigir, r2, type Quien } from '../tesoreria/comun';
import { FILA_CTA, SALDO_CTA } from './cuentas';

/**
 * Libro mayor de una cuenta (fin-8a; reporte_mayor del CRM): saldo inicial al día anterior al rango (saldo de apertura
 * de la cuenta + asientos confirmados), cada movimiento con su saldo corrido según la naturaleza y el saldo final.
 * Si la cuenta es de agrupación, suma todas sus subcuentas. CSV con bitácora.
 */
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);

export async function mayorCuenta(q: Quien, sp: URLSearchParams): Promise<MayorCtb> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const id = Number(sp.get('cuenta')) || 0, hasta = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('hasta') ?? '') ? sp.get('hasta')! : hoy();
  const desde = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('desde') ?? '') ? sp.get('desde')! : `${hasta.slice(0, 7)}-01`;
  if (desde > hasta) throw err('La fecha inicial es posterior a la final.');
  const cuenta = await uno<CuentaCtb>(`SELECT ${FILA_CTA} FROM contabilidad.cuentas c WHERE c.id = :id AND c.deleted_at IS NULL`, { id });
  if (!cuenta) throw err('Elige una cuenta.', 404, 'no_encontrado');
  // La cuenta y todas sus subcuentas (árbol por cuenta_padre_id)
  const ids = (await sel<{ id: number }>(`WITH RECURSIVE t AS (SELECT id FROM contabilidad.cuentas WHERE id = :id UNION ALL
    SELECT c.id FROM contabilidad.cuentas c JOIN t ON c.cuenta_padre_id = t.id WHERE c.deleted_at IS NULL) SELECT id::int AS id FROM t`, { id })).map((x) => x.id);
  const nat = cuenta.naturaleza, sg = nat === 'acreedora' ? 'd.haber - d.debe' : 'd.debe - d.haber';
  const ini = await uno<{ s: number }>(`SELECT coalesce(sum(${SALDO_CTA(':d::date - 1')}), 0)::float AS s FROM contabilidad.cuentas c WHERE c.id = ANY(:ids::bigint[])`, { ids, d: desde });
  const movs = await sel<Omit<MovMayor, 'saldo'> & { s: number }>(`SELECT a.fecha::text AS fecha, a.id::int AS asiento_id, coalesce(a.numero, '') AS numero,
      coalesce(nullif(d.descripcion, ''), a.descripcion, '') AS descripcion, coalesce(d.debe, 0)::float AS debe, coalesce(d.haber, 0)::float AS haber, (${sg})::float AS s
    FROM contabilidad.asientos_detalle d JOIN contabilidad.asientos a ON a.id = d.asiento_id
    WHERE d.cuenta_id = ANY(:ids::bigint[]) AND d.deleted_at IS NULL AND a.estado = 'confirmado' AND a.deleted_at IS NULL AND a.fecha BETWEEN :d::date AND :h::date
    ORDER BY a.fecha, a.id, d.orden LIMIT 5000`, { ids, d: desde, h: hasta });
  let saldo = r2(ini?.s ?? 0);
  const inicial = saldo;
  const lista: MovMayor[] = movs.map(({ s, ...m }) => { saldo = r2(saldo + s); return { ...m, saldo }; });
  return { cuenta, desde, hasta, inicial, debe: r2(lista.reduce((a, m) => a + m.debe, 0)), haber: r2(lista.reduce((a, m) => a + m.haber, 0)), final: saldo, movs: lista };
}

export async function mayorCsv(q: Quien, sp: URLSearchParams, p: Peticion): Promise<Response> {
  const m = await mayorCuenta(q, sp), c = (v: unknown) => `"${sinFormula(v).replace(/"/g, '""')}"`;
  const filas = ['Fecha;Asiento;Descripción;Debe;Haber;Saldo', [c(m.desde), '', c('Saldo inicial'), '', '', m.inicial.toFixed(2)].join(';'),
    ...m.movs.map((x) => [c(x.fecha), c(x.numero), c(x.descripcion), x.debe ? x.debe.toFixed(2) : '', x.haber ? x.haber.toFixed(2) : '', x.saldo.toFixed(2)].join(';'))];
  await registrarLog(q.uid, 'exportar_mayor', 'contabilidad', `Exportó el mayor de ${m.cuenta.codigo} — ${m.cuenta.nombre} (${m.desde} a ${m.hasta})`, p, { referencia: m.cuenta.id });
  return new Response(`﻿${filas.join('\r\n')}\r\n`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store, private',
    'Content-Disposition': `attachment; filename="mayor-${m.cuenta.codigo || m.cuenta.id}-${m.hasta}.csv"` } });
}
