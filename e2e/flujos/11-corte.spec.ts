/**
 * lim-4 · Prueba de corte (docs/plan-ecognia-limpio.md): Ecognia trabaja solo, sin el sistema anterior.
 *  1. Alta de punta a punta de paciente, médico, estudio (ítem del catálogo) y cita, y se leen de vuelta de la API.
 *  2. Cada ruta del menú, con toda salida fuera del equipo local bloqueada: cero peticiones al dominio anterior ni a
 *     páginas .php, cero enlaces o botones que lleven allí y cero respuestas 5xx.
 * Datos FICTICIOS (e2e/semilla.sql). La API no lee el MySQL viejo fuera de /migracion (lo vigila tools/auditoria).
 */
import { expect, test } from '@playwright/test';
import { entrar, hoy, sesion } from './api';

const VIEJO = /ecomedicc|\.php(\?|$)/i;
/** Rutas fijas del registro de módulos (las de «:id» se cubren desde sus listas). */
const RUTAS = ['/', '/configuracion', '/item', '/item/masivos', '/ars', '/ayuda', '/contactos', '/gasto-express', '/nomina',
  '/contabilidad', '/reportes', '/certificacion-ecf', '/compras', '/inventario', '/empresas', '/notas-evolucion',
  '/notas-evolucion/nueva', '/reporte-salud', '/pacientes', '/pacientes/nuevo', '/agenda', '/recetas', '/ordenes', '/vademecum',
  '/certificados', '/pacs', '/evaluacion_medica/nueva', '/evaluacion_medica', '/certificados/plantillas', '/plantillas',
  '/medico-legales', '/medico-legales/plantillas', '/tareas', '/historia-clinica', '/medicos', '/perfil', '/gestionar-usuarios',
  '/migracion', '/base-datos', '/kit'];

test('alta de paciente, médico, estudio y cita de punta a punta', async ({ request }) => {
  const s = await sesion(request), sufijo = Date.now().toString().slice(-6);

  const pac = await s.enviar('pacientes', { nombre: 'Corte', apellido: `Ficticio ${sufijo}`, sexo: 'F', telefono: `809555${sufijo.slice(-4)}` });
  expect(pac.success, pac.error).toBe(true);
  const ficha = await s.leer(`pacientes/${pac.id}`);
  expect(JSON.stringify(ficha)).toContain(`Ficticio ${sufijo}`);

  const med = await s.enviar('medicos', { nombre: 'Médico', apellido: `Corte ${sufijo}`, sexo: 'M' });
  expect(med.success, med.error).toBe(true);
  expect(JSON.stringify(await s.leer(`medicos/${med.id}`))).toContain(`Corte ${sufijo}`);

  // El estudio va con su propia categoría y unidad, como se arma un catálogo desde cero
  const categoria = await s.enviar('items/guardar_categoria', { nombre: `Imágenes ${sufijo}`, tipo_item: 'servicio' });
  const unidad = await s.enviar('items/guardar_unidad', { nombre: `Estudio ${sufijo}`, abreviatura: 'est' });
  const item = await s.enviar('items/guardar', { nombre: `Estudio de corte ${sufijo}`, tipo_item: 'servicio', categoria_id: categoria.id,
    unidad_id: unidad.id, precio: 1800 });
  expect(item.id).toBeGreaterThan(0);
  expect((await s.leer(`items/item?id=${item.id}`)).nombre).toBe(`Estudio de corte ${sufijo}`);

  const cita = await s.enviar('agenda/guardar', { uuid: crypto.randomUUID(), paciente_id: pac.id, nombre: 'Corte', apellido: `Ficticio ${sufijo}`,
    telefono: `809555${sufijo.slice(-4)}`, fecha: hoy(), hora: '10:00', medico_id: med.id, forzar: true,
    estudios: [{ estudio: `Estudio de corte ${sufijo}`, item_id: item.id, costo: 1800, medico_id: med.id }] });
  expect(cita.ok, cita.msg).toBe(true);
  const leida = JSON.stringify(await s.leer(`agenda/cita?id=${cita.id}`));
  expect(leida).toContain(`Estudio de corte ${sufijo}`);
  expect(leida).toContain(`Ficticio ${sufijo}`);
});

test('ninguna ruta llama ni enlaza al sistema anterior', async ({ page }) => {
  test.setTimeout(RUTAS.length * 15_000);
  const hallazgos: string[] = [];
  // Todo lo que no sea el equipo local se corta y se anota si es del sistema anterior
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => {
    if (VIEJO.test(r.request().url())) hallazgos.push(`petición: ${r.request().url()}`);
    return r.abort('blockedbyclient');
  });
  page.on('request', (r) => { if (VIEJO.test(r.url())) hallazgos.push(`petición: ${r.url()}`); });
  page.on('response', (r) => { if (r.status() >= 500) hallazgos.push(`${r.status()}: ${r.url()}`); });
  await entrar(page);
  for (const ruta of RUTAS) {
    await page.goto(ruta);
    await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {});
    const enlaces = await page.locator('a[href], form[action], [formaction]').evaluateAll((els) =>
      els.map((e) => e.getAttribute('href') ?? e.getAttribute('action') ?? e.getAttribute('formaction') ?? ''));
    for (const h of enlaces.filter((x) => /ecomedicc|\.php\b/i.test(x))) hallazgos.push(`${ruta} enlaza a ${h}`);
  }
  expect(hallazgos, hallazgos.join('\n')).toEqual([]);
});
