/**
 * Flujo 53 · twm-docmed-emitir: las ventanas de Receta y de Certificado con el kit. Agregar, ordenar y quitar medicamentos,
 * marcar lo que falta, no perder lo escrito al cerrar ni al cambiar de tipo, y emitir. Datos FICTICIOS.
 */
import { expect, test, type Page } from '@playwright/test';
import { entrar, hoy, sesion } from './api';

const letras = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');
async function paciente(request: Parameters<typeof sesion>[0]) {
  const s = await sesion(request), apellido = `Ventana ${letras()}`;
  await s.enviar('pacientes', { nombre: 'Prueba', apellido, sexo: 'F', telefono: `809555${String(1000 + Math.floor(Math.random() * 8999))}` });
  return apellido;
}
const ventana = (page: Page) => page.getByRole('dialog');
const pregunta = (page: Page) => page.getByRole('alertdialog');

test('receta: agregar, ordenar y quitar medicamentos, marcar lo que falta y emitir', async ({ page, request }) => {
  const apellido = await paciente(request), v = ventana(page), q = pregunta(page);
  await entrar(page);
  await page.goto('/recetas');
  await page.getByRole('button', { name: /Nueva (receta|indicación)/ }).first().click();
  await v.getByRole('radio', { name: /Receta/ }).click();
  await v.getByPlaceholder(/Nombre, apellido o cédula/).pressSequentially(apellido, { delay: 20 });
  await v.getByRole('option', { name: new RegExp(apellido) }).click();
  // Cerrar pregunta aunque todavía no haya nada que emitir
  await v.getByLabel(/^Diagnóstico/).fill('Prueba ficticia');
  await v.getByRole('button', { name: 'Cancelar' }).click();
  await q.getByRole('button', { name: 'Seguir editando' }).click();
  for (const m of ['Ficticina 5 mg', 'Pruebol 10 mg']) {
    await v.getByRole('button', { name: 'Escribir a mano' }).click();
    await q.locator('input').fill(m);
    await q.getByRole('button', { name: 'Agregar' }).click();
    await expect(v.getByRole('listitem').filter({ hasText: m })).toBeVisible();
  }
  const meds = v.getByRole('region', { name: 'Medicamentos' }).getByRole('listitem');
  await meds.nth(1).getByRole('button', { name: /^Subir/ }).click();
  await expect(meds.first()).toContainText('Pruebol');
  await meds.nth(1).getByRole('button', { name: /^Quitar/ }).click();
  await expect(meds).toHaveCount(1);

  // Sin dosis no se emite: se marca y el foco va ahí
  await v.getByRole('button', { name: 'Emitir', exact: true }).click();
  await expect(meds.first().getByLabel(/^Dosis/)).toBeFocused();
  await expect(meds.first().getByLabel(/^Dosis/)).toHaveAttribute('aria-invalid', 'true');

  // Cerrar con lo escrito pregunta antes
  await v.getByRole('button', { name: 'Cancelar' }).click();
  await q.getByRole('button', { name: 'Seguir editando' }).click();
  await meds.first().getByLabel(/^Dosis/).fill('1 tableta');
  await meds.first().getByRole('button', { name: 'cada 8 horas' }).click();
  await meds.first().getByRole('button', { name: '7 días' }).click();
  await v.getByRole('button', { name: 'Emitir', exact: true }).click();
  await expect(q.getByText('Documento emitido')).toBeVisible({ timeout: 20_000 });
});

test('certificado: cambiar de tipo no borra lo escrito, los signos se revisan y se emite', async ({ page, request }) => {
  const apellido = await paciente(request), v = ventana(page), q = pregunta(page);
  await entrar(page);
  await page.goto('/certificados');
  await page.getByRole('button', { name: /Nuevo certificado/i }).first().click();
  const cuerpo = v.getByLabel('Cuerpo del certificado');
  await v.getByRole('radio', { name: 'Viaje' }).click();
  await v.getByRole('radio', { name: 'No apto' }).click();
  await expect(v.getByRole('radio', { name: 'No apto' })).toHaveAttribute('aria-checked', 'true');

  await expect(v.getByText(/Marcaste «No apto»/)).toBeVisible();

  await cuerpo.fill('Texto ficticio escrito a mano.');
  await v.getByRole('radio', { name: 'Escolar' }).click();
  await q.getByRole('button', { name: 'Dejar como está' }).click();
  await expect(cuerpo).toHaveValue('Texto ficticio escrito a mano.');
  await expect(v.getByText(/Marcaste «No apto»/)).toHaveCount(0);
  await expect(v.getByRole('radio', { name: 'Viaje' })).toHaveAttribute('aria-checked', 'true');
  await v.getByRole('radio', { name: 'Escolar' }).click();
  await q.getByRole('button', { name: 'Reemplazar' }).click();
  await expect(cuerpo).not.toHaveValue(/escrito a mano/);

  // Falta el paciente y un signo está fuera de rango
  const medico = v.getByRole('combobox', { name: /Médico emisor/ });
  if (!(await medico.inputValue())) {
    await medico.pressSequentially('Prueba', { delay: 20 });
    await v.getByRole('option').first().click();
  }
  await v.getByRole('switch', { name: 'Incluir los signos vitales en el PDF' }).or(v.getByRole('checkbox', { name: 'Incluir los signos vitales en el PDF' })).check({ force: true });
  await v.getByLabel(/TA sistólica/).fill('500');
  await v.getByRole('button', { name: 'Emitir certificado' }).click();
  await expect(v.getByText('Elige el paciente.')).toBeVisible();
  await expect(v.getByText('Debe estar entre 40 y 300.')).toBeVisible();
  // La ventana lleva el foco al primer dato que falta un instante después: si se escribe antes, lo escrito cae en otro campo
  const pac = v.getByRole('combobox', { name: /Paciente/ });
  await expect(pac).toBeFocused();
  await v.getByLabel(/TA sistólica/).fill('120');
  await pac.pressSequentially(apellido, { delay: 20 });
  await expect(pac).toHaveValue(apellido);
  await v.getByRole('option', { name: new RegExp(apellido) }).click();

  // Peso: al pasar de libras a kilos se convierte
  await v.getByRole('switch', { name: 'Incluir la antropometría en el PDF' }).or(v.getByRole('checkbox', { name: 'Incluir la antropometría en el PDF' })).check({ force: true });
  await v.getByLabel(/^Peso/).last().fill('154.3');
  await v.getByLabel(/^Talla/).fill('165');
  await v.getByRole('radio', { name: 'kg', exact: true }).click();
  await expect(v.getByLabel(/^Peso/).last()).toHaveValue('70.0');
  await expect(v.getByText(/IMC/).last()).toContainText('25.7');

  await v.getByRole('radio', { name: 'Otra' }).click();
  await v.getByLabel(/Días de vigencia/).fill('45');
  await expect(v.getByText(/\(45 días\)/)).toBeVisible();

  await v.getByRole('button', { name: 'Cancelar' }).click();
  await q.getByRole('button', { name: 'Seguir editando' }).click();
  await v.getByRole('button', { name: 'Emitir certificado' }).click();
  await expect(page).toHaveURL(/\/certificados\/\d+/, { timeout: 25_000 });
  await expect(page.getByText(apellido).first()).toBeVisible();
});

test('certificado laboral: las fechas y el diagnóstico del reposo pasan solos al texto', async ({ page, request }) => {
  const apellido = await paciente(request), v = ventana(page), q = pregunta(page);
  await entrar(page);
  await page.goto('/certificados');
  await page.getByRole('button', { name: /Nuevo certificado/i }).first().click();
  const cuerpo = v.getByLabel('Cuerpo del certificado');
  await v.getByRole('radio', { name: 'Laboral' }).click();
  await v.getByText(/incapacidad \/ reposo/).click();
  await expect(cuerpo).toHaveValue(/desde el día \[FECHA_INICIO\]/);
  await v.getByLabel('Diagnóstico', { exact: true }).pressSequentially('Lumbalgia ficticia', { delay: 10 });
  await v.getByLabel('Fecha de inicio').click();
  await page.getByRole('button', { name: 'Hoy', exact: true }).click();
  await v.getByLabel('Días de reposo').fill('1');
  const [a, m, d] = hoy().split('-'), dia = `${d}/${m}/${a}`;
  await expect(cuerpo).toHaveValue(new RegExp(`desde el día ${dia} hasta el día ${dia}, por diagnóstico de Lumbalgia ficticia\\.`));

  const medico = v.getByRole('combobox', { name: /Médico emisor/ });
  if (!(await medico.inputValue())) {
    await medico.pressSequentially('Prueba', { delay: 20 });
    await v.getByRole('option').first().click();
  }
  // Elegir al paciente no pregunta por reemplazar un texto que nadie escribió
  await v.getByRole('combobox', { name: /Paciente/ }).pressSequentially(apellido, { delay: 20 });
  await v.getByRole('option', { name: new RegExp(apellido) }).click();
  // Sus datos llegan un momento después y redibujan el cuerpo: si se corrige a la vez, el texto queda doble
  await expect(v.getByRole('combobox', { name: /Paciente/ })).toHaveValue(`Prueba ${apellido}`);
  await expect(cuerpo).toHaveValue(/Lumbalgia ficticia/);

  // Corregido a mano y distinto del campo: avisa antes de firmar
  await cuerpo.fill((await cuerpo.inputValue()).replace('Lumbalgia ficticia', 'Dolor'));
  await v.getByRole('button', { name: 'Emitir certificado' }).click();
  await expect(q.getByText(/El texto no dice «Lumbalgia ficticia»/)).toBeVisible();
  await q.getByRole('button', { name: 'Corregir' }).click();
  await v.getByRole('button', { name: 'Restaurar' }).click();
  await q.getByRole('button', { name: 'Reemplazar' }).click();
  await expect(cuerpo).toHaveValue(/Lumbalgia ficticia/);
  await v.getByRole('button', { name: 'Emitir certificado' }).click();
  await expect(page).toHaveURL(/\/certificados\/\d+/, { timeout: 25_000 });
});
