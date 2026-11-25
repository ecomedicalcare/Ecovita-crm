#!/usr/bin/env node
/*
 * Revisión de auto responsive (regla de Carlos, docs/flujo-migracion.md §1g). Abre cada ruta en 240, 280 (equipos ultra pequeños), 320, 375, 768, 1024 y
 * 1440 px y avisa de lo que se sale de la pantalla, de los textos que se cortan sin «…», de las filas que se desbordan y (25-nov-2026)
 * de los botones, pestañas, chips y etiquetas cuyo texto pasa de su borde o queda tapado por su contenedor.
 * Necesita Playwright y el sitio corriendo (p. ej. el paquete de tools/empaquetar-smarterasp.sh en el puerto 4100).
 *
 *   node tools/qa-responsive.cjs http://localhost:4100 usuario clave agenda evaluacion_medica certificados
 *
 * Sale con código 1 si algo se desborda: sirve antes de cerrar la ronda de un módulo.
 */
const { chromium } = require('playwright');

const [base = 'http://localhost:4100', usuario, clave, ...rutas] = process.argv.slice(2);
if (!usuario || !clave || !rutas.length) { console.error('Uso: node tools/qa-responsive.cjs <url> <usuario> <clave> <ruta> [ruta…]'); process.exit(2); }
const ANCHOS = (process.env.ANCHOS ? process.env.ANCHOS.split(",").map(Number) : [240, 280, 320, 375, 768, 1024, 1440]);

(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(`${base}/login`); await p.fill('#auUser', usuario); await p.fill('#auPass', clave); await p.press('#auPass', 'Enter'); await p.waitForTimeout(2500);
  let fallas = 0;
  for (const w of ANCHOS) {
    await p.setViewportSize({ width: w, height: 900 });
    for (const r of rutas) {
      await p.goto(`${base}/${r}`); await p.waitForTimeout(2000);
      const res = await p.evaluate(() => {
        const W = document.documentElement.clientWidth, out = new Set();
        const recortado = (e) => { for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') return true; return false; };
        for (const e of document.querySelectorAll('.ck-page *')) {
          const r = e.getBoundingClientRect(), s = getComputedStyle(e);
          if (!r.width || s.position === 'fixed') continue;
          if (r.right > W + 1 && !recortado(e)) out.add(`se sale ${Math.round(r.right - W)} px: ${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}`);
          if (!e.children.length && e.textContent.trim() && e.scrollWidth > e.clientWidth + 2 && s.overflowX === 'visible' && s.textOverflow !== 'ellipsis')
            out.add(`texto cortado: ${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} «${e.textContent.trim().slice(0, 24)}»`);
          // Regla «nada cortado» (25-nov-2026): el contenido de un botón, pestaña, chip o etiqueta no puede pasar de su borde…
          if (e.matches('button, [role=tab], [role=radio], .ck-goo__tab, .ck-chip, .ck-tag, .ck-btn, .ck-fact') && e.scrollWidth > e.clientWidth + 1 && s.textOverflow !== 'ellipsis')
            out.add(`contenido más ancho que su pieza: ${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} «${e.textContent.trim().slice(0, 24)}»`);
          // …ni quedar tapado por un contenedor con overflow oculto (texto cortado por el borde de otra pieza)
          if (!e.children.length && e.textContent.trim() && s.textOverflow !== 'ellipsis') {
            for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
              const sa = getComputedStyle(a); if (sa.overflowX === 'visible' || sa.textOverflow === 'ellipsis') continue;
              if (sa.overflowX === 'auto' || sa.overflowX === 'scroll') break; // fila deslizable: se puede llegar
              const ra = a.getBoundingClientRect();
              if (r.right > ra.right + 1 || r.left < ra.left - 1) out.add(`tapado por su contenedor: ${e.tagName.toLowerCase()} «${e.textContent.trim().slice(0, 24)}» en .${String(a.className).split(' ')[0]}`);
              break;
            }
          }
        }
        return { desborde: document.documentElement.scrollWidth - W, problemas: [...out].slice(0, 10) };
      });
      const mal = res.desborde > 0 || res.problemas.length;
      if (mal) fallas++;
      console.log(`${mal ? '✗' : '✓'} ${w}px /${r}${res.desborde > 0 ? ` · la página se desborda ${res.desborde} px` : ''}`);
      for (const x of res.problemas) console.log(`    ${x}`);
    }
  }
  await b.close();
  console.log(fallas ? `\n${fallas} vista(s) con problemas.` : '\nTodo se ajusta.');
  process.exit(fallas ? 1 : 0);
})();
