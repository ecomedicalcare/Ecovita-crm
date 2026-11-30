/** Flujo 2 · Cita → cobro → factura: una cita cobrada en la Agenda da UNA factura pagada, UN cobro y entra a la caja. */
import { expect, test } from '@playwright/test';
import { asegurarCaja, entrar, hoy, sesion } from './api';

test('cobrar una cita con factura', async ({ page, request }) => {
  const s = await sesion(request);
  const caja0 = await asegurarCaja(s);
  // Nombre y teléfono distintos en cada corrida: si no, la Agenda (bien) pregunta si es el mismo paciente
  const sufijo = [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');
  const telefono = `809-555-${String(Date.now() % 10000).padStart(4, '0')}`;
  const cita = await s.enviar('agenda/guardar', { uuid: crypto.randomUUID(), nombre: 'Paciente', apellido: `Ficticio ${sufijo}`, telefono, fecha: hoy(), hora: '09:00',
    estudios: [{ estudio: 'Consulta general', costo: 2500, descuento_tipo: 'porcentaje', descuento_valor: 10 }], forzar: true });
  expect(cita.ok).toBe(true);

  const pago = { id: cita.id, metodo_pago_id: 1, cuenta_destino_tipo: 'caja', cuenta_destino_id: 1, facturar: true, completar: true };
  const r = await s.enviar('agenda/cobrar', pago);
  expect(r.ok, r.msg).toBe(true);
  expect(r.monto).toBe(2250);
  expect(r.factura).toMatchObject({ estado: 'pagada', nueva: true });
  expect(r.factura.ncf).toMatch(/^B02\d{8}$/);

  // Cobrar otra vez la misma cita no crea otro ingreso ni otra factura
  const otra = await request.post('/api/agenda/cobrar', { headers: s.headers, data: pago });
  expect((await otra.json()).factura?.nueva ?? false).toBe(false);

  const doc = await s.leer(`ventas/documento?id=${r.factura.id}`);
  expect(doc).toMatchObject({ tipo: 'factura', estado: 'pagada', total: 2250, saldo: 0 });
  expect(doc.cobros.filter((c: { anulado: boolean }) => !c.anulado)).toHaveLength(1);

  const caja = await s.leer('ventas/caja');
  expect(caja.mia.vivo.efectivo).toBe(caja0.vivo.efectivo + 2250);

  // La factura se ve en Ventas
  await entrar(page);
  await page.goto('/ventas');
  await expect(page.getByText(r.factura.numero).first()).toBeVisible({ timeout: 20_000 });
});
