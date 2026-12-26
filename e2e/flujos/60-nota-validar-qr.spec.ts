/**
 * Flujo 60 · fcu-6 (docs/plan-flujo-clinico-unico.md, R8): la nota de evolución entra al motor común de documentos.
 * La nota firmada lleva QR de validación (/validar/NE-…) con la misma página pública que los demás documentos; el
 * borrador no lo imprime y la validación dice «sin firmar». Sin datos clínicos en la vía pública. Datos FICTICIOS.
 */
import { expect, test } from '@playwright/test';
import { sesion } from './api';

const letras = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');

test('la nota firmada se valida por su QR y la página pública no muestra datos clínicos', async ({ page, request }) => {
  const s = await sesion(request);
  const apellido = `Qr ${letras()}`;
  const p = await s.enviar('pacientes', { nombre: 'Validar', apellido, sexo: 'M', cedula: '00112345678', telefono: `809557${String(1000 + Math.floor(Math.random() * 8999))}` });
  const { id } = await s.enviar('consultorio/atender', { paciente_id: Number(p.id) });
  const { version } = await s.leer(`consultorio/consulta?id=${id}`);
  const base = { id, medico_id: 9001, tipo_consulta: 'control', motivo_consulta: 'Dolor secreto ficticio', diagnostico_nombre: 'Hipertensión esencial', diagnostico_cie10: 'I10', plan_tratamiento: 'Seguir igual.' };
  await s.enviar('consultorio/guardar', { ...base, version });
  await s.enviar('consultorio/finalizar', base);
  const n = (await s.leer(`notas/lista?q=${encodeURIComponent(apellido)}`)).items[0];

  // El PDF de la nota firmada trae el token del QR
  const pdf = await s.enviar('notas/pdf', { ids: [n.id] });
  const qr: string = pdf.docs[0].qr;
  expect(qr).toMatch(/^[a-f0-9]{32}$/);

  // Validación pública, sin sesión: firmada, paciente enmascarado, nada del SOAP
  const v = await request.get(`/api/publico/nota?token=${qr}`);
  expect(v.status()).toBe(200);
  const j = await v.json();
  expect(j).toMatchObject({ estado: 'firmada', codigo: n.codigo, paciente: { nombre: 'V. Q. ' + apellido.slice(3, 4).toUpperCase() + '.', doc: '•••• 5678' } });
  expect(JSON.stringify(j)).not.toContain('secreto');
  expect((await request.get('/api/publico/nota?token=no-vale')).status()).toBe(400);

  // La página única /validar/NE-… la muestra con el mismo diseño
  await page.goto(`/validar/NE-${qr}`);
  await expect(page.getByText('Nota válida')).toBeVisible();
  await expect(page.getByText(n.codigo)).toBeVisible();
  await expect(page.getByText('secreto')).toHaveCount(0);

  // Al reabrir la consulta, la nota vuelve a borrador: el PDF ya no lleva QR y la validación dice «sin firmar»
  await s.enviar('historia/consulta_reabrir', { id, motivo: 'Corrección ficticia' });
  expect((await s.enviar('notas/pdf', { ids: [n.id] })).docs[0].qr).toBeNull();
  expect((await (await request.get(`/api/publico/nota?token=${qr}`)).json()).estado).toBe('sin_firmar');
});
