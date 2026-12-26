/**
 * pacs-e1 · Imágenes que acompañan el informe: el modal ofrece los 3 collages o las 12 imágenes originales (miniaturas,
 * casillas, .zip con más de 10) o solo el informe; lo que pasa del tope del correo no se corta en silencio (413 o por el
 * enlace seguro); una imagen ajena al informe firmado se rechaza; por WhatsApp sin API, abrir wa.me no entrega: hay que
 * confirmarlo. Datos ficticios (PNG generados aquí).
 */
import { deflateSync, crc32 } from 'node:zlib';
import { randomBytes } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { entrar, sesion, type Sesion } from './api';

const MED = 9001;

/** PNG RGB válido (sin compresión si `ruido`, para que pese lo que se pide). */
function png(w: number, h: number, ruido = false): Buffer {
  const fila = 1 + w * 3, crudo = Buffer.alloc(fila * h);
  if (ruido) randomBytes(crudo.length).copy(crudo);
  for (let y = 0; y < h; y++) crudo[y * fila] = 0;
  const trozo = (t: string, d: Buffer) => { const td = Buffer.concat([Buffer.from(t), d]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(d.length); c.writeUInt32BE(crc32(td) >>> 0); return Buffer.concat([n, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', ihdr), trozo('IDAT', deflateSync(crudo, { level: ruido ? 0 : 9 })), trozo('IEND', Buffer.alloc(0))]);
}

async function estudioFirmado(s: Sesion, request: APIRequestContext, paciente: number, imagenes: Buffer[], collages: number) {
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: paciente, modalidad: 'ECO', tipo_estudio: 'Ecografía abdominal (prueba e1)' });
  for (const [n, b] of imagenes.entries()) {
    const r = await request.post('/api/pacs/subir', { headers: s.headers, multipart: { estudio_id: String(e.id), imagen: { name: `img${n + 1}.png`, mimeType: 'image/png', buffer: b } } });
    expect(r.status(), await r.text()).toBe(200);
  }
  for (let n = 1; n <= collages; n++) {
    const r = await request.post('/api/pacs/collage', { headers: s.headers, multipart: { estudio_id: String(e.id), receta: '{}', nombre: `Collage ${n}`,
      imagen: { name: `collage${n}.png`, mimeType: 'image/png', buffer: png(40, 30) } } });
    expect(r.status(), await r.text()).toBe(200);
  }
  await s.enviar('pacs/guardar_informe', { estudio_id: e.id, medico_firmante_id: MED, finalizar: true, hallazgos: '<p>Sin hallazgos (prueba).</p>', conclusion: '<p>Normal.</p>' });
  const qr = (await s.leer<{ qr: string }>(`pacs/pdf_ctx?id=${e.id}`)).qr;
  const pdf = Buffer.from(`%PDF-1.3\n/Keywords (ecognia-pacs:${qr})\n${'% relleno\n'.repeat(40)}%%EOF\n`, 'latin1').toString('base64');
  return { id: e.id, adjuntos: [{ b64: pdf, nombre: 'informe.pdf' }] };
}

test('pacs-e1: collages, todas las imágenes, tope sin cortes y WhatsApp confirmado', async ({ page, request }) => {
  test.setTimeout(120_000);
  const s = await sesion(request);
  const a = await estudioFirmado(s, request, 2, Array.from({ length: 12 }, () => png(8, 8)), 3);
  const d = await s.leer(`pacs/envio?id=${a.id}`);
  const est = d.estudios.find((x: { id: number }) => x.id === a.id);
  expect(est.collages).toHaveLength(3);
  expect(est.imagenes).toHaveLength(12);
  expect(d.modoImagenes).toBe('collages');

  const base = { estudios: [a.id], canal: 'email', email: 'paciente@ejemplo.test', adjuntos: a.adjuntos };
  // Una imagen que no es del informe firmado: 409, nunca se cambia por otra
  await s.enviar('pacs/enviar', { ...base, modo: 'imagenes', archivos: [est.imagenes[0].id, 999999] }, 409);
  // Un HTML con la marca no pasa por PDF (PAC-12): se rechaza antes de mandar nada
  await s.enviar('pacs/enviar', { ...base, modo: 'ninguna', adjuntos: [{ b64: Buffer.from(`<html>ecognia-pacs:x${' '.repeat(400)}</html>%%EOF`).toString('base64'), nombre: 'x.pdf' }] }, 400);

  // Tres imágenes de ~7,5 MB: pasan del tope de 20 MB → 413 con el peso; por el enlace seguro sí sigue
  const b = await estudioFirmado(s, request, 3, [png(1600, 1560, true), png(1600, 1560, true), png(1600, 1560, true)], 0);
  const grande = { estudios: [b.id], canal: 'email', email: 'paciente@ejemplo.test', adjuntos: b.adjuntos, modo: 'imagenes' };
  const r413 = await request.post('/api/pacs/enviar', { headers: s.headers, data: grande });
  expect(r413.status()).toBe(413);
  expect(await r413.text()).toContain('enlace seguro');
  const rEnlace = await request.post('/api/pacs/enviar', { headers: s.headers, data: { ...grande, por_enlace: true } });
  expect(rEnlace.status(), await rEnlace.text()).not.toBe(413); // sin SMTP en pruebas responde 422 del correo, ya pasada la regla del tope

  // WhatsApp sin API: abre wa.me, pero no entrega hasta confirmar (PAC-17)
  const w = await s.enviar<{ abrir: string; confirmarWhatsapp: { estudios: number[]; telefono: string } }>('pacs/enviar', { estudios: [a.id], canal: 'whatsapp', telefono: '8095550101' });
  expect(w.abrir).toContain('wa.me/');
  expect(w.confirmarWhatsapp?.estudios).toEqual([a.id]);
  expect((await s.leer<{ estado: string }>(`pacs/estudio?id=${a.id}`)).estado).not.toBe('entregado');
  await s.enviar('pacs/whatsapp_enviado', { ...w.confirmarWhatsapp, telefono: '8095559999' }, 409); // otro teléfono: no se abrió
  await s.enviar('pacs/whatsapp_enviado', w.confirmarWhatsapp);
  await s.enviar('pacs/whatsapp_enviado', w.confirmarWhatsapp); // repetir no duplica la entrega
  expect((await s.leer<{ estado: string }>(`pacs/estudio?id=${a.id}`)).estado).toBe('entregado');
  const act = await s.leer<{ items: { tipo: string }[] }>(`pacs/actividad?id=${a.id}`);
  expect(act.items.filter((i) => i.tipo === 'whatsapp')).toHaveLength(1);

  // En pantalla: los 3 collages marcados; las 12 imágenes con miniatura, casilla y la opción de .zip
  await page.setViewportSize({ width: 1440, height: 1000 });
  await entrar(page);
  await page.goto(`/pacs/${a.id}`);
  await page.getByRole('button', { name: 'Enviar informe', exact: true }).click();
  const modal = page.getByRole('dialog');
  await modal.getByRole('radio', { name: 'Correo' }).click();
  // Solo este estudio (las corridas anteriores dejan otros del mismo paciente y día)
  const filas = modal.getByRole('group', { name: /^Estudio/ }).locator('label');
  for (const f of await filas.all()) if (!(await f.textContent())?.includes(est.numero)) await f.getByRole('checkbox').uncheck();
  await expect(modal.getByRole('radio', { name: /Collages \(3\)/ })).toBeVisible();
  const casillas = modal.getByRole('list', { name: 'Archivos que se adjuntan' }).getByRole('checkbox');
  await expect(casillas).toHaveCount(3);
  await modal.getByRole('radio', { name: /Todas las imágenes \(12\)/ }).click();
  await expect(casillas).toHaveCount(12);
  await expect(modal.getByText('Juntarlas en un solo .zip')).toBeVisible();
  await modal.getByRole('button', { name: 'Quitar todas' }).click();
  await expect(modal.getByText(/^0 de 12/)).toBeVisible();
  await modal.getByRole('radio', { name: 'Solo el informe' }).click();
  await expect(casillas).toHaveCount(0);
});
