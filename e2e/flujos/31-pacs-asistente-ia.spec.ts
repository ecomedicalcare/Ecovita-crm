/**
 * ia-inf-2 · Panel del asistente: «Con hallazgo» muestra «Ver cambios» (lo quitado tachado, lo agregado subrayado) y
 * solo entra al informe con «Insertar», con la medida que falta como campo; «Revisar» trae una observación con su cambio
 * exacto y «Aplicar» la corrige en la hoja. El proveedor se simula (no hay claves en pruebas): las respuestas son
 * ficticias y pasan por camposDeIa como en la API. Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { camposDeIa } from '@ecovita/shared';
import { entrar, sesion } from './api';

const MED = 9001, PAC = 1;
const USO = { usadas: 1, limite: 20, restantes: 19, reinicio: '' };

test('ia-inf-2: Con hallazgo → Ver cambios → Insertar, y Revisar → Aplicar', async ({ page, request }) => {
  test.setTimeout(120_000);
  const s = await sesion(request);
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: PAC, modalidad: 'ECO', tipo_estudio: 'Ecografía de tiroides', medico_interpreta_id: MED });
  const pedidos: Record<string, unknown>[] = [];
  await page.route('**/api/pacs/ia_estado', (r) => r.fulfill({ json: { activa: true, configurada: true, proveedor: 'claude', modelo: 'claude-opus-5-5', ...USO, usadas: 0, restantes: 20 } }));
  await page.route('**/api/pacs/ia_sugerir', (r) => { pedidos.push(r.request().postDataJSON() as Record<string, unknown>); return r.fulfill({ json: { proveedor: 'claude', uso: USO, textos: {
    tecnica: '<p>Transductor lineal de alta frecuencia.</p>',
    hallazgos: camposDeIa('<p>Lóbulo izquierdo con nódulo sólido hipoecoico de 12 mm. Lóbulo derecho de [[medida: Lóbulo derecho | mm]].</p>', 'ia-hallazgos-'),
    conclusion: '<p>Nódulo tiroideo izquierdo TI-RADS 4.</p>', recomendaciones: '<p>Punción con aguja fina.</p>' } } }); });
  await page.route('**/api/pacs/ia_revisar', (r) => r.fulfill({ json: { proveedor: 'claude', uso: USO, observaciones: [
    { tipo: 'ortografia', seccion: 'tecnica', texto: 'Falta el acento en «linial».', buscar: 'lineal de alta', reemplazar: 'lineal de muy alta' },
    { tipo: 'seguimiento', seccion: 'recomendaciones', texto: 'Indica el control a 12 meses.', buscar: '', reemplazar: '' }] } }));

  await entrar(page);
  await page.goto(`/pacs/${e.id}/informe`);
  const panel = page.getByRole('region', { name: 'Asistente de IA' });
  await expect(panel).toContainText('20 de 20 consultas hoy');
  const hoja = page.locator('.hoja-informe .ProseMirror');

  // Con hallazgo: sin descripción avisa; con ella, «Ver cambios» antes de insertar
  await panel.getByRole('radio', { name: 'Con hallazgo' }).click();
  await panel.getByRole('button', { name: 'Redactar con el hallazgo' }).click();
  await expect(page.getByText('Describe el hallazgo: qué, dónde, medidas y lado.')).toBeVisible();
  await panel.getByRole('textbox').fill('Nódulo sólido hipoecoico de 12 mm en el lóbulo izquierdo');
  await panel.getByRole('button', { name: 'Redactar con el hallazgo' }).click();
  const ver = page.getByRole('dialog', { name: 'Ver cambios' });
  await expect(ver.locator('ins').first()).toContainText('Transductor lineal');
  await expect(ver).toContainText('1 campo por llenar');
  expect(pedidos[0]).toMatchObject({ modo: 'hallazgo', pedido: 'Nódulo sólido hipoecoico de 12 mm en el lóbulo izquierdo' });
  await expect(hoja).not.toContainText('Transductor lineal'); // nada entra solo
  await ver.getByRole('radio', { name: 'Propuesta' }).click();
  await expect(ver.locator('[data-campo]')).toHaveCount(1);
  await ver.getByRole('button', { name: 'Insertar en el informe' }).click();
  await expect(ver).toBeHidden();
  await expect(hoja).toContainText('Transductor lineal de alta frecuencia.');
  await expect(hoja).toContainText('nódulo sólido hipoecoico de 12 mm');
  await expect(hoja).toContainText(/Lóbulo derecho de ___ mm/);

  // Revisar: «Aplicar» corrige la hoja; la observación sin cambio exacto lleva a la sección
  await panel.getByRole('radio', { name: 'Revisar' }).click();
  await panel.getByRole('button', { name: 'Revisar el informe' }).click();
  const rev = page.getByRole('dialog', { name: 'Revisión de la IA' });
  await expect(rev).toContainText('2 observaciones sobre lo escrito');
  await expect(rev.locator('del')).toHaveText('lineal de alta');
  await rev.getByRole('button', { name: 'Aplicar' }).click();
  await expect(rev.getByRole('button', { name: 'Aplicado' })).toBeDisabled();
  await expect(hoja).toContainText('Transductor lineal de muy alta frecuencia.');
  await expect(rev.getByRole('button', { name: 'Ir a la sección' })).toBeVisible();
  await rev.getByRole('button', { name: 'Listo' }).click();
  await expect(rev).toBeHidden();
});
