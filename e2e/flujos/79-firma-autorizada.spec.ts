/** Emitir a nombre de un médico (Carlos, 1-ene-2027): solo esa persona, a quien autorizó o el superadministrador. Datos ficticios. */
import { expect, test } from '@playwright/test';
import { entrar, hoy, sesion } from './api';

const MED = 9001; // del usuario e2e; e2e-medico es el 9002
const receta = (medico_id: number) => ({ paciente_id: 1, medico_id, fecha_emision: hoy(), diagnostico: 'Prueba ficticia', docs: [],
  medicamentos: [{ nombre_medicamento: 'Paracetamol 500 mg', dosis: '1 tableta', frecuencia: 'cada 8 horas', duracion: '3 días' }] });

test('sin autorización no se emite a nombre de otro médico; con ella sí, y se puede quitar', async ({ page, request }) => {
  const otro = await sesion(request, 'e2e-medico');
  const emitir = (id: number) => request.post('/api/docmed/emitir', { headers: otro.headers, data: receta(id) });
  expect((await emitir(9002)).status()).toBe(200);
  const no = await emitir(MED);
  expect(no.status()).toBe(403);
  expect((await no.json()).error).toContain('No tienes autorización para emitir a nombre de Marta');
  // La ventana de emitir ofrece solo los suyos, y nadie se autoriza a sí mismo
  expect((await otro.leer('docmed/opciones')).firmables).toEqual([9002]);
  const yo = (await request.get(`/api/medicos/${MED}/autorizados`, { headers: otro.headers })).status();
  expect(yo).toBe(403);
  expect((await request.post(`/api/medicos/${MED}/autorizados`, { headers: otro.headers, data: { usuario_id: 2 } })).status()).toBe(403);

  await entrar(page);
  await page.goto(`/medicos/${MED}?tab=firma`);
  const caja = page.getByRole('region', { name: 'Quién emite a su nombre' });
  await expect(caja.getByText('Nadie más emite a su nombre.')).toBeVisible({ timeout: 20_000 });
  await caja.getByRole('combobox', { name: 'Persona' }).click();
  await page.getByRole('option', { name: 'Médico de Prueba' }).click();
  await caja.getByRole('button', { name: 'Autorizar' }).click();
  await expect(caja.getByRole('listitem').filter({ hasText: 'Médico de Prueba' })).toBeVisible();
  expect((await emitir(MED)).status()).toBe(200);

  await caja.getByRole('button', { name: 'Quitar la autorización de Médico de Prueba' }).click();
  await page.getByRole('button', { name: 'Quitar', exact: true }).click();
  await expect(caja.getByText('Nadie más emite a su nombre.')).toBeVisible();
  expect((await emitir(MED)).status()).toBe(403);
});
