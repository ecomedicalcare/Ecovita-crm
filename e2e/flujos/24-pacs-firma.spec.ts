/**
 * pacs-m1 · Lo firmado queda fijo: el lado del estudio no cambia con el informe firmado, re-editarlo deja el QR «en
 * corrección», la versión nueva trae su propio QR y el viejo responde «reemplazado». «Entregado» a mano deja su entrega en
 * la Actividad. Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

const MED = 9001, PAC = 1;

test('pacs-m1: lado, bloqueo tras la firma, QR por versión y entrega a mano', async ({ page, request }) => {
  test.setTimeout(90_000);
  const s = await sesion(request);
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: PAC, modalidad: 'ECO', tipo_estudio: 'Ecografía de mama (prueba)', lado: 'izquierdo' });
  expect((await s.leer<{ lado: string }>(`pacs/estudio?id=${e.id}`)).lado).toBe('izquierdo');
  const firmar = (extra: object = {}, estado = 200) => s.enviar('pacs/guardar_informe', { estudio_id: e.id, medico_firmante_id: MED, finalizar: true,
    hallazgos: '<p>Mama izquierda sin lesiones (prueba).</p>', conclusion: '<p>Normal.</p>', ...extra }, estado);
  const qr = async () => (await s.leer<{ qr: string }>(`pacs/pdf_ctx?id=${e.id}`)).qr;
  const validar = async (t: string) => (await request.get(`/api/publico/pacs?token=${t}`)).json();

  // «Informado» sin informe firmado no se acepta
  await s.enviar('pacs/estado', { estudio_id: e.id, estado: 'informado' }, 409);

  await firmar();
  const qr1 = await qr();
  expect((await validar(qr1)).estado).toBe('vigente');
  // Firmado: el lado queda fijo
  await s.enviar('pacs/lado', { estudio_id: e.id, lado: 'derecho' }, 409);

  // Re-editar: el QR del informe pasa a «en corrección» y el lado se puede corregir
  await s.enviar('pacs/reabrir_informe', { estudio_id: e.id });
  expect((await validar(qr1)).estado).toBe('en_correccion');
  await s.enviar('pacs/lado', { estudio_id: e.id, lado: 'bilateral' });

  // Bilateral con un texto que solo nombra el izquierdo: la API exige que el médico lo confirme
  await firmar({}, 409);
  // Versión 2: QR nuevo; el de la versión 1 queda «reemplazado»
  await firmar({ lado_confirmado: true });
  const qr2 = await qr();
  expect(qr2).not.toBe(qr1);
  const viejo = await validar(qr1);
  expect(viejo.estado).toBe('reemplazado');
  expect(viejo.version_actual).toBe(2);
  expect((await validar(qr2)).estado).toBe('vigente');

  // Entregado a mano: queda en la Actividad
  await s.enviar('pacs/estado', { estudio_id: e.id, estado: 'entregado', destino: 'A su hija (prueba)' });
  await s.enviar('pacs/estado', { estudio_id: e.id, estado: 'entregado' }, 409); // no se entrega dos veces
  const act = await s.leer<{ items: { tipo: string; destino?: string }[] }>(`pacs/actividad?id=${e.id}`);
  expect(act.items.some((i) => i.tipo === 'manual' && i.destino === 'A su hija (prueba)')).toBe(true);

  // En pantalla: el lado y la entrega
  await page.setViewportSize({ width: 1440, height: 1000 });
  await entrar(page);
  await page.goto(`/pacs/${e.id}`);
  await expect(page.getByText('Bilateral', { exact: true })).toBeVisible();
  await expect(page.getByText('A su hija (prueba)')).toBeVisible();
  await page.goto(`/validar/PA-${qr1}`);
  await expect(page.getByText('Versión reemplazada')).toBeVisible();
});
