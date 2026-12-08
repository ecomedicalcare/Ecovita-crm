/**
 * acc-2/acc-3 (docs/plan-acceso.md): Google y Microsoft con claves FICTICIAS. Se prueba lo que no necesita a Google ni
 * a Microsoft: los botones, la ida (PKCE, state, nonce, cookie), la vuelta rechazada sin estado o cancelada, los avisos
 * y vincular desde Mi perfil (contraseña, pase de un solo uso). La vuelta exitosa se prueba en producción con las claves.
 */
import { expect, test } from '@playwright/test';
import { CLAVE, entrar, sesion } from './api';

test('login: botones de Google y Microsoft y aviso sin cuenta', async ({ page }) => {
  await page.goto('/login?error=externo_sin_cuenta');
  await expect(page.locator('a[data-google]')).toHaveAttribute('href', '/api/auth/google');
  await expect(page.locator('a[data-microsoft]')).toHaveAttribute('href', '/api/auth/microsoft');
  await expect(page.locator('#auAlert')).toContainText('No hay una cuenta de Ecognia');
});

for (const [p, host] of [['google', 'accounts.google.com'], ['microsoft', 'login.microsoftonline.com']] as const) {
  test(`${p}: la ida lleva PKCE, state y nonce; la vuelta sin estado o cancelada no entra`, async ({ request }) => {
    const ida = await request.get(`/api/auth/${p}`, { maxRedirects: 0 });
    expect(ida.status()).toBe(303);
    const u = new URL(ida.headers().location!);
    expect(u.host).toBe(host);
    expect(u.searchParams.get('redirect_uri')).toBe(`http://localhost:5173/api/auth/${p}/callback`);
    expect(u.searchParams.get('code_challenge_method')).toBe('S256');
    for (const k of ['state', 'nonce', 'code_challenge', 'client_id']) expect(u.searchParams.get(k)).toBeTruthy();
    expect(ida.headers()['set-cookie']).toMatch(/eco_oidc=.*HttpOnly/i);

    const cancelada = await request.get(`/api/auth/${p}/callback?error=access_denied&state=${u.searchParams.get('state')}`, { maxRedirects: 0 });
    expect(cancelada.headers().location).toContain('/login?error=externo_cancelado');
    // La cookie ya se gastó: repetir con un código inventado no sirve
    const otra = await request.get(`/api/auth/${p}/callback?code=x&state=${u.searchParams.get('state')}`, { maxRedirects: 0 });
    expect(otra.headers().location).toContain('/login?error=externo_vencido');
  });
}

test('Mi perfil: vincular pide la contraseña y el pase sirve una sola vez', async ({ request, page }) => {
  const s = await sesion(request);
  const mala = await s.enviar('perfil/externo', { accion: 'vincular', proveedor: 'microsoft', password: `${CLAVE}-mala` });
  expect(mala.success).toBe(false);
  const r = await s.enviar('perfil/externo', { accion: 'vincular', proveedor: 'microsoft', password: CLAVE });
  expect(r.url).toMatch(/^\/api\/auth\/microsoft\?vincular=/);
  expect((await request.get(r.url, { maxRedirects: 0 })).headers().location).toContain('login.microsoftonline.com');
  expect((await request.get(r.url, { maxRedirects: 0 })).headers().location).toContain('/perfil?tab=datos&externo=vencido');

  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
  await entrar(page);
  await page.goto('/perfil?tab=datos');
  await expect(page.locator('[data-externo=google]')).toContainText('No vinculada');
  await expect(page.locator('[data-externo=microsoft]').getByRole('button', { name: 'Vincular Microsoft' })).toBeVisible();
});
