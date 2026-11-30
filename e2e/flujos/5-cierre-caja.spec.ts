/** Flujo 5 · Cierre de caja: lo esperado = fondo + efectivo; con el conteo exacto cuadra en cero y el turno queda cerrado. */
import { contarEfectivo, DENOMINACIONES, esperadoCaja } from '@ecovita/shared';
import { expect, test } from '@playwright/test';
import { asegurarCaja, sesion } from './api';

/** Billetes y monedas para llegar a un monto entero (lo que contaría la cajera). */
const billetes = (monto: number) => {
  let resta = Math.round(monto);
  return Object.fromEntries(DENOMINACIONES.map((d) => { const n = Math.floor(resta / d); resta -= n * d; return [String(d), n]; }));
};

test('cerrar la caja cuadrada', async ({ request }) => {
  const s = await sesion(request);
  await asegurarCaja(s);
  // Una venta en efectivo con centavos para que el cierre tenga algo que cuadrar
  await s.enviar('ventas/pos_vender', { uuid: crypto.randomUUID(), cliente: { tipo: 'final', nombre: 'Consumidor final' },
    lineas: [{ descripcion: 'Certificado médico', cantidad: 1, precio: 500, impuesto_tasa: 0 }], pagos: [{ metodo: 'efectivo', monto: 500 }] });

  const c = (await s.leer('ventas/caja')).mia;
  expect(c.esperado).toBe(esperadoCaja(c.fondo, c.vivo));

  // Con una diferencia mayor que la tolerada y sin explicar, no cierra
  const corto = billetes(c.esperado - 1000);
  const mal = await request.post('/api/ventas/caja_cerrar', { headers: s.headers, data: { conteo: corto } });
  expect(mal.status()).toBe(400);

  const conteo = billetes(c.esperado), centavos = Math.round((c.esperado - contarEfectivo(conteo)) * 100) / 100;
  const r = await s.enviar('ventas/caja_cerrar', centavos ? { contado: c.esperado } : { conteo });
  expect(r.mensaje).toBeTruthy();

  const despues = await s.leer('ventas/caja');
  expect(despues.mia).toBeNull();
  const cerrada = despues.historial.find((h: { numero: string }) => h.numero === c.numero);
  expect(cerrada).toMatchObject({ estado: 'cerrada', diferencia: 0, esperado_efectivo: c.esperado, contado_efectivo: c.esperado });
});
