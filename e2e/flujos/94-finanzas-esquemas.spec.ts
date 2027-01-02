/**
 * N3-03 (auditoría de seguridad): Compras, Tesorería y Contabilidad validan el cuerpo con un esquema. Se envía lo mismo que
 * mandan sus formularios y se comprueba que todo llegó a la base; un monto que no es número no se guarda como 0. Datos FICTICIOS (marca N303).
 */
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { hoy, sesion } from './api';

const sql = (q: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE!, '-c', q], { encoding: 'utf8' }).trim();
const fecha = hoy(), marca = String(Date.now()).slice(-8); // los nombres no se repiten si la prueba vuelve a correr

test('Tesorería y Compras: cuenta, movimiento, compra, pago, anulación, gasto y tasa', async ({ request }) => {
  const s = await sesion(request);
  const banco = (await s.enviar('tesoreria/guardar', { tipo: 'banco', id: 0, nombre: `N303 Banco ${marca}`, numero: marca, tipo_cuenta: 'ahorros', moneda: 'RD$', fondo: 0, cuenta_contable_id: null })).id;
  await s.enviar('tesoreria/mov', { tipo: 'banco', id: banco, mov: 'deposito', monto: 5000.25, fecha, contrapartida_id: 0, descripcion: 'N303 depósito', referencia: 'R-1', concepto_id: 0 });
  const mal = await s.enviar('tesoreria/mov', { tipo: 'banco', id: banco, mov: 'deposito', monto: 'mil', fecha, descripcion: 'N303 mal' }, 400);
  expect(mal.codigo).toBe('datos_invalidos');

  const factura = { proveedor_id: 0, proveedor: 'N303 Proveedor', rnc: '101000001', ncf: '', ncf_modificado: '', tipo_bienes: '09', fecha, vence: fecha, concepto_id: 0, cuenta_id: 0, centro_costo_id: 0,
    servicios: 1000, bienes: 200.5, itbis: 180, itbis_costo: false, ret_itbis_pct: 0, ret_isr_pct: 0, isr_tipo: '', isc: 0, otros: 0, propina: 0, notas: 'N303 nota', id: 0, confirmar_duplicado: false };
  const compra = await s.enviar('compras/guardar', factura);
  expect(sql(`SELECT concat_ws('|', proveedor, rnc, tipo_bienes, servicios::float, bienes::float, itbis::float, itbis_costo, vence, notas) FROM compras.facturas WHERE id = ${compra.id}`))
    .toBe(`N303 Proveedor|101000001|09|1000|200.5|180|f|${fecha}|N303 nota`);
  await s.enviar('compras/guardar', { ...factura, servicios: '1,000' }, 400);
  await s.enviar('compras/pagar', { id: compra.id, monto: 380.5, fecha, origen: `banco:${banco}`, forma: '04', referencia: 'TR-9' });
  const pago = sql(`SELECT concat_ws('|', id, monto::float, referencia) FROM compras.pagos WHERE factura_id = ${compra.id}`).split('|');
  expect(pago.slice(1)).toEqual(['380.5', 'TR-9']);
  await s.enviar('compras/anular_pago', { pago_id: Number(pago[0]), motivo: 'N303' });
  await s.enviar('compras/anular', { id: compra.id, motivo: 'N303 prueba' });
  expect(sql(`SELECT estado FROM compras.facturas WHERE id = ${compra.id}`)).toBe('anulada');

  const gasto = await s.enviar('tesoreria/gasto', { id: 0, fecha, vence: '', proveedor: 'N303 Gasto', rnc: '', ncf: '', concepto_id: 0, centro_costo_id: 0, monto: 100, itbis: 18, cuenta_id: 0, estado: 'pendiente', pago_origen: '', tipo_pago_id: 0, descripcion: 'N303 gasto', confirmar_duplicado: false });
  const g = (await s.leer('tesoreria/gastos?q=N303')).items.find((x: { id: number }) => x.id === gasto.id);
  expect(g).toMatchObject({ proveedor: 'N303 Gasto', monto: 100, itbis: 18, descripcion: 'N303 gasto' });
  await s.enviar('tesoreria/gasto', { ...g, estado: 'anulado' });

  const tasa = await s.enviar('tesoreria/tasa', { fecha, moneda: 'USD', compra: 60.1, venta: 61.2, fuente: 'banco', notas: 'N303' });
  expect(tasa.mensaje).toBeTruthy();
  await s.enviar('tesoreria/tasa_borrar', { id: Number(sql(`SELECT id FROM finanzas.tasas_cambio WHERE notas = 'N303' ORDER BY id DESC LIMIT 1`)) });
});

test('Contabilidad: cuenta, catálogo y asiento con sus líneas', async ({ request }) => {
  const s = await sesion(request);
  const cuenta = async (codigo: string, tipo: string) => (await s.enviar('contabilidad/cuenta', { codigo, nombre: `N303 ${codigo}`, tipo, naturaleza: 'deudora', padre_id: 0, movimiento: true, id: 0, saldo_inicial: 0 })).id as number;
  const a = await cuenta(`1${marca}`, 'activo'), b = await cuenta(`6${marca}`, 'gasto');
  await s.enviar('contabilidad/catalogo', { codigo: marca, nombre: `N303 Pago ${marca}`, tipo: '', cuenta_id: 0, restringe: 'banco', requiere_referencia: true, catalogo: 'tipos_pago', id: 0 });
  const tp = (await s.leer('contabilidad/catalogo?cat=tipos_pago')).items.find((x: { nombre: string }) => x.nombre === `N303 Pago ${marca}`);
  expect(tp).toMatchObject({ extra: 'banco|true' });
  await s.enviar('contabilidad/catalogo_accion', { catalogo: 'tipos_pago', id: tp.id, accion: 'eliminar' });

  await s.enviar('contabilidad/catalogo', { codigo: marca, nombre: `N303 Diario ${marca}`, tipo: 'general', cuenta_id: 0, restringe: 'cualquiera', requiere_referencia: false, catalogo: 'diarios', id: 0 });
  const diario = (await s.leer('contabilidad/catalogo?cat=diarios')).items.find((x: { nombre: string }) => x.nombre === `N303 Diario ${marca}`).id;
  const asiento = { diario_id: diario, fecha, descripcion: 'N303 asiento', referencia: 'REF-303', concepto_id: 0, centro_costo_id: 0, id: 0, confirmar: false,
    lineas: [{ cuenta_id: b, descripcion: 'gasto', debe: 50.25, haber: 0 }, { cuenta_id: a, descripcion: 'salida', debe: 0, haber: 50.25 }] };
  const r = await s.enviar('contabilidad/asiento', asiento);
  const det = await s.leer(`contabilidad/asiento?id=${r.id}`);
  expect(JSON.stringify(det)).toContain('REF-303');
  expect(det.detalle.map((l: { debe: number; haber: number }) => [Number(l.debe), Number(l.haber)])).toEqual([[50.25, 0], [0, 50.25]]);
  await s.enviar('contabilidad/asiento', { ...asiento, lineas: [{ cuenta_id: b, debe: 'x', haber: 0 }] }, 400);
  await s.enviar('contabilidad/asiento_accion', { id: r.id, accion: 'eliminar', motivo: 'N303' });
  await s.enviar('contabilidad/no_existe', {}, 404);
});
