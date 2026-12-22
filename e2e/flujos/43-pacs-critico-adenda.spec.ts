/**
 * pacs-m2 · Hallazgo crítico con acuse (F1) y adenda firmada aparte (F5). Se firma un informe marcado como crítico desde
 * la pantalla; al volver al estudio se abre «Avisar hallazgo crítico», se elige el médico del directorio y se registra
 * el aviso (queda en verde y sale de la campana y del filtro). Luego se agrega una adenda: sale en la ficha, en el PDF y
 * en la verificación del QR (sin su texto). Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

const MED = 9001, PAC = 1;

test('pacs-m2: crítico → avisar → registrar; adenda firmada debajo del informe', async ({ page, request }) => {
  test.setTimeout(150_000);
  const s = await sesion(request);
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: PAC, modalidad: 'RX', tipo_estudio: 'Radiografía de tórax', medico_interpreta_id: MED });
  await s.enviar('pacs/guardar_informe', { estudio_id: e.id, medico_firmante_id: MED, finalizar: false,
    hallazgos: '<p>Ausencia de trama pulmonar en el hemitórax derecho (prueba).</p>', conclusion: '<p>Neumotórax derecho (prueba).</p>' });

  // Informe: marcar el hallazgo crítico y firmar
  await entrar(page);
  await page.goto(`/pacs/${e.id}/informe`);
  const seccion = page.getByRole('region', { name: 'Hallazgo crítico' });
  await seccion.getByText(/tiene un hallazgo crítico/).click();
  await seccion.getByLabel(/Hallazgo crítico, en una línea/).fill('Neumotórax derecho (prueba)');
  await page.getByRole('button', { name: 'Firmar y finalizar' }).first().click();
  const conf = page.getByRole('alertdialog').or(page.getByRole('dialog', { name: /Firmar y finalizar/ }));
  await expect(conf).toContainText('Hallazgo crítico: Neumotórax derecho (prueba)');
  await conf.getByRole('button', { name: 'Firmar y finalizar' }).click();

  // De vuelta en el estudio con «Avisar» abierto; la campana lo cuenta
  await expect(page).toHaveURL(new RegExp(`/pacs/${e.id}\\?avisar=1`));
  const modal = page.getByRole('dialog', { name: 'Avisar hallazgo crítico' });
  await expect(modal).toContainText('Neumotórax derecho (prueba)');
  expect((await s.leer<{ contadores: Record<string, number> }>('marco')).contadores.pacs_criticos).toBeGreaterThan(0);
  expect((await s.leer<{ items: { id: number }[] }>('pacs/lista?critico=1&vista=estudio')).items.some((x) => x.id === e.id)).toBe(true);
  await modal.getByRole('combobox', { name: 'Médico del directorio' }).click();
  await page.getByRole('option', { name: /Marta Prueba Ficticia/ }).click();
  await expect(modal.getByLabel('¿A quién se avisó?')).toHaveValue(/Marta Prueba Ficticia/);
  await modal.getByLabel('Nota (opcional)').fill('Confirmó por teléfono (prueba)');
  await modal.getByRole('button', { name: 'Registrar aviso' }).click();
  await expect(modal).toBeHidden();
  await expect(page.getByText('Hallazgo crítico avisado')).toBeVisible();
  const est = await s.leer<{ critico: { avisado: { medio: string; a: string } | null } }>(`pacs/estudio?id=${e.id}`);
  expect(est.critico?.avisado?.medio).toBe('telefono');
  expect((await s.leer<{ items: { id: number }[] }>('pacs/lista?critico=1&vista=estudio')).items.some((x) => x.id === e.id)).toBe(false);
  await s.enviar('pacs/critico_avisar', { estudio_id: e.id, avisado_a: 'Otra vez', medio: 'correo' }, 409); // no se registra dos veces

  // Adenda: se firma aparte y sale en la ficha, en el PDF y en la verificación (sin texto)
  await page.getByRole('button', { name: 'Agregar adenda' }).click();
  const ad = page.getByRole('dialog', { name: 'Agregar adenda' });
  await ad.getByLabel('Texto de la adenda').fill('Comparado con el estudio previo: sin cambios (prueba).');
  await ad.getByRole('button', { name: 'Firmar adenda' }).click();
  await expect(ad).toBeHidden();
  await page.getByRole('button', { name: 'Ahora no' }).click();
  await expect(page.getByText('Comparado con el estudio previo: sin cambios (prueba).')).toBeVisible();
  const ctx = await s.leer<{ adendas: { texto: string }[]; informe: { version: number }; qr: string | null }>(`pacs/pdf_ctx?id=${e.id}`);
  expect(ctx.adendas.map((a) => a.texto)).toEqual(['Comparado con el estudio previo: sin cambios (prueba).']);
  expect(ctx.informe.version).toBe(1); // el informe no cambió de versión
  if (ctx.qr) {
    const v = await (await request.get(`/api/publico/pacs?token=${ctx.qr}`)).json();
    expect(v.adendas?.length).toBe(1);
    expect(JSON.stringify(v)).not.toContain('sin cambios (prueba)');
  }
});
