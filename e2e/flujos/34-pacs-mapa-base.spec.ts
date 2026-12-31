/**
 * map-1 · Base del mapa vascular: el ítem «Mapeo vascular» en Ítems (no crea su propia cita), el mapa de un estudio sin
 * el servicio en la orden (queda pendiente de cobro, D3), los datos validados en la API, el congelado al firmar el
 * informe y la versión nueva con motivo (I4). Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';
import { asegurarItemMapeo } from './mapeo';

const MED = 9001, PAC = 1;

test('map-1: el ítem de mapeo se marca en Ítems y no crea su cita', async ({ page, request }) => {
  const s = await sesion(request), sufijo = String(Date.now()).slice(-6);
  const categoria = await s.enviar<{ id: number }>('items/guardar_categoria', { nombre: `Doppler ${sufijo}`, tipo_item: 'servicio' });
  const unidad = await s.enviar<{ id: number }>('items/guardar_unidad', { nombre: `Mapeo ${sufijo}`, abreviatura: 'map' });
  const item = await s.enviar<{ id: number }>('items/guardar', { nombre: `Mapeo vascular de miembros inferiores ${sufijo}`, tipo_item: 'servicio',
    categoria_id: categoria.id, unidad_id: unidad.id, precio: 2500, requiere_cita: true });
  await entrar(page);
  await page.goto(`/item/${item.id}/editar`);
  // map-6: «Estudio vascular» dice si es Doppler o mapeo, su región y su sistema (empieza en venoso)
  const sec = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Estudio vascular' }) });
  await sec.getByRole('combobox', { name: 'Es un estudio vascular' }).click();
  await page.getByRole('option', { name: 'Mapeo (va con su Doppler)' }).click();
  await expect(sec).toContainText('no crea su propia cita');
  await expect(page.getByRole('checkbox', { name: 'Crea su cita al facturarlo' })).toBeDisabled();
  await page.keyboard.press('Control+s');
  await expect.poll(async () => (await s.leer<{ mapeo_region: string | null; requiere_cita: boolean }>(`items/item?id=${item.id}`)))
    .toMatchObject({ mapeo_region: 'mi', vascular_sistema: 'venoso', requiere_cita: false });
});

test('map-1: mapa sin orden pendiente de cobro, validado, congelado al firmar y con versión nueva', async ({ request }) => {
  const s = await sesion(request);
  await asegurarItemMapeo(s); // map-2b: el mapeo agregado deja su orden «Por facturar» con este ítem
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: PAC, modalidad: 'ECO', tipo_estudio: 'Doppler venoso de miembros inferiores (prueba)' });
  expect((await s.leer<{ habilita: unknown; mapa: unknown }>(`pacs/mapa?id=${e.id}`))).toMatchObject({ habilita: null, mapa: null });

  // Sin el servicio en la orden pide confirmar; confirmado, queda pendiente de cobro
  await s.enviar('pacs/mapa_crear', { estudio_id: e.id, region: 'mi', sistemas: ['venoso'] }, 409);
  await s.enviar('pacs/mapa_crear', { estudio_id: e.id, region: 'mi', sistemas: ['venoso'], sin_orden: true });
  await s.enviar('pacs/mapa_crear', { estudio_id: e.id, region: 'mi', sistemas: ['venoso'], sin_orden: true }, 409);
  const m = await s.leer<{ mapa: { cobro: string; version: number; datos: { region: string } } }>(`pacs/mapa?id=${e.id}`);
  expect(m.mapa).toMatchObject({ cobro: 'pendiente', version: 1, datos: { region: 'mi' } });

  const datos = (h: object[]) => ({ region: 'mi', sistemas: ['venoso'], hallazgos: h, normales: ['mi-vsaa|D'], conclusion: { D: 'Insuficiencia safenofemoral derecha.' } });
  const ok = { id: 'h1', seg: 'mi-usf', lado: 'D', estado: 'reflujo', reflujo_s: 1.8, diametro_mm: 7.2 };
  await s.enviar('pacs/mapa_guardar', { estudio_id: e.id, datos: datos([ok]) });
  // Un vaso arterial en un estudio solo venoso, o un vaso de otra región, no se guarda
  await s.enviar('pacs/mapa_guardar', { estudio_id: e.id, datos: datos([{ ...ok, seg: 'mi-afc', estado: 'placa' }]) }, 400);
  await s.enviar('pacs/mapa_guardar', { estudio_id: e.id, datos: datos([{ ...ok, seg: 'cu-aci' }]) }, 400);
  expect((await s.leer<{ mapa: { datos: { hallazgos: unknown[] } } }>(`pacs/mapa?id=${e.id}`)).mapa.datos.hallazgos).toHaveLength(1);

  // Al firmar el informe el mapa se congela; corregirlo pide una versión nueva con motivo
  await s.enviar('pacs/guardar_informe', { estudio_id: e.id, medico_firmante_id: MED, finalizar: true,
    hallazgos: '<p>Reflujo safenofemoral derecho (prueba).</p>', conclusion: '<p>Insuficiencia venosa superficial derecha.</p>' });
  await s.enviar('pacs/mapa_guardar', { estudio_id: e.id, datos: datos([ok]) }, 409);
  await s.enviar('pacs/mapa_version', { estudio_id: e.id, motivo: 'x' }, 400);
  // Con el informe todavía firmado no se abre otra versión: primero se re-edita el informe (map-5, auditor de contratos)
  await s.enviar('pacs/mapa_version', { estudio_id: e.id, motivo: 'Corrige el diámetro (prueba)' }, 409);
  await s.enviar('pacs/reabrir_informe', { estudio_id: e.id });
  await s.enviar('pacs/mapa_version', { estudio_id: e.id, motivo: 'Corrige el diámetro (prueba)' });
  await s.enviar('pacs/mapa_guardar', { estudio_id: e.id, datos: datos([{ ...ok, diametro_mm: 6.8 }]) });
  const v2 = await s.leer<{ mapa: { version: number; congelado: boolean }; versiones: number; informeFirmado: boolean }>(`pacs/mapa?id=${e.id}`);
  expect(v2).toMatchObject({ mapa: { version: 2, congelado: false }, versiones: 2, informeFirmado: false });
});
