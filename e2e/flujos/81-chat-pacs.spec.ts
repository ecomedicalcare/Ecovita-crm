/**
 * Flujo 81 · Plan de mejoras de la IA, ronda 2: el chat de PACS al lado del informe. La respuesta llega por partes y se puede
 * parar, repetir o pedir con la pregunta editada; «Reemplazar» enseña antes qué cambia; una falla se queda en el chat con «Intentar
 * de nuevo»; hay varias conversaciones por estudio, y marcar una respuesta enseña cómo la quiere la persona. El proveedor es de
 * MENTIRA (127.0.0.1:4600) y contesta por partes, como el de verdad.
 */
import { createServer, type Server, type ServerResponse } from 'node:http';
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

let proveedor: Server, pedidos: string[] = [], falla = false;
const evento = (res: ServerResponse, type: string, x: object) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...x })}\n\n`);
const espera = (ms: number) => new Promise((ok) => { setTimeout(ok, ms); });
async function contestar(res: ServerResponse, cuerpo: string) {
  const mia = cuerpo.slice(cuerpo.lastIndexOf('El médico dice')), lenta = mia.includes('muy largo');
  const marca = /\[nombre \d+\]/.exec(mia)?.[0] ?? '';
  const texto = mia.includes('completo') ? ['<p><strong>Técnica empleada</strong></p><p>Transductor lineal.</p>', '<p><strong>Hallazgos</strong></p><p>Nódulo de 12 mm.</p>', '<p><strong>Impresión diagnóstica</strong></p><p>TI-RADS 4.</p>']
    : lenta ? Array.from({ length: 200 }, (_, i) => `<p>Párrafo número ${i + 1} del texto.</p>`) : ['<p>Control de ', marca.slice(0, 5), marca.slice(5), ` en 6 meses, respuesta ${pedidos.length}.</p>`];
  res.setHeader('content-type', 'text/event-stream');
  evento(res, 'message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'ficticio', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 2000, output_tokens: 1 } } });
  evento(res, 'content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
  for (const t of texto) { if (res.destroyed) return; evento(res, 'content_block_delta', { index: 0, delta: { type: 'text_delta', text: t } }); await espera(lenta ? 100 : 30); }
  evento(res, 'content_block_stop', { index: 0 });
  evento(res, 'message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 300 } });
  evento(res, 'message_stop', {}); res.end();
}
test.beforeAll(async () => {
  proveedor = createServer((req, res) => {
    let c = '';
    req.on('data', (x) => { c += x; }).on('end', () => {
      if (falla) { res.statusCode = 400; res.setHeader('content-type', 'application/json'); res.end('{"type":"error","error":{"type":"invalid_request_error","message":"no"}}'); return; }
      pedidos.push(c); void contestar(res, c);
    });
  });
  await new Promise<void>((ok) => { proveedor.listen(4600, '127.0.0.1', ok); });
});
test.afterAll(async () => { proveedor.closeAllConnections(); await new Promise((ok) => { proveedor.close(ok); }); });

test('el chat de PACS: por partes, parar, editar, repetir, cambios a la vista, fallas y conversaciones', async ({ page, request }) => {
  test.setTimeout(180_000);
  pedidos = []; falla = false;
  const s = await sesion(request), apellido = `Almánzar${String(Date.now()).slice(-6).replace(/\d/g, (n) => 'bcdfghjklm'[Number(n)]!)}`;
  const p = await s.enviar<{ id: number }>('pacientes', { nombre: 'Yokasti', apellido, sexo: 'F', telefono: '8295550177' });
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: p.id, modalidad: 'ECO', tipo_estudio: 'Ecografía de tiroides', medico_interpreta_id: 9001 });
  await s.enviar('configuracion/guardar_seccion', { tab: 'ia', ajustes: { ia_proveedor: 'claude', anthropic_api_key: 'clave-ficticia-e2e', ia_tope_pacs: 30 } });
  await entrar(page);
  await page.goto(`/pacs/${e.id}/informe`);
  const panel = page.getByRole('region', { name: 'Asistente de IA' }), hoja = page.locator('.hoja-informe .ProseMirror');
  await panel.getByRole('radio', { name: 'Chat' }).click();
  const charla = panel.getByRole('log'), campo = panel.getByLabel('Mensaje para la IA');
  await expect(charla.getByRole('button', { name: '¿Qué TI-RADS corresponde a este nódulo?' })).toBeVisible();

  // El informe completo se reparte en sus secciones, y antes se ve
  await charla.getByRole('button', { name: 'Redacta el informe completo' }).click();
  await charla.getByRole('button', { name: 'Pasar al informe' }).click();
  const ver = page.getByRole('dialog', { name: 'Ver cambios' });
  await expect(ver.getByRole('heading', { name: 'Impresión diagnóstica' })).toBeVisible();
  await ver.getByRole('button', { name: 'Insertar en el informe' }).click();
  await expect(hoja).toContainText('Transductor lineal.');

  // Editar la pregunta: la respuesta vieja se va, el nombre sale tapado y vuelve entero aunque llegue partido
  await charla.getByRole('button', { name: 'Editar la pregunta' }).click();
  await campo.fill(`¿Qué control recomiendas para Yokasti ${apellido}?`);
  await campo.press('Enter');
  await expect(charla.getByText(`Control de Yokasti ${apellido} en 6 meses, respuesta 2.`)).toBeVisible();
  await expect(charla.getByRole('button', { name: 'Editar la pregunta' })).toHaveCount(1);
  expect(pedidos.join()).not.toContain(apellido);

  // Repetir; la sección más probable es Recomendaciones y «Reemplazar» enseña antes qué cambia
  await charla.getByRole('button', { name: 'Más con esta respuesta' }).click();
  await page.getByRole('menuitem', { name: 'Responder otra vez' }).click();
  await expect(charla.getByText('respuesta 3.')).toBeVisible();
  await expect(charla.getByText('respuesta 2.')).toHaveCount(0);
  await charla.getByRole('button', { name: 'Agregar a Recomendaciones' }).click();
  const pasar = page.getByRole('dialog', { name: 'Pasar al informe' });
  await expect(pasar.locator('ins').first()).toBeVisible();
  await expect(hoja).not.toContainText('respuesta 3.');
  await pasar.getByRole('button', { name: 'Agregar', exact: true }).click();
  await expect(hoja).toContainText('respuesta 3.');
  await charla.getByRole('button', { name: 'Más con esta respuesta' }).click();
  await page.getByRole('menuitem', { name: 'Elegir la sección…' }).click();
  await pasar.getByRole('combobox', { name: /Sección/ }).click();
  await page.getByRole('option', { name: 'Hallazgos' }).click();
  await pasar.getByRole('radio', { name: 'Reemplazar' }).click();
  await expect(pasar.locator('del').first()).toBeVisible();
  await expect(hoja).toContainText('Nódulo de 12 mm.');
  await pasar.getByRole('button', { name: 'Reemplazar' }).click();
  await expect(hoja).not.toContainText('Nódulo de 12 mm.');

  // No útil → cómo la prefiere → queda en «Lo que recuerdo» y va en el siguiente pedido
  await charla.getByRole('button', { name: 'No útil' }).click();
  await charla.getByRole('button', { name: 'En lista' }).click();
  await expect(page.getByText('Lo tendré en cuenta.', { exact: false })).toBeVisible();

  // Parar a medias: queda lo que llegó
  await campo.fill('Escríbeme un texto muy largo'); await campo.press('Enter');
  await expect(charla.getByText('Párrafo número 9 del texto.')).toBeVisible();
  await panel.getByRole('button', { name: 'Parar' }).click();
  await expect(charla.getByText('Está incompleta.')).toBeVisible();
  await expect(charla.getByText('Párrafo número 150 del texto.')).toHaveCount(0);
  expect(pedidos.at(-1)).toContain('responde en lista');

  // Una falla se queda en el chat, con su salida
  falla = true;
  await campo.fill('¿Y si el nódulo crece?'); await campo.press('Enter');
  await expect(charla.getByText('No hubo respuesta')).toBeVisible();
  falla = false;
  await charla.getByRole('button', { name: 'Intentar de nuevo' }).click();
  await expect(charla.getByText('No hubo respuesta')).toHaveCount(0);
  await expect(charla.getByText(/en 6 meses, respuesta \d+\./)).toHaveCount(2);

  // Sin internet la pregunta no se pierde, y al volver la conexión se manda una sola vez
  // El texto se ve antes de que la respuesta termine, y hasta entonces el campo no manda otra
  await expect(panel.getByRole('button', { name: 'Enviar' })).toBeVisible();
  await page.context().setOffline(true);
  await campo.fill('Pregunta sin internet'); await campo.press('Enter');
  await expect(charla.getByText('No hubo respuesta')).toBeVisible();
  await charla.getByRole('button', { name: 'Intentar de nuevo' }).click();
  await expect(charla.getByText('No hubo respuesta')).toBeVisible();
  await page.context().setOffline(false);
  const van = pedidos.length;
  await charla.getByRole('button', { name: 'Intentar de nuevo' }).click();
  await expect(charla.getByText(/en 6 meses, respuesta \d+\./)).toHaveCount(3);
  expect(pedidos.length).toBe(van + 1);

  // Otra conversación no borra la primera, y al recargar siguen las dos
  await panel.getByRole('button', { name: 'Nueva conversación' }).click();
  await campo.fill('Segunda charla'); await campo.press('Enter');
  await expect(charla.getByText(/en 6 meses, respuesta \d+\./)).toHaveCount(1);
  // Se guarda al terminar la respuesta, no al verse el texto
  await expect(panel.getByRole('button', { name: 'Enviar' })).toBeVisible();
  const h = await s.leer<{ conversaciones: unknown[]; mensajes: { parada?: boolean }[] }>(`pacs/ia_historial?id=${e.id}`);
  expect(h.conversaciones).toHaveLength(2);
  await panel.getByRole('button', { name: 'Conversaciones de este estudio' }).click();
  await page.getByRole('menuitem', { name: /^¿Qué control recomiendas/ }).click();
  await expect(charla.getByText('Está incompleta.')).toBeVisible();
});
