/**
 * Flujo 69 · Hablarle a Eco sin descargar nada. El micrófono es de mentira (dice las grabaciones de e2e/audios) y ElevenLabs también
 * (127.0.0.1:4700): contesta lo que diría de cada una. Sin clave o si falla, sigue el dictado del navegador, aquí fingido.
 */
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { entrar, sesion } from './api';

test.use({ permissions: ['microphone'], launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } });
const audio = (n: string) => readFileSync(join(__dirname, '../audios', `${n}.mp3`)).toString('base64');

let dira = '', estado = 200;
const oidos: number[] = [];
const falso = createServer((q, r) => {
  const partes: Buffer[] = [];
  q.on('data', (b: Buffer) => partes.push(b)).on('end', () => {
    if (!q.url?.startsWith('/v1/speech-to-text')) return void r.writeHead(404).end('{}');
    oidos.push(Buffer.concat(partes).length);
    r.writeHead(estado, { 'Content-Type': 'application/json' }).end(JSON.stringify({ text: dira }));
  });
});
test.beforeAll(async () => { await new Promise<void>((ok) => { falso.listen(4700, '127.0.0.1', ok); }); });
test.afterAll(() => void falso.close());
test.beforeEach(() => { estado = 200; oidos.length = 0; });

/** El dictado del navegador: al tocar, «oye» lo que haya en `__dicta` y termina solo. */
const dictadoFalso = (page: Page) => page.addInitScript(() => {
  class Dictado {
    onstart?: () => void; onresult?: (e: unknown) => void; onend?: () => void; onerror?: (e: unknown) => void;
    start() {
      const t = (window as unknown as { __dicta: string }).__dicta;
      this.onstart?.();
      // «mudo»: un navegador que oye y nunca avisa que terminó
      if (t === 'mudo') return void setTimeout(() => this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: 'qué citas quedan' } }] }), 300);
      setTimeout(() => { if (t) this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: t } }] }); else this.onerror?.({ error: 'no-speech' }); this.onend?.(); }, 600);
    }
    stop() { /* no avisa */ }
    abort() { /* nada */ }
  }
  Object.assign(window, { SpeechRecognition: Dictado, webkitSpeechRecognition: Dictado });
});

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
  const s = await sesion(request), { ajustes } = await s.leer('eco/admin/voz'), hechas: { deshacer: unknown }[] = [], bajado: string[] = [];
  page.on('response', async (r) => { if (r.url().endsWith('/api/eco/hacer') && r.ok()) hechas.push(await r.json()); });
  page.on('request', (r) => { if (/\/oido\//.test(new URL(r.url()).pathname)) bajado.push(r.url()); });
  await s.enviar('eco/admin/voz', { ...ajustes, clave: 'sk_de_mentira' });
  await microfonoFalso(page);
  await entrar(page);
  await page.goto('/tareas');
  await page.getByRole('button', { name: 'Preguntarle a Eco' }).click();
  const eco = page.getByRole('dialog', { name: 'Eco' }), micro = eco.getByRole('button', { name: 'Hablarle a Eco' });
  const DICE: Record<string, string> = { 'citas-hoy': '¿Cuántas citas quedan hoy?', recordar: 'Recuérdame llamar al laboratorio mañana a las 9.', no: 'No.', 'si-hazlo': 'Sí, hazlo.' };
  const di = async (n: string) => { dira = DICE[n] ?? ''; await page.evaluate((b) => { (window as unknown as { __dice: string }).__dice = b; }, n && audio(n)); await micro.click(); await expect(eco.getByText('Te escucho.')).toBeVisible(); };
  try {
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
    expect(oidos, 'solo lo que se dijo: ni el silencio ni lo cancelado').toHaveLength(5);
    expect(bajado, 'no se descarga nada').toEqual([]);
  } finally {
    for (const h of hechas) if (h.deshacer) await s.enviar('eco/hacer', { deshacer: h.deshacer });
    await s.enviar('eco/admin/voz', { ...ajustes, quitar_clave: true });
  }
});

test('sin permiso lo explica, y apagado en Configuraciones no hay micrófono', async ({ page, request }) => {
  const s = await sesion(request), { ajustes } = await s.leer('eco/admin/voz');
  await s.enviar('eco/admin/voz', { ...ajustes, clave: 'sk_de_mentira' });
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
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
  } finally { await s.enviar('eco/admin/voz', { ...ajustes, quitar_clave: true }); }
});

test('sin clave usa el dictado del navegador, y si ElevenLabs falla también', async ({ page, request }) => {
  const s = await sesion(request), { ajustes } = await s.leer('eco/admin/voz');
  await microfonoFalso(page); await dictadoFalso(page);
  await entrar(page);
  await page.goto('/tareas');
  const eco = page.getByRole('dialog', { name: 'Eco' }), micro = eco.getByRole('button', { name: 'Hablarle a Eco' });
  const abrir = () => page.getByRole('button', { name: 'Preguntarle a Eco' }).click();
  const dicta = (t: string) => page.evaluate((x) => { (window as unknown as { __dicta: string }).__dicta = x; }, t);
  try {
    await abrir();
    await expect(eco.getByText(/lo pasa a texto tu navegador/)).toBeVisible();
    await dicta('cuántas citas quedan hoy');
    await micro.click();
    await expect(eco.getByText('cuántas citas quedan hoy')).toBeVisible();
    await dicta('');
    await micro.click();
    await expect(eco.getByText('No te oí.')).toBeVisible();
    await dicta('mudo');
    await micro.click();
    await expect(eco.getByText('Te escucho.')).toBeVisible();
    await page.waitForTimeout(500);
    await eco.getByRole('button', { name: 'Terminar de hablar' }).click();
    await expect(eco.getByText('qué citas quedan')).toBeVisible();
    expect(oidos).toHaveLength(0);

    // Con clave, pero la cuenta se quedó sin saldo
    await s.enviar('eco/admin/voz', { ...ajustes, clave: 'sk_de_mentira' });
    estado = 402;
    await page.reload(); await abrir();
    await expect(eco.getByText(/lo pasa a texto ElevenLabs/)).toBeVisible();
    await page.evaluate((b) => { (window as unknown as { __dice: string }).__dice = b; }, audio('citas-hoy'));
    await micro.click();
    await expect(eco.getByText(/dilo otra vez: ahora te entiende el navegador/)).toBeVisible({ timeout: 20_000 });
    await dicta('cuántas citas quedan mañana');
    await micro.click();
    await expect(eco.getByText('cuántas citas quedan mañana')).toBeVisible();
    expect(oidos).toHaveLength(1);

    // En Configuraciones se ve por qué falló, y se puede dejar en «Solo gratis»
    await page.goto('/configuracion/inteligencia?s=asistente');
    await page.getByRole('tab', { name: 'Voz y nombre' }).click();
    await expect(page.getByText(/no le queda saldo/)).toBeVisible();
    await page.getByRole('radio', { name: 'Solo gratis' }).click();
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect.poll(async () => (await s.leer('eco/admin/voz')).ajustes.oido_motor).toBe('gratis');
  } finally { await s.enviar('eco/admin/voz', { ...ajustes, quitar_clave: true }); }
});
