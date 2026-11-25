import type { CuentaTes, OpcionCta, PaginaTes } from '@ecovita/shared';
import { ej, num, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { T, VIVO, err, exigir, s, tipoDe, type Quien } from './comun';

/**
 * Cuentas de Tesorería (fin-7a) = entidades «Banco» y «Caja Chica» de la Contabilidad del CRM: lista con saldo, cuenta
 * contable y su último movimiento; crear y editar; inactivar / reactivar; papelera (no si tiene movimientos, como el CRM).
 */
const FILA = (t: 'banco' | 'caja') => `'${t}' AS tipo, b.id::int AS id, ${T[t].nombre} AS nombre,
  ${t === 'banco' ? `coalesce(b.nombre_banco, '') AS detalle, coalesce(b.numero_cuenta, '') AS numero, coalesce(b.tipo_cuenta, '') AS tipo_cuenta, coalesce(b.moneda, 'RD$') AS moneda, 0::float AS fondo`
    : `'Caja chica' AS detalle, '' AS numero, '' AS tipo_cuenta, 'RD$' AS moneda, coalesce(b.monto_fondo, 0)::float AS fondo`},
  coalesce(b.saldo_actual, 0)::float AS saldo, b.cuenta_contable_id::int AS cuenta_contable_id,
  coalesce((SELECT c.codigo || ' · ' || c.nombre FROM contabilidad.cuentas c WHERE c.id = b.cuenta_contable_id), '') AS cuenta_contable,
  CASE WHEN coalesce(b.estatus, 'activo') = 'inactivo' THEN 'inactivo' ELSE 'activo' END AS estatus,
  (SELECT count(*)::int FROM ${T[t].mov} m WHERE m.${T[t].padre} = b.id AND m.deleted_at IS NULL) AS movimientos,
  (SELECT max(m.fecha)::text FROM ${T[t].mov} m WHERE m.${T[t].padre} = b.id AND m.deleted_at IS NULL) AS ultimo`;

export async function leerCuenta(t: 'banco' | 'caja', id: number) {
  return uno<CuentaTes>(`SELECT ${FILA(t)} FROM ${T[t].tabla} b WHERE b.id = :id AND ${VIVO}`, { id });
}

export async function paginaTes(q: Quien): Promise<PaginaTes> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso para ver Tesorería.');
  const cuentas = [...await sel<CuentaTes>(`SELECT ${FILA('banco')} FROM ${T.banco.tabla} b WHERE ${VIVO} ORDER BY 3`),
    ...await sel<CuentaTes>(`SELECT ${FILA('caja')} FROM ${T.caja.tabla} b WHERE ${VIVO} ORDER BY 3`)];
  const mes = `date_trunc('month', (now() AT TIME ZONE 'America/Santo_Domingo'))::date`;
  const flujo = await uno<{ e: number; s: number }>(`SELECT
      coalesce(sum(monto) FILTER (WHERE tipo IN ('ingreso', 'reposicion', 'deposito', 'nota_credito', 'transferencia')), 0)::float AS e,
      coalesce(sum(monto) FILTER (WHERE tipo IN ('gasto', 'retiro', 'cargo')), 0)::float AS s
    FROM (SELECT tipo, monto, fecha FROM ${T.banco.mov} WHERE deleted_at IS NULL AND coalesce(origen, '') <> 'transferencia' UNION ALL SELECT tipo, monto, fecha FROM ${T.caja.mov} WHERE deleted_at IS NULL AND coalesce(origen, '') <> 'transferencia') m WHERE m.fecha >= ${mes}`);
  const papelera = [...await sel<PaginaTes['papelera'][number]>(`SELECT 'banco' AS tipo, b.id::int AS id, ${T.banco.nombre} AS nombre, coalesce(b.nombre_banco, '') AS detalle, b.deleted_at::text AS borrado
      FROM ${T.banco.tabla} b WHERE b.deleted_at IS NOT NULL ORDER BY b.deleted_at DESC LIMIT 20`),
    ...await sel<PaginaTes['papelera'][number]>(`SELECT 'caja' AS tipo, b.id::int AS id, b.nombre, 'Caja chica' AS detalle, b.deleted_at::text AS borrado
      FROM ${T.caja.tabla} b WHERE b.deleted_at IS NOT NULL ORDER BY b.deleted_at DESC LIMIT 20`)];
  return { cuentas, papelera, pulso: { bancos: cuentas.filter((c) => c.tipo === 'banco').reduce((a, c) => a + c.saldo, 0), cajas: cuentas.filter((c) => c.tipo === 'caja').reduce((a, c) => a + c.saldo, 0),
    entradasMes: flujo?.e ?? 0, salidasMes: flujo?.s ?? 0, sinCuentaContable: cuentas.filter((c) => !c.cuenta_contable_id).length } };
}

/** Cuentas del plan contable que permiten movimiento (contrapartida y cuenta de la caja / banco). */
export async function cuentasContables(q: Quien): Promise<OpcionCta[]> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  return sel<OpcionCta>(`SELECT id::int AS id, coalesce(codigo, '') AS codigo, nombre FROM contabilidad.cuentas
    WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo' AND coalesce(permite_movimiento, true) ORDER BY codigo, nombre`);
}

export async function guardarCuenta(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const t = tipoDe(i.tipo), id = Number(i.id) || 0;
  exigir(q, id ? 'puede_editar_contabilidad' : 'puede_crear_contabilidad', 'No tienes permiso para guardar cuentas.');
  const cta = Number(i.cuenta_contable_id) || null, nombre = s(i.nombre).trim().slice(0, 120);
  if (cta && !(await uno(`SELECT 1 FROM contabilidad.cuentas WHERE id = :cta AND deleted_at IS NULL`, { cta }))) throw err('Esa cuenta contable no existe.');
  let r: { id: number } | undefined;
  if (t === 'banco') {
    const numero = s(i.numero).replace(/\s+/g, '').slice(0, 40), tc = ['corriente', 'ahorros'].includes(s(i.tipo_cuenta)) ? s(i.tipo_cuenta) : 'corriente', mon = s(i.moneda).trim().slice(0, 8) || 'RD$';
    if (!nombre || !numero) throw err('Escribe el banco y el número de cuenta.');
    if (await uno(`SELECT 1 FROM contabilidad.bancos WHERE numero_cuenta = :numero AND id <> :id AND deleted_at IS NULL`, { numero, id })) throw err('Ya existe una cuenta con ese número.');
    r = id ? await uno<{ id: number }>(`UPDATE contabilidad.bancos SET nombre_banco = :nombre, numero_cuenta = :numero, tipo_cuenta = :tc, moneda = :mon, cuenta_contable_id = :cta WHERE id = :id AND deleted_at IS NULL RETURNING id::int AS id`, { nombre, numero, tc, mon, cta, id })
      : await uno<{ id: number }>(`INSERT INTO contabilidad.bancos (nombre_banco, numero_cuenta, tipo_cuenta, moneda, cuenta_contable_id, saldo_actual, estatus, creado_en) VALUES (:nombre, :numero, :tc, :mon, :cta, 0, 'activo', now()) RETURNING id::int AS id`, { nombre, numero, tc, mon, cta });
  } else {
    const fondo = Math.max(0, Math.round((Number(i.fondo) || 0) * 100) / 100);
    if (!nombre) throw err('Escribe el nombre del fondo.');
    if (await uno(`SELECT 1 FROM contabilidad.caja_chica WHERE lower(nombre) = lower(:nombre) AND id <> :id AND deleted_at IS NULL`, { nombre, id })) throw err('Ya existe una caja chica con ese nombre.');
    r = id ? await uno<{ id: number }>(`UPDATE contabilidad.caja_chica SET nombre = :nombre, monto_fondo = :fondo, cuenta_contable_id = :cta WHERE id = :id AND deleted_at IS NULL RETURNING id::int AS id`, { nombre, fondo, cta, id })
      : await uno<{ id: number }>(`INSERT INTO contabilidad.caja_chica (nombre, monto_fondo, cuenta_contable_id, saldo_actual, estatus, creado_en) VALUES (:nombre, :fondo, :cta, 0, 'activo', now()) RETURNING id::int AS id`, { nombre, fondo, cta });
  }
  if (!r) throw err('Esa cuenta ya no existe.', 404, 'no_encontrado');
  await registrarLog(q.uid, id ? 'editar_cuenta_tes' : 'crear_cuenta_tes', 'tesoreria', `${id ? 'Editó' : 'Creó'} ${t === 'banco' ? 'la cuenta de banco' : 'la caja chica'} «${nombre}»`, p, { referencia: r.id });
  return { id: r.id, mensaje: id ? 'Cuenta guardada.' : `${t === 'banco' ? 'Cuenta de banco' : 'Caja chica'} creada${t === 'caja' ? ': registra la reposición del fondo para darle saldo' : ''}.` };
}

/** inactivar | reactivar | eliminar (papelera) | restaurar. */
export async function accionCuenta(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso.');
  const t = tipoDe(i.tipo), id = Number(i.id) || 0, a = s(i.accion), tb = T[t].tabla;
  const n = (await uno<{ n: string }>(`SELECT ${T[t].nombre} AS n FROM ${tb} b WHERE b.id = :id`, { id }))?.n;
  if (!n) throw err('Esa cuenta no existe.', 404, 'no_encontrado');
  let msg = '';
  if (a === 'inactivar' || a === 'reactivar') { await ej(`UPDATE ${tb} SET estatus = :e WHERE id = :id AND deleted_at IS NULL`, { e: a === 'inactivar' ? 'inactivo' : 'activo', id }); msg = a === 'inactivar' ? 'Cuenta inactivada: no se ofrece para cobrar ni pagar.' : 'Cuenta activa de nuevo.'; }
  else if (a === 'eliminar') {
    if (await num(`SELECT count(*) FROM ${T[t].mov} WHERE ${T[t].padre} = :id AND deleted_at IS NULL`, { id })) throw err('No se puede eliminar: tiene movimientos. Inactívala.');
    await ej(`UPDATE ${tb} SET deleted_at = now(), deleted_by = :u WHERE id = :id`, { u: q.uid, id }); msg = 'Cuenta enviada a la papelera.';
  } else if (a === 'restaurar') { await ej(`UPDATE ${tb} SET deleted_at = NULL, deleted_by = NULL, estatus = 'activo' WHERE id = :id`, { id }); msg = 'Cuenta restaurada.'; }
  else throw err('Acción no reconocida.');
  await registrarLog(q.uid, `${a}_cuenta_tes`, 'tesoreria', `${msg} «${n}»`, p, { referencia: id });
  return { mensaje: msg };
}

/** Para los formularios: cuentas contables y conceptos. */
export async function catalogoTes(q: Quien) {
  const act = `deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo'`;
  return { cuentas: await cuentasContables(q), conceptos: await sel<{ id: number; nombre: string; tipo: string }>(`SELECT id::int AS id, nombre, coalesce(tipo, 'ambos') AS tipo
    FROM contabilidad.conceptos WHERE ${act} ORDER BY nombre`),
    centros: await sel<{ id: number; nombre: string }>(`SELECT id::int AS id, nombre FROM contabilidad.centros_costo WHERE ${act} ORDER BY nombre`),
    tipos_pago: await sel<{ id: number; nombre: string }>(`SELECT id::int AS id, nombre FROM contabilidad.tipos_pago WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado' ORDER BY nombre`),
    origenes: [...await sel<{ valor: string; nombre: string; saldo: number }>(`SELECT 'caja:' || id AS valor, nombre, coalesce(saldo_actual, 0)::float AS saldo FROM contabilidad.caja_chica WHERE ${act} ORDER BY nombre`),
      ...await sel<{ valor: string; nombre: string; saldo: number }>(`SELECT 'banco:' || id AS valor, nombre_banco || ' · ' || right(coalesce(numero_cuenta, ''), 4) AS nombre, coalesce(saldo_actual, 0)::float AS saldo FROM contabilidad.bancos WHERE ${act} ORDER BY nombre_banco`)] };
}
