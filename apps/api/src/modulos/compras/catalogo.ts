import { sel } from '@/lib/pg';
import { cfgNum, cfgTexto } from '../acceso/config';
import { exigir, type Quien } from '../tesoreria/comun';

/** Lo que pide el formulario de compra y el de pago: proveedores, conceptos, cuentas, centros, cajas/bancos, retenciones y los predeterminados. */
export async function catalogoCompras(q: Quien) {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso para ver las compras.');
  const act = `deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo'`;
  return {
    proveedores: await sel<{ id: number; nombre: string; rnc: string; dias_credito: number }>(`SELECT id::int AS id, nombre, coalesce(rnc, '') AS rnc, dias_credito FROM finanzas.contactos
      WHERE deleted_at IS NULL AND activo AND tipo IN ('proveedor', 'ambos') ORDER BY nombre LIMIT 2000`),
    conceptos: await sel<{ id: number; nombre: string }>(`SELECT id::int AS id, nombre FROM contabilidad.conceptos WHERE ${act} AND coalesce(tipo, 'ambos') IN ('gasto', 'ambos') ORDER BY nombre`),
    cuentas: await sel<{ id: number; codigo: string; nombre: string }>(`SELECT id::int AS id, coalesce(codigo, '') AS codigo, nombre FROM contabilidad.cuentas WHERE ${act} AND coalesce(permite_movimiento, true) ORDER BY codigo, nombre`),
    centros: await sel<{ id: number; nombre: string }>(`SELECT id::int AS id, nombre FROM contabilidad.centros_costo WHERE ${act} ORDER BY nombre`),
    diarios: await sel<{ id: number; nombre: string; codigo: string }>(`SELECT id::int AS id, nombre, coalesce(codigo, '') AS codigo FROM contabilidad.diarios WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo' ORDER BY nombre`),
    origenes: [...await sel<{ valor: string; nombre: string; saldo: number }>(`SELECT 'caja:' || id AS valor, nombre, coalesce(saldo_actual, 0)::float AS saldo FROM contabilidad.caja_chica WHERE ${act} ORDER BY nombre`),
      ...await sel<{ valor: string; nombre: string; saldo: number }>(`SELECT 'banco:' || id AS valor, nombre_banco || ' · ' || right(coalesce(numero_cuenta, ''), 4) AS nombre, coalesce(saldo_actual, 0)::float AS saldo FROM contabilidad.bancos WHERE ${act} ORDER BY nombre_banco`)],
    retenciones: await sel<{ tipo: string; nombre: string; tasa: number }>(`SELECT tipo, nombre, tasa::float AS tasa FROM finanzas.impuestos WHERE deleted_at IS NULL AND activo AND tipo IN ('ret_itbis', 'ret_isr') ORDER BY orden, tasa`),
    itbis: await sel<{ nombre: string; tasa: number; pred: boolean }>(`SELECT nombre, tasa::float AS tasa, predeterminado_compras AS pred FROM finanzas.impuestos WHERE deleted_at IS NULL AND activo AND tipo = 'itbis' AND aplica_a IN ('compras', 'ambos') ORDER BY orden`),
    pred: { itbis_costo: (await cfgTexto('cmp_itbis_costo', '1')) !== '0', tipo_bienes: await cfgTexto('cmp_tipo_bienes', '02'), dias_credito: await cfgNum('cmp_dias_credito', 30, 0, 365) },
  };
}
