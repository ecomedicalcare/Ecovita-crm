#!/usr/bin/env node
/*
 * Lo que de verdad se mueve en cada pantalla de Ecognia (docs/plan-auditoria-estilo-movimiento.md, ronda mov-0).
 * Datos FICTICIOS: va contra el entorno local de tools/auditoria/levantar.sh. Por cada ruta mide:
 *   · animaciones y transiciones que arrancan al entrar (eventos animationstart / transitionstart) y cuándo termina la última;
 *   · saltos de diseño (CLS) y las que siguen corriendo en reposo (getAnimations a los 8 s);
 *   · cuadros pedidos por JS en reposo (requestAnimationFrame por segundo: red neuronal, orbe, gráficas…);
 *   · con Movimiento apagado (<html data-motion="off">), lo que sigue animando (MOV-6).
 *
 *   node tools/auditoria/movimiento-navegador.cjs                 todas las rutas sin parámetros de modulos/registro.ts
 *   ANCHO=390 node tools/auditoria/movimiento-navegador.cjs pacientes agenda
 *   MD=1 …   escribe además docs/auditoria/movimiento-navegador.md
 */
const { chromium } = require('playwright');
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const RAIZ = join(__dirname, '../..');
const BASE = process.env.BASE ?? 'http://localhost:5173';
const ANCHO = Number(process.env.ANCHO ?? 1366);
const USUARIO = process.env.E2E_USUARIO ?? 'e2e', CLAVE = process.env.E2E_CLAVE ?? 'Clave-E2E-ficticia-1';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Solo contra el entorno local de prueba.'); process.exit(2); }

const registro = readFileSync(join(RAIZ, 'apps/web/src/modulos/registro.ts'), 'utf8');
const TODAS = [...new Set([...registro.matchAll(/ruta:\s*'(\/[^':*]*)'/g)].map((m) => m[1]))].filter((r) => !/^\/(login|salir|kiosco|tv|reservar|portal|publico)/.test(r));
const RUTAS = process.argv.length > 2 ? process.argv.slice(2).map((r) => (r === 'inicio' ? '/' : `/${r.replace(/^\//, '')}`)) : TODAS;

/** Se inyecta antes de cada página: cuenta eventos de animación, saltos y cuadros pedidos por JS. */
function sonda() {
  const t0 = performance.now();
  const m = (window.__mov = { anim: 0, trans: 0, nombres: {}, ultima: 0, saltos: 0, raf: 0 });
  const fin = () => { m.ultima = Math.max(m.ultima, performance.now() - t0); };
  document.addEventListener('animationstart', (e) => { m.anim++; m.nombres[e.animationName] = (m.nombres[e.animationName] || 0) + 1; }, true);
  document.addEventListener('transitionstart', () => { m.trans++; }, true);
  document.addEventListener('animationend', fin, true);
  document.addEventListener('transitionend', fin, true);
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) m.saltos += e.value; }).observe({ type: 'layout-shift', buffered: true });
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => { m.raf++; cb(t); });
}

/** Animaciones vivas ahora (CSS y Web Animations), con su nombre. */
const vivas = () => document.getAnimations().filter((a) => a.playState === 'running').map((a) => {
  const t = a.effect?.getTiming?.() ?? {};
  const nombre = a.animationName || a.transitionProperty || a.id || (a.effect?.target?.className?.toString?.().split(' ')[0] ?? '') || 'js';
  return { nombre: String(nombre).slice(0, 40), infinita: t.iterations === Infinity, tipo: a.constructor.name };
});

async function rafPorSegundo(pg) {
  const a = await pg.evaluate(() => window.__mov.raf);
  await pg.waitForTimeout(2000);
  return Math.round(((await pg.evaluate(() => window.__mov.raf)) - a) / 2);
}

async function entrar(pg, ruta) {
  await pg.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' });
  if (await pg.locator('button[data-empresa]').first().waitFor({ state: 'visible', timeout: 4_000 }).then(() => true, () => false)) {
    await pg.locator('button[data-empresa]').first().click();
    await pg.waitForURL((u) => !u.pathname.startsWith('/empresa'), { timeout: 20_000 });
    await pg.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' });
  }
  const acepto = pg.getByRole('button', { name: 'Acepto los términos' });
  if (await acepto.waitFor({ state: 'visible', timeout: 2_000 }).then(() => true, () => false)) { await acepto.click(); await pg.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' }); }
}

const resumen = (xs) => Object.entries(xs.reduce((o, a) => ((o[a.nombre] = (o[a.nombre] || 0) + 1), o), {})).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, c]) => `${n}×${c}`).join(', ');

(async () => {
  const nav = await chromium.launch();
  const ctx = await nav.newContext({ viewport: { width: ANCHO, height: 900 }, locale: 'es-DO', timezoneId: 'America/Santo_Domingo' });
  await ctx.addInitScript(() => { localStorage.setItem('user-theme-preference', 'light'); localStorage.setItem('user-theme-manual', 'true'); });
  await ctx.addInitScript(sonda);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/login`); await p.fill('#auUser', USUARIO); await p.fill('#auPass', CLAVE); await p.press('#auPass', 'Enter');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20_000 });
  const filas = [];
  for (const ruta of RUTAS) {
    const pg = await ctx.newPage();
    try {
      await entrar(pg, ruta);
      await pg.waitForTimeout(8000);
      const m = await pg.evaluate(() => window.__mov);
      const reposo = await pg.evaluate(vivas);
      const raf = await rafPorSegundo(pg);
      await pg.evaluate(() => document.documentElement.setAttribute('data-motion', 'off'));
      await pg.waitForTimeout(1500);
      const apagado = await pg.evaluate(vivas);
      const rafApagado = await rafPorSegundo(pg);
      const fila = { ruta, al_entrar: m.anim + m.trans, animaciones: m.anim, transiciones: m.trans, ultima_ms: Math.round(m.ultima),
        cls: Math.round(m.saltos * 1000) / 1000, reposo: reposo.length, reposo_infinitas: reposo.filter((a) => a.infinita).length,
        reposo_nombres: resumen(reposo), raf_por_s: raf, apagado: apagado.length, apagado_nombres: resumen(apagado), raf_apagado: rafApagado,
        nombres: Object.entries(m.nombres).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, c]) => `${n}×${c}`).join(', ') };
      filas.push(fila);
      console.log(`${ruta.padEnd(28)} entra ${String(fila.al_entrar).padStart(4)} · última ${String(fila.ultima_ms).padStart(5)} ms · CLS ${fila.cls} · reposo ${fila.reposo} (${fila.reposo_infinitas} ∞) · rAF ${raf}/s · apagado ${fila.apagado} / rAF ${rafApagado}/s`);
    } catch (e) { console.log(`${ruta}: ✗ ${String(e.message).slice(0, 120)}`); }
    await pg.close();
  }
  await nav.close();
  const salida = join(RAIZ, `docs/auditoria/movimiento-navegador-${ANCHO}.json`);
  writeFileSync(salida, JSON.stringify({ fecha: new Date().toISOString().slice(0, 10), ancho: ANCHO, filas }, null, 2) + '\n');
  if (process.env.MD === '1') escribirMd(filas);
})().catch((e) => { console.error(e); process.exit(1); });

function escribirMd(filas) {
  const ord = [...filas].sort((a, b) => b.ultima_ms - a.ultima_ms);
  const t = (cab, fs) => [`| ${cab.join(' | ')} |`, `|${cab.map(() => '---').join('|')}|`, ...fs.map((f) => `| ${f.join(' | ')} |`)].join('\n');
  const prom = (k) => Math.round(filas.reduce((s, f) => s + f[k], 0) / filas.length);
  const md = `# Movimiento medido en el navegador (${ANCHO} px)

Generado por \`MD=1 node tools/auditoria/movimiento-navegador.cjs\` (ronda mov-0 de \`docs/plan-auditoria-estilo-movimiento.md\`)
con datos ficticios, tema claro, CPU normal y sin GPU (los milisegundos salen inflados; valen las comparaciones). No se
edita a mano.

- **Rutas medidas:** ${filas.length}.
- **Al entrar:** ${prom('al_entrar')} animaciones y transiciones de media; la última termina a ${prom('ultima_ms')} ms de media.
- **En reposo (8 s):** ${filas.filter((f) => f.reposo).length} rutas con algo animando; ${filas.filter((f) => f.reposo_infinitas).length} con animaciones infinitas; ${prom('raf_por_s')} cuadros por segundo pedidos por JS de media.
- **Con Movimiento apagado:** ${filas.filter((f) => f.apagado).length} rutas siguen animando algo por CSS o Web Animations; ${filas.filter((f) => f.raf_apagado > 5).length} siguen pidiendo cuadros por JS (más de 5 por segundo).
- **Saltos (CLS ≥ 0,05):** ${filas.filter((f) => f.cls >= 0.05).map((f) => `${f.ruta} (${f.cls})`).join(', ') || 'ninguno'}.

«rAF/s» = cuadros por segundo que pide el JavaScript (red neuronal, orbe de Eco, gráficas, cifras): 0 es quieto, 60 es
un cuadro por cada refresco de pantalla.

${t(['Ruta', 'Al entrar', 'Última (ms)', 'CLS', 'Reposo (∞)', 'rAF/s', 'Apagado', 'rAF/s apagado', 'Lo que más arranca', 'Sigue con Movimiento apagado'],
    ord.map((f) => [f.ruta, f.al_entrar, f.ultima_ms, f.cls, `${f.reposo} (${f.reposo_infinitas})`, f.raf_por_s, f.apagado, f.raf_apagado, f.nombres || '—', f.apagado_nombres || '—'].map(String)))}
`;
  writeFileSync(join(RAIZ, 'docs/auditoria/movimiento-navegador.md'), md);
  console.log('Escrito docs/auditoria/movimiento-navegador.md');
}
