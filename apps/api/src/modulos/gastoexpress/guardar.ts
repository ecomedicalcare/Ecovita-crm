import { ncfGastoValido } from '@ecovita/shared';
import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { periodoDe } from '../agenda/contab';
import { registrarLog } from '../perfil/registro';
import { dinero, err, exigir, r2, s, type Quien } from '../tesoreria/comun';
import { sincronizarGasto } from '../tesoreria/gastoContab';
import { devolverTemporal, moverDefinitivo } from './comprobante';
import { hoyRD } from './lector';

/**
 * Guardar desde Gasto Express (acción «guardar» del CRM): mismas validaciones (fecha no futura, total > 0, ITBIS menor que
 * el total, RNC 9/11, NCF B+10/E+12, NCF repetido, concepto activo, período cerrado), número GX-00001, tipo de pago por el
 * método, la foto pasa a su carpeta privada y, si va «Pagado», se descuenta de la caja o el banco con su asiento
 * (sincronizarGasto, el mismo de Tesorería). Queda en la bitácora con la capa que sugirió el concepto (aprendizaje).
 */
export async function guardarGx(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_registrar_gasto_express', 'No tienes permiso para registrar gastos.');
  const fecha = s(i.fecha), total = r2(Number(i.total) || 0), itbis = r2(Number(i.itbis) || 0);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || Number.isNaN(Date.parse(`${fecha}T12:00:00Z`))) throw err('La fecha no es válida.');
  if (fecha > hoyRD()) throw err('La fecha no puede ser futura.');
  if (!(total > 0)) throw err('Escribe el total del gasto.');
  if (itbis < 0 || itbis >= total) throw err('El ITBIS debe ser menor que el total.');
  const prov = s(i.proveedor).trim().slice(0, 100) || null, rnc = s(i.rnc).replace(/\D/g, '') || null, ncf = s(i.ncf).replace(/[^A-Za-z0-9]/g, '').toUpperCase() || null;
  if (rnc && ![9, 11].includes(rnc.length)) throw err('El RNC debe tener 9 dígitos (o 11 si es una cédula).');
  if (ncf && !ncfGastoValido(ncf)) throw err('El NCF no es válido: B + 10 dígitos o E + 12 dígitos.');
  const concepto = Number(i.concepto_id) || null, centro = Number(i.centro_costo_id) || null, cuenta = Number(i.cuenta_id) || null;
  const desc = s(i.descripcion).trim().slice(0, 250) || null, pagado = s(i.estado) === 'pagado';
  const [ot, oi] = pagado && /^(caja|banco):\d+$/.test(s(i.origen)) ? s(i.origen).split(':') : [null, null];
  if (pagado && !ot) throw err('Elige de dónde salió el dinero (caja chica o banco).');
  const via = (['foto', 'voz', 'texto'] as const).find((x) => x === i.via) ?? 'texto', metodo = s(i.metodo_pago), token = s(i.token);
  const tipoPago = metodo && metodo !== 'desconocido' ? (await uno<{ id: number }>(`SELECT id::int AS id FROM contabilidad.tipos_pago WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo'
    AND sistema.sin_tildes(lower(nombre)) LIKE '%' || :m || '%' ORDER BY id LIMIT 1`, { m: metodo.slice(0, 6) }))?.id ?? null : null;
  if (concepto && !(await uno(`SELECT 1 AS x FROM contabilidad.conceptos WHERE id = :concepto AND deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo'`, { concepto })))
    throw err('El concepto elegido ya no existe.');
  const per = await periodoDe(fecha);
  if (per.cerrado) throw err(`El período contable «${per.nombre}» está cerrado. Usa una fecha de un período abierto.`);
  if (ncf && !i.confirmar_duplicado) {
    const dup = await uno<{ id: number; fecha: string; total: number }>(`SELECT id::int AS id, fecha::text AS fecha, total::float AS total FROM contabilidad.gastos WHERE ncf = :ncf
      AND deleted_at IS NULL AND coalesce(estatus, 'activo') <> 'eliminado' AND coalesce(estado, '') <> 'anulado' AND (:rnc::text IS NULL OR coalesce(rnc, '') IN ('', :rnc)) LIMIT 1`, { ncf, rnc });
    if (dup) throw err(`Ese NCF ya está registrado en el gasto #${dup.id} del ${dup.fecha} (${dinero(dup.total)}).`, 409, 'duplicado');
  }
  let rel: string | null = null;
  try {
    const r = await tx(async (c) => {
      const g = (await uno<{ id: number; numero: string }>(`INSERT INTO contabilidad.gastos (numero_secuencial, numero, fecha, proveedor, rnc, ncf, concepto_id, centro_costo_id, monto, itbis_monto, total,
          tipo_pago_id, cuenta_id, estado, estatus, pago_origen_tipo, pago_origen_id, descripcion, origen_captura, creado_por, creado_en)
        SELECT n, 'GX-' || lpad(n::text, 5, '0'), :fecha, :prov, :rnc, :ncf, :concepto, :centro, :monto, :itbis, :total, :tp, :cuenta, :estado, 'activo', :ot, :oi, :desc, :via, :u, now()
          FROM (SELECT coalesce(max(numero_secuencial), 0) + 1 AS n FROM contabilidad.gastos) x RETURNING id::int AS id, numero`,
      { fecha, prov, rnc, ncf, concepto, centro, monto: r2(total - itbis), itbis, total, tp: tipoPago, cuenta, estado: pagado ? 'pagado' : 'pendiente', ot, oi: Number(oi) || null, desc, via, u: q.uid }, c))!;
      if (token) {
        rel = await moverDefinitivo(q.uid, token, g.id, fecha);
        await ej(`UPDATE contabilidad.gastos SET comprobante = :rel WHERE id = :id`, { rel, id: g.id }, c);
      }
      return { ...g, aviso: await sincronizarGasto(c, g.id, q.uid, null) };
    });
    await registrarLog(q.uid, 'gasto_express_guardar', 'tesoreria', `Registró el gasto ${r.numero} por ${dinero(total)}${prov ? ` (${prov})` : ''} vía ${via}${r.aviso ? ` · ${r.aviso}` : ''}`, p,
      { nuevos: { clasificacion_sugerida: s(i.capa) || null, concepto_id: concepto }, referencia: r.id });
    return { id: r.id, numero: r.numero, mensaje: `Gasto registrado.${r.aviso ? ` ${r.aviso}` : ''}` };
  } catch (e) {
    if (rel) await devolverTemporal(q.uid, token, rel); // la foto vuelve a temporal: se puede reintentar
    throw e;
  }
}
