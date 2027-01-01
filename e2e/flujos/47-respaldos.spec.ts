/**
 * res-1 · Respaldos de punta a punta: el superadmin crea la clave, hace un respaldo, lo descarga y la herramienta lo
 * restaura en otra base vacía. Las dos bases tienen que quedar iguales, fila por fila. Todo ficticio y local.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

const RAIZ = path.resolve(__dirname, '../..'), DESTINO = 'e2e_restaurada';
const env = { ...process.env, PGOPTIONS: '--client-min-messages=warning' };
const psql = (base: string, sql: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', base, '-c', sql], { env, encoding: 'utf8' }).trim();
const herramienta = (args: string[], extra: Record<string, string> = {}) => {
  try {
    return { ok: true, texto: execFileSync('node', ['tools/restaurar-respaldo.mjs', ...args], { cwd: RAIZ, env: { ...env, ...extra }, encoding: 'utf8', stdio: 'pipe' }) };
  } catch (e) {
    return { ok: false, texto: String((e as { stderr: string }).stderr) };
  }
};
/** Huella de cada tabla (todas sus filas) menos las que cambian solas mientras corre la prueba. */
const huellas = (base: string) => {
  const tablas = psql(base, "SELECT quote_ident(schemaname)||'.'||quote_ident(tablename) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog','information_schema') ORDER BY 1").split('\n')
    .filter((t) => !['sistema.respaldos', 'sistema.auditoria', 'seguridad.sesiones', 'seguridad.limites', 'seguridad.tokens_gastados', 'finanzas.padron_rnc'].includes(t));
  return psql(base, tablas.map((t) => `SELECT '${t}', count(*), md5(coalesce(string_agg(x::text, '|' ORDER BY x::text), '')) FROM ${t} x`).join(' UNION ALL ')).split('\n').sort();
};

test('res-1: crear la clave, respaldar, descargar y restaurar en una base vacía', async ({ page, request }, info) => {
  test.setTimeout(180_000);
  // Casos difíciles: nulos, comillas, saltos, tildes, emoji, arreglos y texto con forma de JSON
  psql(process.env.PGDATABASE!, "INSERT INTO sistema.configuracion (clave, valor) VALUES ('e2e_respaldo', E'Ñandú «ficticio»\\n\"comillas\" \\\\ {1,NULL} 🫀 \\u2028\\u2029') ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor");
  // Una fila vieja que no cumple una regla NOT VALID y una tabla puesta a mano, con su secuencia: también se restauran
  psql(process.env.PGDATABASE!, `DROP TABLE IF EXISTS sistema.e2e_a_mano; CREATE TABLE sistema.e2e_a_mano (id serial, x text); INSERT INTO sistema.e2e_a_mano (x) VALUES ('a'), (NULL);
    DO $$ DECLARE d text; BEGIN SELECT pg_get_constraintdef(oid) INTO d FROM pg_constraint WHERE conname = 'certificados_estado_chk';
    ALTER TABLE documentos.certificados DROP CONSTRAINT certificados_estado_chk; INSERT INTO documentos.certificados (estado) VALUES ('viejo');
    EXECUTE 'ALTER TABLE documentos.certificados ADD CONSTRAINT certificados_estado_chk ' || d; END $$`);
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
  await entrar(page);
  await page.goto('/base-datos');

  const crearClave = page.getByRole('button', { name: /^(Crear|Cambiar) la clave$/ });
  await crearClave.click({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Mostrar la clave' }).click();
  const clave = (await page.locator('[data-clave-recuperacion]').innerText()).trim();
  const activar = page.getByRole('button', { name: 'Ya la guardé, activar' });
  await page.getByLabel(/último grupo/).fill('AAAAA');
  await expect(activar).toBeDisabled();
  await page.getByLabel(/último grupo/).fill(clave.slice(-5).toLowerCase());
  await page.getByLabel('Tu contraseña de Ecognia').fill('no-es-esta');
  await activar.click();
  await expect(page.getByText('La contraseña no es correcta.')).toBeVisible();
  await page.getByLabel('Tu contraseña de Ecognia').fill(process.env.E2E_CLAVE ?? 'Clave-E2E-ficticia-1');
  await activar.click();

  const boton = page.getByRole('button', { name: 'Crear respaldo ahora' });
  await boton.click({ timeout: 20_000 });
  // La fila de este respaldo es la de la clave recién creada (puede haber otros de antes)
  const huella = psql(process.env.PGDATABASE!, 'SELECT huella FROM sistema.respaldo_claves WHERE activa');
  const bajar = page.getByRole('row').filter({ hasText: huella }).getByRole('button', { name: 'Descargar' });
  await expect(bajar).toBeVisible({ timeout: 60_000 });
  // res-3: el primero se prueba solo (nunca se había probado); incluye la fila que no cumple la regla y la tabla a mano
  const fila = page.getByRole('row').filter({ hasText: huella });
  await expect(fila.getByText('Restauración probada')).toBeVisible({ timeout: 90_000 });
  await expect(page.getByText(/Última restauración probada: \d/)).toBeVisible();
  expect(psql(process.env.PGDATABASE!, "SELECT to_regclass('sistema.prueba_restauracion') IS NULL")).toBe('t');
  const [archivo] = await Promise.all([page.waitForEvent('download'), bajar.click()]);
  expect(archivo.suggestedFilename()).toMatch(/^ecognia-\d{8}-\d{6}-\d+\.eco$/);
  const ruta = info.outputPath('respaldo.eco');
  await archivo.saveAs(ruta);

  // La clave privada no quedó en la base, ni la descarga sin anotar
  expect(psql(process.env.PGDATABASE!, `SELECT count(*) FROM sistema.respaldo_claves WHERE publica LIKE '%${clave.slice(0, 5)}%'`)).toBe('0');
  expect(Number(psql(process.env.PGDATABASE!, "SELECT count(*) FROM sistema.auditoria WHERE accion = 'respaldo_descargar'"))).toBeGreaterThan(0);

  // Restaurar en una base vacía y comparar todo
  psql('postgres', `DROP DATABASE IF EXISTS ${DESTINO}`);
  psql('postgres', `CREATE DATABASE ${DESTINO}`);
  const r = herramienta([ruta, '--restaurar'], { PGDATABASE: DESTINO, CLAVE_RECUPERACION: clave });
  expect(r.texto).toContain('✓ Restaurado');
  // Toda la estructura sale de las migraciones, menos la tabla puesta a mano
  expect(r.texto.match(/Aviso:.*/g)).toEqual([expect.stringContaining('sistema.e2e_a_mano')]);
  expect(huellas(DESTINO)).toEqual(huellas(process.env.PGDATABASE!));
  const relaciones = "SELECT count(*), count(*) FILTER (WHERE convalidated) FROM pg_constraint WHERE contype = 'f'";
  expect(psql(DESTINO, relaciones)).toBe(psql(process.env.PGDATABASE!, relaciones));
  const indices = "SELECT count(*) FROM pg_indexes WHERE schemaname NOT IN ('pg_catalog','information_schema')";
  expect(psql(DESTINO, indices)).toBe(psql(process.env.PGDATABASE!, indices));
  expect(psql(DESTINO, "SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal AND tgenabled = 'D'")).toBe('0');
  // Las secuencias siguen: un registro nuevo no choca con los restaurados
  psql(DESTINO, "INSERT INTO sistema.auditoria (accion, modulo, descripcion) VALUES ('prueba', 'sistema', 'ficticia')");

  // Una base con tablas no se toca, y un archivo alterado deja la base vacía como estaba
  expect(herramienta([ruta, '--restaurar'], { PGDATABASE: DESTINO, CLAVE_RECUPERACION: clave }).texto).toContain('solo se restaura en una base vacía');
  const b = readFileSync(ruta);
  b[b.length - 5]! ^= 1;
  writeFileSync(ruta, b);
  psql('postgres', `DROP DATABASE ${DESTINO}`);
  psql('postgres', `CREATE DATABASE ${DESTINO}`);
  const mal = herramienta([ruta, '--restaurar'], { PGDATABASE: DESTINO, CLAVE_RECUPERACION: clave });
  expect(mal.ok).toBe(false);
  expect(mal.texto).toContain('dañado');
  expect(psql(DESTINO, "SELECT count(*) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog','information_schema')")).toBe('0');
  psql('postgres', `DROP DATABASE ${DESTINO}`);
  psql(process.env.PGDATABASE!, "DROP TABLE sistema.e2e_a_mano; DELETE FROM documentos.certificados WHERE estado = 'viejo'");
});

test('res-1: sin sesión o sin ser superadmin no se ve, no se crea ni se descarga nada', async ({ request }) => {
  psql(process.env.PGDATABASE!, `INSERT INTO seguridad.usuarios (usuario, email, nombre, rol, password_hash, password_cambiado_en, creado_por)
    SELECT 'e2e_admin', 'e2e-admin@ejemplo.test', 'Administración Ficticia', 'admin', password_hash, now(), id FROM seguridad.usuarios WHERE usuario = 'e2e'
     AND NOT EXISTS (SELECT 1 FROM seguridad.usuarios WHERE usuario = 'e2e_admin')`);
  const r = await request.post('/api/auth/login', { data: { usuario: 'e2e_admin', password: process.env.E2E_CLAVE ?? 'Clave-E2E-ficticia-1' } });
  const { accessToken } = await r.json();
  expect(accessToken).toBeTruthy();
  for (const [headers, estado] of [[{}, 401], [{ authorization: `Bearer ${accessToken}` }, 403]] as const) {
    for (const u of ['estado', 'descargar?id=1']) expect((await request.get(`/api/respaldos/${u}`, { headers })).status(), u).toBe(estado);
    for (const u of ['clave-nueva', 'activar-clave', 'crear', 'probar']) expect((await request.post(`/api/respaldos/${u}`, { headers, data: {} })).status(), u).toBe(estado);
  }
  // El superadmin: un id que no existe es 404 y una clave mal formada, 422
  const s = await sesion(request);
  expect((await request.get('/api/respaldos/descargar?id=999999', { headers: s.headers })).status()).toBe(404);
  expect((await request.post('/api/respaldos/activar-clave', { headers: s.headers, data: { publica: 'corta' } })).status()).toBe(422);
});

test('res-3: probar la restauración a mano, y la falla se ve hasta que una prueba salga bien', async ({ page, request }) => {
  test.setTimeout(150_000);
  const b = process.env.PGDATABASE!;
  psql(b, "UPDATE sistema.respaldos SET prueba = 'mal', prueba_en = now(), prueba_error = 'El archivo está dañado: no se puede abrir.' WHERE id = (SELECT max(id) FROM sistema.respaldos WHERE estado = 'listo')");
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
  await entrar(page);
  await page.goto('/base-datos');
  const aviso = page.getByText('El respaldo no pasó la prueba de restauración');
  await expect(aviso).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('No pasó la prueba', { exact: true })).toBeVisible();
  for (const ancho of [240, 390, 1440]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), { message: `${ancho} px` }).toBeLessThanOrEqual(0);
  }
  // Mientras se prueba uno no empieza otro, ni por la API
  psql(b, "UPDATE sistema.respaldos SET prueba = 'en_curso', latido_en = now() WHERE prueba = 'mal'");
  expect((await request.post('/api/respaldos/crear', { headers: (await sesion(request)).headers })).status()).toBe(409);
  // Una prueba cortada por un reinicio se olvida; la falla anterior vuelve a quedar puesta para ver que el aviso se quita
  psql(b, "UPDATE sistema.respaldos SET latido_en = now() - interval '11 minutes' WHERE prueba = 'en_curso'");
  await request.get('/api/respaldos/estado', { headers: (await sesion(request)).headers });
  expect(psql(b, "SELECT count(*) FROM sistema.respaldos WHERE prueba = 'en_curso'")).toBe('0');
  psql(b, "UPDATE sistema.respaldos SET prueba = 'mal', prueba_en = now(), prueba_error = 'ficticio' WHERE id = (SELECT max(id) FROM sistema.respaldos WHERE estado = 'listo')");
  await page.reload();
  await expect(aviso).toBeVisible({ timeout: 20_000 });
  // Un respaldo normal ya la repite, porque la última no salió bien
  await page.getByRole('button', { name: 'Crear respaldo ahora' }).click();
  await expect(page.getByText('Respaldo listo y probado: se restaura bien.')).toBeVisible({ timeout: 90_000 });
  await expect(aviso).toBeHidden();
  await page.reload();
  await page.getByRole('button', { name: 'Probar restauración' }).click({ timeout: 20_000 });
  await expect(page.getByText('Respaldo listo y probado: se restaura bien.')).toBeVisible({ timeout: 90_000 });
  await expect(aviso).toBeHidden();
  expect(psql(b, "SELECT count(*) FROM sistema.auditoria WHERE accion = 'respaldo_crear' AND descripcion LIKE '%con prueba de restauración'")).not.toBe('0');
});
