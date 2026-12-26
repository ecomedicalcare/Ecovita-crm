/**
 * map-2b · el mapeo agregado sin estar en la orden queda «Por facturar» en Caja (D3 y la decisión de Carlos del
 * 22-dic-2026), «Facturar el mapeo» abre la factura con el paciente y su ítem, y el mapa sale en la hoja impresa del
 * informe (dibujo, tabla y leyenda). La retención de la entrega con fin-13 encendido la cubre la prueba de la API
 * (apps/api/test/map-2b-cobro.test.ts). Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';
import { asegurarItemMapeo } from './mapeo';

const PAC = 1;

test('map-2b: el mapeo agregado queda por facturar y el mapa sale en la hoja impresa', async ({ page, request }) => {
  const s = await sesion(request);
  await asegurarItemMapeo(s);
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: PAC, modalidad: 'ECO', tipo_estudio: 'Doppler venoso de miembros inferiores (prueba de cobro)' });
  await s.enviar('pacs/mapa_crear', { estudio_id: e.id, region: 'mi', sistemas: ['venoso'], sin_orden: true });
  const m = await s.leer<{ mapa: { datos: Record<string, unknown> & { hallazgos: unknown[] } }; base?: string }>(`pacs/mapa?id=${e.id}`);
  await s.enviar('pacs/mapa_guardar', { estudio_id: e.id, datos: { ...m.mapa.datos, hallazgos: [{ id: 'h1', seg: 'mi-usf', lado: 'D', estado: 'reflujo', reflujo_s: 1.8, diametro_mm: 7.2 }] } });
  await s.enviar('pacs/guardar_informe', { estudio_id: e.id, finalizar: false, hallazgos: '<p>Hallazgos de prueba.</p>', conclusion: '<p>Conclusión de prueba.</p>' });

  // Caja › Por facturar: la fila del mapeo, con el número del estudio y su ítem
  const pf = await s.leer<{ items: { id: number; registro: string | null; mapeo: { item_id: number } | null; estudio: string; servicio: string }[] }>('ventas/por_facturar?vista=pendientes');
  const { numero } = await s.leer<{ numero: string }>(`pacs/estudio?id=${e.id}`);
  const fila = pf.items.find((x) => x.registro === numero);
  expect(fila?.mapeo?.item_id).toBeGreaterThan(0);
  expect(fila?.servicio).toBe('Imagen');

  await entrar(page);
  await page.goto('/ventas/caja');
  const sec = page.getByRole('region', { name: 'Por facturar' });
  await sec.getByRole('row').filter({ hasText: numero }).getByRole('link', { name: 'Facturar el mapeo' }).click();
  await expect(page).toHaveURL(new RegExp(`/ventas/nueva\\?paciente=${PAC}&item=${fila!.mapeo!.item_id}`));
  await expect.poll(() => page.evaluate((n) => [...document.querySelectorAll('input')].some((i) => i.value === n), fila!.estudio), { timeout: 10000 }).toBe(true);

  // La ficha del estudio dice que el mapeo falta cobrar, y el PDF lleva la pieza «Mapa vascular»
  await page.goto(`/pacs/${e.id}`);
  await expect(page.getByText(/Pendiente de cobro|Mapeo por facturar/).first()).toBeVisible();
  const [w] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'Ver PDF', exact: true }).first().click()]);
  await expect(w.getByText('MAPA VASCULAR')).toBeVisible({ timeout: 20000 });
  const pieza = w.locator('table.px-mapa');
  await expect(pieza.locator('svg[role="img"]')).toHaveCount(1);
  await expect(pieza).toContainText('Unión safenofemoral');
  await expect(pieza).toContainText('Reflujo 1.8 s · Ø 7.2 mm');
  await expect(pieza).toContainText('Reflujo');
});
