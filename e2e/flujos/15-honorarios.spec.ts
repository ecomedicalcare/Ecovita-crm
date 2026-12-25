/**
 * hon-4c2 · Honorarios médicos de punta a punta (hon-1 → hon-4b): regla del médico → cobro de una cita → producción →
 * liquidación del mes → aprobar (la separación de funciones y el mes abierto lo impiden) → «Mis honorarios» del médico.
 * Médico FICTICIO 9001 «Marta Prueba Ficticia», vinculado al usuario e2e (e2e/semilla.sql). Deja la cita cobrada (como el
 * flujo 2) y anula la liquidación y quita la regla al terminar. Las fechas salen de hoy(): no depende del día.
 */
import { expect, test } from '@playwright/test';
import { asegurarCaja, entrar, hoy, sesion, type Sesion } from './api';

const MEDICO = 9001;
const terminosAparte = async (page: import('@playwright/test').Page) => {
  const t = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(t, () => t.click());
};
/** Quita las excepciones del médico ficticio que hayan quedado de una corrida cortada. */
async function quitarReglas(s: Sesion) {
  const d = await s.leer('honorarios/acuerdos');
  for (const r of (d.excepciones ?? []).filter((x: { medico_id: number }) => x.medico_id === MEDICO)) await s.enviar('honorarios/quitar-regla', { id: r.id });
}

test.describe('honorarios · del cobro a la liquidación', () => {
  test.describe.configure({ mode: 'serial' });

  test('API: regla → cobro → producción → liquidación; aprobar lo frena la separación de funciones', async ({ request }) => {
    const s = await sesion(request);
    const mes = hoy().slice(0, 7);
    await quitarReglas(s);
    await s.enviar('honorarios/regla', { medico_id: MEDICO, alcance: 'todo', rol: 'realiza', modelo: 'porcentaje', porcentaje: 40, desde: hoy() });

    // Una cita del médico ficticio, cobrada hoy por RD$ 3,000
    await asegurarCaja(s);
    const sufijo = [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');
    const cita = await s.enviar('agenda/guardar', { uuid: crypto.randomUUID(), nombre: 'Paciente', apellido: `Honorario ${sufijo}`,
      telefono: `809-555-${String(Date.now() % 10000).padStart(4, '0')}`, fecha: hoy(), hora: '10:00', medico_id: MEDICO,
      estudios: [{ estudio: 'Sonografía ficticia', costo: 3000 }], forzar: true });
    expect(cita.ok, cita.msg).toBe(true);
    const cobro = await s.enviar('agenda/cobrar', { id: cita.id, metodo_pago_id: 1, cuenta_destino_tipo: 'caja', cuenta_destino_id: 1, facturar: true, completar: true });
    expect(cobro.ok, cobro.msg).toBe(true);

    // Producción: la cita sale con el 40 % de la regla del médico
    const prod = await s.leer(`honorarios/produccion?desde=${mes}-01&hasta=${hoy()}`);
    const mio = prod.medicos.find((m: { medico_id: number }) => m.medico_id === MEDICO);
    expect(mio, 'el médico ficticio tiene producción').toBeTruthy();
    expect(mio.estudios.length).toBeGreaterThan(0);

    // El portal del médico ve el estimado de este mes con su honorario
    const est = await s.leer('mis-honorarios/estimado');
    expect(est.medico).toMatch(/Marta/);
    const fila = est.filas.find((f: { servicio: string }) => /Sonografía ficticia/.test(f.servicio));
    expect(fila?.honorario).toBe(1200);

    // Liquidación del mes en curso: queda en borrador (el mes no ha terminado)
    await s.enviar('honorarios/calcular-liquidaciones', { mes, medico_id: MEDICO });
    const lista = await s.leer(`honorarios/liquidaciones?mes=${mes}`);
    const liq = lista.filas.find((f: { medico_id: number; estado: string }) => f.medico_id === MEDICO && f.estado !== 'anulada');
    expect(liq).toMatchObject({ estado: 'borrador' });
    expect(liq.bruto).toBeGreaterThanOrEqual(1200);
    expect(liq.neto).toBeCloseTo(liq.bruto - liq.retencion, 2);
    expect(liq.retencion).toBeCloseTo((liq.bruto * liq.retencion_pct) / 100, 2);

    // Aprobarla: el mes no ha terminado y, aunque terminara, quien la calculó no la aprueba (L5)
    const no = await s.enviar('honorarios/aprobar-liquidacion', { id: liq.id }, 409);
    expect(JSON.stringify(no)).toMatch(/no ha terminado|otra persona/);
    // El borrador no sale en el portal del médico
    const mias = await s.leer('mis-honorarios/liquidaciones');
    expect(mias.filas.some((f: { id: number }) => f.id === liq.id)).toBe(false);

    // Limpieza: anular la liquidación y quitar la regla (no quedan cifras del médico ficticio)
    await s.enviar('honorarios/anular-liquidacion', { id: liq.id, motivo: 'Prueba automática e2e: se anula al terminar.' });
    await quitarReglas(s);
  });

  test('API: lo que la liquidación no deja hacer', async ({ request }) => {
    const s = await sesion(request);
    const [a, m] = hoy().split('-').map(Number) as [number, number];
    const futuro = new Date(Date.UTC(a, m + 1, 1)).toISOString().slice(0, 7);
    await s.enviar('honorarios/calcular-liquidaciones', { mes: futuro }, 400);
    await s.enviar('honorarios/calcular-liquidaciones', { mes: '2026-13' }, 400);
    await s.enviar('honorarios/aprobar-liquidacion', { id: 999_999_999 }, 404);
    await s.enviar('mis-honorarios/objetar', { liquidacion_id: 999_999_999, motivo: 'No es mía ficticia' }, 404);
    // Una acción que no existe no hace nada
    await s.enviar('honorarios/borrar-todo', {}, 404);
  });

  test('pantalla: Nómina › Honorarios recorre sus vistas y «Mis honorarios» muestra lo del médico', async ({ page }) => {
    await terminosAparte(page);
    await entrar(page);
    await page.goto('/nomina');
    await expect(page.getByRole('heading', { level: 1, name: 'Nómina' })).toBeVisible({ timeout: 20_000 });
    const secciones = page.getByRole('tablist', { name: 'Secciones de Nómina' });
    await secciones.getByRole('tab', { name: 'Honorarios' }).click();
    await expect(secciones.getByRole('tab', { name: 'Honorarios' })).toHaveAttribute('aria-selected', 'true');
    // hon-4c2b (ESP-hon4c2-001): las vistas de Honorarios son PestanasGoo (tab), ya no un Alternar
    const vistas = page.getByRole('tablist', { name: 'Vistas de honorarios' });
    for (const vista of ['Producción', 'Liquidaciones', 'Simulador', 'Quién factura', 'Acuerdos']) {
      const v = vistas.getByRole('tab', { name: vista });
      await v.click();
      await expect(v).toHaveAttribute('aria-selected', 'true');
      await expect(page.getByText(/No se pudieron cargar/)).toHaveCount(0);
    }

    await page.goto('/mis-honorarios');
    await expect(page.getByRole('heading', { level: 1, name: 'Mis honorarios' })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('Su usuario no está vinculado a un médico')).toHaveCount(0);
    await expect(page.getByText('Es un estimado')).toBeVisible();
    await expect(page.getByText(/No se pudieron cargar/)).toHaveCount(0);
  });
});
