#!/usr/bin/env node
/*
 * Revisión de saltos de la página (pedido de Carlos, 21-nov-2026; docs/flujo-migracion.md §1g). En cada ruta baja la página,
 * toca como una persona (el control a la vista) pestañas, selectores «Por paciente | Por estudio», fichas, interruptores y
 * listas de los filtros, y avisa si la página se movió más de 40 px o si la pantalla se rompió.
 * Necesita Playwright y el sitio corriendo.
 *
 *   node tools/qa-saltos.cjs http://localhost:5173 usuario clave pacs inventario notas-evolucion
 *
 * Sale con código 1 si algo salta o se rompe: sirve antes de cerrar la ronda de un módulo.
 */
const { chromium } = require('playwright');

const [base = 'http://localhost:5173', usuario, clave, ...rutas] = process.argv.slice(2);
if (!usuario || !clave || !rutas.length) { console.error('Uso: node tools/qa-saltos.cjs <url> <usuario> <clave> <ruta> [ruta…]'); process.exit(2); }
const SEL = '.ck-goo__tab:not(.is-active), .ck-alt button:not(.is-active), .ck-seg__btn, .ck-chip, label.ck-switch, [role="search"] .ck-select, [role="search"] button';

(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 800 } });
  await p.goto(`${base}/login`); await p.fill('#auUser', usuario); await p.fill('#auPass', clave); await p.press('#auPass', 'Enter');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'));
  const malos = [];
  for (const r of rutas) {
    const url = `${base}/${r.replace(/^\//, '')}`;
    await p.goto(url); await p.waitForTimeout(3500);
    const n = await p.locator(SEL).count();
    let probados = 0;
    for (let i = 0; i < n && probados < 8; i++) {
      const el = p.locator(SEL).nth(i);
      if (!(await el.isVisible().catch(() => false))) continue;
      await el.evaluate((e) => window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - innerHeight / 3, behavior: 'instant' }));
      await p.waitForTimeout(400);
      const [top, y, txt] = await el.evaluate((e) => [Math.round(e.getBoundingClientRect().top), scrollY, (e.textContent || e.className).trim().slice(0, 30)]);
      if (y < 50 || top < 0 || top > 800) continue; // sin desplazamiento no se puede medir
      if ((await el.evaluate((e) => e.tagName)) === 'SELECT') { if ((await el.locator('option').count()) < 2) continue; await el.selectOption({ index: 1 }); }
      else await el.click({ timeout: 2000 }).catch(() => null);
      await p.waitForTimeout(1300);
      const despues = await p.evaluate(() => scrollY);
      probados++;
      if (Math.abs(despues - y) > 40) malos.push(`${r} «${txt}»: la página pasó de ${y} a ${despues}`);
      if (await p.getByText('Esta pantalla tuvo un problema').count()) { malos.push(`${r} «${txt}»: la pantalla se rompió`); await p.goto(url); await p.waitForTimeout(2500); }
      await p.keyboard.press('Escape').catch(() => null);
    }
    console.log(`${r}: ${probados} control(es) probados`);
  }
  await b.close();
  if (malos.length) { console.log(`\n✗ ${malos.length} problema(s):\n${malos.join('\n')}`); process.exit(1); }
  console.log('\n✓ Sin saltos ni pantallas rotas');
})();
