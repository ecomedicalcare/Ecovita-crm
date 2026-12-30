/**
 * Flujo 74 · eco-20: Eco recuerda cómo trabaja cada persona (lo ve y lo borra) y sigue las guías de la clínica sin que se las repitan: «¿quién
 * faltó?» prepara una tarea por cada quien con un espacio libre distinto. El proveedor es de MENTIRA (127.0.0.1:4600). Datos FICTICIOS.
 */
import { createServer, type Server } from 'node:http';
import { expect, test } from '@playwright/test';
import { entrar, hoy, sesion } from './api';

const recibido: string[] = [];
let contesta = '', proveedor: Server;
const AJUSTES = { activa: false, tope_mes: 10, tope_dia: 20, modelo: '', internet: true, imagenes: true, sola: true };
const dentroDe = (n: number) => { const d = new Date(`${hoy()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };

test.beforeAll(async () => {
  proveedor = createServer((req, res) => {
    let c = '';
    req.on('data', (x) => { c += x; }).on('end', () => {
      recibido.push(c);
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ id: 'msg_ficticio', type: 'message', role: 'assistant', model: 'ficticio', stop_reason: 'end_turn', stop_sequence: null, content: [{ type: 'text', text: contesta }], usage: { input_tokens: 6000, output_tokens: 150 } }));
    });
  });
  await new Promise<void>((ok) => { proveedor.listen(4600, '127.0.0.1', ok); });
});
test.afterAll(async () => { proveedor.closeAllConnections(); await new Promise((ok) => { proveedor.close(ok); }); });

test('recuerda lo que le pide la persona y sigue la guía de la clínica', async ({ page, request }) => {
  const s = await sesion(request), x = String(Date.now()).slice(-6).replace(/\d/g, (n) => 'bcdfghjklm'[Number(n)]!), dia = dentroDe(39), manana = dentroDe(1);
  const pide = (texto: string) => s.enviar('eco/preguntar', { texto }), hace = (pedido: unknown) => s.enviar('eco/hacer', { pedido });
  const cat = await s.enviar('items/guardar_categoria', { nombre: `Eco Onix${x}`, tipo_item: 'servicio' }), uni = await s.enviar('items/guardar_unidad', { nombre: `Unidad Onix${x}`, abreviatura: 'est' });
  const item = (await s.enviar('items/guardar', { nombre: `Onix${x}`, tipo_item: 'servicio', categoria_id: cat.id, unidad_id: uni.id, precio: 1500, duracion_minutos: 30 })).id as number;
  const citas: number[] = [], pacientes: number[] = [];
  await s.enviar('configuracion/guardar_seccion', { tab: 'ia', ajustes: { ia_proveedor: 'claude', anthropic_api_key: 'clave-ficticia-e2e' } });
  try {
    for (const [i, n] of ['Amatista', 'Turmalina'].entries()) {
      const p = await hace((await pide(`registra un paciente nuevo, ${n} Ficticio${x}, teléfono 829-55${i}-${String(Date.now()).slice(-4)}, mujer`)).propuesta.pedido);
      pacientes.push(p.contexto.paciente);
      const c = await hace({ que: 'cita_crear', paciente: p.contexto.paciente, estudio: item, medico: 0, fecha: dia, hora: `1${i}:00`, uuid: crypto.randomUUID() });
      citas.push(c.contexto.cita);
      await s.enviar('agenda/estado', { id: c.contexto.cita, estado: 'no_show' });
    }
    await s.enviar('eco/admin/ia', { ...AJUSTES, activa: true });

    // La guía, desde Configuraciones
    await entrar(page);
    const terminos = page.getByRole('button', { name: 'Acepto los términos' });
    await page.addLocatorHandler(terminos, () => terminos.click());
    await page.goto('/configuracion/inteligencia?s=asistente');
    await page.getByRole('tab', { name: 'IA de pago' }).click();
    await page.getByRole('button', { name: 'Nueva guía' }).click();
    const modal = page.getByRole('dialog', { name: 'Nueva guía' });
    await modal.getByRole('textbox', { name: 'Cuando…' }).fill('alguien falte a su cita');
    await modal.getByRole('textbox', { name: 'Qué hay que hacer' }).fill(`Llama a Amatista Ficticio${x}`);
    await modal.getByRole('button', { name: 'Guardar' }).click();
    await expect(modal.getByText('sin nombres, cédulas', { exact: false })).toBeVisible();
    await modal.getByRole('textbox', { name: 'Qué hay que hacer' }).fill('Crea la tarea de llamar a cada uno y ofrécele el primer espacio libre.');
    await modal.getByRole('textbox', { name: 'Prueba con una pregunta' }).fill('¿quién no vino hoy?');
    await modal.getByRole('button', { name: 'Probar' }).click();
    await expect(modal.getByText('Sí, con esa pregunta la sigue.')).toBeVisible();
    await modal.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Guía agregada.')).toBeVisible();

    // Lo que recuerda: se propone, se guarda con el sí y se ve
    await page.goto('/tareas');
    await page.getByRole('button', { name: 'Preguntarle a Eco' }).click();
    const eco = page.getByRole('dialog', { name: 'Eco' }), campo = eco.getByRole('textbox', { name: 'Escribe tu pregunta' }), di = async (t: string) => { await campo.fill(t); await campo.press('Enter'); };
    await di('recuerda que prefiero las tareas a las 8 de la mañana');
    await expect(eco.getByText('Recordar esto de ti')).toBeVisible();
    await eco.getByRole('button', { name: 'Sí, hazlo' }).click();
    await expect(eco.getByText('Listo, lo recordaré.')).toBeVisible();
    expect(recibido, 'recordar no gasta').toHaveLength(0);

    // Solo pregunta, y Eco sigue la guía
    contesta = `<ecognia>[{"haz":"guia","n":1},{"haz":"citas","desde":"${dia}","estados":["no_show"]},{"haz":"tareas","titulo":"Llamar a {paciente} y ofrecerle {espacio}","fecha":"${manana}","hora":"08:00"}]</ecognia>`;
    await di('¿quién faltó ese día?');
    await expect(eco.getByText('Crear estas 2 tareas para ti')).toBeVisible();
    await expect(eco.getByText('Seguí la guía «Cuando alguien falte a su cita»')).toBeVisible();
    const filas = await eco.getByText(new RegExp(`^Llamar a (Amatista|Turmalina) Ficticio${x} y ofrecerle .+[ap]\\. m\\.$`)).allTextContents();
    expect(filas).toHaveLength(2);
    expect(new Set(filas.map((f) => f.split('ofrecerle')[1])).size, 'un espacio distinto a cada quien').toBe(2);
    expect(recibido).toHaveLength(1);
    expect(recibido[0]).toContain('Prefiero las tareas a las 8 de la mañana');
    expect(recibido[0]).toContain('Cuando alguien falte a su cita');
    expect(recibido[0]).not.toMatch(/Amatista|Turmalina/);
    await eco.getByRole('button', { name: 'No, déjalo' }).click();

    // Verlo y borrarlo
    await di('¿qué recuerdas de mí?');
    await eco.getByRole('button', { name: 'Ver lo que recuerdo' }).last().click();
    const mem = page.getByRole('dialog', { name: 'Lo que recuerdo de ti' });
    await mem.getByRole('textbox', { name: 'Algo nuevo' }).fill('Contéstame corto');
    await mem.getByRole('button', { name: 'Recordar' }).click();
    await expect(mem.getByRole('listitem')).toHaveCount(2);
    await mem.getByRole('button', { name: 'Olvidar «Prefiero las tareas a las 8 de la mañana»' }).click();
    await expect(mem.getByRole('listitem')).toHaveCount(1);
    await expect(mem.getByText('Contéstame corto')).toBeVisible();
  } finally {
    for (const r of (await s.leer('eco/memoria')).recuerdos) await hace({ que: 'recuerdo_olvidar', id: r.id });
    for (const g of (await s.leer('eco/admin/guias')).guias) await s.enviar('eco/admin/guia_quitar', { id: g.id });
    await s.enviar('eco/admin/ia', AJUSTES);
    for (const id of citas) await s.enviar('agenda/eliminar', { id, motivo: 'Limpieza' });
    if (pacientes.length) await s.enviar('pacientes/papelera', { ids: pacientes, motivo: 'Limpieza' });
    await s.enviar('items/eliminar', { ids: [item], motivo: 'Limpieza de la prueba e2e de Eco' });
  }
});
