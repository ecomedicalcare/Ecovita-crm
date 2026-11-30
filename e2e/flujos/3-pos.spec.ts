/** Flujo 3 · POS: vender con ITBIS y descuento, pagar en dos métodos, sin duplicar si la red reintenta. */
import { calcularTotales } from '@ecovita/shared';
import { expect, test } from '@playwright/test';
import { asegurarCaja, sesion } from './api';

const lineas = [
  { descripcion: 'Sonografía abdominal', cantidad: 2, precio: 1500, descuento_pct: 10, impuesto_tasa: 18 },
  { descripcion: 'Consulta', cantidad: 1, precio: 2500, descuento_pct: 0, impuesto_tasa: 0 },
  { descripcion: 'Material gastable', cantidad: 3, precio: 33.33, descuento_pct: 0, impuesto_tasa: 18 },
];

test('vender en el POS', async ({ request }) => {
  const s = await sesion(request);
  const caja0 = await asegurarCaja(s);
  const { totales } = calcularTotales(lineas.map((l) => ({ ...l, item_id: null, impuesto_id: null })));
  const { total } = totales;
  expect(total).toBe(5803.99);

  // Los pagos tienen que sumar el total
  const mal = await request.post('/api/ventas/pos_vender', { headers: s.headers, data: { uuid: crypto.randomUUID(), cliente: { tipo: 'final', nombre: 'Consumidor final' }, lineas, pagos: [{ metodo: 'efectivo', monto: 100 }] } });
  expect(mal.status()).toBe(400);

  const venta = { uuid: crypto.randomUUID(), cliente: { tipo: 'final', nombre: 'Consumidor final' }, lineas,
    pagos: [{ metodo: 'efectivo', monto: 3803.99 }, { metodo: 'tarjeta', monto: 2000, referencia: '4242' }] };
  const v = await s.enviar('ventas/pos_vender', venta);
  expect(v.ncf).toMatch(/^B02\d{8}$/);
  expect(v.recibos).toHaveLength(2);

  // La misma venta otra vez (doble toque o la red que reintenta) devuelve la misma factura
  const otra = await s.enviar('ventas/pos_vender', venta);
  expect(otra.id).toBe(v.id);

  const doc = await s.leer(`ventas/documento?id=${v.id}`);
  expect(doc).toMatchObject({ estado: 'pagada', total, saldo: 0 });
  // Lo guardado en la base es lo mismo que calcula la pantalla (ITBIS 18 % = 504, desglose por tasa)
  expect(doc.totales).toEqual(totales);
  expect(doc.totales.impuestos).toBe(504);

  const caja = (await s.leer('ventas/caja')).mia;
  expect(caja.vivo.efectivo).toBe(Math.round((caja0.vivo.efectivo + 3803.99) * 100) / 100);
  expect(caja.vivo.tarjeta).toBe(Math.round((caja0.vivo.tarjeta + 2000) * 100) / 100);
});
