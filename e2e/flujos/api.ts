/** A1: ayudas de las pruebas de punta a punta. Usuario y datos FICTICIOS (e2e/semilla.sql). */
import { createHmac } from 'node:crypto';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const USUARIO = process.env.E2E_USUARIO ?? 'e2e';
export const CLAVE = process.env.E2E_CLAVE ?? 'Clave-E2E-ficticia-1';
/** Hoy en Santo Domingo (AAAA-MM-DD), como lo cuenta la API. */
export const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);

/** Cliente de la API con la sesión del usuario de prueba (el token va en Authorization, como en la web). */
export async function sesion(request: APIRequestContext, usuario = USUARIO) {
  const r = await request.post('/api/auth/login', { data: { usuario, password: CLAVE } });
  const d = await r.json();
  expect(d.success, d.error).toBe(true);
  const headers = { authorization: `Bearer ${d.accessToken}` };
  const leer = async <T = any>(ruta: string): Promise<T> => {
    const x = await request.get(`/api/${ruta}`, { headers });
    expect(x.status(), `GET ${ruta}: ${await x.text()}`).toBe(200);
    return x.json();
  };
  const enviar = async <T = any>(ruta: string, data: unknown = {}, estado = 200): Promise<T> => {
    const x = await request.post(`/api/${ruta}`, { headers, data });
    expect(x.status(), `POST ${ruta}: ${await x.text()}`).toBe(estado);
    return x.json();
  };
  return { headers, leer, enviar };
}
export type Sesion = Awaited<ReturnType<typeof sesion>>;

/** Abre el turno de caja del usuario de prueba en la caja física ficticia si no lo tiene. */
export async function asegurarCaja(s: Sesion) {
  const c = await s.leer('ventas/caja');
  if (!c.mia) await s.enviar('ventas/caja_abrir', { fondo: 1000, caja_chica_id: c.cajas?.[0]?.id ?? 1 });
  return (await s.leer('ventas/caja')).mia;
}

/** Trazo ficticio (PNG de 1 px): toda evaluación se firma con la firma del paciente. */
export const FIRMA_PACIENTE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

/** El código de 6 dígitos que daría la app del teléfono con ese secreto (TOTP). */
export const totp = (b32: string, paso = Math.floor(Date.now() / 30_000)) => {
  const bits = [...b32].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('');
  const k = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => Number.parseInt(b, 2))), m = Buffer.alloc(8);
  m.writeUInt32BE(paso, 4);
  const h = createHmac('sha1', k).update(m).digest(), o = h[19]! & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
};

/** Entra por la pantalla de login, como una persona. */
export async function entrar(page: Page, usuario = USUARIO) {
  await page.goto('/login');
  await page.locator('#auUser').fill(usuario);
  await page.locator('#auPass').fill(CLAVE);
  await page.locator('#auPass').press('Enter');
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
  // Todo usuario elige la empresa al entrar (Carlos, 7-dic-2026): se toca su tarjeta, como una persona
  await page.locator('button[data-empresa]').click({ timeout: 20_000 });
  await expect(page).not.toHaveURL(/\/empresa/, { timeout: 20_000 });
}
