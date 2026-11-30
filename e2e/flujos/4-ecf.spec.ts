/** Flujo 4 · e-CF: con un certificado ficticio, activar la facturación electrónica, emitir un E32 firmado y enviarlo al simulador de la DGII. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { asegurarCaja, sesion } from './api';

test('emitir y enviar un e-CF', async ({ request }) => {
  const s = await sesion(request);
  const p12 = join(mkdtempSync(join(tmpdir(), 'e2e-')), 'prueba.p12');
  execFileSync('bash', [join(__dirname, '..', 'certificado.sh'), p12, 'clave-ficticia']);
  const cert = await request.post('/api/ecf/certificado', { headers: s.headers, multipart: { archivo: { name: 'prueba.p12', mimeType: 'application/x-pkcs12', buffer: readFileSync(p12) }, clave: 'clave-ficticia' } });
  expect(cert.status(), await cert.text()).toBe(200);

  const ver = await s.enviar('ecf/verificar');
  const fallos = ver.pasos.filter((p: { ok: boolean | null }) => p.ok === false);
  expect(fallos, JSON.stringify(fallos)).toEqual([]);
  await s.enviar('ecf/activar');

  await asegurarCaja(s);
  const e32 = (await s.leer('ventas/catalogo')).tipos.find((t: { codigo: string }) => t.codigo === 'E32')?.id;
  expect(e32, 'el tipo E32 está en el catálogo').toBeTruthy();
  const v = await s.enviar('ventas/pos_vender', { uuid: crypto.randomUUID(), ncf_tipo_id: e32, cliente: { tipo: 'final', nombre: 'Consumidor final' },
    lineas: [{ descripcion: 'Consulta', cantidad: 1, precio: 1000, impuesto_tasa: 18 }], pagos: [{ metodo: 'efectivo', monto: 1180 }] });
  expect(v.ncf).toMatch(/^E32\d{10}$/);

  const xml = await request.get(`/api/ventas/ecf_xml?id=${v.id}`, { headers: s.headers });
  const texto = await xml.text();
  expect(texto).toContain(`<eNCF>${v.ncf}</eNCF>`);
  expect(texto).toContain('<SignatureValue>');
  expect(texto).toContain('<MontoTotal>1180.00</MontoTotal>');

  // Al emitir ya sale hacia la DGII en segundo plano; «Enviar ahora» lo empuja si sigue pendiente
  await expect.poll(async () => {
    const e = (await s.leer(`ventas/documento?id=${v.id}`)).ecf;
    if (e?.estado !== 'aceptado') await request.post('/api/ventas/ecf_enviar', { headers: s.headers, data: { id: v.id } });
    return e?.estado;
  }, { timeout: 20_000, intervals: [500, 1000, 2000] }).toBe('aceptado');
  expect((await s.leer(`ventas/documento?id=${v.id}`)).ecf).toMatchObject({ encf: v.ncf, tipo: '32' });

  // Se vuelve al NCF de papel para que los otros flujos no dependan del orden
  await s.enviar('ecf/desactivar');
});
