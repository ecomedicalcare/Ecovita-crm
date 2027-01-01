/**
 * Flujo 69 · eco-13: hablarle a Eco. El micrófono es de mentira (dice grabaciones hechas con la voz gratuita, e2e/audios) y el modelo
 * que entiende es el de verdad. La voz nunca sale del equipo: ninguna petición lleva audio.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { entrar, sesion } from './api';

test.use({ permissions: ['microphone'], launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } });
const audio = (n: string) => readFileSync(join(__dirname, '../audios', `${n}.mp3`)).toString('base64');

/** El próximo toque al micrófono «dice» lo que haya en `__dice` (base64), después de un instante de silencio. */
const microfonoFalso = (page: Page) => page.addInitScript(() => {
  navigator.mediaDevices.getUserMedia = async () => {
    const w = window as unknown as { __dice: string }, ctx = new AudioContext(), sale = ctx.createMediaStreamDestination();
    if (w.__dice) {
      const b = await ctx.decodeAudioData(Uint8Array.from(atob(w.__dice), (c) => c.charCodeAt(0)).buffer), f = ctx.createBufferSource();
      f.buffer = b; f.connect(sale); f.start(ctx.currentTime + 0.5);
    }
    return sale.stream;
  };
});

test('se le pregunta, pide lo que cambia algo con «sí, hazlo», y con «no» no hace nada', async ({ page, request }) => {
  test.setTimeout(120_000);
  const s = await sesion(request), hechas: { deshacer: unknown }[] = [], salio: string[] = [];
  page.on('response', async (r) => { if (r.url().endsWith('/api/eco/hacer') && r.ok()) hechas.push(await r.json()); });
  page.on('request', (r) => { if (r.method() !== 'GET') salio.push(`${r.headers()['content-type'] ?? ''} ${r.postDataBuffer()?.length ?? 0} ${r.url()}`); });
  await microfonoFalso(page);
  await entrar(page);
  await page.goto('/tareas');
  await page.getByRole('button', { name: 'Preguntarle a Eco' }).click();
  const eco = page.getByRole('dialog', { name: 'Eco' }), micro = eco.getByRole('button', { name: 'Hablarle a Eco' });
  const di = async (n: string) => { await page.evaluate((b) => { (window as unknown as { __dice: string }).__dice = b; }, n && audio(n)); await micro.click(); await expect(eco.getByText('Te escucho.')).toBeVisible(); };
  try {
    // La primera vez pregunta antes de descargar
    await micro.click();
    await expect(eco.getByText(/se descargan 7\d MB una sola vez/)).toBeVisible();
    await eco.getByRole('button', { name: 'Ahora no' }).click();
    await micro.click();
    await eco.getByRole('button', { name: 'Descargar' }).click();
    await expect(eco.getByText('Listo. Toca el micrófono y háblame.')).toBeVisible({ timeout: 40_000 });

    await di('citas-hoy');
    await expect(eco.getByText('¿Cuántas citas quedan hoy?')).toBeVisible({ timeout: 20_000 });

    await di('recordar');
    await expect(eco.getByRole('button', { name: 'Sí, hazlo' })).toBeVisible({ timeout: 20_000 });
    await expect(eco.getByText(/llamar al laboratorio mañana a las 9/i).first()).toBeVisible();
    // Lo que se oye mal o a medias nunca lo hace
    // y un «no» corto se oye aunque el equipo vaya lento (las revisiones del micrófono llegan cada 150 ms en vez de cada 60)
    const lento = await page.evaluate(() => window.setInterval(() => { const t = performance.now(); while (performance.now() - t < 140); }, 150));
    await di('no');
    await expect(eco.getByText('Está bien, no hice nada.')).toBeVisible({ timeout: 20_000 });
    await page.evaluate((x) => window.clearInterval(x), lento);
    expect(hechas).toHaveLength(0);
    await di('recordar');
    await expect(eco.getByRole('button', { name: 'Sí, hazlo' })).toBeVisible({ timeout: 20_000 });
    await di('si-hazlo');
    await expect.poll(() => hechas.length, { timeout: 20_000 }).toBe(1);

    // Nadie habla: lo dice y el micrófono se apaga solo
    await di('');
    await expect(eco.getByText('No te oí.')).toBeVisible({ timeout: 12_000 });
    await expect(micro).toBeEnabled();
    // Escribir mientras escucha lo cancela
    await di('');
    await eco.getByRole('textbox', { name: 'Escribe tu pregunta' }).fill('hola');
    await expect(eco.getByText('Te escucho.')).toHaveCount(0);
    // Tocar otra cosa también apaga el micrófono
    await di('');
    await eco.getByRole('radio', { name: 'Recorridos' }).click();
    await expect(eco.getByText('Te escucho.')).toHaveCount(0);
    await expect(eco.getByRole('button', { name: 'Terminar de hablar' })).toHaveCount(0);
    await eco.getByRole('radio', { name: 'Chat' }).click();
    expect(salio.filter((x) => /audio|octet|multipart/.test(x) || Number(x.split(' ').at(-2)) > 5000), 'nada con audio sale del equipo').toEqual([]);
  } finally {
    for (const h of hechas) if (h.deshacer) await s.enviar('eco/hacer', { deshacer: h.deshacer });
  }
});

test('sin permiso lo explica, y apagado en Configuraciones no hay micrófono', async ({ page, request }) => {
  const s = await sesion(request), { ajustes } = await s.leer('eco/admin/voz');
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
  // Como si ya estuviera descargado
  await page.addInitScript(() => { const abre = caches.open.bind(caches); caches.open = async (n) => (n.startsWith('eco-oido-') ? ({ match: async () => new Response('x') } as unknown as Cache) : abre(n)); });
  await entrar(page);
  await page.goto('/tareas');
  await page.getByRole('button', { name: 'Preguntarle a Eco' }).click();
  const eco = page.getByRole('dialog', { name: 'Eco' });
  await eco.getByRole('button', { name: 'Hablarle a Eco' }).click();
  await expect(eco.getByText('No tengo permiso para usar el micrófono.')).toBeVisible();
  try {
    await s.enviar('eco/admin/voz', { ...ajustes, oido: false });
    await page.reload();
    await page.getByRole('button', { name: 'Preguntarle a Eco' }).click();
    await expect(eco.getByRole('textbox', { name: 'Escribe tu pregunta' })).toBeVisible();
    await expect(eco.getByRole('button', { name: 'Hablarle a Eco' })).toHaveCount(0);
  } finally { await s.enviar('eco/admin/voz', ajustes); }
});
