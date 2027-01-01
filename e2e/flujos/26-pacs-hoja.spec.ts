/**
 * inf-2 · La hoja única del informe: abre un borrador guardado con el editor anterior (listas de Quill) sin perder
 * nada, los 4 títulos no se pueden borrar, los campos se llenan con Tab y Enter (mm ↔ cm) y al guardar vuelven las 4
 * secciones con el campo y su valor. Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

const PAC = 1;
const CAMPO = (id: string) => `<span data-campo='${JSON.stringify({ id, t: 'numero', u: ['mm', 'cm'], un: 'mm', v: null })}'>___ mm</span>`;

// Pantalla baja a propósito: el campo que se llena queda cerca del borde y su ventanita tiene que seguir a la vista
// (en el CI fallaba a veces porque el campo quedaba al borde y la ventanita fuera; 30-dic-2026)
test.use({ viewport: { width: 1280, height: 400 } });

test('inf-2: hoja única, informe anterior, títulos fijos y campos con Tab', async ({ page, request }) => {
  test.setTimeout(90_000);
  const s = await sesion(request);
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: PAC, modalidad: 'ECO', tipo_estudio: 'Ecografía tiroidea (prueba hoja)' });
  await s.enviar('pacs/guardar_informe', { estudio_id: e.id, finalizar: false,
    hallazgos: `<ol><li data-list="bullet">Lóbulo derecho mide ${CAMPO('ld')}</li><li data-list="bullet">Istmo mide ${CAMPO('is')}</li></ol>`,
    conclusion: '<p class="ql-align-center">Tiroides normal (prueba).</p>' });

  // Sin desplazamiento suave: con el equipo cargado, el de un clic seguía corriendo al abrirse la ventanita siguiente y la dejaba bajo el borde
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await entrar(page);
  // La ventanita del campo que está abierta (la anterior puede seguir saliendo con su animación)
  const abierta = page.locator('[data-slot="popover-content"][data-state="open"]');
  await page.goto(`/pacs/${e.id}/informe`);
  const hoja = page.locator('.hoja-informe .ProseMirror');
  await expect(hoja.locator('h2')).toHaveCount(4);
  await expect(hoja.locator('h2').first()).toContainText('Técnica empleada');
  // La lista de Quill llega como viñetas reales y la alineación se conserva
  await expect(hoja.locator('ul > li')).toHaveCount(2);
  await expect(hoja.locator('p[style*="text-align: center"]')).toHaveText('Tiroides normal (prueba).');
  await expect(page.getByRole('navigation', { name: 'Secciones del informe' }).getByLabel('faltan 2')).toBeVisible();

  // Tab elige el primer campo pendiente; Enter guarda y pasa al siguiente
  await hoja.locator('p').first().click();
  await page.keyboard.press('Tab');
  await abierta.getByRole('textbox').fill('18');
  await page.keyboard.press('Enter');
  await abierta.getByRole('radio', { name: 'cm' }).click();
  await abierta.getByRole('textbox').fill('0,4');
  await page.keyboard.press('Enter');
  await expect(hoja).toContainText('18 mm');
  await expect(hoja).toContainText('0.4 cm');

  // Seleccionar todo y borrar vacía el texto pero deja los 4 títulos; Ctrl+Z lo devuelve
  await hoja.locator('p').first().click();
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Delete');
  await expect(hoja.locator('h2')).toHaveCount(4);
  await expect(hoja).not.toContainText('Lóbulo derecho');
  await page.keyboard.press('Control+Z');
  await expect(hoja).toContainText('Lóbulo derecho');

  await page.keyboard.press('Control+S');
  await expect(page.getByText('Cambios sin guardar')).toBeHidden({ timeout: 10_000 });
  // El aviso puede no haber salido aún tras Ctrl+Z: se espera a que la API tenga lo escrito (CI, 22-dic-2026)
  const leerInf = async () =>
    (await s.leer<{ informe: { hallazgos: string; conclusion: string } }>(`pacs/informe?id=${e.id}`)).informe;
  await expect.poll(async () => (await leerInf()).hallazgos, { timeout: 15_000 }).toContain('&quot;v&quot;:18');
  const inf = await leerInf();
  expect(inf.hallazgos).toContain('<ul>');
  expect(inf.hallazgos).toContain('&quot;v&quot;:18');
  expect(inf.hallazgos).toContain('&quot;un&quot;:&quot;cm&quot;');
  expect(inf.conclusion).toMatch(/text-align: ?center/);
});
