/**
 * Notas de evolución (25-dic-2026): lo escrito no se pierde ni se pisa, lo imposible se rechaza con su campo y una nota
 * firmada no cambia. Datos ficticios.
 */
import { expect, test, type Page } from '@playwright/test';
import { extraVacio } from '@ecovita/shared';
import { FIRMA_PACIENTE, entrar, hoy, sesion, type Sesion } from './api';

const evaluacion = { paciente_id: 1, medico_firma_id: 9001, vigencia_dias: 90, estado: 'finalizado', valores: { impresion_clinica: 'Notas (prueba).', firma_paciente_img: FIRMA_PACIENTE }, extra: extraVacio(),
  motivo: { cat: [], op: [], txt: {} }, peso_unidad: 'kg', empresa_id: null, actividad_fisica: '', aptitud: '' };
const nota = (origen_id: number) => ({ id: 0, origen: 'evaluacion', origen_id, fecha: hoy(), hora: '09:00', evolucion: 'estable', proximo_control: '', subjetivo: '<p>Uno</p>', objetivo: '<p>Dos</p>',
  analisis: '<p>Tres</p>', plan: '<p>Cuatro</p>', vitales: {}, medico_firma_id: 9001 });
type R = { id: number; version: string };
const nueva = async (s: Sesion) => (await s.enviar<{ id: number }>('evaluaciones/guardar', evaluacion)).id;
const abrir = async (p: Page, ruta: string) => { await p.setViewportSize({ width: 1440, height: 1000 }); await entrar(p); await p.goto(ruta); };
const plan = (p: Page) => p.getByRole('textbox', { name: 'Plan / indicaciones' });

test.beforeEach(async ({ page }) => {
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
});

test('notas: la API rechaza lo imposible y no deja cambiar lo ajeno ni lo firmado', async ({ request }) => {
  const s = await sesion(request), ev = await nueva(s), base = nota(ev);
  for (const [cambio, texto] of [[{ vitales: { temperatura: 380 } }, 'Temperatura: 380 está fuera'], [{ fecha: '2099-01-01' }, 'no puede ser futura'], [{ proximo_control: '2020-01-01' }, 'no puede ser antes'],
    [{ medico_firma_id: 999999 }, 'ya no está activo']] as const) {
    expect((await s.enviar('notas/guardar', { ...base, ...cambio }, 400)).error).toContain(texto);
  }
  const a = await s.enviar<R>('notas/guardar', { ...base, vitales: { ta_sistolica: 120 } });
  const b = await s.enviar<R>('notas/guardar', { ...base, id: a.id, version: a.version, plan: '<p>De otra persona</p>', vitales: { ta_sistolica: 120 } });
  await s.enviar('notas/guardar', { ...base, id: a.id, version: a.version }, 409);
  expect((await s.enviar('notas/firmar', { id: a.id }, 400)).error).toContain('Falta la presión diastólica');
  await s.enviar('notas/guardar', { ...base, id: a.id, version: b.version, vitales: { ta_sistolica: 120, ta_diastolica: 80 } });
  await s.enviar('notas/firmar', { id: a.id });
  await s.enviar('notas/guardar', { ...base, id: a.id, plan: '<p>Tarde</p>' }, 409);
});

test('notas: un borrador se reabre con lo último guardado y dos Ctrl+S crean una sola nota', async ({ page, request }) => {
  const s = await sesion(request), ev = await nueva(s);
  await abrir(page, `/notas-evolucion/nueva?evaluacion=${ev}`);
  await plan(page).fill('Primer plan');
  await page.keyboard.press('Control+s');
  await page.keyboard.press('Control+s');
  await expect(page).toHaveURL(/\/notas-evolucion\/\d+$/);
  await expect(page.getByText(/Borrador guardado a las/)).toBeVisible();
  // La cabecera dice lo mismo que la barra: ya tiene código y es un borrador
  await expect(page.getByRole('navigation', { name: 'Ruta' })).toContainText(/-EV1/);
  await expect(page.getByText('Sin guardar', { exact: true })).toHaveCount(0);
  const id = Number(page.url().split('/').pop());
  // Se abre desde el episodio, se cambia y se vuelve a abrir sin recargar
  await page.getByRole('navigation', { name: 'Ruta' }).getByRole('link', { name: /^EVAL/ }).click();
  await expect(page.getByRole('link', { name: /^Continuar EVAL/ })).toHaveCount(1);
  for (const texto of ['Segundo plan', 'Tercer plan']) {
    await page.getByRole('link', { name: /^Continuar EVAL/ }).click();
    await plan(page).fill(texto);
    await page.keyboard.press('Control+s');
    await expect(page.getByText(/Borrador guardado a las/)).toBeVisible();
    await page.getByRole('navigation', { name: 'Ruta' }).getByRole('link', { name: /^EVAL/ }).click();
    await page.getByRole('link', { name: /^Continuar EVAL/ }).click();
    await expect(plan(page)).toHaveText(texto);
    await page.getByRole('navigation', { name: 'Ruta' }).getByRole('link', { name: /^EVAL/ }).click();
  }
  expect(id).toBeGreaterThan(0);
});

test('notas: salir con cambios pregunta, y al firmar se leen los signos anormales', async ({ page, request }) => {
  const s = await sesion(request), ev = await nueva(s);
  await abrir(page, `/notas-evolucion/nueva?evaluacion=${ev}`);
  await expect(plan(page)).toContainText('Continuar');
  await page.getByLabel('Temperatura').fill('380');
  await expect(page.getByText('De 30 a 45')).toBeVisible();
  await expect(page.getByText('Fiebre alta')).toHaveCount(0);
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByText('¿Descartar los cambios?')).toBeVisible();
  await page.getByRole('button', { name: 'Seguir editando' }).click();
  await page.getByLabel('Temperatura').fill('39.8');
  await page.getByRole('combobox', { name: 'Seleccionar médico' }).click();
  await page.getByRole('option', { name: /Marta Prueba Ficticia/ }).click();
  await page.getByRole('button', { name: 'Firmar la nota' }).click();
  await expect(page.getByText(/Temperatura 39\.8 °C \(fiebre alta\)/)).toBeVisible();
  await page.getByRole('button', { name: 'Firmar la nota' }).last().click();
  await expect(page.getByRole('heading', { name: 'Nota de evolución', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Agregar adenda' })).toBeVisible();
  await expect(page.getByText(/Marta Prueba Ficticia/).first()).toBeVisible();
});

test('notas: eliminar todo un filtro exige la cifra que se confirmó', async ({ request }) => {
  const s = await sesion(request), ev = await nueva(s), n = await s.enviar<R & { codigo: string }>('notas/guardar', nota(ev)), filtros = { q: n.codigo };
  expect((await s.enviar('notas/eliminar', { todo: true, filtros, total: 81 }, 409)).error).toContain('ahora tiene 1 nota,');
  expect(await s.enviar('notas/eliminar', { todo: true, filtros, total: 1 })).toMatchObject({ n: 1 });
});
