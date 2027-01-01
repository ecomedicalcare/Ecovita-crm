/**
 * Flujo 77 · map-4 (Carlos aprobó la maqueta el 31-dic-2026): en la vista aplicaciones Facturación lleva su propio menú
 * arriba (Documentos ▾, Caja, Equipos, Clientes, Informes, Configuración y «Nueva factura»); su nombre abre los módulos
 * vecinos y, en el celular, el título abre el menú. Agenda con sus vistas y «Nueva cita»; Pacientes con sus listas y «Nuevo paciente». La vista se simula en /api/preferencias (el usuario ficticio es
 * compartido y no se toca). Datos FICTICIOS.
 */
import { expect, test } from '@playwright/test';
import { entrar } from './api';

test('menú propio de Facturación en la vista aplicaciones', async ({ page }) => {
  test.setTimeout(60_000);
  for (const n of ['Acepto los términos', 'Cerrar el aviso']) { const b = page.getByRole('button', { name: n }); await page.addLocatorHandler(b, () => b.click()); }
  await page.route('**/api/preferencias', async (r) => {
    if (r.request().method() !== 'GET') return r.fulfill({ json: { ok: true } });
    const res = await r.fetch(); const j = await res.json();
    (j.prefs ??= {}).navegacion = 'apps';
    return r.fulfill({ response: res, json: j });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await entrar(page);
  await page.goto('/ventas');
  const barra = page.getByRole('navigation', { name: 'Menú de Facturación' });
  await expect(barra.getByRole('link', { name: 'Nueva factura' })).toBeVisible();
  // Documentos ▾ abre las vistas y lleva a la elegida
  await barra.getByRole('button', { name: /^Documentos/ }).click();
  await page.getByRole('menuitem', { name: 'Por cobrar' }).click();
  await expect(page).toHaveURL(/vista=por_cobrar/);
  // Caja queda marcada como la página abierta
  await barra.getByRole('link', { name: 'Caja' }).click();
  await expect(page).toHaveURL(/\/ventas\/caja$/);
  await expect(barra.getByRole('link', { name: 'Caja' })).toHaveAttribute('aria-current', 'page');
  // El nombre abre los módulos vecinos de Finanzas
  await barra.getByRole('button', { name: /^Facturación: otros módulos/ }).click();
  await expect(page.getByRole('menuitem', { name: 'Contabilidad' })).toBeVisible();
  await page.keyboard.press('Escape');
  // Configuración abre su sección de Finanzas
  await page.goto('/ventas');
  await barra.getByRole('link', { name: 'Configuración' }).click();
  await expect(page).toHaveURL(/\/configuracion\/finanzas\?s=facturacion/);
  // Agenda: cada vista se abre desde su menú y «Nueva cita» abre el formulario
  await page.goto('/agenda');
  const agenda = page.getByRole('navigation', { name: 'Menú de Agenda' });
  await agenda.getByRole('link', { name: 'Lista' }).click();
  await expect(page.getByRole('tab', { name: /Lista/ })).toHaveAttribute('aria-selected', 'true');
  // Con una pestaña elegida abajo, el menú vuelve a abrir la vista aunque la dirección ya la nombre
  await page.getByRole('tab', { name: /Día/ }).click();
  await agenda.getByRole('link', { name: 'Lista' }).click();
  await expect(page.getByRole('tab', { name: /Lista/ })).toHaveAttribute('aria-selected', 'true');
  await agenda.getByRole('link', { name: 'Nueva cita' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page).not.toHaveURL(/nueva=/);
  await page.keyboard.press('Escape');
  // Pacientes: «Con saldo» elige su lista y queda marcado; «Nuevo paciente» abre el registro rápido
  await page.goto('/pacientes');
  const pacs = page.getByRole('navigation', { name: 'Menú de Pacientes' });
  await pacs.getByRole('link', { name: 'Con saldo' }).click();
  await expect(page.getByRole('button', { name: /^Con saldo/, pressed: true })).toBeVisible();
  await expect(pacs.getByRole('link', { name: 'Con saldo' })).toHaveAttribute('aria-current', 'page');
  // Un chip de los filtros pasa a la dirección
  await page.getByRole('button', { name: /^Incompletos/ }).first().click();
  await expect(page).toHaveURL(/chip=incompletos/);
  await pacs.getByRole('link', { name: 'Nuevo paciente' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page).not.toHaveURL(/nuevo=/);
  await page.keyboard.press('Escape');
  // Historia clínica: la pestaña sigue al menú y «Atender paciente» abre el formulario
  await page.goto('/historia-clinica');
  const hc = page.getByRole('navigation', { name: 'Menú de Historia clínica' });
  await hc.getByRole('link', { name: 'Control pendiente' }).click();
  await expect(page.getByRole('tab', { name: /Control pendiente/ })).toHaveAttribute('aria-selected', 'true');
  await expect(hc.getByRole('link', { name: 'Control pendiente' })).toHaveAttribute('aria-current', 'page');
  await hc.getByRole('link', { name: 'Atender paciente' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  // Certificados y Médico-legales: la lista por estado y la acción principal
  await page.goto('/certificados');
  const cert = page.getByRole('navigation', { name: /^Menú de Certificados/ });
  await cert.getByRole('link', { name: 'Por vencer' }).click();
  await expect(page).toHaveURL(/estado=por_vencer/);
  await expect(cert.getByRole('link', { name: 'Por vencer' })).toHaveAttribute('aria-current', 'page');
  await page.goto('/medico-legales');
  const leg = page.getByRole('navigation', { name: /^Menú de / });
  await leg.getByRole('link', { name: 'Por firmar' }).click();
  await expect(page.getByRole('tab', { name: /Por firmar/ })).toHaveAttribute('aria-selected', 'true');
  await leg.getByRole('link', { name: 'Nuevo documento' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  // Órdenes y Recetas: el tipo sigue al menú (?pestana) y la acción principal abre el formulario
  await page.goto('/ordenes');
  const ord = page.getByRole('navigation', { name: /^Menú de / });
  await ord.getByRole('link', { name: 'Laboratorio' }).click();
  await expect(page.getByRole('tab', { name: /Laboratorio/ })).toHaveAttribute('aria-selected', 'true');
  await ord.getByRole('link', { name: 'Referimientos' }).click();
  await expect(page.getByRole('tab', { name: /Referimientos/ })).toHaveAttribute('aria-selected', 'true');
  await page.goto('/recetas');
  await page.getByRole('navigation', { name: /^Menú de / }).getByRole('link', { name: 'Nueva receta' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  // Contabilidad y Tesorería: cada sección por ?tab, sin salir de la página
  await page.goto('/contabilidad');
  const conta = page.getByRole('navigation', { name: 'Menú de Contabilidad' });
  await conta.getByRole('button', { name: /^Libros/ }).click();
  await page.getByRole('menuitem', { name: 'Mayor' }).click();
  await expect(page.getByRole('tab', { name: /Mayor/ })).toHaveAttribute('aria-selected', 'true');
  await page.goto('/tesoreria');
  await page.getByRole('navigation', { name: 'Menú de Tesorería' }).getByRole('link', { name: 'Por pagar' }).click();
  await expect(page.getByRole('tab', { name: /Por pagar/ })).toHaveAttribute('aria-selected', 'true');
  // Inventario, Contactos y Reportes
  await page.goto('/inventario');
  const inv = page.getByRole('navigation', { name: 'Menú de Inventario' });
  await inv.getByRole('link', { name: 'Por reponer' }).click();
  await expect(page.getByRole('tab', { name: /Por reponer/ })).toHaveAttribute('aria-selected', 'true');
  await inv.getByRole('link', { name: 'Nuevo artículo' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.goto('/contactos');
  await page.getByRole('navigation', { name: 'Menú de Contactos' }).getByRole('link', { name: 'Proveedores' }).click();
  await expect(page.getByRole('tab', { name: /Proveedores/ })).toHaveAttribute('aria-selected', 'true');
  await page.goto('/reportes');
  await page.getByRole('navigation', { name: 'Menú de Reportes' }).getByRole('button', { name: /^Clínicos/ }).click();
  await page.getByRole('menuitem', { name: 'Citas' }).click();
  await expect(page.getByRole('tab', { name: /Citas/ })).toHaveAttribute('aria-selected', 'true');
  // PACS, Nómina y Tareas
  await page.goto('/pacs');
  await page.getByRole('navigation', { name: 'Menú de PACS' }).getByRole('link', { name: 'Por informar' }).click();
  await expect(page).toHaveURL(/tab=completado/);
  await page.goto('/nomina');
  await page.getByRole('navigation', { name: 'Menú de Nómina' }).getByRole('link', { name: 'Quincenas' }).click();
  await expect(page.getByRole('tab', { name: /Quincenas/ })).toHaveAttribute('aria-selected', 'true');
  await page.goto('/tareas');
  const tar = page.getByRole('navigation', { name: 'Menú de Tareas' });
  await tar.getByRole('link', { name: 'Vencidas' }).click();
  await expect(page.locator('[data-cat="vencidas"]')).toHaveAttribute('aria-pressed', 'true');
  await tar.getByRole('link', { name: 'Nueva tarea' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  // Módulos chicos
  await page.goto('/consultorio');
  await page.getByRole('navigation', { name: 'Menú de Consultorio' }).getByRole('link', { name: 'Seguimiento' }).click();
  await expect(page.getByRole('tab', { name: /Seguimiento|Controles/ })).toHaveAttribute('aria-selected', 'true');
  await page.goto('/vademecum');
  await page.getByRole('navigation', { name: 'Menú de Vademécum' }).getByRole('link', { name: 'Controlados' }).click();
  await expect(page.getByRole('tab', { name: /Controlados/ })).toHaveAttribute('aria-selected', 'true');
  await page.goto('/gestionar-usuarios');
  const usu = page.getByRole('navigation', { name: /Menú de .*usuarios/i });
  await usu.getByRole('link', { name: 'Solicitudes' }).click();
  await expect(page.getByRole('tab', { name: /Solicitudes/ })).toHaveAttribute('aria-selected', 'true');
  await usu.getByRole('link', { name: 'Nuevo usuario' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  // Las pestañas de la página también marcan la sección del menú (cambian la dirección sin el router)
  await page.goto('/consultorio');
  await page.getByRole('tab', { name: /Finalizadas|Hechas/ }).click();
  await expect(page.getByRole('navigation', { name: 'Menú de Consultorio' }).getByRole('link', { name: 'Finalizadas' })).toHaveAttribute('aria-current', 'page');
  // Tablet: lo que no cabe va a «Más ▾»
  await page.setViewportSize({ width: 820, height: 1000 });
  await page.goto('/agenda');
  const ag = page.getByRole('navigation', { name: 'Menú de Agenda' });
  await ag.getByRole('button', { name: /^Más/ }).click();
  await expect(page.getByRole('menuitem', { name: 'Configuración' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(ag.getByRole('link', { name: 'Configuración' })).toBeHidden();
  // La barra empieza donde empieza la página (ESP-3): en Ventas el título lleva el relleno de la página
  await page.goto('/ventas');
  await expect(page.locator('main h1')).toBeVisible();
  await page.waitForTimeout(300);
  const x = async (l: ReturnType<typeof page.locator>) => (await l.boundingBox())!.x;
  const inicioBarra = page.getByRole('navigation', { name: 'Menú de Facturación' }).getByRole('link', { name: 'Todas las aplicaciones' });
  expect(Math.abs((await x(inicioBarra)) - (await x(page.locator('.ck-page > *').first())))).toBeLessThanOrEqual(2);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/ventas');
  // Celular: el título abre el menú del módulo
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Menú de Facturación' }).click();
  await expect(page.getByRole('menuitem', { name: 'Nueva factura' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Configuración' })).toBeVisible();
  // Agenda va en la barra de abajo: su título también abre el menú
  await page.goto('/agenda');
  await page.getByRole('button', { name: 'Menú de Agenda' }).click();
  await expect(page.getByRole('menuitem', { name: 'Sala de espera' })).toBeVisible();
});
