/**
 * Flujo 73 · eco-18: lo que Eco no entiende pasa solo a la IA; ella escribe los pasos y Ecognia los hace. Una frase busca quién faltó y
 * prepara una tarea por cada quien, que se crean con el «Sí, hazlo». El proveedor es de MENTIRA (127.0.0.1:4600). Datos FICTICIOS.
 */
import { createServer, type Server } from 'node:http';
import { expect, test } from '@playwright/test';
import { entrar, hoy, sesion } from './api';

const recibido: string[] = [];
let contesta = '', cae = false, proveedor: Server;
const AJUSTES = { activa: false, tope_mes: 10, tope_dia: 20, modelo: '', internet: true, imagenes: true, sola: true };
const dentroDe = (n: number) => { const d = new Date(`${hoy()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };

test.beforeAll(async () => {
  proveedor = createServer((req, res) => {
    let c = '';
    req.on('data', (x) => { c += x; }).on('end', () => {
      recibido.push(c);
      res.setHeader('content-type', 'application/json');
      if (cae) { res.statusCode = 401; return void res.end(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid api key' } })); }
      res.end(JSON.stringify({ id: 'msg_ficticio', type: 'message', role: 'assistant', model: 'ficticio', stop_reason: 'end_turn', stop_sequence: null, content: [{ type: 'text', text: contesta }], usage: { input_tokens: 6000, output_tokens: 150 } }));
    });
  });
  await new Promise<void>((ok) => { proveedor.listen(4600, '127.0.0.1', ok); });
});
test.afterAll(async () => { proveedor.closeAllConnections(); await new Promise((ok) => { proveedor.close(ok); }); });

test('una frase con varias cosas: la IA decide los pasos y Ecognia los hace con el sí', async ({ page, request }) => {
  const s = await sesion(request), x = String(Date.now()).slice(-6).replace(/\d/g, (n) => 'bcdfghjklm'[Number(n)]!), dia = dentroDe(37), manana = dentroDe(1);
  const pide = (texto: string, contexto?: unknown) => s.enviar('eco/preguntar', { texto, contexto }), hace = (r: any) => s.enviar('eco/hacer', { pedido: r.propuesta.pedido });
  const cat = await s.enviar('items/guardar_categoria', { nombre: `Eco Jaspe${x}`, tipo_item: 'servicio' }), uni = await s.enviar('items/guardar_unidad', { nombre: `Unidad Jaspe${x}`, abreviatura: 'est' });
  const item = (await s.enviar('items/guardar', { nombre: `Jaspe${x}`, tipo_item: 'servicio', categoria_id: cat.id, unidad_id: uni.id, precio: 1500, duracion_minutos: 30 })).id as number;
  const citas: number[] = [], pacientes: number[] = [];
  await s.enviar('configuracion/guardar_seccion', { tab: 'ia', ajustes: { ia_proveedor: 'claude', anthropic_api_key: 'clave-ficticia-e2e' } });
  try {
    for (const [i, n] of ['Opalina', 'Granate'].entries()) {
      const p = await hace(await pide(`registra un paciente nuevo, ${n} Ficticio${x}, teléfono 829-55${i}-${String(Date.now()).slice(-4)}, mujer`));
      pacientes.push(p.contexto.paciente);
      const c = await hace({ propuesta: { pedido: { que: 'cita_crear', paciente: p.contexto.paciente, estudio: item, medico: 0, fecha: dia, hora: `1${i}:00`, uuid: crypto.randomUUID() } } });
      citas.push(c.contexto.cita);
      await s.enviar('agenda/estado', { id: c.contexto.cita, estado: 'no_show' });
    }
    await s.enviar('eco/admin/ia', { ...AJUSTES, activa: true });

    await entrar(page);
    const terminos = page.getByRole('button', { name: 'Acepto los términos' });
    await page.addLocatorHandler(terminos, () => terminos.click());
    await page.goto('/tareas');
    await page.getByRole('button', { name: 'Preguntarle a Eco' }).click();
    const eco = page.getByRole('dialog', { name: 'Eco' }), campo = eco.getByRole('textbox', { name: 'Escribe tu pregunta' }), di = async (t: string) => { await campo.fill(t); await campo.press('Enter'); };
    contesta = `<ecognia>[{"haz":"citas","desde":"${dia}","estados":["no_show"]},{"haz":"tareas","titulo":"Llamar a {paciente}","fecha":"${manana}","hora":"08:00"}]</ecognia>`;
    await di('mira quién faltó ese día y créame una tarea para llamar a cada quien');
    await expect(eco.getByText('Crear estas 2 tareas para ti')).toBeVisible();
    await expect(eco.getByRole('list', { name: 'Lo que hice' }).getByRole('listitem')).toHaveCount(2);
    await expect(eco.getByText(`Llamar a Opalina Ficticio${x}`)).toBeVisible();
    const mias = async () => JSON.stringify(await s.enviar('eco/preguntar', { texto: `marca como hecha la tarea llamar a Granate Ficticio${x}` }));
    expect(await mias(), 'todavía no hizo nada').toContain('No encontré');
    await eco.getByRole('button', { name: 'Sí, hazlo' }).click();
    await expect(eco.getByText('Listo, anoté las 2 en tus tareas', { exact: false })).toBeVisible();
    expect(await mias()).toContain(`Llamar a Granate Ficticio${x}`);

    // Lo que sigue: la IA recuerda los pasos, pero nunca vio a los pacientes. Y una respuesta corta se queda en la esfera
    contesta = `<ecognia>[{"haz":"tema","id":"agenda.dato_citas","desde":"${dia}"}]</ecognia>`;
    await di('y en total qué tanta gente había anotada para esa fecha zircónica');
    await expect(eco.getByText('Cuántas citas hay').last()).toBeVisible();
    expect(recibido).toHaveLength(2);
    expect(recibido[1]).toContain('no_show');
    for (const r of recibido) expect(r).not.toMatch(/Opalina|Granate/);

    // Si la IA no puede, queda lo que contestó Eco; y lo que Eco sabe no la llama
    cae = true;
    await di('explícame el trámite zircónico del zafiro');
    await expect(eco.getByText('Eso todavía no me lo sé')).toBeVisible();
    const van = recibido.length;
    await di('¿cuántas citas hay hoy?');
    await expect(eco.getByText('¿cuántas citas hay hoy?')).toBeVisible();
    await expect(eco.getByRole('status').filter({ hasText: 'Buscando' })).toHaveCount(0);
    expect(recibido).toHaveLength(van);

    // Deshacer las quita todas
    await eco.getByRole('radio', { name: 'Chat' }).or(eco.getByRole('tab', { name: 'Chat' })).or(eco.getByRole('button', { name: 'Chat', exact: true })).first().click();
    await eco.getByRole('button', { name: 'Deshacer' }).click();
    await expect(eco.getByText('Lo deshice', { exact: false })).toBeVisible();
    expect(await mias()).toContain('No encontré');
  } finally {
    cae = false;
    await s.enviar('eco/admin/ia', AJUSTES);
    for (const id of citas) await s.enviar('agenda/eliminar', { id, motivo: 'Limpieza' });
    if (pacientes.length) await s.enviar('pacientes/papelera', { ids: pacientes, motivo: 'Limpieza' });
    await s.enviar('items/eliminar', { ids: [item], motivo: 'Limpieza de la prueba e2e de Eco' });
  }
});
