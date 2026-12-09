/** Flujo 10 · fin-14c (IDOR): la factura se abre por su id público; un UUID ajeno o un id mal formado dan el mismo 404. */
import { expect, test } from '@playwright/test';
import { asegurarCaja, entrar, sesion } from './api';

const lineas = [{ descripcion: 'Consulta', cantidad: 1, precio: 1200, descuento_pct: 0, impuesto_tasa: 0 }];

test('la factura viaja con su id público y lo ajeno no se confirma', async ({ request, page }) => {
  const s = await sesion(request);
  await asegurarCaja(s);
  const v = await s.enviar('ventas/pos_vender', { uuid: crypto.randomUUID(), cliente: { tipo: 'final', nombre: 'Consumidor final' }, lineas, pagos: [{ metodo: 'efectivo', monto: 1200 }] });

  // La lista y el detalle traen el id público (UUID v4); con él se lee el documento, el PDF y se cobra o anula
  const doc = await s.leer(`ventas/documento?id=${v.id}`);
  expect(doc.publicId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect((await s.leer(`ventas/documento?id=${doc.publicId}`)).id).toBe(v.id);
  expect((await s.leer(`ventas/pdf?id=${doc.publicId}`)).doc.numero).toBe(doc.numero);
  expect(doc.cobros[0].publicId).toBeTruthy();
  const lista = await s.leer('ventas/lista?vista=facturas');
  expect(lista.items.find((x: { id: number }) => x.id === v.id)?.publicId).toBe(doc.publicId);

  // Un UUID que no existe, un id con texto o un número con inyección: el mismo 404, sin decir si existe
  const textos = new Set<string>();
  for (const malo of [crypto.randomUUID(), '1 OR 1=1', `${v.id}abc`, '-1']) {
    const r = await request.get(`/api/ventas/pdf?id=${encodeURIComponent(malo)}`, { headers: s.headers });
    expect(r.status(), malo).toBe(404);
    textos.add((await r.json()).error);
  }
  expect(textos.size).toBe(1);
  const anular = await request.post('/api/ventas/anular_cobro', { headers: s.headers, data: { cobro_id: crypto.randomUUID(), motivo: 'prueba' } });
  expect(anular.status()).toBe(404);

  // En la pantalla, un enlace viejo con el número se cambia por el UUID
  await entrar(page);
  await page.goto(`/ventas/${v.id}`);
  await expect(page).toHaveURL(new RegExp(`/ventas/${doc.publicId}$`), { timeout: 20_000 });
  await expect(page.getByRole('heading', { level: 1 })).toContainText(doc.numero);
});
