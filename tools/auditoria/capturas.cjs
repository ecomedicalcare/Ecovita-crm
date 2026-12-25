#!/usr/bin/env node
/*
 * Capturas para los auditores (docs/auditoria/README.md): cada ruta × ancho × tema × estado, con métricas en un JSON
 * (desborde, errores de consola, peticiones fallidas, saltos de diseño y, con AXE=1, accesibilidad). Datos FICTICIOS:
 * va contra el entorno local de tools/auditoria/levantar.sh. Las capturas quedan fuera del repo (no se suben).
 *
 *   node tools/auditoria/capturas.cjs contactos ventas            (rutas sin «/»; «inicio» = /)
 *   ANCHOS=360,1366 TEMAS=oscuro ESTADOS=normal,error AXE=1 SALIDA=/ruta node tools/auditoria/capturas.cjs contactos
 *
 * Estados: normal · cargando (la API tarda) · vacio (las listas de la API llegan vacías) · error (la API responde 500).
 */
const { chromium } = require('playwright');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');

const lista = (v, d) => (v ? v.split(',').map((x) => x.trim()).filter(Boolean) : d);
const BASE = process.env.BASE ?? 'http://localhost:5173';
const RUTAS = lista(process.argv.slice(2).join(','), ['contactos']);
const ANCHOS = lista(process.env.ANCHOS, ['360', '768', '1024', '1366', '1920']).map(Number);
const TEMAS = lista(process.env.TEMAS, ['claro', 'oscuro']);
const ESTADOS = lista(process.env.ESTADOS, ['normal', 'cargando', 'vacio', 'error']);
const SALIDA = process.env.SALIDA ?? join(tmpdir(), 'ecognia-capturas');
const USUARIO = process.env.E2E_USUARIO ?? 'e2e', CLAVE = process.env.E2E_CLAVE ?? 'Clave-E2E-ficticia-1';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Solo contra el entorno local de prueba.'); process.exit(2); }

/** Las peticiones de sesión y preferencias nunca se tocan: si no, la pantalla ni siquiera entra. */
const DE_SESION = /\/api\/(auth|perfil|preferencias|marco|empresa)\b/;
/** «Vacío»: las listas de la respuesta llegan sin elementos y los totales en cero. */
const vaciar = (o) => Array.isArray(o) ? [] : o && typeof o === 'object'
  ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' && /^(total|pages|count|cuantos)$/i.test(k) ? 0 : vaciar(v)])) : o;

async function preparar(pagina, estado) {
  if (estado === 'normal') return;
  await pagina.route('**/api/**', async (r) => {
    const url = r.request().url();
    if (DE_SESION.test(url) || r.request().method() !== 'GET') return r.continue();
    if (estado === 'cargando') { await new Promise((ok) => setTimeout(ok, 20_000)); return r.continue().catch(() => {}); }
    if (estado === 'error') return r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Error simulado por la auditoría.' }) });
    const real = await r.fetch(), tipo = real.headers()['content-type'] ?? '';
    if (!tipo.includes('json')) return r.fulfill({ response: real });
    return r.fulfill({ response: real, json: vaciar(await real.json()) });
  });
}

(async () => {
  mkdirSync(SALIDA, { recursive: true });
  const nav = await chromium.launch(), resultado = [];
  for (const tema of TEMAS) {
    const ctx = await nav.newContext({ viewport: { width: 1366, height: 900 }, locale: 'es-DO', timezoneId: 'America/Santo_Domingo' });
    await ctx.addInitScript((oscuro) => {
      localStorage.setItem('user-theme-preference', oscuro ? 'dark' : 'light'); localStorage.setItem('user-theme-manual', 'true');
      window.__saltos = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__saltos += e.value; }).observe({ type: 'layout-shift', buffered: true });
    }, tema === 'oscuro');
    const p = await ctx.newPage();
    await p.goto(`${BASE}/login`); await p.fill('#auUser', USUARIO); await p.fill('#auPass', CLAVE); await p.press('#auPass', 'Enter');
    await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20_000 });
    for (const ruta of RUTAS) for (const ancho of ANCHOS) for (const estado of ESTADOS) {
      const pg = await ctx.newPage(), consola = [], fallidas = [];
      pg.on('console', (m) => { if (m.type() === 'error') consola.push(m.text().slice(0, 200)); });
      pg.on('pageerror', (e) => consola.push(`pageerror: ${String(e.message).slice(0, 200)}`));
      pg.on('response', (r) => { if (r.status() >= 400 && estado !== 'error') fallidas.push(`${r.status()} ${new URL(r.url()).pathname}`); });
      await pg.setViewportSize({ width: ancho, height: 900 });
      await preparar(pg, estado);
      await pg.goto(`${BASE}/${ruta === 'inicio' ? '' : ruta}`, { waitUntil: 'domcontentloaded' });
      // «Empresa al entrar» (Carlos, 7-dic): la empresa elegida vive en cada pestaña; se toca su tarjeta y se vuelve a la ruta
      if (await pg.locator('button[data-empresa]').first().waitFor({ state: 'visible', timeout: 5_000 }).then(() => true, () => false)) {
        await pg.locator('button[data-empresa]').first().click();
        await pg.waitForURL((u) => !u.pathname.startsWith('/empresa'), { timeout: 20_000 });
        await pg.goto(`${BASE}/${ruta === 'inicio' ? '' : ruta}`, { waitUntil: 'domcontentloaded' });
      }
      // Términos de uso (sl-3): se aceptan una vez con el usuario ficticio para que el aviso no tape la pantalla
      const acepto = pg.getByRole('button', { name: 'Acepto los términos' });
      if (await acepto.waitFor({ state: 'visible', timeout: 3_000 }).then(() => true, () => false)) await acepto.click();
      await pg.waitForTimeout(estado === 'cargando' ? 900 : 2500);
      const nombre = `${ruta.replace(/\//g, '_')}-${ancho}-${tema}-${estado}.png`;
      await pg.screenshot({ path: join(SALIDA, nombre), fullPage: estado !== 'cargando' });
      const m = await pg.evaluate(() => ({ desborde: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
        saltos: Math.round((window.__saltos ?? 0) * 1000) / 1000, titulo: document.title, esqueleto: !!document.querySelector('.ck-skel, .eco-esqueleto, [aria-busy="true"]'),
        reintentar: [...document.querySelectorAll('button')].some((b) => /reintentar/i.test(b.textContent ?? '')), vacio: !!document.querySelector('.ck-empty, .ck-vacio') }));
      let axe = null;
      if (process.env.AXE === '1' && estado === 'normal') {
        const { default: AxeBuilder } = require('@axe-core/playwright');
        const r = await new AxeBuilder({ page: pg }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
        axe = r.violations.map((v) => ({ id: v.id, impacto: v.impact, nodos: v.nodes.length, ayuda: v.help, nodosEj: v.nodes.slice(0, 3).map((n) => `${n.target.join(' ')} · ${(n.failureSummary ?? '').split('\n').pop()?.slice(0, 120)}`) }));
      }
      resultado.push({ ruta, ancho, tema, estado, captura: nombre, ...m, consola, fallidas, axe });
      console.log(`${m.desborde ? '✗' : '✓'} ${nombre}${m.desborde ? ` · se sale ${m.desborde} px` : ''}${consola.length ? ` · ${consola.length} errores de consola` : ''}${axe?.length ? ` · ${axe.length} reglas de axe` : ''}`);
      await pg.close();
    }
    await ctx.close();
  }
  await nav.close();
  writeFileSync(join(SALIDA, 'capturas.json'), JSON.stringify({ fecha: new Date().toISOString(), base: BASE, resultado }, null, 2));
  console.log(`\n${resultado.length} capturas en ${SALIDA} (métricas en capturas.json)`);
})().catch((e) => { console.error(e); process.exit(1); });
