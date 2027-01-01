import { tieneAlgunPermiso, type EstadoCuenta, type LadoCuenta, type LadoEstado, type MovCuenta, redondear2, sinFormula } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { HttpError } from '@/lib/http';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { CONTACTO_GASTO } from '../tesoreria/antiguedad';
import type { Quien } from './contactos';

/**
 * Estado de cuenta de un contacto (fin-7c2) entre dos fechas: saldo inicial, cada movimiento con su saldo corrido y la
 * antigüedad de lo abierto al corte. Por cobrar (cliente): facturas emitidas y sus cobros — con «Ver facturas» o «Ver
 * contabilidad». Por pagar (proveedor): compras y sus pagos, y los gastos de ese proveedor — solo con «Ver contabilidad».
 */
const r2 = redondear2; // redondeo único (packages/shared/src/ventas.ts)
const fecha = (v: string | null, d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? '') ? v! : d);
type M = Omit<MovCuenta, 'saldo'>;

async function cobrar(id: number): Promise<M[]> {
  const f = await sel<M>(`SELECT d.fecha::text AS fecha, 'factura' AS tipo, 'cobrar' AS lado, coalesce(nullif(d.ncf, ''), d.numero) AS documento, d.numero AS detalle,
      d.total::float AS cargo, 0::float AS abono, '/ventas/' || d.id AS ruta, d.vence::text AS vence, (d.total - d.acreditado - d.pagado)::float AS abierto
    FROM ventas.documentos d WHERE d.contacto_id = :id AND d.deleted_at IS NULL AND d.tipo = 'factura' AND d.estado NOT IN ('borrador', 'anulada', 'aceptada')`, { id });
  const c = await sel<M>(`SELECT (c.fecha AT TIME ZONE 'America/Santo_Domingo')::date::text AS fecha, 'cobro' AS tipo, 'cobrar' AS lado, c.numero AS documento,
      initcap(c.metodo) || ' · ' || d.numero AS detalle, 0::float AS cargo, c.monto::float AS abono, '/ventas/' || d.id AS ruta, NULL AS vence, 0::float AS abierto
    FROM ventas.cobros c JOIN ventas.documentos d ON d.id = c.documento_id WHERE d.contacto_id = :id AND d.deleted_at IS NULL AND c.anulado_en IS NULL AND d.estado <> 'anulada'`, { id });
  // flu-2 / H3: la nota de crédito rebaja lo que debe el cliente (la devolución de dinero sale como un cobro negativo)
  const n = await sel<M>(`SELECT n.fecha::text AS fecha, 'nota_credito' AS tipo, 'cobrar' AS lado, coalesce(nullif(n.ncf, ''), n.numero) AS documento, n.numero || ' · ' || d.numero AS detalle,
      0::float AS cargo, n.total::float AS abono, '/ventas/' || n.id AS ruta, NULL AS vence, 0::float AS abierto
    FROM ventas.documentos n JOIN ventas.documentos d ON d.id = n.documento_origen_id WHERE n.tipo = 'nota_credito' AND n.estado <> 'anulada' AND n.deleted_at IS NULL AND d.contacto_id = :id`, { id });
  return [...f, ...c, ...n];
}

async function pagar(id: number): Promise<M[]> {
  const f = await sel<M>(`SELECT f.fecha::text AS fecha, 'compra' AS tipo, 'pagar' AS lado, coalesce(nullif(f.ncf, ''), f.numero) AS documento, f.numero AS detalle,
      f.a_pagar::float AS cargo, 0::float AS abono, '/compras?ver=' || f.id AS ruta, f.vence::text AS vence, (f.a_pagar - f.pagado)::float AS abierto
    FROM compras.facturas f WHERE f.proveedor_id = :id AND f.deleted_at IS NULL AND f.estado <> 'anulada'`, { id });
  const p = await sel<M>(`SELECT p.fecha::text AS fecha, 'pago' AS tipo, 'pagar' AS lado, f.numero AS documento, coalesce(nullif(p.referencia, ''), 'Pago') AS detalle,
      0::float AS cargo, p.monto::float AS abono, '/compras?ver=' || f.id AS ruta, NULL AS vence, 0::float AS abierto
    FROM compras.pagos p JOIN compras.facturas f ON f.id = p.factura_id WHERE f.proveedor_id = :id AND NOT p.anulado AND f.estado <> 'anulada'`, { id });
  const g = await sel<M & { pagado: boolean }>(`SELECT g.fecha::text AS fecha, 'gasto' AS tipo, 'pagar' AS lado, coalesce(nullif(g.ncf, ''), nullif(g.numero, ''), 'G-' || g.id) AS documento,
      coalesce(nullif(g.descripcion, ''), 'Gasto') AS detalle, g.total::float AS cargo, 0::float AS abono, '/tesoreria?tab=gastos&vg=todos&qg=' || replace(replace(replace(coalesce(nullif(g.numero, ''), nullif(g.ncf, ''), g.proveedor), '%', '%25'), '&', '%26'), '#', '%23') AS ruta,
      g.fecha_vencimiento::text AS vence, CASE WHEN g.estado = 'pendiente' THEN g.total::float ELSE 0 END AS abierto, g.estado = 'pagado' AS pagado
    FROM contabilidad.gastos g WHERE g.deleted_at IS NULL AND coalesce(g.estatus, 'activo') = 'activo' AND g.estado IN ('pendiente', 'pagado') AND ${CONTACTO_GASTO('g')} = :id`, { id });
  return [...f, ...p, ...g.flatMap(({ pagado, ...x }) => (pagado ? [x, { ...x, tipo: 'pago_gasto' as const, cargo: 0, abono: x.cargo, vence: null, abierto: 0, detalle: 'Pagado al registrarlo' }] : [x]))];
}

function lado(todos: M[], l: LadoCuenta, desde: string, hasta: string): { movs: MovCuenta[]; res: LadoEstado } {
  const m = todos.filter((x) => x.lado === l && x.fecha <= hasta).sort((a, b) => a.fecha.localeCompare(b.fecha) || b.cargo - a.cargo);
  let saldo = r2(m.filter((x) => x.fecha < desde).reduce((a, x) => a + x.cargo - x.abono, 0));
  const inicial = saldo, movs: MovCuenta[] = [];
  for (const x of m.filter((y) => y.fecha >= desde)) { saldo = r2(saldo + x.cargo - x.abono); movs.push({ ...x, saldo }); }
  const tramos: LadoEstado['tramos'] = { por_vencer: 0, d0_30: 0, d31_60: 0, d61_90: 0, d90: 0 }, h = Date.parse(`${hasta}T12:00:00Z`);
  for (const x of m.filter((y) => y.abierto > 0.004)) {
    const dias = Math.round((h - Date.parse(`${x.vence ?? x.fecha}T12:00:00Z`)) / 86400_000), k = dias < 0 ? 'por_vencer' : dias <= 30 ? 'd0_30' : dias <= 60 ? 'd31_60' : dias <= 90 ? 'd61_90' : 'd90';
    tramos[k] = r2(tramos[k] + x.abierto);
  }
  return { movs, res: { inicial, cargos: r2(movs.reduce((a, x) => a + x.cargo, 0)), abonos: r2(movs.reduce((a, x) => a + x.abono, 0)), final: saldo,
    vencido: r2(tramos.d0_30 + tramos.d31_60 + tramos.d61_90 + tramos.d90), tramos } };
}

export async function estadoCuenta(q: Quien, sp: URLSearchParams): Promise<EstadoCuenta> {
  const conta = tieneAlgunPermiso(q.claims.permisos, q.claims.rol, ['puede_ver_contabilidad']), fact = conta || tieneAlgunPermiso(q.claims.permisos, q.claims.rol, ['puede_ver_facturas']);
  if (!fact) throw new HttpError(403, 'No tienes permiso para ver estados de cuenta.', 'sin_permiso');
  const id = Number(sp.get('id')) || 0, hoy = new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
  const hasta = fecha(sp.get('hasta'), hoy), desde = fecha(sp.get('desde'), `${hasta.slice(0, 4)}-01-01`);
  if (desde > hasta) throw new HttpError(400, 'La fecha inicial es posterior a la final.', 'validacion');
  const contacto = await uno<EstadoCuenta['contacto']>(`SELECT id::int AS id, nombre, coalesce(rnc, '') AS rnc, tipo, coalesce(correo, '') AS correo, coalesce(telefono, '') AS telefono,
      coalesce(direccion, '') AS direccion, dias_credito FROM finanzas.contactos WHERE id = :id AND deleted_at IS NULL`, { id });
  if (!contacto) throw new HttpError(404, 'Ese contacto no existe.', 'no_encontrado');
  const todos = [...await cobrar(id), ...(conta ? await pagar(id) : [])];
  const c = todos.some((x) => x.lado === 'cobrar') || contacto.tipo !== 'proveedor' ? lado(todos, 'cobrar', desde, hasta) : null;
  const p = conta && (todos.some((x) => x.lado === 'pagar') || contacto.tipo !== 'cliente') ? lado(todos, 'pagar', desde, hasta) : null;
  return { contacto, desde, hasta, movimientos: [...(c?.movs ?? []), ...(p?.movs ?? [])], cobrar: c?.res ?? null, pagar: p?.res ?? null };
}

/** CSV del estado de cuenta (Excel lo abre con tildes); queda en la bitácora. */
export async function estadoCuentaCsv(q: Quien, sp: URLSearchParams, pet: Peticion): Promise<Response> {
  const e = await estadoCuenta(q, sp), c = (v: unknown) => `"${sinFormula(v).replace(/"/g, '""')}"`, n = (v: number) => (v ? v.toFixed(2) : '');
  const filas = [['Lado', 'Fecha', 'Tipo', 'Documento', 'Detalle', 'Cargo', 'Abono', 'Saldo'].join(';')];
  for (const [l, r] of [['Por cobrar', e.cobrar], ['Por pagar', e.pagar]] as const) {
    if (!r) continue;
    filas.push([c(l), c(e.desde), c('Saldo inicial'), '', '', '', '', n(r.inicial) || '0.00'].join(';'));
    for (const m of e.movimientos.filter((x) => x.lado === (l === 'Por cobrar' ? 'cobrar' : 'pagar'))) filas.push([c(l), c(m.fecha), c(m.tipo), c(m.documento), c(m.detalle), n(m.cargo), n(m.abono), m.saldo.toFixed(2)].join(';'));
  }
  await registrarLog(q.uid, 'exportar_estado_cuenta', 'contactos', `Exportó el estado de cuenta de ${e.contacto.nombre} (${e.desde} a ${e.hasta})`, pet, { referencia: e.contacto.id });
  const nombre = e.contacto.nombre.normalize('NFD').replace(/[^\w ]/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'contacto';
  return new Response(`﻿${filas.join('\r\n')}\r\n`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store, private',
    'Content-Disposition': `attachment; filename="estado-cuenta-${nombre}-${e.hasta}.csv"` } });
}
