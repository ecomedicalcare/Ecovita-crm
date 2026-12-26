/**
 * Flujo 58 · fcu-4 (docs/plan-flujo-clinico-unico.md, N1): la consulta tipo «Control» del Consultorio es la nota de
 * evolución. Al finalizarla su SOAP sale en Notas (una sola, marcada como control) y se corrige desde la consulta; al
 * reabrirla vuelve a borrador. «Seguimiento» se guarda como control. Datos FICTICIOS.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

const letras = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');

test('el control finalizado es la nota de evolución, una sola, y se corrige desde la consulta', async ({ request }) => {
  const s = await sesion(request);
  const apellido = `Control ${letras()}`;
  const p = await s.enviar('pacientes', { nombre: 'Nota', apellido, sexo: 'F', telefono: `809558${String(1000 + Math.floor(Math.random() * 8999))}` });
  const { id } = await s.enviar('consultorio/atender', { paciente_id: Number(p.id) });
  const { version } = await s.leer(`consultorio/consulta?id=${id}`);
  const base = { id, medico_id: 9001, motivo_consulta: 'Control de <presión> ficticio', enfermedad_actual: 'Sin cefalea.', diagnostico_nombre: 'Hipertensión esencial',
    diagnostico_cie10: 'I10', plan_tratamiento: 'Seguir igual.', estado_evolucion: 'mejora', signos: { presion_sistolica: 128, presion_diastolica: 82 } };
  // «Seguimiento» ya no es un tipo aparte: se guarda como control
  await s.enviar('consultorio/guardar', { ...base, version, tipo_consulta: 'seguimiento' });
  const c = (await s.leer(`consultorio/consulta?id=${id}`)).detalle.consulta;
  expect(c).toMatchObject({ tipo_consulta: 'control', estado_evolucion: 'mejora' });

  await s.enviar('consultorio/finalizar', { ...base, tipo_consulta: 'control' });
  const lista = await s.leer(`notas/lista?q=${encodeURIComponent(apellido)}`);
  expect(lista.items).toHaveLength(1);
  const n = lista.items[0];
  expect(n).toMatchObject({ origen: 'consulta', consulta_id: id, estado: 'finalizado', evolucion: 'mejora', de_control: true, codigo: `CONS-${id}-EV1` });
  expect(n.vitales).toMatchObject({ ta: '128/82' });
  const d = await s.leer(`notas/detalle?id=${n.id}`);
  expect(d.subjetivo).toContain('&lt;presión&gt;');
  expect(d.analisis).toContain('I10');

  // En Notas no se anula ni se edita: se corrige desde la consulta
  expect((await request.post('/api/notas/anular', { headers: s.headers, data: { id: n.id, motivo: 'Prueba' } })).status()).toBe(409);
  // Reabrir la consulta la deja en borrador; finalizarla otra vez la reescribe, sin crear otra
  await s.enviar('historia/consulta_reabrir', { id, motivo: 'Corrección ficticia' });
  expect((await s.leer(`notas/detalle?id=${n.id}`)).fila.estado).toBe('borrador');
  expect((await request.post('/api/notas/guardar', { headers: s.headers, data: { id: n.id, origen: 'consulta', fecha: c.fecha_consulta.slice(0, 10), subjetivo: 'x' } })).status()).toBe(409);
  await s.enviar('consultorio/finalizar', { ...base, tipo_consulta: 'control', estado_evolucion: 'estable' });
  const otra = await s.leer(`notas/lista?q=${encodeURIComponent(apellido)}`);
  expect(otra.items).toEqual([expect.objectContaining({ id: n.id, estado: 'finalizado', evolucion: 'estable' })]);
});

test('en el Consultorio, el control se escribe en SOAP con la evolución del paciente', async ({ page, request }) => {
  const s = await sesion(request);
  const p = await s.enviar('pacientes', { nombre: 'Soap', apellido: `Ficticio ${letras()}`, sexo: 'M', telefono: `809559${String(1000 + Math.floor(Math.random() * 8999))}` });
  const { id } = await s.enviar('consultorio/atender', { paciente_id: Number(p.id) });
  const { version } = await s.leer(`consultorio/consulta?id=${id}`);
  await s.enviar('consultorio/guardar', { id, version, medico_id: 9001, tipo_consulta: 'control', motivo_consulta: 'Control ficticio' });
  await entrar(page);
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
  await page.goto(`/consultorio/${id}`);
  await expect(page.getByText('S · Subjetivo: motivo y evolución')).toBeVisible();
  await expect(page.getByText('A · Análisis: diagnóstico y evolución')).toBeVisible();
  await page.getByRole('radio', { name: 'Empeora' }).click();
  await expect(page.getByRole('radio', { name: 'Empeora' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('combobox', { name: 'Tipo de consulta' }).or(page.getByLabel('Tipo de consulta'))).not.toContainText('Seguimiento');
});
