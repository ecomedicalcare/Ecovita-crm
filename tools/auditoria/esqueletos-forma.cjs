#!/usr/bin/env node
// Mide la forma real de cada módulo (cifras, pestañas, lista) y escribe apps/web/src/modulos/esqueletos.ts, para que el
// esqueleto de carga tenga la forma de la pantalla que viene (mov-8, T3). Solo contra el entorno local de prueba:
//   bash tools/auditoria/levantar.sh && node tools/auditoria/esqueletos-forma.cjs
const { chromium } = require('playwright');
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const RAIZ = join(__dirname, '../..');
const BASE = process.env.BASE ?? 'http://localhost:5173';
const USUARIO = process.env.E2E_USUARIO ?? 'e2e', CLAVE = process.env.E2E_CLAVE ?? 'Clave-E2E-ficticia-1';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Solo contra el entorno local de prueba.'); process.exit(2); }

const registro = readFileSync(join(RAIZ, 'apps/web/src/modulos/registro.ts'), 'utf8');
const RUTAS = [...new Set([...registro.matchAll(/ruta:\s*'(\/[^':*]*)'/g)].map((m) => m[1]))].filter((r) => !/^\/(login|salir|kiosco|tv|reservar|portal|publico)/.test(r));

/** En la página: lo que se ve arriba del pliegue al terminar de cargar. */
function forma() {
  const main = document.querySelector('main');
  if (!main) return null;
  const lista = main.querySelectorAll('section[aria-label] > article, section[aria-label] > button, .ck-kpi');
  const tabs = main.querySelector('[role="tablist"]');
  const filas = main.querySelectorAll('.ck-filas > *, .ck-lista tbody tr').length;
  const c = lista[0]?.getBoundingClientRect();
  return {
    cifras: Math.min(lista.length, 4),
    pestanas: !!tabs,
    filas: filas ? Math.min(Math.max(filas, 3), 8) : 0,
    // Cifras debajo de las pestañas y bajas (pastillas de una lista) o arriba y altas (tablero)
    debajo: !!(c && tabs && tabs.getBoundingClientRect().top < c.top),
    bajas: !!(c && c.height < 56),
  };
}

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } });
  await p.goto(`${BASE}/login`); await p.fill('#auUser', USUARIO); await p.fill('#auPass', CLAVE); await p.press('#auPass', 'Enter');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20_000 });
  if (await p.locator('button[data-empresa]').first().waitFor({ state: 'visible', timeout: 4_000 }).then(() => true, () => false)) {
    await p.locator('button[data-empresa]').first().click();
    await p.waitForURL((u) => !u.pathname.startsWith('/empresa'), { timeout: 20_000 });
  }
  const mapa = {};
  for (const ruta of RUTAS) {
    try {
      await p.goto(BASE + ruta, { waitUntil: 'networkidle', timeout: 20_000 });
      await p.waitForTimeout(800);
      if (new URL(p.url()).pathname !== ruta) continue;
      const f = await p.evaluate(forma);
      if (f) mapa[ruta] = f;
      console.log(ruta, JSON.stringify(f));
    } catch (e) { console.log(ruta, 'sin medir:', e.message.split('\n')[0]); }
  }
  await b.close();
  // Compacto para no pesar en la carga inicial: «ruta:cifras[t][d][b]filas», t = pestañas, d = cifras debajo, b = bajas
  const codigo = Object.entries(mapa).map(([r, f]) => `${r}:${f.cifras}${f.pestanas ? 't' : ''}${f.cifras && f.debajo ? 'd' : ''}${f.cifras && f.bajas ? 'b' : ''}${f.filas}`).join(' ');
  writeFileSync(join(RAIZ, 'apps/web/src/modulos/esqueletos.ts'), `import type { FormaEsqueleto } from '@/kit/EsqueletoModulo';

/**
 * Forma del esqueleto de carga de cada pantalla (mov-8, T3): cuántas tarjetas de cifras, si tiene pestañas y cuántas
 * filas de lista se ven al terminar de cargar. Lo escribe tools/auditoria/esqueletos-forma.cjs midiendo cada módulo con
 * datos ficticios; no se edita a mano. Una pantalla que no está aquí usa la forma por defecto del kit.
 * Cada entrada: «ruta:cifras[t][d][b]filas» (t = pestañas, d = cifras debajo de ellas, b = cifras bajas).
 */
const CODIGO =
  '${codigo}';

export const ESQUELETOS: Record<string, FormaEsqueleto> = Object.fromEntries(
  CODIGO.split(' ').map((e) => {
    const [ruta = '', f = ''] = e.split(':');
    const [, c = '0', marcas = '', filas = '0'] = /^(\\d)([tdb]*)(\\d+)$/.exec(f) ?? [];
    return [ruta, { cifras: +c, pestanas: marcas.includes('t'), debajo: marcas.includes('d'), bajas: marcas.includes('b'), filas: +filas }];
  }),
);
`);
  console.log(`✓ ${Object.keys(mapa).length} pantallas en apps/web/src/modulos/esqueletos.ts`);
})();
