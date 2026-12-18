/**
 * doc-5c · Plantillas › Correos, secciones PACS y Evaluaciones (docs/propuesta-doc5.md, C1–C6): PACS tiene el correo
 * de un informe y el de varios, con los enlaces de verificación fijos debajo del mensaje; la evaluación trae el botón
 * apagado. Configuración › PACS enlaza aquí. Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

test('Correos de PACS y Evaluaciones', async ({ page, request }) => {
  const s = await sesion(request);
  const claves = (await s.leer('correos/listar')).correos.map((c: { clave: string }) => c.clave);
  for (const c of ['pacs_informe', 'pacs_informes', 'evaluacion']) expect(claves).toContain(c);

  await entrar(page);
  await page.goto('/plantillas?pestana=correos&correo=pacs_informe');
  await expect(page.getByRole('heading', { name: 'Informe listo' })).toBeVisible();
  const vista = page.frameLocator('iframe[title="Vista previa del correo"]');
  await expect(vista.getByText('Verifique su informe y descargue sus imágenes aquí:')).toBeVisible();
  await page.getByRole('radio', { name: 'Varios informes' }).click();
  await expect(page.getByRole('heading', { name: 'Varios informes' })).toBeVisible();
  await expect(vista.getByText('PACS-2026-000125 · Radiografía de tórax')).toBeVisible();

  await page.goto('/plantillas?pestana=correos&correo=evaluacion');
  await expect(page.getByRole('heading', { name: 'Evaluación médica' })).toBeVisible();
  const boton = page.getByLabel(/Verificar mi evaluación/);
  await expect(boton).not.toBeChecked();

  await page.goto('/configuracion/servicios?s=pacs');
  await page.getByRole('link', { name: 'Editar en Plantillas › Correos' }).click();
  await expect(page.getByRole('heading', { name: 'Informe listo' })).toBeVisible();
});
