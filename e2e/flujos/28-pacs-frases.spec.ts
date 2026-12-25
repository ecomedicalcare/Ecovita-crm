/**
 * inf-4 · Frases rápidas «/» y aviso antes de firmar: se crea una frase con un campo en Plantillas › Frases, en el
 * informe se escribe «/atajo», se inserta con Enter y el cursor queda en su campo; al firmar con un campo vacío sale el
 * aviso y «Ir al campo» vuelve a la hoja. Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

const MED = 9001, PAC = 1;

test('inf-4: frase «/» con su campo y aviso de campos vacíos antes de firmar', async ({ page, request }) => {
  test.setTimeout(120_000);
  const s = await sesion(request);
  const atajo = `quiste${Date.now() % 100000}`;
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: PAC, modalidad: 'ECO', tipo_estudio: 'Ecografía Abdominal', medico_interpreta_id: MED });
  const abierta = page.locator('[data-slot="popover-content"][data-state="open"]');

  // Plantillas › Frases: nueva frase con un campo número
  await entrar(page);
  await page.goto('/pacs/plantillas');
  await page.getByRole('link', { name: 'Frases rápidas' }).click();
  await expect(page.getByRole('heading', { name: 'Frases rápidas' })).toBeVisible();
  await page.getByRole('button', { name: /Nueva frase|Crear la primera/ }).first().click();
  const modal = page.getByRole('dialog', { name: /Nueva frase rápida/ });
  await modal.getByLabel('Atajo').fill(atajo);
  await modal.getByLabel('Título').fill('Quiste simple');
  await modal.getByRole('combobox', { name: 'Sección' }).click();
  await page.getByRole('option', { name: 'Hallazgos' }).click();
  const texto = modal.locator('.hoja-informe .ProseMirror');
  await texto.click();
  await page.keyboard.type('Quiste simple de ');
  await modal.getByRole('button', { name: 'Insertar campo para llenar' }).click();
  await page.getByText('Número con unidad').click();
  await abierta.getByLabel('Nombre del campo').fill('Diámetro del quiste');
  await abierta.getByRole('button', { name: 'Listo' }).click();
  await expect(abierta).toBeHidden();
  await expect(texto).toBeFocused();
  await page.keyboard.type(' de diámetro.');
  await expect(texto).toContainText(/___ cm ▾? de diámetro\./);
  await modal.getByRole('button', { name: 'Guardar frase' }).click();
  await expect(modal).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: `/${atajo}` })).toContainText('Hallazgos');
  const fr = (await s.leer<{ atajo: string; html: string }[]>('pacs/frases')).find((f) => f.atajo === atajo);
  expect(fr?.html).toContain('data-campo');

  // En el informe: «/atajo» + Enter inserta la frase y deja el cursor en su campo
  await page.goto(`/pacs/${e.id}/informe`);
  const hoja = page.locator('.hoja-informe .ProseMirror');
  await page.getByRole('navigation', { name: 'Secciones del informe' }).getByRole('button', { name: /Hallazgos/ }).click();
  await expect(hoja).toBeFocused();
  await page.keyboard.type(`/${atajo.slice(0, 7)}`);
  const menu = page.getByRole('listbox', { name: 'Frases rápidas' });
  await expect(menu.getByRole('option').first()).toContainText('Quiste simple');
  await page.keyboard.press('Enter');
  await expect(menu).toBeHidden();
  await expect(hoja).toContainText(/Quiste simple de ___ cm ▾? de diámetro\./);
  await expect(hoja).not.toContainText(`/${atajo.slice(0, 7)}`);
  await expect(abierta.getByRole('textbox')).toBeVisible();
  await page.keyboard.press('Escape');

  // Impresión y firmar: el campo vacío se avisa; «Ir al campo» no firma
  await page.getByRole('navigation', { name: 'Secciones del informe' }).getByRole('button', { name: /Impresión/ }).click();
  await expect(hoja).toBeFocused(); // el editor toma el foco un cuadro después: sin esperar, en un equipo lento el texto se pierde
  await page.keyboard.type('Quiste hepático simple.');
  await page.getByRole('button', { name: 'Firmar y finalizar' }).first().click();
  const aviso = page.getByRole('alertdialog').or(page.getByRole('dialog', { name: /campos por revisar/ }));
  await expect(aviso).toContainText('Diámetro del quiste');
  await aviso.getByRole('button', { name: 'Ir al campo' }).click();
  await expect(page).toHaveURL(new RegExp(`/pacs/${e.id}/informe`));
  const inf = await s.leer<{ informe: { estado: string } | null }>(`pacs/informe?id=${e.id}`);
  expect(inf.informe?.estado).not.toBe('final');
});
