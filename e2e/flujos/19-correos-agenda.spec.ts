/**
 * doc-5b · Plantillas › Correos, secciones Agenda y Médico-legales (docs/propuesta-doc5.md): los correos de la cita se
 * eligen con chips; Cambio de cita lleva WhatsApp y SMS, No asistió no lleva ninguno; el correo médico-legal no tiene
 * WhatsApp y siempre lleva el PDF. La API los lista con sus secciones. Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

test('Correos de la Agenda y Médico-legales', async ({ page, request }) => {
  const s = await sesion(request);
  const lista = await s.leer('correos/listar');
  const claves = lista.correos.map((c: { clave: string }) => c.clave);
  for (const c of ['confirmacion', 'recordatorio', 'cambio_cita', 'cancelacion', 'agradecimiento', 'no_show', 'medicolegal'])
    expect(claves).toContain(c);

  await entrar(page);
  await page.goto('/plantillas?pestana=correos&correo=cambio_cita');
  await expect(page.getByRole('heading', { name: 'Cambio de cita' })).toBeVisible();
  const chips = page.getByRole('group', { name: 'Correo' });
  await expect(chips.getByRole('button')).toHaveCount(6);
  await expect(page.getByText(/WhatsApp/).first()).toBeVisible();
  await expect(page.getByText(/SMS/).first()).toBeVisible();

  await chips.getByRole('button', { name: 'No asistió' }).click();
  await expect(page.getByRole('heading', { name: 'No asistió' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: /WhatsApp/ })).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: /SMS/ })).toHaveCount(0);

  await page.goto('/plantillas?pestana=correos&correo=medicolegal');
  await expect(page.getByText('Lleva el PDF adjunto siempre.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: /WhatsApp/ })).toHaveCount(0);
});
