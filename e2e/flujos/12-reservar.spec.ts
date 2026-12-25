/**
 * res-5 · Reserva pública (/reservar), paso 1: una pestaña por categoría («Más pedidos» primero) y solo se ven los
 * servicios de la pestaña elegida; al buscar, se busca en todo el catálogo y las pestañas se ocultan.
 * Más GET /api/publico/cita: publica el horario (días activos con HH:MM) sin datos de citas.
 * Datos FICTICIOS: los servicios se crean por la API del usuario e2e y se mandan a la papelera al terminar.
 */
import { expect, test } from '@playwright/test';
import { sesion } from './api';

const sufijo = Date.now().toString().slice(-6);
// 7 servicios (más de 6: aparece el buscador) en 3 categorías (3 o más: PestanasGoo), uno destacado
const SERVICIOS = [
  { nombre: `Doppler carotídeo ficticio ${sufijo}`, cat: 'Doppler E2E', destacado: true },
  { nombre: `Doppler venoso ficticio ${sufijo}`, cat: 'Doppler E2E' },
  { nombre: `Sonografía abdominal ficticia ${sufijo}`, cat: 'Sonografía E2E', prep: 'Ayuno ficticio de 6 h' },
  { nombre: `Sonografía pélvica ficticia ${sufijo}`, cat: 'Sonografía E2E' },
  { nombre: `Sonografía renal ficticia ${sufijo}`, cat: 'Sonografía E2E' },
  { nombre: `Hemograma ficticio ${sufijo}`, cat: 'Laboratorio E2E' },
  { nombre: `Glucosa ficticia ${sufijo}`, cat: 'Laboratorio E2E' },
];
const ids: number[] = [];

test.beforeAll(async ({ request }) => {
  const s = await sesion(request);
  // El ítem pide categoría y unidad del catálogo; en la reserva se agrupa por web_categoria
  const categoria = await s.enviar('items/guardar_categoria', { nombre: `Reserva E2E ${sufijo}`, tipo_item: 'servicio' });
  const unidad = await s.enviar('items/guardar_unidad', { nombre: `Estudio reserva ${sufijo}`, abreviatura: 'est' });
  for (const x of SERVICIOS) {
    const r = await s.enviar('items/guardar', { nombre: x.nombre, tipo_item: 'servicio', categoria_id: categoria.id, unidad_id: unidad.id,
      precio: 1500, duracion_minutos: 30,
      web_visible: true, web_categoria: x.cat, web_destacado: !!x.destacado, web_preparacion: x.prep ?? '' });
    expect(r.id, JSON.stringify(r)).toBeGreaterThan(0);
    ids.push(r.id);
  }
});

test.afterAll(async ({ request }) => {
  if (!ids.length) return;
  const s = await sesion(request);
  await s.enviar('items/eliminar', { ids, motivo: 'Limpieza de la prueba e2e de reservar' });
});

const deCat = (cat: string) => SERVICIOS.filter((x) => x.cat === cat).map((x) => x.nombre);
const otros = (cat: string) => SERVICIOS.filter((x) => x.cat !== cat).map((x) => x.nombre);

test('paso 1: pestañas por categoría y búsqueda en todo el catálogo', async ({ page }) => {
  await page.goto('/reservar');
  const pestanas = page.getByRole('tablist', { name: 'Categorías de servicios' });
  await expect(pestanas).toBeVisible({ timeout: 20_000 });
  const servicio = (n: string) => page.getByRole('radio', { name: new RegExp(n) });

  // «Más pedidos» va primero y abierta: solo el destacado
  await expect(pestanas.getByRole('tab').first()).toHaveText(/Más pedidos/);
  await expect(pestanas.getByRole('tab').first()).toHaveAttribute('aria-selected', 'true');
  await expect(servicio(SERVICIOS[0]!.nombre)).toBeVisible();
  await expect(servicio(SERVICIOS[1]!.nombre)).toHaveCount(0);

  // Al tocar una categoría solo aparecen sus servicios
  for (const cat of ['Sonografía E2E', 'Laboratorio E2E', 'Doppler E2E']) {
    // PestanasGoo ignora el toque mientras la píldora se mueve (kit): se vuelve a tocar hasta que quede elegida
    const tab = pestanas.getByRole('tab', { name: new RegExp(cat) });
    await expect(async () => {
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true', { timeout: 500 });
    }).toPass({ timeout: 10_000 });
    for (const n of deCat(cat)) await expect(servicio(n)).toBeVisible();
    for (const n of otros(cat)) await expect(servicio(n)).toHaveCount(0);
  }

  // Al buscar se busca en todo (sin pestañas), también por la preparación y sin tildes
  const buscar = page.getByRole('searchbox', { name: 'Buscar servicio' });
  await buscar.fill(sufijo);
  await expect(pestanas).toHaveCount(0);
  for (const x of SERVICIOS) await expect(servicio(x.nombre)).toBeVisible();
  await buscar.fill('ayuno ficticio');
  await expect(servicio(SERVICIOS[2]!.nombre)).toBeVisible();
  await expect(servicio(SERVICIOS[3]!.nombre)).toHaveCount(0);
  await buscar.fill(`sonografia pelvica ficticia ${sufijo}`);
  await expect(servicio(SERVICIOS[3]!.nombre)).toBeVisible();
  await buscar.fill(`no existe ${sufijo}`);
  await expect(page.getByText(/No hay servicios con/)).toBeVisible();

  // Al borrar la búsqueda vuelven las pestañas
  await buscar.fill('');
  await expect(pestanas).toBeVisible();
});

test('API: la configuración pública trae los servicios y el horario, sin datos de citas', async ({ request }) => {
  const r = await request.get('/api/publico/cita');
  expect(r.status()).toBe(200);
  const c = await r.json();
  const nombres = (c.servicios as { nombre: string }[]).map((x) => x.nombre);
  for (const x of SERVICIOS) expect(nombres).toContain(x.nombre);
  expect(Array.isArray(c.horario)).toBe(true);
  for (const h of c.horario as { dia: number; abre: string; cierra: string }[]) {
    expect(Object.keys(h).sort()).toEqual(['abre', 'cierra', 'dia']);
    expect(h.dia).toBeGreaterThanOrEqual(0);
    expect(h.dia).toBeLessThanOrEqual(6);
    expect(h.abre).toMatch(/^\d{2}:\d{2}$/);
    expect(h.cierra).toMatch(/^\d{2}:\d{2}$/);
  }
  expect(JSON.stringify(c)).not.toMatch(/paciente|cedula/i);
});
