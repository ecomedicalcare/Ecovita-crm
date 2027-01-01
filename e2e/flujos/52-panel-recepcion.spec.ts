/**
 * Flujo 52 · con-7 (docs/plan-consultorio.md §4.3): desde el panel de Recepción se marca que alguien llegó y se confirma una
 * cita de mañana, y la Agenda queda igual. Datos FICTICIOS; las dos citas se borran al final.
 */
import { expect, test } from '@playwright/test';
import { entrar, hoy, sesion } from './api';

const letras = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');
const manana = () => new Date(new Date(`${hoy()}T12:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10);

test('marca la llegada y confirma la cita de mañana sin salir del panel', async ({ page, request }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(20_000); // si un paso no se puede dar, la falla dice cuál
  const s = await sesion(request), sufijo = letras();
  const crear = async (apellido: string, fecha: string, costo = 0, hora = '07:00') => (await s.enviar('agenda/guardar', { uuid: crypto.randomUUID(), nombre: 'Panel', apellido, telefono: '809-555-0152', fecha, hora, medico_id: 9001,
    estudios: [{ estudio: 'Consulta general', costo, medico_id: 9001 }], forzar: true })).id as number;
  const deHoy = `Llega ${sufijo}`, deManana = `Confirma ${sufijo}`;
  // Sin hora (00:00) sale primera en «Por llegar», a cualquier hora que corra la prueba
  const a = await crear(deHoy, hoy(), 500, '00:00'), b = await crear(deManana, manana());
  const cita = async (id: number) => (await s.leer(`agenda/cita?id=${id}`)).cita;
  try {
    const terminos = page.getByRole('button', { name: 'Acepto los términos' });
    await page.addLocatorHandler(terminos, () => terminos.click());
    await entrar(page);
    await page.goto('/');
    // «Ver como» es un botón con menú en la fila del período (31-dic-2026)
    await page.getByRole('button', { name: /^Ver como/ }).click();
    await page.getByRole('menuitem', { name: 'Recepción' }).click();
    // Solo lo suyo: los números del centro no salen
    await expect(page.getByRole('heading', { level: 2, name: /^Por cobrar antes de atender/ })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('tab', { name: 'Hoy' })).toHaveCount(0);

    await page.getByRole('button', { name: `Marcar que llegó Panel ${deHoy}` }).click();
    await expect(page.getByText(new RegExp(`${deHoy} está en la sala de espera`))).toBeVisible();
    await expect(page.getByRole('button', { name: `Marcar que llegó Panel ${deHoy}` })).toHaveCount(0);
    expect(await cita(a)).toMatchObject({ estado: 'confirmada' });

    await page.getByRole('button', { name: `Confirmar Panel ${deManana}` }).click();
    await expect(page.getByRole('button', { name: `Confirmar Panel ${deManana}` })).toHaveCount(0);
    expect(await cita(b)).toMatchObject({ estado: 'confirmada' });
    // «Deshacer» la devuelve. El aviso de la llegada puede seguir detrás: se toca el de delante, que es el de esta cita
    await page.locator('[data-sonner-toast][data-front="true"]').getByRole('button', { name: 'Deshacer' }).click();
    await expect(page.getByRole('button', { name: `Confirmar Panel ${deManana}` })).toBeVisible();

    // Con costo y sin pagar, sale en «Por cobrar»; la otra no tiene costo
    const { recepcion } = await s.leer('dashboard/datos?vista=recepcion');
    expect(recepcion.cobrar).toMatchObject({ ok: true });
    expect(recepcion.cobrar.d.total).toBeGreaterThan(0);
    expect(JSON.stringify(recepcion)).not.toMatch(/cedula|alergia/);

    // Un panel viejo no revive una cita cancelada, ni marca la llegada de otro día
    await s.enviar('agenda/estado', { id: b, estado: 'cancelada' });
    await s.enviar('agenda/estado', { id: b, estado: 'confirmada', desde: 'pendiente' }, 409);
    await s.enviar('agenda/estado', { id: b, estado: 'pendiente' });
    await s.enviar('agenda/flujo', { id: b, paso: 'llegada' }, 409);
  } finally {
    for (const id of [a, b]) await s.enviar('agenda/eliminar', { id, motivo: 'Prueba 52' });
  }
});
