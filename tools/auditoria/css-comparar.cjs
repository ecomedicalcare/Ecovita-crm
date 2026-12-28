#!/usr/bin/env node
/*
 * Compara el estilo calculado de cada elemento visible entre dos versiones de la web (antes / después), para pasar CSS
 * viejo a Tailwind sin que cambie nada a la vista (hilo «Pasar el CSS viejo a Tailwind», 28-dic-2026). Datos FICTICIOS:
 * va contra el entorno local de tools/auditoria/levantar.sh. Más fiable que comparar píxeles: la hora, las animaciones
 * y la aurora no cuentan; dice qué elemento y qué propiedad cambió.
 *
 *   node tools/auditoria/css-comparar.cjs --guardar /tmp/antes.json inicio agenda   (con la versión «antes» servida)
 *   node tools/auditoria/css-comparar.cjs --guardar /tmp/despues.json inicio agenda (con la versión nueva)
 *   node tools/auditoria/css-comparar.cjs --comparar /tmp/antes.json /tmp/despues.json
 *   ANCHOS=390,1440 TEMAS=claro,oscuro …   (por omisión 390 y 1440, claro y oscuro)
 *   "kit#Movimiento" abre la ruta y toca esa pestaña (secciones que no van en la URL)
 * Cada versión se sirve en :5173 (la API solo acepta ese origen): npx vite preview --outDir <dist> --port 5173.
 */
const { chromium } = require('playwright');

const lista = (v, d) => (v ? v.split(',').map((x) => x.trim()).filter(Boolean) : d);
const B = process.env.BASE ?? 'http://localhost:5173';
const RUTAS = lista(process.argv.slice(2).join(','), ['inicio']);
const ANCHOS = lista(process.env.ANCHOS, ['390', '1440']).map(Number);
const TEMAS = lista(process.env.TEMAS, ['claro', 'oscuro']);
const USUARIO = process.env.E2E_USUARIO ?? 'e2e', CLAVE = process.env.E2E_CLAVE ?? 'Clave-E2E-ficticia-1';
for (const u of [B]) if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(u)) { console.error('Solo contra el entorno local.'); process.exit(2); }

const PROPS = ['display', 'position', 'color', 'background-color', 'background-image', 'border-top-width', 'border-top-color',
  'border-top-style', 'border-left-width', 'border-top-left-radius', 'border-bottom-right-radius', 'box-shadow', 'padding-top', 'padding-right', 'padding-bottom',
  'padding-left', 'margin-top', 'margin-bottom', 'gap', 'font-size', 'font-weight', 'line-height', 'letter-spacing',
  'text-transform', 'text-align', 'opacity', 'grid-template-columns', 'flex-direction', 'justify-content', 'align-items',
  'overflow-x', 'z-index', 'visibility', 'white-space', 'outline-style', 'cursor', 'fill', 'stroke'];

/** Huella de la página: ruta del elemento → caja redondeada + propiedades. */
function huella(props) {
  const out = {};
  const ruta = (el) => {
    const partes = [];
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const i = e.parentElement ? [...e.parentElement.children].indexOf(e) : 0;
      partes.unshift(`${e.tagName.toLowerCase()}${i}`);
    }
    return partes.join('>');
  };
  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el);
    const v = { caja: [r.x, r.y, r.width, r.height].map((n) => Math.round(n)).join(',') };
    // Las sombras de Tailwind llevan anillos vacíos delante: no cambian nada a la vista
    for (const p of props) v[p] = cs.getPropertyValue(p).replace(/rgba\(0, 0, 0, 0\) 0px 0px 0px 0px, /g, '');
    v.clase = (typeof el.className === 'string' ? el.className : '').slice(0, 80);
    out[ruta(el)] = v;
  }
  return out;
}

async function abrir(nav, base, tema, ancho) {
  const ctx = await nav.newContext({ viewport: { width: ancho, height: 900 }, locale: 'es-DO', timezoneId: 'America/Santo_Domingo', reducedMotion: 'reduce' });
  await ctx.addInitScript((oscuro) => {
    localStorage.setItem('user-theme-preference', oscuro ? 'dark' : 'light'); localStorage.setItem('user-theme-manual', 'true');
  }, tema === 'oscuro');
  const p = await ctx.newPage();
  await p.goto(`${base}/login`); await p.fill('#auUser', USUARIO); await p.fill('#auPass', CLAVE); await p.press('#auPass', 'Enter');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20_000 });
  return { ctx, p };
}

/** «kit#Movimiento»: abre la ruta y toca la pestaña con ese nombre (las secciones que no están en la URL). */
async function ir(p, base, rutaYPestana) {
  const [ruta, pestana] = rutaYPestana.split('#');
  const url = `${base}/${ruta === 'inicio' ? '' : ruta}`;
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  if (await p.locator('button[data-empresa]').first().waitFor({ state: 'visible', timeout: 4_000 }).then(() => true, () => false)) {
    await p.locator('button[data-empresa]').first().click();
    await p.waitForURL((u) => !u.pathname.startsWith('/empresa'), { timeout: 20_000 });
    await p.goto(url, { waitUntil: 'domcontentloaded' });
  }
  const acepto = p.getByRole('button', { name: 'Acepto los términos' });
  if (await acepto.waitFor({ state: 'visible', timeout: 2_000 }).then(() => true, () => false)) await acepto.click();
  await p.waitForLoadState('networkidle').catch(() => {});
  if (pestana) { await p.getByRole('tab', { name: pestana }).first().click(); await p.waitForLoadState('networkidle').catch(() => {}); }
  await p.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' });
  await p.waitForTimeout(1200);
  return p.evaluate(huella, PROPS);
}

const { writeFileSync, readFileSync } = require('node:fs');
const [modo, archivo, ...resto] = process.argv.slice(2);

/** TOL=1: diferencias de hasta 1 px en números (redondeo a la escala de 4 px de Tailwind) no cuentan. */
const TOL = Number(process.env.TOL ?? 0);
function casiIgual(a, b) {
  if (!TOL) return false;
  const na = String(a).match(/-?[\d.]+/g), nb = String(b).match(/-?[\d.]+/g);
  if (!na || !nb || na.length !== nb.length || String(a).replace(/-?[\d.]+/g, '#') !== String(b).replace(/-?[\d.]+/g, '#')) return false;
  return na.every((x, i) => Math.abs(Number(x) - Number(nb[i])) <= TOL);
}

const limpia = (v) => String(v).replace(/rgba\(0, 0, 0, 0\) 0px 0px 0px 0px, /g, '');
function comparar(ha, hb) {
  const difs = [];
  for (const k of new Set([...Object.keys(ha), ...Object.keys(hb)])) {
    if (!ha[k] || !hb[k]) { difs.push(`${ha[k] ? '−' : '+'} ${k} .${(ha[k] ?? hb[k]).clase}`); continue; }
    for (const p of ['caja', ...PROPS]) if (limpia(ha[k][p]) !== limpia(hb[k][p]) && !casiIgual(ha[k][p], hb[k][p])) difs.push(`  ${k} .${ha[k].clase} · ${p}: ${ha[k][p]} → ${hb[k][p]}`);
  }
  return difs;
}

(async () => {
  if (modo === '--comparar') {
    const [a, b] = [archivo, resto[0]].map((f) => JSON.parse(readFileSync(f, 'utf8')));
    let total = 0;
    for (const k of Object.keys(a)) {
      if (!b[k]) { console.log(`? ${k}: falta en la segunda`); continue; }
      const difs = comparar(a[k], b[k]);
      total += difs.length;
      console.log(`${difs.length ? '✗' : '✓'} ${k}: ${difs.length} diferencias (${Object.keys(b[k]).length} elementos)`);
      for (const d of difs.slice(0, Number(process.env.MAX ?? 15))) console.log(d);
    }
    process.exit(total ? 1 : 0);
  }
  if (modo !== '--guardar' || !archivo) { console.error('Uso: --guardar archivo.json rutas… | --comparar a.json b.json'); process.exit(2); }
  const rutas = resto.length ? resto : RUTAS;
  const nav = await chromium.launch();
  const out = {};
  for (const tema of TEMAS) for (const ancho of ANCHOS) {
    const a = await abrir(nav, B, tema, ancho);
    for (const ruta of rutas) { out[`${ruta} ${ancho} ${tema}`] = await ir(a.p, B, ruta); console.log(`· ${ruta} ${ancho} ${tema}`); }
    await a.ctx.close();
  }
  await nav.close();
  writeFileSync(archivo, JSON.stringify(out));
})().catch((e) => { console.error(e); process.exit(2); });
