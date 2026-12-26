/**
 * Flujo 64 · eco-9: el nombre, la personalidad y la voz de Eco. Cambian en todas partes al guardar; los recorridos suenan con la
 * voz gratuita ya grabada y, si se enciende ElevenLabs (aquí de MENTIRA, 127.0.0.1:4700), con la suya, y al fallar sigue la
 * gratuita. Deja todo como estaba.
 */
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { expect, test, type Page } from '@playwright/test';
import { PASOS_RECORRIDO, VOZ_DE_FABRICA, huellaDicho, introRecorrido, paraDecir } from '@ecovita/shared';
import { entrar, sesion } from './api';

// Una voz distinta en cada corrida: lo ya leído queda guardado y no se vuelve a pedir
const VOZ = `e2evoz${Date.now()}`, AUDIO = readFileSync(new URL(`../../apps/web/public/dichos/ef_dora/${huellaDicho(paraDecir(introRecorrido('agenda')))}.mp3`, `file://${__filename}`));
const leido: { ruta: string; clave: string; texto: string }[] = [];
let falso: Server, cae = false;
test.beforeAll(async () => {
  falso = createServer((req, res) => {
    let c = '';
    req.on('data', (x) => { c += x; }).on('end', () => {
      if (req.url!.startsWith('/v2/voices')) return void res.setHeader('content-type', 'application/json').end(JSON.stringify({ voices: [{ voice_id: VOZ, name: 'Voz ficticia', labels: { gender: 'female', accent: 'latino' } }] }));
      leido.push({ ruta: req.url!, clave: String(req.headers['xi-api-key']), texto: (JSON.parse(c) as { text: string }).text });
      if (cae) return void res.writeHead(402).end('{}');
      res.setHeader('content-type', 'audio/mpeg').end(AUDIO);
    });
  });
  await new Promise<void>((ok) => { falso.listen(4700, '127.0.0.1', ok); });
});
test.afterAll(async () => { falso.closeAllConnections(); await new Promise((ok) => { falso.close(ok); }); });

const preparar = async (page: Page) => {
  await entrar(page);
  const t = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(t, () => t.click());
};
const recorrer = async (page: Page, nombre: string) => {
  await page.getByRole('button', { name: `Preguntarle a ${nombre}` }).click();
  const eco = page.getByRole('dialog', { name: nombre });
  await eco.getByRole('radio', { name: 'Recorridos' }).click();
  await eco.getByRole('searchbox', { name: 'Buscar un recorrido' }).fill('agen');
  // Por su clave: si ya se hizo, el botón también dice «Ya lo viste»
  await eco.locator('[data-recorrido="agenda"]').click();
  const panel = page.locator('[data-eco-recorrido="agenda"] [data-eco-panel]');
  await expect(panel.getByRole('button', { name: 'Empezar', exact: true })).toBeVisible();
  return panel;
};

test('cambia de nombre y de voz en todas partes, con ElevenLabs y con respaldo', async ({ page, request }) => {
  test.setTimeout(90_000);
  const s = await sesion(request), medico = await sesion(request, 'e2e-medico'), fabrica = { ...VOZ_DE_FABRICA, clave: '', quitar_clave: true };
  await s.enviar('eco/admin/voz', fabrica);
  const ir = async () => { await page.goto('/configuracion/inteligencia?s=asistente'); await page.getByRole('tab', { name: 'Voz y nombre' }).click(); };
  const grabado = (t: string) => page.waitForResponse((r) => r.url().endsWith(`/dichos/ef_dora/${huellaDicho(paraDecir(t))}.mp3`) && r.ok());
  try {
    await preparar(page);
    await ir();
    await page.getByRole('radio', { name: /^Aura/ }).click();
    const nombre = page.getByRole('textbox', { name: 'Nombre' });
    await expect(nombre).toHaveValue('Aura');
    await nombre.fill('4');
    await expect(page.getByText('al menos 2 letras', { exact: false })).toBeVisible();
    await nombre.fill('Aura');
    await Promise.all([grabado('Hola, soy Aura. Estoy aquí para ayudarte con la agenda, los pacientes y lo que necesites.'), page.getByRole('button', { name: 'Escuchar' }).click()]);
    // Una sigla a medias: dice cuál es y lleva a ella aunque la lista esté cerrada; una fila vacía no estorba
    const guardar = page.getByRole('button', { name: 'Guardar', exact: true });
    await page.getByText('Cómo dice las siglas').click();
    await page.getByRole('button', { name: 'Agregar sigla' }).click();
    await page.getByRole('button', { name: 'Agregar sigla' }).click();
    await page.getByRole('textbox', { name: 'Sigla 18', exact: true }).fill('EKG');
    await page.getByText('Cómo dice las siglas').click();
    await guardar.click();
    await expect(page.getByText('falta cómo se dice «EKG»')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Cómo se dice EKG' })).toBeFocused();
    await page.keyboard.type('e ka ge');
    await guardar.click();
    await expect(page.getByText('Desde ahora se llama Aura')).toBeVisible();
    // Se llama Aura en la cabecera, en su pantalla y en lo que contesta
    await expect(page.getByRole('button', { name: 'Preguntarle a Aura' })).toBeVisible();
    expect((await medico.leer('eco/identidad')).nombre).toBe('Aura');
    expect((await medico.enviar('eco/preguntar', { texto: 'Aura, ¿quién eres?', pagina: '/' })).voz).toContain('Aura');

    let panel = await recorrer(page, 'Aura');
    await Promise.all([grabado(introRecorrido('agenda')), panel.getByRole('button', { name: 'Leer en voz alta' }).click()]);
    const [, titulo, texto] = PASOS_RECORRIDO.agenda[0]!;
    await Promise.all([grabado(`${titulo}. ${texto}`), panel.getByRole('button', { name: 'Empezar', exact: true }).click()]);
    await panel.getByRole('button', { name: 'Salir del recorrido' }).click();
    expect(leido).toHaveLength(0);

    // ElevenLabs: la clave se pega, trae las voces y no vuelve a la pantalla
    await ir();
    await page.getByRole('radio', { name: 'ElevenLabs' }).click();
    await page.getByLabel('Clave de ElevenLabs').fill('sk_ficticia_e2e');
    await page.getByRole('button', { name: 'Traer mis voces' }).click();
    await page.getByRole('combobox', { name: 'Voz de Aura' }).click();
    await page.getByRole('option', { name: /Voz ficticia/ }).click();
    await page.getByRole('button', { name: 'Escuchar' }).click();
    await expect.poll(() => leido.length).toBe(1);
    expect(leido[0]).toMatchObject({ clave: 'sk_ficticia_e2e', texto: expect.stringContaining('soy Aura') as string });
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.getByText('Guardado.')).toBeVisible();
    expect(JSON.stringify([await s.leer('eco/admin/voz'), await medico.leer('eco/identidad')])).not.toContain('sk_ficticia');
    await expect(page.getByLabel('Clave de ElevenLabs')).toHaveValue('');
    await medico.enviar('eco/admin/voz', fabrica, 403);
    await medico.enviar('eco/voz', { texto: 'Un texto cualquiera', firma: 'inventada-por-mi' }, 403);

    panel = await recorrer(page, 'Aura');
    await panel.getByRole('button', { name: 'Leer en voz alta' }).click();
    await expect.poll(() => leido.some((x) => x.texto === paraDecir(introRecorrido('agenda')))).toBe(true);
    // Sin saldo: sigue la voz gratuita sin que la persona haga nada
    cae = true;
    await Promise.all([grabado(`${titulo}. ${texto}`), panel.getByRole('button', { name: 'Empezar', exact: true }).click()]);
  } finally {
    await s.enviar('eco/admin/voz', fabrica);
  }
});
