/**
 * Evaluación médica, el formulario (25-dic-2026, BTN-001 a BTN-008 y SIS-3 a SIS-5): lo que se ve al llenar y al firmar.
 * La autorización sigue a la empresa, lo imposible se dice y bloquea la firma, y nada se borra sin preguntar. Datos ficticios.
 */
import { expect, test, type Page } from '@playwright/test';
import { extraVacio } from '@ecovita/shared';
import { entrar, sesion } from './api';

const base = { paciente_id: 1, medico_firma_id: 9001, vigencia_dias: 90, valores: { impresion_clinica: 'Formulario (prueba).' }, extra: {},
  motivo: { cat: [], op: [], txt: {} }, peso_unidad: 'kg', empresa_id: null, actividad_fisica: '', aptitud: '' };
const elegirEmpresa = async (p: Page, nombre: string) => {
  await p.getByRole('combobox', { name: 'Empresa registrada' }).click();
  await p.getByRole('option', { name: nombre, exact: true }).click();
};

test.beforeEach(async ({ page }) => {
  // Base recién creada: la aceptación de los términos puede aparecer encima en cualquier momento
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
});

test('evaluación, formulario: la autorización sigue a la empresa elegida', async ({ page, request }) => {
  // Las empresas se crean aquí: la base de prueba no trae ninguna
  const s = await sesion(request), con = `Con Correo Ficticia ${Date.now()}`, sin = `Sin Correo Ficticia ${Date.now()}`;
  await s.enviar('empresas', { nombre: con, contacto_nombre: 'Rosa Prueba', contacto_email: 'rrhh@ficticia.test' });
  await s.enviar('empresas', { nombre: sin });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await entrar(page);
  await page.goto('/evaluacion_medica/nueva?paciente_id=1');
  await page.locator('#sec-motivo').getByRole('checkbox', { name: /^Laboral/ }).click();
  await elegirEmpresa(page, con);
  await expect(page.locator('#ev_aut_destinatario')).toHaveValue(new RegExp(`^${con}`));
  await expect(page.locator('#ev_aut_correo')).toHaveValue('rrhh@ficticia.test');
  await elegirEmpresa(page, sin);
  await expect(page.locator('#ev_aut_destinatario')).toHaveValue(new RegExp(`^${sin}`));
  await expect(page.locator('#ev_aut_correo')).not.toHaveValue(/rrhh@ficticia/);
  // Lo escrito a mano no se toca al volver a cambiar
  await page.locator('#ev_aut_correo').fill('otro@ficticia.test');
  await elegirEmpresa(page, con);
  await expect(page.locator('#ev_aut_correo')).toHaveValue('otro@ficticia.test');
});

test('evaluación, formulario: cifras, unidades y «Ninguno» no cambian lo escrito', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await entrar(page);
  await page.goto('/evaluacion_medica/nueva?paciente_id=1');
  const antropo = page.locator('#sec-antropo');
  await page.locator('#ev_peso').fill('70.25');
  await antropo.getByRole('radio', { name: 'lbs' }).click();
  await expect(page.locator('#ev_peso')).toHaveValue('154.9');
  await antropo.getByRole('radio', { name: 'kg' }).click();
  await expect(page.locator('#ev_peso')).toHaveValue('70.25');
  await page.locator('#ev_talla').fill('182.8');
  await antropo.getByRole('radio', { name: 'ft·in' }).click();
  await expect(antropo.getByLabel('Pies')).toHaveValue('6');
  await antropo.getByLabel('Pies').fill('');
  await expect(antropo.getByLabel('Pies')).toHaveValue('');
  await antropo.getByLabel('Pies').fill('5');
  await expect(antropo.getByLabel('Pulgadas')).toHaveValue('0');

  await page.locator('#ev_medicamentos_actuales').fill('Metformina 500');
  await page.locator('#sec-medicamentos').getByRole('button', { name: 'Ninguno' }).click();
  await page.getByRole('button', { name: 'Cancelar' }).last().click();
  await expect(page.locator('#ev_medicamentos_actuales')).toHaveValue('Metformina 500');
});

test('evaluación, formulario: lo imposible no se interpreta, bloquea la firma y lleva a su campo', async ({ page, request }) => {
  const s = await sesion(request);
  const { id } = await s.enviar<{ id: number }>('evaluaciones/guardar', { ...base, estado: 'borrador', extra: extraVacio(), valores: { ...base.valores, sv_presion_sistolica: 195, sv_presion_diastolica: 125 } });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await entrar(page);
  await page.goto(`/evaluacion_medica/${id}/editar`);
  const signos = page.locator('#sec-signos');
  await expect(signos.getByText('Crisis hipertensiva', { exact: true })).toBeVisible();
  await signos.getByRole('spinbutton', { name: 'Saturación O₂' }).fill('980');
  await expect(signos.getByText('Revisar', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Completar y firmar' }).click();
  const modal = page.getByRole('dialog');
  await expect(modal.getByText(/Crisis hipertensiva \(195\/125/)).toBeVisible(); // lo grave se lee antes de firmar
  await expect(modal.getByText('Falta la firma del paciente.')).toBeVisible();
  await modal.getByRole('checkbox').click();
  await expect(modal.getByRole('button', { name: 'Completar y firmar' })).toBeDisabled();
  await modal.getByRole('button', { name: 'Ir al campo' }).first().click();
  await expect(signos).toBeInViewport();
  await signos.getByRole('spinbutton', { name: 'Saturación O₂' }).fill('98');
  await expect(signos.getByText('Revisar', { exact: true })).toHaveCount(0);
});

test('evaluación, umbrales: uno imposible o vacío no se guarda', async ({ page, request }) => {
  const s = await sesion(request);
  const f = await s.leer<{ cfg: { umbrales: Record<string, unknown> } }>('evaluaciones/form?paciente_id=1');
  expect(JSON.stringify(await s.enviar('evaluaciones/umbrales', { umbrales: { ...f.cfg.umbrales, fc_alta: 999 } }, 400))).toContain('Taquicardia');
  await entrar(page);
  await page.goto('/evaluacion_medica/nueva?paciente_id=1');
  await page.getByRole('button', { name: 'Umbrales' }).click();
  const m = page.getByRole('dialog');
  await m.getByLabel('Taquicardia: FC mayor de').fill('');
  await m.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(m.getByText(/Debe estar entre 80 y 160/)).toBeVisible();
});
