/**
 * Flujo 62 · eco-7 y eco-7b: la IA de pago, opcional. Apagada no se ve; encendida, conversa, recuerda, escribe un documento que
 * se descarga en PDF, y lo que se manda va sin nombres ni cédulas. El proveedor es de MENTIRA (127.0.0.1:4600): nada sale a internet. Deja todo como estaba.
 */
import { createServer, type Server } from 'node:http';
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

const recibido: string[] = [];
let contesta = '', proveedor: Server;
const APAGADA = { activa: false, tope_mes: 10, tope_dia: 20, modelo: '', internet: true, imagenes: true, sola: false };

test.beforeAll(async () => {
  proveedor = createServer((req, res) => {
    let c = '';
    req.on('data', (x) => { c += x; }).on('end', () => {
      recibido.push(c);
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ id: 'msg_ficticio', type: 'message', role: 'assistant', model: 'ficticio', stop_reason: 'end_turn', stop_sequence: null,
        content: [{ type: 'text', text: contesta }], usage: { input_tokens: 6000, output_tokens: 150 } }));
    });
  });
  await new Promise<void>((ok) => { proveedor.listen(4600, '127.0.0.1', ok); });
});
test.afterAll(async () => { proveedor.closeAllConnections(); await new Promise((ok) => { proveedor.close(ok); }); });

test('se enciende con su tope, contesta lo que Eco no sabe y respeta el permiso', async ({ page, request }) => {
  const s = await sesion(request), medico = await sesion(request, 'e2e-medico');
  const texto = `trámite zircónico ${String(Date.now()).slice(-5)} de 001-1234567-8`;
  await s.enviar('configuracion/guardar_seccion', { tab: 'ia', ajustes: { ia_proveedor: 'claude', anthropic_api_key: 'clave-ficticia-e2e' } });
  await s.enviar('eco/admin/ia', APAGADA);
  try {
    expect((await s.leer('eco/inicio')).ia).toBeFalsy();
    await s.enviar('eco/ia', { texto }, 409);
    await medico.enviar('eco/ia', { texto }, 403);
    expect(recibido).toHaveLength(0);

    await entrar(page);
    const terminos = page.getByRole('button', { name: 'Acepto los términos' });
    await page.addLocatorHandler(terminos, () => terminos.click());
    await page.goto('/configuracion/inteligencia?s=asistente');
    await page.getByRole('tab', { name: 'IA de pago' }).click();
    await page.getByText('Permitir la IA de pago').click();
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect.poll(async () => (await s.leer('eco/admin/ia')).activa).toBe(true);
    const antes = (await s.leer('eco/admin/ia')).uso;

    await page.goto('/agenda');
    await page.getByRole('button', { name: 'Preguntarle a Eco' }).click();
    const eco = page.getByRole('dialog', { name: 'Eco' }), campo = eco.getByRole('textbox', { name: 'Escribe tu pregunta' });
    contesta = 'Esto lo explicó la **IA de mentira**.';
    await campo.fill(texto); await campo.press('Enter');
    await eco.getByRole('button', { name: 'Preguntarle a la IA' }).click();
    await expect(eco.locator('p').filter({ hasText: /^Esto lo explicó la IA de mentira\.$/ })).toBeVisible();
    await expect(eco.getByText('Puede equivocarse', { exact: false })).toBeVisible();
    await expect(eco.getByRole('button', { name: 'Preguntarle a la IA' })).toHaveCount(0);
    expect(recibido).toHaveLength(1);
    expect(recibido[0]).not.toContain('1234567');

    // Sigue la conversación: recuerda lo hablado y el documento se descarga en PDF, con el nombre que nunca salió
    contesta = 'Aquí está.\n<documento titulo="Aviso ficticio">\n# Aviso ficticio\nEstimado [nombre 1]:\n\n1. Venga en ayunas.\n2. Traiga su carnet.\n\n| Día | Hora |\n|---|---|\n| Lunes | 8:00 |\n</documento>';
    await campo.fill('hazme una carta para la señora Zutanita Quisqueyana'); await campo.press('Enter');
    const doc = eco.getByRole('region', { name: 'Documento: Aviso ficticio' });
    await expect(doc.getByText('Estimado Zutanita Quisqueyana:')).toBeVisible();
    expect(recibido[1]).not.toContain('Zutanita');
    expect(recibido[1]).toContain('Esto lo explicó la');
    const [archivo] = await Promise.all([page.waitForEvent('download'), doc.getByRole('button', { name: 'Descargar PDF' }).click()]);
    expect(archivo.suggestedFilename()).toBe('Aviso-ficticio.pdf');

    // Si la IA halla el tema, contesta Eco con su guía
    contesta = '<tema>agenda.mover</tema>';
    expect(await s.enviar('eco/ia', { texto })).toMatchObject({ resultado: 'respuesta', titulo: 'Mover una cita de día u hora', ia: 'ecognia' });
    const uso = (await s.leer('eco/admin/ia')).uso;
    expect(uso.preguntas - antes.preguntas).toBe(3);
    expect(uso.gastado).toBeGreaterThan(antes.gastado);
    await medico.enviar('eco/ia', { texto }, 403);
    expect(recibido).toHaveLength(3);
  } finally { await s.enviar('eco/admin/ia', APAGADA); }
});
