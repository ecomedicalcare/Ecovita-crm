/**
 * qr-3 (Carlos 23-dic-2026, tarjeta «Siempre, junto con la factura»): al cobrar, el ticket del portal sale solo una vez
 * por visita; si ya salió, al cobrar otra vez se omite (no anula la clave del papel del paciente) y reimprimirlo a mano
 * pide confirmar. La factura con paciente trae el botón «Ticket del portal». Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { asegurarCaja, entrar, hoy, sesion } from './api';

test('qr-3: el ticket del portal sale solo al cobrar y reimprimir pide confirmar', async ({ page, request }) => {
  const s = await sesion(request);
  await asegurarCaja(s);
  const sufijo = [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');
  const telefono = `829-555-${String(Date.now() % 10000).padStart(4, '0')}`;
  const cita = await s.enviar('agenda/guardar', { uuid: crypto.randomUUID(), nombre: 'Paciente', apellido: `Portal ${sufijo}`, telefono, fecha: hoy(), hora: '10:00',
    estudios: [{ estudio: 'Sonografía abdominal', costo: 3000 }], forzar: true });
  expect(cita.ok).toBe(true);
  const r = await s.enviar('agenda/cobrar', { id: cita.id, metodo_pago_id: 1, cuenta_destino_tipo: 'caja', cuenta_destino_id: 1, facturar: true, completar: true });
  expect(r.ok, r.msg).toBe(true);

  // Lo que hace la Agenda al cobrar: la primera vez imprime con clave
  const t = await s.enviar('visitas/ticket', { origen: 'cita', id: cita.id, auto: true });
  expect(t.acceso.visita).toMatch(/^V-\d{4}-\d{6}$/);
  expect(t.acceso.clave).toMatch(/^[2-9A-Z]{4}-[2-9A-Z]{4}$/);
  // Cobrar otra vez (o desde la factura) no reimprime
  const otra = await s.enviar('visitas/ticket', { origen: 'factura', id: r.factura.id, auto: true });
  expect(['ya_impreso', 'sin_clinico']).toContain(otra.omitido);
  // A mano, pide confirmar; con la confirmación sale con clave nueva
  const mano = await request.post('/api/visitas/ticket', { headers: s.headers, data: { origen: 'cita', id: cita.id } });
  expect(mano.status()).toBe(409);
  expect((await mano.json()).codigo).toBe('ya_impreso');
  const de = await s.enviar('visitas/ticket', { origen: 'cita', id: cita.id, reimprimir: true });
  expect(de.acceso.visita).toBe(t.acceso.visita);
  expect(de.acceso.clave).not.toBe(t.acceso.clave);

  // La factura con paciente ofrece reimprimirlo (y avisa antes de anular la clave)
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
  await entrar(page);
  await page.goto(`/ventas/${r.factura.id}`);
  const boton = page.getByRole('button', { name: 'Ticket del portal' });
  await expect(boton).toBeVisible({ timeout: 20_000 });
  await boton.click();
  await expect(page.getByText('¿Reimprimir el ticket del portal?')).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();
});
