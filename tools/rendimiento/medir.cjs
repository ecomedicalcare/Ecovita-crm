#!/usr/bin/env node
/*
 * Medición de carga y fluidez de Ecognia (docs/plan-rendimiento.md, fase 0). Va contra el entorno local de prueba con datos
 * FICTICIOS (tools/auditoria/levantar.sh) y mide cada ruta en un «equipo modesto» simulado: procesador 4 veces más lento y
 * red de 6 Mbps con 150 ms de latencia. Así cada fase se compara contra la misma vara.
 *
 *   node tools/rendimiento/medir.cjs                       rutas por defecto, tema claro, perfil modesto
 *   node tools/rendimiento/medir.cjs contactos agenda      solo esas rutas («inicio» = /)
 *   TEMAS=claro,oscuro PERFIL=normal GUARDAR=linea-base node tools/rendimiento/medir.cjs
 *
 * Por ruta da:
 *   título    ms hasta ver el título del módulo con la caché vacía (primera visita)
 *   listo     ms hasta que la red queda quieta (primera visita)
 *   KB        lo transferido en la primera visita · «2.ª» = lo transferido al volver (con caché)
 *   cambio    ms hasta ver el título al cambiar de módulo sin recargar, como al tocar el menú, tras 6 s en otra pantalla
 *   saltos    puntaje CLS de la primera visita (bueno < 0,1; meta del plan < 0,02)
 *   fps       cuadros por segundo con la pantalla quieta (meta ≥ 50) · «largas» = ms en tareas de más de 50 ms
 * Cada cifra es la mediana de VECES corridas (3 por defecto).
 * GUARDAR=nombre deja el resultado en docs/rendimiento/<nombre>.json; si existe docs/rendimiento/linea-base.json, compara.
 */
const { chromium } = require('playwright');
const { readFileSync, writeFileSync, mkdirSync, existsSync } = require('node:fs');
const { join } = require('node:path');

const lista = (v, d) => (v ? v.split(',').map((x) => x.trim()).filter(Boolean) : d);
const BASE = process.env.BASE ?? 'http://localhost:5173';
const RUTAS = lista(process.argv.slice(2).join(','), ['inicio', 'agenda', 'pacientes', 'contactos', 'ordenes', 'contabilidad']);
const TEMAS = lista(process.env.TEMAS, ['claro']);
const PERFIL = process.env.PERFIL ?? 'modesto';
const USUARIO = process.env.E2E_USUARIO ?? 'e2e', CLAVE = process.env.E2E_CLAVE ?? 'Clave-E2E-ficticia-1';
const DOCS = join(__dirname, '..', '..', 'docs', 'rendimiento');
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Solo contra el entorno local de prueba.'); process.exit(2); }

/** Perfiles de equipo: «modesto» es la vara del plan; «normal» sirve para ver el techo sin limitaciones. */
const PERFILES = {
  modesto: { cpu: 4, red: { offline: false, latency: 150, downloadThroughput: (6e6 / 8), uploadThroughput: (1.5e6 / 8) } },
  normal: { cpu: 1, red: null },
};
const perfil = PERFILES[PERFIL];
if (!perfil) { console.error(`Perfil desconocido: ${PERFIL} (modesto o normal).`); process.exit(2); }
const url = (r) => `${BASE}/${r === 'inicio' ? '' : r}`;
const TITULO = '.ck-title, h1';
/** Tiempo en la pantalla antes de cambiar de módulo (la precarga en cola trabaja mientras tanto). */
const ESTANCIA_MS = Number(process.env.ESTANCIA_MS ?? 6000);
/** Cada ruta se mide varias veces y se guarda la mediana: una sola corrida varía demasiado para comparar. */
const VECES = Number(process.env.VECES ?? 3);
const mediana = (xs) => { const o = [...xs].sort((a, b) => a - b); return o[Math.floor(o.length / 2)]; };
function medianas(rs) {
  const r = { ...rs[0] };
  for (const k of Object.keys(r)) if (typeof r[k] === 'number') r[k] = mediana(rs.map((x) => x[k]));
  return r;
}

/** Cuadros por segundo y tareas largas con la pantalla quieta durante `ms`. */
const reposo = (p, ms = 4000) => p.evaluate((ms) => new Promise((ok) => {
  let largas = 0, cuadros = 0; const t0 = performance.now();
  const obs = new PerformanceObserver((l) => { for (const e of l.getEntries()) largas += e.duration; }); obs.observe({ type: 'longtask' });
  const paso = () => { cuadros++; if (performance.now() - t0 < ms) requestAnimationFrame(paso); else { obs.disconnect(); ok({ fps: Math.round(cuadros / (ms / 1000)), largas: Math.round(largas) }); } };
  requestAnimationFrame(paso);
}), ms);

/** Bytes transferidos de verdad (comprimidos), contados por el protocolo del navegador. */
function contador(cdp) {
  let bytes = 0, pedidos = 0;
  cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; pedidos++; });
  return { reiniciar: () => { bytes = 0; pedidos = 0; }, leer: () => ({ kb: Math.round(bytes / 1024), pedidos }) };
}

async function entrar(p) {
  await p.goto(`${BASE}/login`); await p.fill('#auUser', USUARIO); await p.fill('#auPass', CLAVE); await p.press('#auPass', 'Enter');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30_000 });
  if (new URL(p.url()).pathname.startsWith('/empresa')) { await p.click('[data-empresa]'); await p.waitForURL((u) => !u.pathname.startsWith('/empresa')); }
  const acepto = p.getByRole('button', { name: /Acepto los t/ });
  if (await acepto.count().catch(() => 0)) await acepto.first().click().catch(() => {});
}

/** Espera el título del módulo pedido; si en el camino sale «Seleccionar empresa» (se pide al entrar), la elige. */
async function esperarModulo(p, ruta) {
  const destino = `/${ruta === 'inicio' ? '' : ruta}`;
  for (let i = 0; i < 2; i++) {
    await p.waitForSelector(TITULO, { timeout: 60_000 });
    if (!new URL(p.url()).pathname.startsWith('/empresa')) break;
    await p.click('[data-empresa]'); await p.waitForURL((u) => u.pathname === destino, { timeout: 60_000 });
  }
  if (new URL(p.url()).pathname !== destino) throw new Error(`terminó en ${new URL(p.url()).pathname}`);
}
const ir = async (p, ruta) => { await p.goto(url(ruta)); await esperarModulo(p, ruta); await p.waitForLoadState('networkidle').catch(() => {}); };

async function medirRuta(p, cdp, cuenta, ruta) {
  await ir(p, ruta); // la sesión y la empresa ya elegidas: lo que se mide es el módulo, no la entrada
  // Primera visita: caché vacía, recarga completa
  await cdp.send('Network.clearBrowserCache'); cuenta.reiniciar();
  const t0 = Date.now();
  await p.goto(url(ruta), { waitUntil: 'commit' });
  // Lo primero que se ve del módulo: su esqueleto o, si la pantalla llegó antes, el título (fase 2)
  await p.waitForSelector(`[data-esqueleto], ${TITULO}`, { timeout: 60_000 }); const esqueleto = Date.now() - t0;
  await esperarModulo(p, ruta); const titulo = Date.now() - t0;
  await p.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => {}); const listo = Date.now() - t0;
  const fria = cuenta.leer();
  const saltos = await p.evaluate(() => Number((window.__saltos ?? 0).toFixed(3)));
  const quieto = await reposo(p);
  // Segunda visita: con lo que el navegador ya guardó
  cuenta.reiniciar(); await ir(p, ruta);
  const caliente = cuenta.leer();
  // Cambio de módulo sin recargar (como al tocar el menú): el enrutador de la app escucha «popstate»
  const otra = ruta === 'agenda' ? 'contactos' : 'agenda', destino = `/${ruta === 'inicio' ? '' : ruta}`;
  await ir(p, otra);
  await p.waitForTimeout(ESTANCIA_MS); // una persona mira la pantalla unos segundos antes de cambiar de módulo
  // La pantalla anterior sigue a la vista hasta que la nueva está lista: se espera a que cambie el título
  const antes = await p.locator(TITULO).first().textContent().catch(() => '');
  const t1 = Date.now();
  await p.evaluate((d) => { history.pushState(null, '', d); dispatchEvent(new PopStateEvent('popstate')); }, destino);
  await p.waitForFunction(([t, a]) => { const e = document.querySelector(t); return e && e.textContent !== a; }, [TITULO, antes], { timeout: 60_000 });
  const cambio = Date.now() - t1;
  return { ruta, esqueleto, titulo, listo, kb: fria.kb, pedidos: fria.pedidos, kb2: caliente.kb, cambio, saltos, ...quieto };
}

const fila = (r) => [`/${r.ruta === 'inicio' ? '' : r.ruta}`.padEnd(14), `${r.esqueleto ?? '—'} ms`.padStart(9), `${r.titulo} ms`.padStart(9), `${r.listo} ms`.padStart(9),
  `${r.kb} KB`.padStart(9), `${r.kb2} KB`.padStart(8), `${r.cambio} ms`.padStart(9),
  String(r.saltos).padStart(7), `${r.fps}`.padStart(4), `${r.largas} ms`.padStart(9)].join(' ');
const CABECERA = ['ruta'.padEnd(14), 'esqueleto'.padStart(9), 'título'.padStart(9), 'listo'.padStart(9), 'KB'.padStart(9), '2.ª'.padStart(8),
  'cambio'.padStart(9), 'saltos'.padStart(7), 'fps'.padStart(4), 'largas'.padStart(9)].join(' ');

/** Diferencia contra la línea base: «−» es mejora en tiempos, KB, saltos y largas; en fps, «+» es mejora. */
function comparar(actual) {
  const archivo = join(DOCS, 'linea-base.json');
  if (!existsSync(archivo)) return;
  const base = JSON.parse(readFileSync(archivo, 'utf8'));
  console.log(`\nContra la línea base (${base.fecha}):`);
  for (const t of actual.temas) {
    const bt = base.temas.find((x) => x.tema === t.tema); if (!bt) continue;
    for (const r of t.rutas) {
      const b = bt.rutas.find((x) => x.ruta === r.ruta); if (!b) continue;
      const d = (k, u = '') => { const v = r[k] - b[k]; return `${k} ${v > 0 ? '+' : ''}${Math.round(v * 1000) / 1000}${u}`; };
      console.log(`  ${t.tema} /${r.ruta === 'inicio' ? '' : r.ruta}: ${d('titulo', ' ms')} · ${d('listo', ' ms')} · ${d('kb', ' KB')} · ${d('saltos')} · ${d('fps')}`);
    }
  }
}

(async () => {
  const nav = await chromium.launch(), salida = { fecha: new Date().toISOString().slice(0, 10), perfil: PERFIL, veces: VECES, estanciaMs: ESTANCIA_MS, temas: [] };
  for (const tema of TEMAS) {
    const ctx = await nav.newContext({ viewport: { width: 1440, height: 900 }, locale: 'es-DO', timezoneId: 'America/Santo_Domingo' });
    await ctx.addInitScript((oscuro) => {
      localStorage.setItem('user-theme-preference', oscuro ? 'dark' : 'light'); localStorage.setItem('user-theme-manual', 'true');
      window.__saltos = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__saltos += e.value; }).observe({ type: 'layout-shift', buffered: true });
    }, tema === 'oscuro');
    const p = await ctx.newPage(); await entrar(p);
    const cdp = await ctx.newCDPSession(p); await cdp.send('Network.enable');
    if (perfil.red) await cdp.send('Network.emulateNetworkConditions', perfil.red);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: perfil.cpu });
    const cuenta = contador(cdp), rutas = [];
    console.log(`\n${tema} · perfil ${PERFIL}\n${CABECERA}`);
    for (const ruta of RUTAS) {
      try {
        const veces = [];
        for (let i = 0; i < VECES; i++) veces.push(await medirRuta(p, cdp, cuenta, ruta));
        const r = medianas(veces); rutas.push(r); console.log(fila(r));
      }
      catch (e) { console.log(`/${ruta}: no se pudo medir (${String(e.message).split("\n")[0]}) en ${p.url()} · ${await p.$$eval(TITULO, (es) => es.map((x) => x.textContent.trim()).join(" | ")).catch(() => "")}`); }
    }
    salida.temas.push({ tema, rutas });
    await ctx.close();
  }
  await nav.close();
  comparar(salida);
  if (process.env.GUARDAR) {
    mkdirSync(DOCS, { recursive: true });
    const archivo = join(DOCS, `${process.env.GUARDAR}.json`);
    writeFileSync(archivo, `${JSON.stringify(salida, null, 2)}\n`); console.log(`\nGuardado en ${archivo}`);
  }
})();
