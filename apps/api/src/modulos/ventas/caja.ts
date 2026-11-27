import { DENOMINACIONES, type CobroCaja, type EstadoCaja, type SesionCaja, type TotalesCaja, redondear2 } from '@ecovita/shared';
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
  c.contado_efectivo::float AS contado_efectivo, c.diferencia::float AS diferencia, c.totales, c.conteo, coalesce(c.notas_cierre, '') AS notas_cierre, c.reabierta_en IS NOT NULL AS reabierta`;
const r2 = redondear2; // redondeo único (packages/shared/src/ventas.ts)

async function totalesDe(id: number, t?: Parameters<typeof uno>[2]): Promise<TotalesCaja> {
  const f = await sel<{ metodo: string; m: number; n: number }>(`SELECT metodo, sum(monto)::float AS m, count(*)::int AS n FROM ventas.cobros WHERE caja_sesion_id = :id
    AND (anulado_en IS NULL OR anulado_caja_sesion_id IS DISTINCT FROM :id AND anulado_caja_sesion_id IS NOT NULL) GROUP BY metodo`, { id }, t); // flu-2 / H5: lo devuelto en otro turno sigue contando aquí
  const o: TotalesCaja = { efectivo: 0, tarjeta: 0, transferencia: 0, cheque: 0, seguro: 0, otro: 0, total: 0, cobros: 0 };
  for (const x of f) { (o as unknown as Record<string, number>)[x.metodo] = r2(x.m); o.total = r2(o.total + x.m); o.cobros += x.n; }
  // flu-2 / H3: la devolución de una nota de crédito ya restó en su método (cobro negativo); aquí se muestra como devolución
  const nc = await uno<{ m: number }>(`SELECT coalesce(sum(-monto), 0)::float AS m FROM ventas.cobros WHERE caja_sesion_id = :id AND monto < 0 AND anulado_en IS NULL`, { id }, t);
  if (nc?.m) o.devoluciones = r2((o.devoluciones ?? 0) + nc.m);
  // flu-1 / H8: lo anulado aquí de un turno ya cerrado sale de este turno (devolución), no cambia el turno cerrado
  const dv = await sel<{ metodo: string; m: number }>(`SELECT metodo, sum(monto)::float AS m FROM ventas.cobros WHERE anulado_caja_sesion_id = :id AND caja_sesion_id IS DISTINCT FROM :id GROUP BY metodo`, { id }, t);
  for (const x of dv) { const k = x.metodo as keyof TotalesCaja; (o as unknown as Record<string, number>)[k] = r2((o[k] ?? 0) - x.m); o.total = r2(o.total - x.m); o.devoluciones = r2((o.devoluciones ?? 0) + x.m); }
  return o;
}
export async function sesionAbierta(uid: number, t?: Parameters<typeof uno>[2]) {
  return (await uno<{ id: number }>(`SELECT id::int AS id FROM ventas.caja_sesiones WHERE usuario_id = :uid AND estado = 'abierta'${t ? ' FOR SHARE' : ''}`, { uid }, t))?.id ?? null; // flu-2 / H6: el cierre espera a que termine el cobro
}
const ajustes = async () => ({ obligatoria: await cfgBool('caja_obligatoria', false), fondo_sugerido: await cfgNum('caja_fondo_sugerido', 0, 0, 1e7),
  tolerada: await cfgNum('caja_diferencia_tolerada', 100, 0, 1e6), conteo: await cfgBool('caja_conteo_billetes', true) });

export async function estadoCaja(q: Quien): Promise<EstadoCaja> {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para ver la caja.');
  const id = await sesionAbierta(q.uid), todo = puede(q, 'puede_anular_facturas');
  let mia: EstadoCaja['mia'] = null;
  if (id) {
    const s0 = (await uno<SesionCaja>(`SELECT ${SESION} FROM ventas.caja_sesiones c WHERE c.id = :id`, { id }))!, vivo = await totalesDe(id);
    const cobros = await sel<CobroCaja>(`SELECT c.id::int AS id, c.numero, c.fecha::text AS fecha, c.monto::float AS monto, c.metodo, coalesce(c.referencia, '') AS referencia,
        c.documento_id::int AS documento_id, coalesce(d.numero, '') AS documento, d.cliente_nombre AS cliente, c.anulado_en IS NOT NULL AS anulado,
        c.caja_sesion_id IS DISTINCT FROM :id AS devolucion
      FROM ventas.cobros c JOIN ventas.documentos d ON d.id = c.documento_id WHERE c.caja_sesion_id = :id OR c.anulado_caja_sesion_id = :id ORDER BY coalesce(c.anulado_en, c.fecha) DESC LIMIT 200`, { id });
    mia = { ...s0, vivo, esperado: r2(s0.fondo + vivo.efectivo), cobros };
  }
  const historial = await sel<SesionCaja>(`SELECT ${SESION} FROM ventas.caja_sesiones c WHERE c.estado = 'cerrada' ${todo ? '' : 'AND c.usuario_id = :uid'} ORDER BY c.abierta_en DESC LIMIT 30`, { uid: q.uid });
  const abiertas = todo ? await sel<EstadoCaja['abiertas'][number]>(`SELECT c.numero, coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = c.usuario_id), '') AS usuario,
    c.abierta_en::text AS abierta_en FROM ventas.caja_sesiones c WHERE c.estado = 'abierta' AND c.usuario_id <> :uid ORDER BY c.abierta_en`, { uid: q.uid }) : [];
  return { mia, ajustes: await ajustes(), historial, abiertas, puede_reabrir: todo };
}

export async function abrirCaja(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para abrir caja.');
  const fondo = r2(Math.max(0, Number(i.fondo) || 0)), notas = s(i.notas).trim().slice(0, 500);
  const r = await tx(async (t) => {
    if (await sesionAbierta(q.uid, t)) throw err('Ya tienes un turno de caja abierto.');
    const numero = await siguienteNumero(t, 'caja');
    await ej(`INSERT INTO ventas.caja_sesiones (numero, usuario_id, fondo, notas_apertura) VALUES (:numero, :u, :fondo, :notas)`, { numero, u: q.uid, fondo, notas: notas || null }, t);
    return numero;
  });
  await registrarLog(q.uid, 'caja_apertura', 'ventas', `Abrió la caja ${r} con un fondo de ${fondo.toFixed(2)}`, p);
  return { mensaje: `Caja abierta (${r}) con un fondo de RD$ ${fondo.toLocaleString('es-DO', { minimumFractionDigits: 2 })}.` };
}

export async function cerrarCaja(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para cerrar caja.');
  const c0 = (i.conteo ?? null) as Record<string, unknown> | null, notas = s(i.notas).trim().slice(0, 500);
  const conteo = c0 ? Object.fromEntries(DENOMINACIONES.map((d) => [String(d), Math.max(0, Math.floor(Number(c0[String(d)]) || 0))]).filter(([, n]) => Number(n) > 0)) : null;
  const contado = r2(conteo ? Object.entries(conteo).reduce((a, [d, n]) => a + Number(d) * Number(n), 0) : Math.max(0, Number(i.contado) || 0));
  const r = await tx(async (t) => {
    const c = await uno<{ id: number; numero: string; fondo: number }>(`SELECT id::int AS id, numero, fondo::float AS fondo FROM ventas.caja_sesiones WHERE usuario_id = :u AND estado = 'abierta' FOR UPDATE`, { u: q.uid }, t);
    if (!c) throw err('No tienes un turno de caja abierto.');
    const tot = await totalesDe(c.id, t), esperado = r2(c.fondo + tot.efectivo), dif = r2(contado - esperado), tol = await cfgNum('caja_diferencia_tolerada', 100, 0, 1e6);
    if (Math.abs(dif) > tol && notas.length < 5) throw err(`La diferencia (${dif.toFixed(2)}) pasa de lo tolerado (${tol.toFixed(2)}): explica en las notas qué pasó.`, 400, 'diferencia');
    await ej(`UPDATE ventas.caja_sesiones SET estado = 'cerrada', cerrada_en = now(), cerrada_por = :u, esperado_efectivo = :esp, contado_efectivo = :con, diferencia = :dif,
        totales = :tot::jsonb, conteo = :conteo::jsonb, notas_cierre = :notas WHERE id = :id`,
    { u: q.uid, esp: esperado, con: contado, dif, tot: JSON.stringify(tot), conteo: conteo ? JSON.stringify(conteo) : null, notas: notas || null, id: c.id }, t);
    return { numero: c.numero, total: tot.total, dif };
  });
  await registrarLog(q.uid, 'caja_cierre', 'ventas', `Cerró la caja ${r.numero}: cobrado ${r.total.toFixed(2)}, diferencia en efectivo ${r.dif.toFixed(2)}`, p);
  return { mensaje: `Caja ${r.numero} cerrada. Cobrado: RD$ ${r.total.toLocaleString('es-DO', { minimumFractionDigits: 2 })}. ${r.dif === 0 ? 'Cuadró exacto.' : `Diferencia: RD$ ${r.dif.toFixed(2)} (${r.dif > 0 ? 'sobrante' : 'faltante'}).`}` };
}

export async function reabrirCaja(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_anular_facturas', 'Solo quien puede anular facturas reabre una caja.');
  const id = Number(i.id) || 0, motivo = s(i.motivo).trim().slice(0, 300);
  if (motivo.length < 5) throw err('Escribe el motivo de la reapertura.');
  const c = await tx(async (t) => {
    const x = await uno<{ numero: string; usuario_id: number }>(`SELECT numero, usuario_id::int AS usuario_id FROM ventas.caja_sesiones WHERE id = :id AND estado = 'cerrada' FOR UPDATE`, { id }, t);
    if (!x) throw err('Esa caja no existe o no está cerrada.', 404, 'no_encontrado');
    if (await sesionAbierta(x.usuario_id, t)) throw err('Esa persona ya tiene otro turno abierto: que lo cierre primero.');
    // flu-2 / H16: el cierre anterior se guarda antes de reabrir (si no, el nuevo cierre lo taparía)
    await ej(`UPDATE ventas.caja_sesiones SET cierres = coalesce(cierres, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('cerrada_en', cerrada_en, 'cerrada_por', cerrada_por,
        'esperado_efectivo', esperado_efectivo, 'contado_efectivo', contado_efectivo, 'diferencia', diferencia, 'totales', totales, 'conteo', conteo, 'notas', notas_cierre,
        'reabierta_en', now(), 'reabierta_por', :u::bigint, 'motivo', :m::text)) WHERE id = :id`, { u: q.uid, m: motivo, id }, t);
    await ej(`UPDATE ventas.caja_sesiones SET estado = 'abierta', reabierta_en = now(), reabierta_por = :u, motivo_reapertura = :m WHERE id = :id`, { u: q.uid, m: motivo, id }, t);
    return x;
  });
  await registrarLog(q.uid, 'caja_reapertura', 'ventas', `Reabrió la caja ${c.numero}: ${motivo}`, p, { referencia: id });
  return { mensaje: `Caja ${c.numero} reabierta.` };
}
