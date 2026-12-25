/**
 * Flujo 50 · con-5 (docs/plan-consultorio.md §4.2 y §4.3): el panel del médico trae seis tarjetas con lo suyo, nada del centro ni de
 * otro médico, y desde ahí se atiende al siguiente. Datos FICTICIOS.
 */
import { expect, test } from '@playwright/test';
import { entrar, hoy, sesion, type Sesion } from './api';

const letras = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');
async function enSala(s: Sesion, medico: number, hora: string) {
  const nombre = 'Panel', apellido = `Ficticio ${letras()}`;
  const pac = await s.enviar('pacientes', { nombre, apellido, sexo: 'M', telefono: `809555${String(1000 + Math.floor(Math.random() * 8999))}` });
  const c = await s.enviar('agenda/guardar', { uuid: crypto.randomUUID(), paciente_id: pac.id, nombre, apellido, telefono: '809-555-0102', fecha: hoy(), hora, medico_id: medico,
    estudios: [{ estudio: 'Consulta general', costo: 0, medico_id: medico }], forzar: true });
  await s.enviar('agenda/flujo', { id: c.id, paso: 'llegada' });
  return { id: Number(c.id), nombre: `${nombre} ${apellido}` };
}

test('la API solo da lo del médico conectado', async ({ request }) => {
  const admin = await sesion(request), medico = await sesion(request, 'e2e-medico');
  const mia = await enSala(admin, 9002, '07:00'), ajena = await enSala(admin, 9001, '07:15');
  // Ni pidiendo «Todas» ni otra vista por la URL
  for (const u of ['dashboard/datos', 'dashboard/datos?mios=0', 'dashboard/datos?vista=general&mios=0']) {
    const d = await medico.leer(u), texto = JSON.stringify(d);
    expect(d, u).toMatchObject({ perfil: { id: 'medico' }, agenda: null, finanzas: null, modulos: null, ecf: null, alertas: [], mios: { disponible: false }, medico: { id: 9002 } });
    expect(texto, u).not.toContain(ajena.nombre);
    expect(d.medico.atender.d.total, u).toBeGreaterThan(0);
  }
  expect((await medico.leer('consultorio/bandeja')).filas.atender.map((f: { cita_id: number }) => f.cita_id)).toContain(mia.id);
  // El modo reunión son cifras de todo el centro
  expect((await request.get('/api/dashboard/tv', { headers: medico.headers })).status()).toBe(403);
  expect((await request.get('/api/dashboard/tv', { headers: admin.headers })).status()).toBe(200);
  // El superadmin sí puede pasar de lo suyo a lo de todos
  const suyo = await admin.leer('dashboard/datos?vista=medico'), todo = await admin.leer('dashboard/datos?vista=medico&mios=0');
  expect([suyo.medico.id, todo.medico.id, suyo.mios.disponible]).toEqual([9001, null, true]);
  expect(todo.medico.atender.d.total).toBeGreaterThan(suyo.medico.atender.d.total);
});

test('el médico ve sus tarjetas y atiende al siguiente desde el panel', async ({ page, request }) => {
  await enSala(await sesion(request), 9002, '07:30');
  await entrar(page, 'e2e-medico');
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
  await page.goto('/');
  for (const t of ['Por atender hoy', 'En consulta', 'Seguimientos', 'Por firmar', 'Mi agenda', 'Mis cifras']) await expect(page.getByRole('heading', { level: 2, name: new RegExp(`^${t}`) })).toBeVisible({ timeout: 20_000 });
  for (const t of ['Explorar', 'Tus módulos']) await expect(page.getByRole('heading', { name: t })).toHaveCount(0);
  await expect(page.getByRole('tablist', { name: 'Período del panel' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Atender siguiente' }).click();
  await expect(page).toHaveURL(/\/consultorio\/\d+$/, { timeout: 20_000 });
});
