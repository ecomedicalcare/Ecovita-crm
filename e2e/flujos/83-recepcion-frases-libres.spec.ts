/**
 * Flujo 83 · Plan de mejoras de la IA, ronda 4: la recepcionista entiende frases libres con una IA (4600) de MENTIRA. Se prueba en
 * Configuración estando apagada; encendida, solo la frase que las reglas no entienden sale, tapada; una emergencia que vio la IA
 * manda al 911, y si la IA falla contestan las reglas. Todo ficticio; al terminar queda apagada.
 */
import { createServer, type Server } from 'node:http';
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

const sufijo = Date.now().toString().slice(-6), ABDOMINAL = `Sonografía abdominal ${sufijo}`, TORAX = `Radiografía de tórax ${sufijo}`;
const ids: number[] = [], aLaIa: string[] = [];
let ia: Server, falla = false;
const interpreta = (c: string) => {
  const { system, messages } = JSON.parse(c), todo = typeof system === 'string' ? system : system.map((x: { text: string }) => x.text).join(''), dicho = JSON.stringify(messages);
  const id = Number(new RegExp(`(\\d+) \\| ${ABDOMINAL}`).exec(todo)?.[1] ?? 0);
  const r = { tema: 'ninguno', servicios: [] as number[], seguro: false, fecha: '', hora: '', turno: '' };
  if (dicho.includes('morado')) return { ...r, tema: 'emergencia' };
  if (dicho.includes('barriga')) return { ...r, tema: 'reservar', servicios: [id], seguro: true, turno: dicho.includes('temprano') ? 'manana' : '' };
  return r;
};
const ajustes = { saludo: '', usuario_id: 0 };

test.use({ extraHTTPHeaders: { 'x-forwarded-for': `10.83.${Number(sufijo) % 250}.${Math.floor(Number(sufijo) / 250) % 250}` } });
test.describe.configure({ mode: 'serial' });
test.beforeAll(async ({ request }) => {
  ia = createServer((req, res) => {
    let c = '';
    req.on('data', (x) => { c += x; }).on('end', () => {
      aLaIa.push(c);
      if (falla) return void res.writeHead(500, { 'content-type': 'application/json' }).end('{"type":"error","error":{"type":"api_error","message":"caida"}}');
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'x', content: [{ type: 'text', text: JSON.stringify(interpreta(c)) }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 900, output_tokens: 40 } }));
    });
  });
  await new Promise<void>((ok) => { ia.listen(4600, '127.0.0.1', ok); });
  const s = await sesion(request);
  const cat = await s.enviar('items/guardar_categoria', { nombre: `Frases E2E ${sufijo}`, tipo_item: 'servicio' }), uni = await s.enviar('items/guardar_unidad', { nombre: `Estudio frases ${sufijo}`, abreviatura: 'est' });
  for (const nombre of [ABDOMINAL, TORAX]) ids.push((await s.enviar('items/guardar', { nombre, tipo_item: 'servicio', categoria_id: cat.id, unidad_id: uni.id, precio: 2500, duracion_minutos: 30, web_visible: true, web_categoria: 'Frases E2E', web_preparacion: 'Venga en ayunas.' })).id);
  await s.enviar('configuracion/guardar_seccion', { tab: 'ia', ajustes: { ia_proveedor: 'claude', anthropic_api_key: 'clave-ficticia-e2e', ia_respaldo: '' } });
  await s.enviar('eco/admin/recepcion', { ...ajustes, activa: false, ia: false });
});
test.afterAll(async ({ request }) => {
  const s = await sesion(request);
  await s.enviar('eco/admin/recepcion', { ...ajustes, activa: false, ia: false });
  if (ids.length) await s.enviar('items/eliminar', { ids, motivo: 'Limpieza de la prueba e2e de las frases libres' });
  ia.closeAllConnections();
  await new Promise((ok) => { ia.close(ok); });
});

test('se conversa con ella en Configuración antes de encenderla', async ({ page, request }) => {
  await entrar(page);
  const antes = (await (await sesion(request)).leer('eco/admin/recepcion')).resumen;
  await page.goto('/configuracion/inteligencia?s=asistente');
  const pest = page.getByRole('tab', { name: 'Recepcionista' });
  await expect(async () => { await pest.click(); await expect(pest).toHaveAttribute('aria-selected', 'true', { timeout: 1500 }); }).toPass();
  await expect(page.getByRole('checkbox', { name: 'La IA ayuda a entender frases libres' })).not.toBeChecked();
  const z = page.getByRole('region', { name: 'Probar la recepcionista' }), caja = z.getByLabel('Pregunta de prueba');
  const decir = async (t: string) => { await caja.fill(t); await z.getByRole('button', { name: 'Preguntar' }).click(); await expect(z.getByRole('log')).toHaveAttribute('aria-busy', 'false'); };
  // Sin IA, la frase se queda sin servicio; con ella, sí
  await decir(`algo para la barriga, soy Marta Ficticia, 809-555-0147`);
  await expect(z.getByText(/Entendió con la IA/)).toHaveCount(0);
  expect(aLaIa).toHaveLength(0);
  await z.getByText('Usar la IA en esta prueba').click();
  await decir(`algo para la barriga temprano, soy Marta Ficticia, 809-555-0147`);
  await expect(z.getByText(`Entendió con la IA · Pide una cita · ${ABDOMINAL} · en la mañana`)).toBeVisible();
  expect(aLaIa).toHaveLength(1);
  expect(aLaIa[0]).not.toMatch(/809-555-0147|Ficticia/);
  await z.getByRole('button', { name: /^Reservar el/ }).first().click();
  await expect(page.getByText('Es una prueba: aquí no se reserva.').first()).toBeVisible();
  await expect(page).toHaveURL(/configuracion/);
  await z.getByRole('button', { name: 'Pasar las frases' }).click();
  await expect(z.getByText(/^\d+ de 30 frases bien$/)).toBeVisible({ timeout: 30_000 });
  expect((await (await sesion(request)).leer('eco/admin/recepcion')).resumen).toEqual(antes);
});

test('encendida, entiende al paciente; si la IA cae, contestan las reglas', async ({ page, request }) => {
  await (await sesion(request)).enviar('eco/admin/recepcion', { ...ajustes, activa: true, ia: true });
  await page.goto('/reservar?ayuda=1');
  const p = page.getByRole('dialog', { name: 'Recepcionista en línea' });
  await expect(p.getByText('Una inteligencia artificial puede ayudar a entender lo que escribe.')).toBeVisible({ timeout: 20_000 });
  const decir = async (t: string) => { await p.getByLabel('Escriba su pregunta').fill(t); await p.getByRole('button', { name: 'Enviar' }).click(); await expect(p.getByRole('log')).toHaveAttribute('aria-busy', 'false'); };
  const n = aLaIa.length;
  await decir('¿Cuál es su horario?');
  expect(aLaIa).toHaveLength(n);
  await decir('mi abuelo se puso morado y no responde');
  await expect(p.getByRole('link', { name: 'Llamar al 911' })).toBeVisible();
  falla = true;
  await decir('por dónde les queda el metro');
  await expect(p.getByRole('alert')).toHaveCount(1); // solo el de la emergencia: la falla no se le enseña al paciente
  falla = false;
  await decir('Mi mamá necesita algo para la barriga, pero temprano');
  await p.getByRole('button', { name: /^Reservar el/ }).first().click();
  await expect(page.getByText(ABDOMINAL).first()).toBeVisible();
});

test('probarla y pasar las frases es solo del superadministrador', async ({ request }) => {
  const medico = await sesion(request, 'e2e-medico');
  for (const a of ['recepcion_probar', 'recepcion_banco']) expect((await request.post(`/api/eco/admin/${a}`, { headers: medico.headers, data: { texto: 'hola' } })).status()).toBe(403);
});
