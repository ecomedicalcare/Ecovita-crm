import type { AlertaCtb } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { periodoDe, postearAsiento } from '../agenda/contab';
import { registrarLog } from '../perfil/registro';
import { hoyRd } from '../agenda/comun';
import { asentarCobro, asentarVenta, COBRO_SIN_ASIENTO, SIN_ASIENTO } from '../ventas/contab';
import { dinero, err, exigir, s, type Quien } from '../tesoreria/comun';

/**
 * Alertas contables (fin-8c; alertas_generar / alertas_get_lista / alertas_marcar_leida del CRM, corregidas): se calculan
 * en vivo cada vez (el CRM las copiaba a una tabla y quedaban viejas). Descartar guarda solo la clave; si el problema se
 * arregla, la clave se libera y la alerta vuelve si reaparece. Además de las del CRM (período de hoy, períodos vencidos
 * abiertos, bancos en negativo, cajas bajo el 20 %, gastos pendientes, stock bajo) avisa de facturas sin asiento (con
 * «Contabilizar»), facturas vencidas por cobrar y borradores viejos.
 */
const VIVO = `deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo'`;
/** flu-1 / H12: citas cobradas en la Agenda sin asiento vigente (las del POS se asientan en Ventas). Como C13 de tools/cuadre.sql. */
const CITA_SIN_ASIENTO = `FROM agenda.citas ci WHERE ci.deleted_at IS NULL AND ci.pagado_at IS NOT NULL AND ci.item_id IS NOT NULL AND coalesce(ci.costo_final, 0) > 0
  AND NOT EXISTS (SELECT 1 FROM ventas.documentos dv WHERE dv.cita_id = ci.id AND dv.origen <> 'cita' AND dv.tipo = 'factura' AND dv.estado <> 'anulada' AND dv.deleted_at IS NULL) -- ag-4 / H13: la de una venta se asienta en Ventas
  AND NOT EXISTS (SELECT 1 FROM contabilidad.asientos a WHERE a.id = ci.asiento_id AND a.estado = 'confirmado' AND a.deleted_at IS NULL)`;
type A = Omit<AlertaCtb, 'descartada'>;

async function calcular(): Promise<A[]> {
  const l: A[] = [], hoy = hoyRd(), ph = await periodoDe(hoy);
  if (ph.estado === 'sin_periodo') l.push({ clave: `periodo_falta:${hoy.slice(0, 7)}`, tipo: 'periodo_falta', severidad: 'warn', mensaje: 'Hoy no tiene período contable: genera los meses del año en Períodos.', ruta: '/contabilidad?tab=periodos' });
  if (ph.cerrado) l.push({ clave: `periodo_cerrado:${ph.id ?? 0}`, tipo: 'periodo_falta', severidad: 'danger', mensaje: `El período de hoy («${ph.nombre}») está cerrado: no se registran gastos, cobros ni asientos de hoy.`, ruta: '/contabilidad?tab=periodos' });
  for (const p of await sel<{ id: number; nombre: string }>(`SELECT id::int AS id, nombre FROM contabilidad.periodos_contables WHERE estado = 'abierto' AND fecha_fin < current_date
      AND deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado' ORDER BY fecha_fin LIMIT 12`))
    l.push({ clave: `periodo_por_cerrar:${p.id}`, tipo: 'periodo_por_cerrar', severidad: 'warn', mensaje: `El período «${p.nombre}» ya terminó y sigue abierto: revísalo y ciérralo.`, ruta: '/contabilidad?tab=periodos' });
  for (const b of await sel<{ id: number; n: string; saldo: number }>(`SELECT id::int AS id, nombre_banco || ' · ' || right(coalesce(numero_cuenta, ''), 4) AS n, saldo_actual::float AS saldo
      FROM contabilidad.bancos WHERE ${VIVO} AND saldo_actual < 0`))
    l.push({ clave: `saldo_negativo:${b.id}`, tipo: 'saldo_negativo', severidad: 'danger', mensaje: `El banco «${b.n}» está en negativo (${dinero(b.saldo)}).`, ruta: '/tesoreria' });
  for (const c of await sel<{ id: number; nombre: string; saldo: number; fondo: number }>(`SELECT id::int AS id, nombre, saldo_actual::float AS saldo, monto_fondo::float AS fondo
      FROM contabilidad.caja_chica WHERE ${VIVO} AND monto_fondo > 0 AND saldo_actual < monto_fondo * 0.2`))
    l.push({ clave: `caja_baja:${c.id}`, tipo: 'caja_baja', severidad: 'warn', mensaje: `La caja «${c.nombre}» tiene ${dinero(c.saldo)} (menos del 20 % de su fondo de ${dinero(c.fondo)}): toca reponerla.`, ruta: '/tesoreria' });
  const n = await uno<{ gp: number; gt: number; vs: number; vt: number; cs: number; cst: number; ci: number; cit: number; cv: number; ct: number; bo: number; st: number }>(`SELECT
      (SELECT count(*)::int FROM contabilidad.gastos WHERE ${VIVO} AND estado = 'pendiente' AND fecha < current_date - 15) AS gp,
      (SELECT coalesce(sum(total), 0)::float FROM contabilidad.gastos WHERE ${VIVO} AND estado = 'pendiente' AND fecha < current_date - 15) AS gt,
      (SELECT count(*)::int ${SIN_ASIENTO}) AS vs, (SELECT coalesce(sum(d.total * coalesce(nullif(d.tasa_cambio, 0), 1)), 0)::float ${SIN_ASIENTO}) AS vt,
      (SELECT count(*)::int ${CITA_SIN_ASIENTO}) AS ci, (SELECT coalesce(sum(coalesce(ci.monto_pagado, ci.costo_final)), 0)::float ${CITA_SIN_ASIENTO}) AS cit,
      (SELECT count(*)::int ${COBRO_SIN_ASIENTO}) AS cs, (SELECT coalesce(sum(c.monto * coalesce(nullif(d.tasa_cambio, 0), 1)), 0)::float ${COBRO_SIN_ASIENTO}) AS cst,
      (SELECT count(*)::int FROM ventas.documentos WHERE deleted_at IS NULL AND tipo = 'factura' AND estado IN ('emitida', 'parcial') AND vence < current_date - 30) AS cv,
      (SELECT coalesce(sum(total - acreditado - pagado), 0)::float FROM ventas.documentos WHERE deleted_at IS NULL AND tipo = 'factura' AND estado IN ('emitida', 'parcial') AND vence < current_date - 30) AS ct,
      (SELECT count(*)::int FROM contabilidad.asientos WHERE deleted_at IS NULL AND estado = 'borrador' AND fecha < current_date - 7) AS bo,
      (SELECT count(*)::int FROM inventario.articulos WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo' AND coalesce(stock_minimo, 0) > 0 AND coalesce(stock_actual, 0) <= stock_minimo) AS st`);
  if (n?.vs) l.push({ clave: 'ventas_sin_asiento', tipo: 'ventas_sin_asiento', severidad: 'warn', accion: 'contabilizar', ruta: '/configuracion/finanzas?s=contabilidad',
    mensaje: `${n.vs} factura(s) emitida(s) sin asiento (${dinero(n.vt)}): faltaba una cuenta o el período estaba cerrado. Revisa las cuentas de Ventas y contabilízalas.` });
  if (n?.cs) l.push({ clave: 'cobros_sin_asiento', tipo: 'ventas_sin_asiento', severidad: 'warn', accion: 'contabilizar', ruta: '/configuracion/finanzas?s=contabilidad',
    mensaje: `${n.cs} cobro(s) de facturas sin asiento (${dinero(n.cst)}): faltaba la cuenta de su método de pago o el período estaba cerrado. Revisa las cuentas y contabilízalos.` });
  if (n?.ci) l.push({ clave: 'citas_sin_asiento', tipo: 'ventas_sin_asiento', severidad: 'warn', accion: 'contabilizar', ruta: '/configuracion/finanzas?s=contabilidad',
    mensaje: `${n.ci} cita(s) cobrada(s) en la Agenda sin asiento (${dinero(n.cit)}): falta la cuenta de venta del ítem, la de su caja o banco, o el diario. Complétalas y contabilízalas.` });
  if (n?.cv) l.push({ clave: 'cxc_vencidas', tipo: 'cxc_vencidas', severidad: 'warn', mensaje: `${n.cv} factura(s) con más de 30 días vencidas por cobrar (${dinero(n.ct)}).`, ruta: '/tesoreria?tab=cxc' });
  if (n?.gp) l.push({ clave: 'gasto_pendiente', tipo: 'gasto_pendiente', severidad: 'warn', mensaje: `${n.gp} gasto(s) llevan más de 15 días pendientes de pago (${dinero(n.gt)}).`, ruta: '/tesoreria?tab=gastos' });
  if (n?.bo) l.push({ clave: 'borradores_viejos', tipo: 'borradores', severidad: 'info', mensaje: `${n.bo} asiento(s) en borrador con más de 7 días: confírmalos o elimínalos.`, ruta: '/contabilidad?tab=asientos&estado=borrador' });
  if (n?.st) l.push({ clave: 'stock_bajo', tipo: 'stock_bajo', severidad: 'danger', mensaje: `${n.st} artículo(s) del inventario en o por debajo de su stock mínimo.`, ruta: '/inventario' });
  return l;
}

export async function alertasCtb(q: Quien): Promise<AlertaCtb[]> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const l = await calcular(), claves = l.map((a) => a.clave);
  // Lo descartado que ya no aplica se libera: si el problema vuelve, la alerta vuelve
  await ej(`UPDATE contabilidad.alertas SET deleted_at = now() WHERE clave IS NOT NULL AND deleted_at IS NULL AND NOT (clave = ANY(:claves::text[]))`, { claves });
  const des = new Set((await sel<{ clave: string }>(`SELECT clave FROM contabilidad.alertas WHERE clave IS NOT NULL AND deleted_at IS NULL`)).map((x) => x.clave));
  const peso = { danger: 0, warn: 1, info: 2 };
  return l.map((a) => ({ ...a, descartada: des.has(a.clave) })).sort((a, b) => Number(a.descartada) - Number(b.descartada) || peso[a.severidad] - peso[b.severidad]);
}

export async function descartarAlerta(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const clave = s(i.clave).slice(0, 80), a = (await calcular()).find((x) => x.clave === clave);
  if (!a) throw err('Esa alerta ya no está: se resolvió sola.', 404, 'no_encontrado');
  await ej(`INSERT INTO contabilidad.alertas (tipo, severidad, mensaje, clave, leida, creado_en, descartada_por) VALUES (:t, :s, :m, :clave, true, now(), :u) ON CONFLICT DO NOTHING`,
    { t: a.tipo, s: a.severidad, m: a.mensaje, clave, u: q.uid });
  await registrarLog(q.uid, 'alerta_descartar', 'contabilidad', `Descartó la alerta: ${a.mensaje}`, p);
  return { mensaje: 'Alerta descartada: vuelve si el problema reaparece.' };
}

/** Contabiliza las facturas emitidas sin asiento y sus cobros (después de completar las cuentas o reabrir el período). */
export async function contabilizarVentas(q: Quien, p: Peticion) {
  exigir(q, 'puede_crear_contabilidad', 'No tienes permiso para registrar asientos.');
  const ids = (await sel<{ id: number }>(`SELECT d.id::int AS id ${SIN_ASIENTO} ORDER BY d.fecha, d.id LIMIT 300`)).map((x) => x.id);
  let ok = 0, aviso = '';
  for (const id of ids) await tx(async (c) => {
    const r = await asentarVenta(c, id, q.uid);
    if (!r.numero) { aviso ||= r.aviso ?? ''; return; }
    ok++;
    for (const cb of await sel<{ id: number }>(`SELECT id::int AS id FROM ventas.cobros WHERE documento_id = :id AND anulado_en IS NULL AND asiento_id IS NULL ORDER BY fecha`, { id }, c)) {
      const x = await asentarCobro(c, cb.id, q.uid);
      aviso ||= x.aviso ?? '';
    }
  });
  // H11: también los cobros de facturas ya asentadas que se quedaron sin el suyo
  let okc = 0;
  for (const cb of await sel<{ id: number }>(`SELECT c.id::int AS id ${COBRO_SIN_ASIENTO} ORDER BY c.fecha LIMIT 500`)) await tx(async (c) => {
    const x = await asentarCobro(c, cb.id, q.uid);
    if (x.numero) okc++; else aviso ||= x.aviso ?? '';
  });
  // H12: y las citas cobradas en la Agenda que se quedaron sin asiento
  let okt = 0;
  for (const ct of await sel<{ id: number }>(`SELECT ci.id::int AS id ${CITA_SIN_ASIENTO} ORDER BY ci.pagado_at LIMIT 500`)) await tx(async (c) => {
    if (!(await uno(`SELECT 1 AS x FROM agenda.citas WHERE id = :id FOR UPDATE`, { id: ct.id }, c))) return;
    const x = await postearAsiento(c, ct.id, q.uid);
    if (x.generado && x.numero) okt++; else aviso ||= x.motivo ?? '';
  });
  if (!ids.length && !okc && !okt) return { mensaje: aviso || 'No hay facturas, cobros ni citas pendientes de contabilizar.' };
  await registrarLog(q.uid, 'contabilizar_ventas', 'contabilidad', `Contabilizó ${ok} de ${ids.length} factura(s) de venta sin asiento${okc ? ` y ${okc} cobro(s)` : ''}${okt ? ` y ${okt} cita(s)` : ''}`, p);
  const hecho = [ok && `${ok} de ${ids.length} factura(s) con sus cobros`, okc && `${okc} cobro(s) que faltaban`, okt && `${okt} cita(s) cobrada(s) en la Agenda`].filter(Boolean).join(' y ');
  return { mensaje: hecho ? `Listo: ${hecho}.${aviso ? ` ${aviso}` : ''}` : aviso || 'No se pudo contabilizar ninguna.' };
}
