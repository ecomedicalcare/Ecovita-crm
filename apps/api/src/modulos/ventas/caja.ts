import { type CobroCaja, type EstadoCaja, type MovCaja, type SesionCaja, type TotalesCaja, esperadoCaja, redondear2 } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import { cfgBool, cfgNum } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { err, exigir, puede, s, siguienteNumero, type Quien } from './comun';

/**
 * Caja (fin-4c) = la caja de Facturación del CRM, corregida: un turno por usuario; abrir con el fondo; los cobros del
 * turno se enlazan solos; al cerrar se cuenta el efectivo (o billete por billete) contra lo esperado = fondo + efectivo
 * cobrado (el CRM no sumaba el fondo); diferencia, totales por método y notas quedan guardados. Reabrir: «Anular facturas».
 */
const SESION = `c.id::int AS id, c.numero, c.estado, coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = c.usuario_id), '') AS usuario,
  c.abierta_en::text AS abierta_en, c.fondo::float AS fondo, coalesce(c.notas_apertura, '') AS notas_apertura, c.cerrada_en::text AS cerrada_en, c.esperado_efectivo::float AS esperado_efectivo,
  c.contado_efectivo::float AS contado_efectivo, c.diferencia::float AS diferencia, c.totales, c.conteo, coalesce(c.notas_cierre, '') AS notas_cierre, c.reabierta_en IS NOT NULL AS reabierta,
  c.usuario_id::int AS usuario_id, coalesce((SELECT k.nombre FROM contabilidad.caja_chica k WHERE k.id = c.caja_chica_id), '') AS caja,
  coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = c.recibido_por), '') AS recibido_por, coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = c.aprobada_por), '') AS aprobado_por,
  coalesce(c.motivo_aprobacion, '') AS motivo_aprobacion`;
const r2 = redondear2; // redondeo único (packages/shared/src/ventas.ts)

async function totalesDe(id: number, t?: Parameters<typeof uno>[2]): Promise<TotalesCaja> {
  const o: TotalesCaja = { efectivo: 0, tarjeta: 0, transferencia: 0, cheque: 0, seguro: 0, otro: 0, total: 0, cobros: 0 };
  // ag-2e / H7: lo cobrado en otra moneda cuenta en pesos con la tasa de su factura; el efectivo en otra moneda va aparte
  // (`extranjero`): se cuenta en su moneda y no entra en lo esperado en pesos
  const sumar = (x: { metodo: string; moneda: string; tasa: number; m: number }, signo: 1 | -1) => {
    const pesos = r2(x.m * x.tasa) * signo;
    if (x.moneda !== 'DOP' && x.metodo === 'efectivo') { o.extranjero = { ...o.extranjero, [x.moneda]: r2((o.extranjero?.[x.moneda] ?? 0) + x.m * signo) }; }
    else (o as unknown as Record<string, number>)[x.metodo] = r2(((o as unknown as Record<string, number>)[x.metodo] ?? 0) + pesos);
    o.total = r2(o.total + pesos);
    return pesos;
  };
  const COB = `SELECT c.metodo, coalesce(d.moneda, 'DOP') AS moneda, coalesce(nullif(d.tasa_cambio, 0), 1)::float AS tasa, sum(c.monto)::float AS m, count(*)::int AS n
    FROM ventas.cobros c JOIN ventas.documentos d ON d.id = c.documento_id`;
  const f = await sel<{ metodo: string; moneda: string; tasa: number; m: number; n: number }>(`${COB} WHERE c.caja_sesion_id = :id
    AND (c.anulado_en IS NULL OR c.anulado_caja_sesion_id IS DISTINCT FROM :id AND c.anulado_caja_sesion_id IS NOT NULL) GROUP BY 1, 2, 3`, { id }, t); // flu-2 / H5: lo devuelto en otro turno sigue contando aquí
  for (const x of f) { sumar(x, 1); o.cobros += x.n; }
  // flu-2 / H3: la devolución de una nota de crédito ya restó en su método (cobro negativo); aquí se muestra como devolución
  const nc = await uno<{ m: number }>(`SELECT coalesce(sum(-c.monto * coalesce(nullif(d.tasa_cambio, 0), 1)), 0)::float AS m FROM ventas.cobros c JOIN ventas.documentos d ON d.id = c.documento_id
    WHERE c.caja_sesion_id = :id AND c.monto < 0 AND c.anulado_en IS NULL`, { id }, t);
  if (nc?.m) o.devoluciones = r2((o.devoluciones ?? 0) + nc.m);
  // flu-1 / H8: lo anulado aquí de un turno ya cerrado sale de este turno (devolución), no cambia el turno cerrado
  const dv = await sel<{ metodo: string; moneda: string; tasa: number; m: number }>(`${COB} WHERE c.anulado_caja_sesion_id = :id AND c.caja_sesion_id IS DISTINCT FROM :id GROUP BY 1, 2, 3`, { id }, t);
  for (const x of dv) o.devoluciones = r2((o.devoluciones ?? 0) - sumar(x, -1));
  // ag-2b / H1: lo cobrado en la Agenda sin factura en este turno (lo que se facturó después cuenta en Ventas, no aquí)
  const ag = await sel<{ metodo: string; m: number; n: number }>(`SELECT coalesce(p.metodo, 'otro') AS metodo, sum(p.monto)::float AS m, count(*)::int AS n FROM agenda.cita_pagos p
    WHERE p.caja_sesion_id = :id AND p.deleted_at IS NULL AND (p.anulado_en IS NULL OR (p.anulado_caja_sesion_id IS NOT NULL AND p.anulado_caja_sesion_id <> :id)) AND ${SIN_VENTA}
    GROUP BY 1`, { id }, t);
  for (const x of ag) { sumar({ ...x, moneda: 'DOP', tasa: 1 }, 1); o.cobros += x.n; }
  const agDv = await sel<{ metodo: string; m: number }>(`SELECT coalesce(p.metodo, 'otro') AS metodo, sum(p.monto)::float AS m FROM agenda.cita_pagos p
    WHERE p.anulado_caja_sesion_id = :id AND p.caja_sesion_id IS DISTINCT FROM :id AND p.deleted_at IS NULL GROUP BY 1`, { id }, t);
  for (const x of agDv) o.devoluciones = r2((o.devoluciones ?? 0) - sumar({ ...x, moneda: 'DOP', tasa: 1 }, -1));
  // ag-2c §4.6: gastos, depósitos y reposiciones de la caja física durante el turno (no son cobros: solo cambian lo esperado)
  const cc = await uno<{ e: number; s: number }>(`SELECT coalesce(sum(monto) FILTER (WHERE ${SALIDA}), 0)::float AS s, coalesce(sum(monto) FILTER (WHERE NOT ${SALIDA}), 0)::float AS e
    FROM contabilidad.caja_chica_movimientos WHERE caja_sesion_id = :id AND deleted_at IS NULL AND origen IS DISTINCT FROM 'cobro'`, { id }, t); // el cobro ya es efectivo
  if (cc?.e) o.entradas = r2(cc.e);
  if (cc?.s) o.salidas = r2(cc.s);
  return o;
}
const SALIDA = `tipo IN ('gasto', 'retiro', 'cargo')`;
/** La cita no tiene una factura vigente cobrada en un turno de Ventas (ahí ya cuenta; D2). */
const SIN_VENTA = `NOT EXISTS (SELECT 1 FROM ventas.documentos vd JOIN ventas.cobros vc ON vc.documento_id = vd.id AND vc.anulado_en IS NULL AND vc.caja_sesion_id IS NOT NULL
  WHERE vd.cita_id = p.cita_id AND vd.tipo = 'factura' AND vd.estado <> 'anulada' AND vd.deleted_at IS NULL)`;
export { totalesDe };
export async function sesionAbierta(uid: number, t?: Parameters<typeof uno>[2]) {
  return (await uno<{ id: number }>(`SELECT id::int AS id FROM ventas.caja_sesiones WHERE usuario_id = :uid AND estado = 'abierta'${t ? ' FOR SHARE' : ''}`, { uid }, t))?.id ?? null; // flu-2 / H6: el cierre espera a que termine el cobro
}
/** Las cajas físicas (Tesorería › Caja chica) donde se abre un turno. */
export const cajasFisicas = (t?: Parameters<typeof uno>[2]) => sel<{ id: number; nombre: string }>(`SELECT id::int AS id, nombre FROM contabilidad.caja_chica
  WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo' ORDER BY nombre`, {}, t);
const ajustes = async () => ({ obligatoria: await cfgBool('caja_obligatoria', true), fondo_sugerido: await cfgNum('caja_fondo_sugerido', 0, 0, 1e7),
  tolerada: await cfgNum('caja_diferencia_tolerada', 100, 0, 1e6), conteo: await cfgBool('caja_conteo_billetes', true), ciego: await cfgBool('caja_cierre_ciego', false) });

export async function estadoCaja(q: Quien): Promise<EstadoCaja> {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para ver la caja.');
  const id = await sesionAbierta(q.uid), todo = puede(q, 'puede_supervisar_caja');
  let mia: EstadoCaja['mia'] = null;
  if (id) {
    const s0 = (await uno<SesionCaja>(`SELECT ${SESION} FROM ventas.caja_sesiones c WHERE c.id = :id`, { id }))!, vivo = await totalesDe(id);
    const cobros = await sel<CobroCaja>(`SELECT c.id::int AS id, c.numero, c.fecha::text AS fecha, c.monto::float AS monto, c.metodo, coalesce(c.referencia, '') AS referencia,
        c.documento_id::int AS documento_id, coalesce(d.numero, '') AS documento, d.cliente_nombre AS cliente, c.anulado_en IS NOT NULL AS anulado,
        c.caja_sesion_id IS DISTINCT FROM :id AS devolucion
      FROM ventas.cobros c JOIN ventas.documentos d ON d.id = c.documento_id WHERE c.caja_sesion_id = :id OR c.anulado_caja_sesion_id = :id
      UNION ALL SELECT -p.id::int, 'AGENDA-' || p.cita_id, coalesce(p.anulado_en, p.creado_en)::text, p.monto::float, coalesce(p.metodo, 'otro'), '', 0, '',
        coalesce(ci.nombre, ''), p.anulado_en IS NOT NULL, p.caja_sesion_id IS DISTINCT FROM :id
      FROM agenda.cita_pagos p JOIN agenda.citas ci ON ci.id = p.cita_id WHERE (p.caja_sesion_id = :id OR p.anulado_caja_sesion_id = :id) AND p.deleted_at IS NULL AND ${SIN_VENTA}
      ORDER BY 3 DESC LIMIT 200`, { id });
    const movs = await sel<MovCaja>(`SELECT id::int AS id, coalesce(creado_en, fecha::timestamptz)::text AS fecha, tipo, monto::float AS monto, ${SALIDA} AS salida,
      coalesce(descripcion, '') AS descripcion FROM contabilidad.caja_chica_movimientos WHERE caja_sesion_id = :id AND deleted_at IS NULL AND origen IS DISTINCT FROM 'cobro' ORDER BY id DESC LIMIT 100`, { id });
    // ag-2c §4.7: con el cierre ciego el cajero (sin «Supervisar caja») no recibe lo esperado ni los montos
    const ciego = !todo && (await cfgBool('caja_cierre_ciego', false));
    mia = ciego
      ? { ...s0, vivo: { efectivo: 0, tarjeta: 0, transferencia: 0, cheque: 0, seguro: 0, otro: 0, total: 0, cobros: vivo.cobros }, esperado: null, cobros: [], movs: [], ciego }
      : { ...s0, vivo, esperado: esperadoCaja(s0.fondo, vivo), cobros, movs };
  }
  const historial = await sel<SesionCaja>(`SELECT ${SESION} FROM ventas.caja_sesiones c WHERE c.estado = 'cerrada' ${todo ? '' : 'AND c.usuario_id = :uid'} ORDER BY c.abierta_en DESC LIMIT 30`, { uid: q.uid });
  // ag-2: lo que espera al supervisor (diferencia por aprobar, turno en revisión) y los turnos de otros abiertos (H6: también los de ayer)
  const pendientes = await sel<SesionCaja>(`SELECT ${SESION} FROM ventas.caja_sesiones c WHERE c.estado IN ('por_aprobar', 'revision') ${todo ? '' : 'AND c.usuario_id = :uid'}
    ORDER BY c.abierta_en DESC LIMIT 30`, { uid: q.uid });
  const abiertas = await sel<EstadoCaja['abiertas'][number]>(`SELECT c.id::int AS id, c.numero, coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = c.usuario_id), '') AS usuario,
    c.abierta_en::text AS abierta_en, (c.abierta_en AT TIME ZONE 'America/Santo_Domingo')::date < (now() AT TIME ZONE 'America/Santo_Domingo')::date AS de_ayer, c.fondo::float AS fondo
    FROM ventas.caja_sesiones c WHERE c.estado = 'abierta' AND (${todo ? 'c.usuario_id <> :uid' : 'c.usuario_id = :uid AND c.id IS DISTINCT FROM :mia'}) ORDER BY c.abierta_en`, { uid: q.uid, mia: id });
  return { mia, ajustes: await ajustes(), historial, abiertas, pendientes, puede_reabrir: todo, uid: q.uid, aprueba_propio: q.claims.rol === 'superadmin', cajas: await cajasFisicas() };
}

export async function abrirCaja(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para abrir caja.');
  const fondo = r2(Math.max(0, Number(i.fondo) || 0)), notas = s(i.notas).trim().slice(0, 500), caja = Number(i.caja_chica_id) || null;
  const r = await tx(async (t) => {
    if (await sesionAbierta(q.uid, t)) throw err('Ya tienes un turno de caja abierto.');
    // ag-2b §4.1 (Carlos): el turno se abre sobre una caja física; una caja tiene un solo turno abierto
    const hay = await cajasFisicas(t);
    if (hay.length && !caja) throw err('Elige la caja física del turno.');
    if (caja && !hay.some((x) => x.id === caja)) throw err('Esa caja no existe o está inactiva.');
    if (caja && (await uno(`SELECT 1 AS x FROM ventas.caja_sesiones WHERE caja_chica_id = :c AND estado = 'abierta'`, { c: caja }, t)))
      throw err('Esa caja ya tiene un turno abierto: ciérralo primero o elige otra caja.', 409, 'caja_ocupada');
    const numero = await siguienteNumero(t, 'caja');
    await ej(`INSERT INTO ventas.caja_sesiones (numero, usuario_id, fondo, notas_apertura, caja_chica_id) VALUES (:numero, :u, :fondo, :notas, :caja)`,
      { numero, u: q.uid, fondo, notas: notas || null, caja }, t);
    return numero;
  });
  await registrarLog(q.uid, 'caja_apertura', 'ventas', `Abrió la caja ${r} con un fondo de ${fondo.toFixed(2)}`, p);
  return { mensaje: `Caja abierta (${r}) con un fondo de RD$ ${fondo.toLocaleString('es-DO', { minimumFractionDigits: 2 })}.` };
}
