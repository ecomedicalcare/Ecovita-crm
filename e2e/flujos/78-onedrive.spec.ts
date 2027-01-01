/**
 * res-2 · Copia de los respaldos en OneDrive, de punta a punta con un Microsoft de mentira (tools/simulador-onedrive.mjs):
 * el superadmin conecta, se copian el respaldo y los archivos, se bajan, y la herramienta los abre y los devuelve iguales.
 * Después: un archivo perdido allá se vuelve a subir, un permiso vencido se avisa y desconectar lo olvida. Todo ficticio.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { CLAVE, entrar, sesion } from './api';

const RAIZ = path.resolve(__dirname, '../..'), PRIVADA = process.env.ARCHIVOS_DIR || path.join(RAIZ, 'apps/api/archivos-privados');
const psql = (sql: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-c', sql], { encoding: 'utf8' }).trim();
const TENANT = process.env.MICROSOFT_TENANT!;

test('res-2: conectar OneDrive, copiar, recuperar y desconectar', async ({ page, request }, info) => {
  test.setTimeout(180_000);
  const { simularOneDrive } = await import('../../tools/simulador-onedrive.mjs');
  const nube = await simularOneDrive({ puerto: 4900, tenant: TENANT, cliente: process.env.MICROSOFT_CLIENT_ID });
  const foto = 'e2e-onedrive/2027-01/foto-ficticia.png', contenido = Buffer.from('imagen ficticia 🫀'.repeat(500));
  mkdirSync(path.dirname(path.join(PRIVADA, foto)), { recursive: true });
  writeFileSync(path.join(PRIVADA, foto), contenido);
  for (const k of ['a', 'b', 'c']) writeFileSync(path.join(PRIVADA, `e2e-onedrive/queda-${k}.pdf`), `ficticio ${k}`);
  psql('DELETE FROM sistema.respaldo_archivos; DELETE FROM sistema.respaldo_nube; UPDATE sistema.respaldos SET nube_item = NULL');
  try {
    const s = await sesion(request);
    const k = await s.enviar('respaldos/clave-nueva', {});
    await s.enviar('respaldos/activar-clave', { publica: k.publica, password: CLAVE });
    await s.enviar('respaldos/crear', {});
    await expect.poll(() => psql("SELECT estado FROM sistema.respaldos ORDER BY id DESC LIMIT 1"), { timeout: 60_000 }).toBe('listo');

    // Microsoft de mentira: la ida no llega a salir; una página vuelve sola con el código, como haría Microsoft
    let pedido = new URL('http://x'), cancela = true;
    await page.route('**/api/auth/microsoft?onedrive=*', async (r) => {
      const ida = await r.fetch({ maxRedirects: 0 });
      pedido = new URL(ida.headers().location!);
      expect(pedido.host).toBe('login.microsoftonline.com');
      nube.nonce = pedido.searchParams.get('nonce')!;
      const vuelta = `${pedido.searchParams.get('redirect_uri')}?state=${pedido.searchParams.get('state')}&${cancela ? 'error=access_denied' : 'code=ficticio'}`;
      return r.fulfill({ contentType: 'text/html', headers: { 'set-cookie': ida.headers()['set-cookie']! }, body: `<meta http-equiv="refresh" content="0;url=${vuelta.replaceAll('&', '&amp;')}">` });
    });
    const terminos = page.getByRole('button', { name: 'Acepto los términos' });
    await page.addLocatorHandler(terminos, () => terminos.click());
    await entrar(page);
    await page.goto('/base-datos');
    const conectar = async (clave: string) => {
      await page.getByRole('button', { name: 'Conectar OneDrive' }).click({ timeout: 20_000 });
      await page.getByLabel('Tu contraseña de Ecognia').fill(clave);
      await page.getByRole('button', { name: 'Seguir en Microsoft' }).click();
    };
    await conectar(`${CLAVE}-mala`);
    await expect(page.getByText('La contraseña no es correcta.')).toBeVisible();
    await page.getByLabel('Tu contraseña de Ecognia').fill(CLAVE);
    await page.getByRole('button', { name: 'Seguir en Microsoft' }).click();
    await expect(page.getByText('Se canceló la conexión con OneDrive.')).toBeVisible({ timeout: 20_000 });
    expect(pedido.searchParams.get('scope')).toBe('openid email profile offline_access https://graph.microsoft.com/Files.ReadWrite.AppFolder');
    expect(pedido.searchParams.get('redirect_uri')).toBe('http://localhost:5173/api/auth/microsoft/callback');

    cancela = false;
    await conectar(CLAVE);
    await expect(page.getByText('OneDrive conectado. La primera copia ya empezó.')).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/base-datos$/);
    const caja = page.locator('[data-onedrive=conectado]');
    await expect(caja).toContainText('admin@ejemplo.test');
    await expect(caja).toContainText('Última copia completa', { timeout: 60_000 });
    await expect(page.getByText('En OneDrive', { exact: true }).first()).toBeVisible();

    // En el equipo más chico nada ensancha la página
    await page.setViewportSize({ width: 240, height: 800 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 1280, height: 800 });

    // Lo que llegó: nada legible, y el archivo de prueba de la conexión ya no está
    const llegaron = [...nube.archivos.keys()] as string[];
    expect(llegaron.every((r) => /^(base\/ecognia-[\d-]+\.eco|archivos\/[0-9a-f]{2}\/[0-9a-f]{40}\.eco)$/.test(r)), llegaron.join()).toBe(true);
    for (const x of nube.archivos.values()) expect(x.datos.subarray(0, 8).toString()).toBe('ECORESP1');
    // El permiso no está a la vista en la base
    expect(psql(`SELECT count(*) FROM sistema.respaldo_nube WHERE position(convert_to('${nube.refresco}', 'UTF8') IN token) > 0`)).toBe('0');

    // Bajar todo y recuperarlo con la herramienta
    const bajada = info.outputPath('onedrive'), devuelta = info.outputPath('devuelta');
    for (const [r, x] of nube.archivos) { mkdirSync(path.dirname(path.join(bajada, r)), { recursive: true }); writeFileSync(path.join(bajada, r), x.datos); }
    const herramienta = (...a: string[]) => execFileSync('node', ['tools/restaurar-respaldo.mjs', ...a], { cwd: RAIZ, encoding: 'utf8', env: { ...process.env, CLAVE_RECUPERACION: k.recuperacion } });
    expect(herramienta(path.join(bajada, 'archivos'), '--archivos', devuelta)).toContain('0 no se pudieron abrir');
    expect(readFileSync(path.join(devuelta, foto)).equals(contenido)).toBe(true);
    const base = psql('SELECT archivo FROM sistema.respaldos WHERE nube_item IS NOT NULL ORDER BY id DESC LIMIT 1');
    expect(herramienta(path.join(bajada, 'base', base))).toContain('✓ Abre bien');

    // Otra vuelta no sube nada; si allá falta uno, la revisión de la semana lo repone
    const subidas = () => nube.pedidos.filter((x: string) => x.startsWith('PUT')).length, copiar = page.getByRole('button', { name: 'Copiar ahora' });
    const vuelta = async () => {
      const antes = psql('SELECT completa_en FROM sistema.respaldo_nube');
      await copiar.click();
      await expect.poll(() => psql('SELECT completa_en FROM sistema.respaldo_nube WHERE latido_en IS NULL'), { timeout: 60_000 }).not.toMatch(new RegExp(`^(${antes.replace(/[+.]/g, '\\$&')})?$`));
      await expect(copiar).toBeEnabled({ timeout: 20_000 });
    };
    const n = subidas();
    await vuelta();
    expect(subidas()).toBe(n);
    nube.archivos.delete([...nube.archivos.keys()].find((r: string) => r.startsWith('archivos/'))!);
    psql("UPDATE sistema.respaldo_nube SET revisada_en = now() - interval '8 days'");
    await vuelta();
    expect(subidas()).toBe(n + 1);

    // Borrado en el servidor: la copia queda 90 días y después se borra
    rmSync(path.join(PRIVADA, foto));
    await vuelta();
    const item = psql(`SELECT item FROM sistema.respaldo_archivos WHERE ruta = '${foto}' AND falta_desde IS NOT NULL`);
    const esta = () => [...nube.archivos.values()].some((x) => x.id === item);
    expect(esta()).toBe(true);
    psql(`UPDATE sistema.respaldo_archivos SET falta_desde = now() - interval '91 days' WHERE ruta = '${foto}'`);
    await vuelta();
    expect(esta()).toBe(false);

    // Al cambiar la clave, lo ya copiado se vuelve a subir y abre con la nueva
    const k2 = await s.enviar('respaldos/clave-nueva', {});
    await s.enviar('respaldos/activar-clave', { publica: k2.publica, password: CLAVE });
    await vuelta();
    const bajada2 = info.outputPath('onedrive2');
    for (const [r, x] of nube.archivos) { mkdirSync(path.dirname(path.join(bajada2, r)), { recursive: true }); writeFileSync(path.join(bajada2, r), x.datos); }
    expect(execFileSync('node', ['tools/restaurar-respaldo.mjs', path.join(bajada2, 'archivos'), '--archivos', info.outputPath('devuelta2')],
      { cwd: RAIZ, encoding: 'utf8', env: { ...process.env, CLAVE_RECUPERACION: k2.recuperacion } })).toContain('0 no se pudieron abrir');

    // Si la conexión cambia a mitad de una subida, la vuelta vieja no anota nada
    let soltar = () => undefined as void;
    nube.freno = new Promise<void>((ok) => { soltar = ok; });
    writeFileSync(path.join(PRIVADA, 'e2e-onedrive/tarde.pdf'), 'llega tarde');
    const m = subidas();
    await copiar.click();
    await expect.poll(subidas).toBe(m + 1);
    psql('UPDATE sistema.respaldo_nube SET vuelta = NULL, latido_en = NULL');
    soltar();
    nube.freno = null;
    await page.waitForTimeout(1500);
    expect(psql("SELECT count(*) FROM sistema.respaldo_archivos WHERE ruta = 'e2e-onedrive/tarde.pdf'")).toBe('0');
    await page.reload();
    await vuelta();
    expect(psql("SELECT count(*) FROM sistema.respaldo_archivos WHERE ruta = 'e2e-onedrive/tarde.pdf'")).toBe('1');

    // Faltan muchos de golpe (una carpeta mal puesta): no se borra ninguna copia hasta que se confirme
    psql(`INSERT INTO sistema.respaldo_archivos (ruta, bytes, modificado, huella, item, copia_bytes, falta_desde)
      SELECT 'perdido/' || n, 1, 1, 'x', 'item-' || n, 1, now() - interval '91 days' FROM generate_series(1, 200) n`);
    await copiar.click();
    await expect(caja).toContainText('Ya no están 200 archivos en el servidor', { timeout: 30_000 });
    await expect(caja).toContainText('no está al día');
    expect(psql("SELECT count(*) FROM sistema.respaldo_archivos WHERE ruta LIKE 'perdido/%'")).toBe('200');
    await page.getByRole('button', { name: 'Se borraron a propósito' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Sí, a propósito' }).click();
    await expect(page.getByRole('button', { name: 'Se borraron a propósito' })).toBeHidden({ timeout: 20_000 });
    await vuelta();
    expect(psql("SELECT count(*) FROM sistema.respaldo_archivos WHERE ruta LIKE 'perdido/%'")).toBe('0');

    // Microsoft deja de aceptar el permiso: se dice y se puede volver a conectar
    nube.rechazar = true;
    await copiar.click();
    await expect(page.getByRole('button', { name: 'Volver a conectar' })).toBeVisible({ timeout: 20_000 });
    await expect(caja).toContainText('Vuelve a conectar OneDrive');

    await page.getByRole('button', { name: 'Desconectar' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Desconectar' }).click();
    await expect(page.getByRole('button', { name: 'Conectar OneDrive' })).toBeVisible({ timeout: 20_000 });
    expect(psql('SELECT count(*) FROM sistema.respaldo_nube WHERE token IS NOT NULL')).toBe('0');
    expect(Number(psql("SELECT count(DISTINCT accion) FROM sistema.auditoria WHERE accion IN ('respaldo_nube_conectar', 'respaldo_nube_desconectar')"))).toBe(2);
  } finally {
    await nube.cerrar();
    rmSync(path.join(PRIVADA, 'e2e-onedrive'), { recursive: true, force: true });
    psql('UPDATE sistema.respaldo_nube SET token = NULL');
  }
});

test('res-2: solo el superadmin conecta, copia o desconecta; un pase gastado no sirve', async ({ request }) => {
  const r = await request.post('/api/auth/login', { data: { usuario: 'e2e_admin', password: CLAVE } });
  const { accessToken } = await r.json(); // lo crea el flujo 47
  for (const [headers, estado] of [[{}, 401], ...(accessToken ? [[{ authorization: `Bearer ${accessToken}` }, 403]] : [])] as [Record<string, string>, number][]) {
    for (const u of ['nube-conectar', 'nube-copiar', 'nube-desconectar']) expect((await request.post(`/api/respaldos/${u}`, { headers, data: {} })).status(), u).toBe(estado);
  }
  const s = await sesion(request);
  const { url } = await s.enviar('respaldos/nube-conectar', { password: CLAVE });
  expect(url).toMatch(/^\/api\/auth\/microsoft\?onedrive=/);
  expect((await request.get(url, { maxRedirects: 0 })).headers().location).toContain('login.microsoftonline.com');
  expect((await request.get(url, { maxRedirects: 0 })).headers().location).toContain('/base-datos?onedrive=vencido');
  // El pase de OneDrive no sirve para vincular una cuenta de entrada
  const otro = await s.enviar('respaldos/nube-conectar', { password: CLAVE });
  expect((await request.get(otro.url.replace('onedrive=', 'vincular='), { maxRedirects: 0 })).headers().location).toContain('externo=vencido');
});
