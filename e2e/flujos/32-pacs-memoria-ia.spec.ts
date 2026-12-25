/**
 * ia-inf-3 · «Lo que sabe la IA»: se agrega una preferencia propia y otra de la clínica, «Aprender de este informe» propone
 * (proveedor simulado) y solo se guarda la que el médico confirma; se edita y se olvida; la biblioteca encuentra la guía
 * carotídea. Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import type { ListaMemoriaIa } from '@ecovita/shared';
import { entrar, sesion } from './api';

const MED = 9001, PAC = 1;
const USO = { usadas: 1, limite: 20, restantes: 19, reinicio: '' };

test('ia-inf-3: Lo que recuerdo (agregar, aprender con confirmación, editar, olvidar) y biblioteca', async ({ page, request }) => {
  test.setTimeout(120_000);
  const s = await sesion(request);
  const marca = `e2e-${Date.now() % 100000}`;
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: PAC, modalidad: 'ECO', tipo_estudio: 'Ecografía de tiroides', medico_interpreta_id: MED });
  await page.route('**/api/pacs/ia_estado', (r) => r.fulfill({ json: { activa: true, configurada: true, proveedor: 'claude', modelo: 'claude-opus-5-5', ...USO } }));
  await page.route('**/api/pacs/ia_aprender', (r) => r.fulfill({ json: { uso: USO, candidatos: [
    { tipo: 'unidades', texto: `Usa mm para los nódulos ${marca}` }, { tipo: 'estilo', texto: `Hallazgos breves ${marca}` }] } }));

  await entrar(page);
  await page.goto(`/pacs/${e.id}/informe`);
  await page.getByRole('region', { name: 'Asistente de IA' }).getByRole('button', { name: 'Lo que recuerdo' }).click();
  const modal = page.getByRole('dialog', { name: 'Lo que sabe la IA' });
  const form = modal.getByRole('region', { name: 'Agregar recuerdo' });

  // Agregar una propia y una de la clínica
  await form.getByLabel('Qué debe recordar').fill(`Usa cm para los órganos ${marca}`);
  await form.getByRole('button', { name: 'Agregar' }).click();
  await expect(modal.getByText(`Usa cm para los órganos ${marca}`)).toBeVisible();
  await form.getByLabel('Qué debe recordar').fill(`Informe en español dominicano ${marca}`);
  await form.getByRole('radio', { name: 'De la clínica' }).click();
  await form.getByRole('button', { name: 'Agregar' }).click();
  await expect(modal.getByText(`Informe en español dominicano ${marca}`)).toBeVisible();

  // Aprender: solo se guarda la que se confirma
  await modal.getByRole('button', { name: 'Aprender de este informe' }).click();
  const prop = modal.getByRole('region', { name: 'Propuestas para recordar' });
  await prop.getByText(`Usa mm para los nódulos ${marca}`).locator('..').getByRole('button', { name: 'Recordar' }).click();
  await expect(prop.getByRole('button', { name: 'Descartar' })).toHaveCount(1);
  await prop.getByRole('button', { name: 'Descartar' }).click();
  await expect(prop).toContainText('no encontró preferencias nuevas');
  let m = await s.leer<ListaMemoriaIa>('pacs/ia_memoria');
  expect(m.mias.filter((x) => x.texto.includes(marca)).map((x) => [x.texto.replace(` ${marca}`, ''), x.origen])).toEqual([['Usa cm para los órganos', 'manual'], ['Usa mm para los nódulos', 'aprendido']]);
  expect(m.clinica.some((x) => x.texto === `Informe en español dominicano ${marca}`)).toBe(true);

  // Editar y olvidar
  const fila = modal.getByRole('listitem').filter({ hasText: `Usa cm para los órganos ${marca}` });
  await fila.getByRole('button', { name: 'Editar' }).click();
  await modal.getByRole('region', { name: 'Editar recuerdo' }).getByLabel('Qué debe recordar').fill(`Usa cm para riñones e hígado ${marca}`);
  await modal.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(modal.getByText(`Usa cm para riñones e hígado ${marca}`)).toBeVisible();
  for (const t of [`Usa cm para riñones e hígado ${marca}`, `Usa mm para los nódulos ${marca}`, `Informe en español dominicano ${marca}`]) {
    await modal.getByRole('listitem').filter({ hasText: t }).getByRole('button', { name: 'Olvidar' }).click();
    await page.getByRole('button', { name: 'Olvidar', exact: true }).last().click();
    await expect(modal.getByText(t)).toBeHidden();
  }
  // La lista se vacía antes de que la API confirme el último «Olvidar»: se espera a la API.
  await expect.poll(async () => {
    const x = await s.leer<ListaMemoriaIa>('pacs/ia_memoria');
    return [...x.mias, ...x.clinica].some((r) => r.texto.includes(marca));
  }, { timeout: 15_000 }).toBe(false);

  // Biblioteca
  await modal.getByRole('radio', { name: 'Biblioteca' }).click();
  await modal.getByLabel('Buscar en la biblioteca').fill('carótida');
  await expect(modal.getByRole('heading', { name: 'Estenosis carotídea (Doppler)' })).toBeVisible();
  await expect(modal.getByRole('heading', { name: /TI-RADS/ })).toBeHidden();
  await expect(modal).toContainText('Consenso SRU 2003');
});
