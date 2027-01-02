/**
 * Flujo 87 · Versión anterior de una receta corregida (auditoría de seguridad, Nivel 4): al corregir se guarda entera
 * como estaba, guardar sin cambios no crea otra y se lee desde el visor. Datos FICTICIOS.
 */
import { expect, test } from '@playwright/test';
import type { DocFila, PaginaDocs, VersionDoc } from '@ecovita/shared';
import { CLAVE, entrar, hoy, sesion } from './api';

test('corregir una receta guarda cómo estaba y se puede leer', async ({ page, request }) => {
  const s = await sesion(request), apellido = `Version ${Date.now().toString(36)}`;
  const pac = await s.enviar<{ id: number }>('pacientes', { nombre: 'Prueba', apellido, sexo: 'F', telefono: '8095551234' });
  const med = { nombre_medicamento: 'Ficticina 5 mg', dosis: '1 tableta', frecuencia: 'cada 8 horas', duracion: '7 días' };
  const op = await s.leer<{ medicos: { id: number }[] }>('docmed/opciones');
  const datos = { paciente_id: pac.id, medico_id: op.medicos[0]!.id, fecha_emision: hoy(), diagnostico: 'Prueba ficticia', medicamentos: [med] };
  const { docs } = await s.enviar<{ docs: { id: number; numero: string }[] }>('docmed/emitir', datos);
  const { id, numero } = docs[0]!, ver = () => s.leer<{ rows: VersionDoc[] }>(`docmed/versiones?id=${id}`);

  await s.enviar('docmed/editar', { ...datos, id });
  expect((await ver()).rows).toHaveLength(0);
  await s.enviar('docmed/editar', { ...datos, id, medicamentos: [{ ...med, dosis: '2 tabletas' }] });
  const { rows } = await ver();
  expect(rows).toHaveLength(1);
  expect(rows[0]!.contenido.medicamentos[0]!.dosis).toBe('1 tableta');

  await entrar(page);
  await page.goto('/recetas');
  await page.getByPlaceholder(/Buscar/).last().fill(numero);
  const lista = await s.leer<PaginaDocs<DocFila>>(`docmed/documentos?ambito=recetas&q=${numero}`);
  expect(lista.items[0]!.id).toBe(id);
  await page.getByRole('button', { name: `Acciones de ${numero}` }).click();
  await page.getByRole('menuitem', { name: /^Ver/ }).first().click();
  await page.getByRole('button', { name: 'Versiones anteriores (1)' }).click();
  const v = page.getByRole('dialog', { name: /Versiones anteriores/ });
  await expect(v).toContainText('1 tableta');
  await expect(v).toContainText('Versión 1');

  // Con una receta emitida ya no cuenta como paciente de prueba: se conserva con sus versiones (Carlos, 1-ene-2027)
  const { pase } = await s.enviar('perfil/confirmar', { password: CLAVE });
  const borrar = await request.post('/api/papelera/borrar_paciente_prueba', { headers: { ...s.headers, 'X-Confirmacion': pase }, data: { id: pac.id, nombre: `Prueba ${apellido}` } });
  expect([borrar.status(), await borrar.text()]).toEqual([409, expect.stringMatching(/recetas u órdenes emitidas/)]);
  expect((await ver()).rows).toHaveLength(1);
});
