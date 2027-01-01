/**
 * Flujo 80 · Plan de mejoras de la IA, ronda 1: lo que se le escribe al asistente del informe sale con los nombres, la cédula y el
 * teléfono tapados y vuelve completo; el gasto se ve por módulo y su tope se cambia. El proveedor es de MENTIRA (127.0.0.1:4600).
 */
import { createServer, type Server } from 'node:http';
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

const recibido: string[] = [];
let proveedor: Server;
test.beforeAll(async () => {
  proveedor = createServer((req, res) => {
    let c = '';
    req.on('data', (x) => { c += x; }).on('end', () => {
      recibido.push(c);
      // Contesta con las marcas que recibió, como lo haría el modelo
      const marca = /\[nombre \d+\]/.exec(c.slice(c.indexOf('El médico dice')))?.[0] ?? 'nadie';
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ id: 'msg_ficticio', type: 'message', role: 'assistant', model: 'ficticio', stop_reason: 'end_turn', stop_sequence: null, content: [{ type: 'text', text: `<p>Para ${marca}: control en 6 meses.</p>` }], usage: { input_tokens: 2000, output_tokens: 300 } }));
    });
  });
  await new Promise<void>((ok) => { proveedor.listen(4600, '127.0.0.1', ok); });
});
test.afterAll(async () => { proveedor.closeAllConnections(); await new Promise((ok) => { proveedor.close(ok); }); });

test('el nombre no sale en el chat de PACS, el gasto se ve y el tope se cambia', async ({ page, request }) => {
  test.setTimeout(120_000);
  const s = await sesion(request), apellido = `Almánzar${String(Date.now()).slice(-6).replace(/\d/g, (n) => 'bcdfghjklm'[Number(n)]!)}`;
  const cfg = (ajustes: Record<string, unknown>) => s.enviar('configuracion/guardar_seccion', { tab: 'ia', ajustes });
  const p = await s.enviar<{ id: number }>('pacientes', { nombre: 'Yokasti', apellido, sexo: 'F', telefono: '8295550177' });
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: p.id, modalidad: 'ECO', tipo_estudio: 'Ecografía abdominal', medico_interpreta_id: 9001 });
  await cfg({ ia_proveedor: 'claude', anthropic_api_key: 'clave-ficticia-e2e', ia_tope_pacs: 30 });
  try {
    const r = await s.enviar<{ respuesta: { contenido: string } }>('pacs/ia_chat', { estudio_id: e.id, mensaje: `Resume para Yokasti ${apellido}, cédula 001-7654321-0, tel. 829-555-0177`,
      contexto: { hallazgos: `<p>Vesícula de paredes delgadas. Comentado con Juana Pérez.</p>` } });
    const salio = recibido.join('\n');
    for (const x of ['Yokasti', apellido, 'Juana', 'Pérez', '7654321', '555-0177']) expect(salio).not.toContain(x);
    expect(salio).toContain('paredes delgadas');
    expect(r.respuesta.contenido).toContain(`Para Yokasti ${apellido}: control en 6 meses.`);

    await entrar(page);
    await page.goto('/configuracion/inteligencia?s=ia');
    const gasto = page.locator('section', { has: page.getByRole('heading', { name: 'Gasto de este mes' }) });
    const pacs = gasto.getByRole('listitem').filter({ hasText: 'Informe de PACS' });
    await expect(pacs).toContainText(/datos tapados/);
    await expect(pacs).toContainText('de US$30');
    await pacs.getByLabel('Tope al mes de Informe de PACS').fill('1');
    await page.getByRole('button', { name: 'Guardar ajustes de IA y API' }).click();
    await expect(pacs).toContainText('de US$1');
    await page.getByRole('radio', { name: 'Gemini' }).last().click();
    await expect(page.getByText('Falta la clave de Gemini: ponla abajo', { exact: false })).toBeVisible();
  } finally { await cfg({ ia_tope_pacs: 30, ia_respaldo: '' }); }
});
