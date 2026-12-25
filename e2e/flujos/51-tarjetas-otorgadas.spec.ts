/**
 * Flujo 51 · con-6 (docs/plan-consultorio.md §4.1): el superadmin elige qué tarjetas ve un usuario y cuáles trae cada perfil; esa
 * persona solo ve esas, y nadie más puede cambiarlas. Datos FICTICIOS; al final todo queda como estaba.
 */
import { expect, test, type Page } from '@playwright/test';
import { entrar, sesion } from './api';

const MEDICO = { vista: 'medico', personalizar: true, otorgadas: null };
const pasarTerminos = async (page: Page) => { const t = page.getByRole('button', { name: 'Acepto los términos' }); await page.addLocatorHandler(t, () => t.click()); };
async function idMedico(s: Awaited<ReturnType<typeof sesion>>) {
  return (await s.leer('usuarios')).usuarios.find((u: { username: string }) => u.username === 'e2e-medico').id as number;
}
test.afterEach(async ({ request }) => {
  const s = await sesion(request), id = await idMedico(s);
  await request.put(`/api/usuarios/${id}/panel`, { headers: s.headers, data: MEDICO });
  await request.put('/api/usuarios/paneles', { headers: s.headers, data: { perfil: 'medico', otorgadas: null } });
});

test('solo el superadmin otorga, y la API obedece', async ({ request }) => {
  const s = await sesion(request), medico = await sesion(request, 'e2e-medico'), id = await idMedico(s);
  expect((await request.put('/api/usuarios/paneles', { headers: medico.headers, data: { perfil: 'medico', otorgadas: null } })).status()).toBe(403);
  expect((await request.get('/api/usuarios/paneles', { headers: medico.headers })).status()).toBe(403);
  expect((await request.put('/api/usuarios/paneles', { headers: s.headers, data: { perfil: 'medico', otorgadas: [] } })).status()).toBe(422);
  // Lo del perfil se hereda
  expect((await request.put('/api/usuarios/paneles', { headers: s.headers, data: { perfil: 'medico', otorgadas: ['med_agenda'] } })).status()).toBe(200);
  expect((await medico.leer('dashboard/datos'))).toMatchObject({ otorgadas: ['med_agenda'], medico: { atender: null, cifras: null, agenda: { ok: true } } });
  // Lo del usuario lo pisa
  expect((await request.put(`/api/usuarios/${id}/panel`, { headers: s.headers, data: { ...MEDICO, otorgadas: ['med_cifras'] } })).status()).toBe(200);
  expect((await medico.leer('dashboard/datos'))).toMatchObject({ otorgadas: ['med_cifras'], medico: { agenda: null, cifras: { ok: true } } });
});

test('desde la pantalla: se eligen dos tarjetas y esa persona ve solo esas', async ({ page, browser }) => {
  test.setTimeout(90_000);
  await entrar(page);
  await pasarTerminos(page);
  await page.goto('/gestionar-usuarios');
  await page.getByRole('row').filter({ hasText: 'e2e-medico' }).getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: /Panel principal/ }).click();
  const modal = page.getByRole('dialog', { name: /Panel principal/ });
  // Ir a «Elegirlas» y volver sin marcar nada no es un cambio: cierra sin preguntar
  await modal.getByRole('radio', { name: 'Elegirlas' }).click();
  await modal.getByRole('radio', { name: 'Las de su perfil' }).click();
  await modal.getByRole('button', { name: 'Cancelar' }).click();
  await expect(modal).toBeHidden();
  await page.getByRole('row').filter({ hasText: 'e2e-medico' }).getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: /Panel principal/ }).click();
  await modal.getByRole('radio', { name: 'Elegirlas' }).click();
  const casilla = (n: string) => modal.getByRole('checkbox', { name: n });
  for (const n of ['En consulta', 'Seguimientos', 'Por firmar', 'Mis cifras']) await casilla(n).uncheck();
  await modal.getByRole('button', { name: 'Guardar el panel' }).click();
  await expect(modal).toBeHidden();

  const otra = await browser.newPage();
  await entrar(otra, 'e2e-medico');
  await pasarTerminos(otra);
  await otra.goto('/');
  for (const t of ['Por atender hoy', 'Mi agenda']) await expect(otra.getByRole('heading', { level: 2, name: new RegExp(`^${t}`) })).toBeVisible({ timeout: 20_000 });
  for (const t of ['Seguimientos', 'Mis cifras']) await expect(otra.getByRole('heading', { level: 2, name: new RegExp(`^${t}`) })).toHaveCount(0);
  await otra.close();
});

test('Paneles por perfil: sin tarjetas no se guarda y los cambios sin guardar se avisan', async ({ page }) => {
  await entrar(page);
  await pasarTerminos(page);
  await page.goto('/gestionar-usuarios?tab=paneles');
  await page.getByRole('combobox', { name: 'Perfil' }).click();
  await page.getByRole('option', { name: 'Mi consulta' }).click();
  const guardar = page.getByRole('button', { name: 'Guardar el panel' });
  await expect(page.getByRole('checkbox')).toHaveCount(6);
  await expect(guardar).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Mis cifras' }).uncheck();
  await page.getByRole('combobox', { name: 'Perfil' }).click();
  await page.getByRole('option', { name: 'Recepción' }).click();
  await page.getByRole('button', { name: 'Seguir editando' }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(6);
  await guardar.click();
  await expect(page.getByText('Panel «Mi consulta» guardado.').first()).toBeVisible();
  for (const n of ['Por atender hoy', 'En consulta', 'Seguimientos', 'Por firmar', 'Mi agenda']) await page.getByRole('checkbox', { name: n }).uncheck();
  await expect(guardar).toBeDisabled();
  await expect(page.getByText('Marca al menos una tarjeta para poder guardar.')).toBeVisible();
  await page.getByRole('button', { name: 'Marcar todas' }).click();
  await guardar.click();
  await expect(guardar).toBeDisabled();
});
