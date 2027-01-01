/** N2-03, N2-09 y N6-09: confirmar la contraseña en lo delicado, código para quitar los dos pasos y cerrar todas las sesiones. */
import { createHmac } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { CLAVE, entrar, sesion } from './api';

const totp = (b32: string, paso = Math.floor(Date.now() / 30_000)) => {
  const bits = [...b32].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('');
  const k = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => Number.parseInt(b, 2))), m = Buffer.alloc(8);
  m.writeUInt32BE(paso, 4);
  const h = createHmac('sha1', k).update(m).digest(), o = h[19]! & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
};

test('la API pide confirmar y el pase solo vale en su sesión', async ({ request }) => {
  const s = await sesion(request), otra = await sesion(request);
  const sin = await request.get('/api/pacientes/exportar', { headers: s.headers });
  expect(sin.status()).toBe(403);
  expect((await sin.json()).codigo).toBe('confirmar_identidad');
  expect((await s.enviar('perfil/confirmar', { password: 'mala' })).success).toBe(false);
  const { pase } = await s.enviar('perfil/confirmar', { password: CLAVE });
  expect((await request.get('/api/pacientes/exportar', { headers: { ...s.headers, 'X-Confirmacion': pase } })).status()).toBe(200);
  expect((await request.get('/api/pacientes/exportar', { headers: { ...otra.headers, 'X-Confirmacion': pase } })).status()).toBe(403);
});

test('exportar pacientes: se pide la contraseña, se cancela, se confirma y no se repite', async ({ page }) => {
  await entrar(page);
  await page.goto('/pacientes');
  const exportar = async () => {
    const directo = page.getByRole('button', { name: /Exportar/ }).first();
    await directo.click();
    const menu = page.getByRole('menuitem', { name: /CSV|Exportar/ }).first();
    if (await menu.isVisible().catch(() => false)) await menu.click();
  };
  const ventana = page.getByRole('dialog', { name: /Confirma que eres tú/ });
  await exportar();
  await expect(ventana).toBeVisible();
  await ventana.getByRole('button', { name: 'Cancelar' }).click();
  await expect(ventana).toBeHidden();
  await exportar();
  await ventana.getByLabel('Tu contraseña actual').fill(CLAVE);
  const baja = page.waitForEvent('download');
  await ventana.getByRole('button', { name: 'Confirmar' }).click();
  expect((await baja).suggestedFilename()).toContain('pacientes');
  const otra = page.waitForEvent('download');
  await exportar();
  await otra;
  await expect(ventana).toBeHidden();
});

test('quitar los dos pasos pide contraseña y código', async ({ request }) => {
  const s = await sesion(request);
  const i = await s.enviar('perfil/2fa', { accion: 'iniciar' });
  const r = await s.enviar('perfil/2fa', { accion: 'confirmar', token: i.token, codigo: totp(i.secreto) });
  expect(r.success, r.error).toBe(true);
  try {
    expect((await s.enviar('perfil/2fa', { accion: 'desactivar', password: CLAVE })).error).toContain('Código incorrecto');
    expect((await s.enviar('perfil/2fa', { accion: 'codigos', password: CLAVE, codigo: '000000' })).success).toBe(false);
  } finally {
    const fin = await s.enviar('perfil/2fa', { accion: 'desactivar', password: CLAVE, codigo: r.codigos[0] });
    expect(fin.success, fin.error).toBe(true);
  }
});

test('cerrar las sesiones de todos deja abierta solo la de quien lo pide', async ({ request }) => {
  const s = await sesion(request), otra = await sesion(request);
  expect((await request.post('/api/configuracion/accion_seguridad', { headers: s.headers, data: { accion: 'cerrar_todas' } })).status()).toBe(403);
  const { pase } = await s.enviar('perfil/confirmar', { password: CLAVE });
  const r = await request.post('/api/configuracion/accion_seguridad', { headers: { ...s.headers, 'X-Confirmacion': pase }, data: { accion: 'cerrar_todas' } });
  expect(r.status(), await r.text()).toBe(200);
  expect((await request.get('/api/perfil', { headers: otra.headers })).status()).toBe(401);
  expect((await request.get('/api/perfil', { headers: s.headers })).status()).toBe(200);
});

test('al guardar permisos la ventana sale encima y, al confirmar, se guardan', async ({ page }) => {
  await entrar(page);
  await page.goto('/gestionar-usuarios');
  await page.getByPlaceholder(/Buscar/).last().fill('e2e-medico');
  await page.getByRole('button', { name: 'Permisos', exact: true }).first().click();
  const permisos = page.getByRole('dialog', { name: /Permisos de Médico de Prueba/ });
  // Se cambia y se devuelve, para no alterar los demás flujos
  for (const vuelta of [1, 2]) {
    const uno = permisos.getByRole('switch').or(permisos.getByRole('checkbox')).last();
    await uno.press('Space'); // el dibujo del interruptor tapa la casilla al ratón
    await permisos.getByRole('button', { name: 'Guardar permisos' }).click();
    if (vuelta === 1) {
      const ventana = page.getByRole('dialog', { name: /Confirma que eres tú/ });
      await expect(ventana.getByLabel('Tu contraseña actual')).toBeFocused();
      await ventana.getByLabel('Tu contraseña actual').fill(CLAVE);
      await page.keyboard.press('Enter');
    }
    await expect(permisos).toBeHidden();
    if (vuelta === 1) await page.getByRole('button', { name: 'Permisos', exact: true }).first().click();
  }
});
