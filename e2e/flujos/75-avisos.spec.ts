/** Flujo 75 · Avisos al celular: el cobro de una cita sin factura sale en «En vivo», y los avisos y sus ajustes se guardan. */
import { expect, test } from '@playwright/test';
import { asegurarCaja, entrar, hoy, sesion } from './api';

test('el cobro de una cita sin factura sale en En vivo', async ({ request }) => {
  const s = await sesion(request);
  await asegurarCaja(s);
  const antes = await s.leer('avisos/en_vivo');
  const sufijo = [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');
  const cita = await s.enviar('agenda/guardar', { uuid: crypto.randomUUID(), nombre: 'Paciente', apellido: `Aviso ${sufijo}`,
    telefono: `809-556-${String(Date.now() % 10000).padStart(4, '0')}`, fecha: hoy(), hora: '10:00',
    estudios: [{ estudio: 'Consulta general', costo: 1500, descuento_tipo: 'porcentaje', descuento_valor: 0 }], forzar: true });
  expect(cita.ok).toBe(true);
  const r = await s.enviar('agenda/cobrar', { id: cita.id, metodo_pago_id: 1, cuenta_destino_tipo: 'caja', cuenta_destino_id: 1, facturar: false, completar: true });
  expect(r.ok, r.msg).toBe(true);

  const ahora = await s.leer('avisos/en_vivo');
  expect(ahora.cobros.total).toBeCloseTo((antes.cobros?.total ?? 0) + 1500, 2);
  const fila = ahora.cobros.ultimos.find((u: { documento: string; monto: number }) => u.documento === 'Cita sin factura' && u.monto === 1500);
  expect(fila).toBeTruthy();
  expect(fila.cliente).not.toContain(`Aviso ${sufijo}`); // el nombre va abreviado
});

test('guardar mis avisos y los ajustes del equipo', async ({ page, request }) => {
  const s = await sesion(request);
  const mios = await s.enviar('avisos/guardar_mios', { suscripciones: [{ tema: 'cobros', canal: 'correo', frecuencia: 'momento', activo: true }] });
  expect(mios.ok).toBe(true);
  const aj = await s.leer('avisos/ajustes');
  const g = await s.enviar('avisos/ajustes_guardar', { ...aj, umbral_efectivo: 25000 });
  expect(g.ok, g.msg).toBe(true);
  expect((await s.leer('avisos/ajustes')).umbral_efectivo).toBe(25000);
  // Un horario al revés se rechaza con su mensaje
  const malo = await request.post('/api/avisos/ajustes_guardar', { headers: s.headers, data: { ...aj, horario_desde: '21:00', horario_hasta: '07:00' } });
  expect(malo.status()).toBe(400);
  await s.enviar('avisos/ajustes_guardar', aj);

  await entrar(page);
  await page.goto('/en-vivo');
  await expect(page.getByRole('heading', { name: /en vivo/i }).first()).toBeVisible({ timeout: 20_000 });
  await page.goto('/perfil?tab=avisos');
  await expect(page.getByText('Cobros y facturas').first()).toBeVisible({ timeout: 20_000 });
});
