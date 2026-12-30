#!/usr/bin/env node
// Arma la página de pausa de Ecognia en UN solo archivo (pausa-ecognia.html) con estilos, código y logo dentro.
// Uso: node tools/pausa/armar.mjs
// Para poner Ecognia en pausa se sube ese archivo por FTP con el nombre app_offline.htm (ver tools/pausa/LEEME.md).
// En el repositorio NUNCA se llama app_offline.htm: si el despliegue lo subiera con ese nombre, Ecognia quedaría en pausa sola.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const aqui = new URL('.', import.meta.url).pathname;
const raiz = join(aqui, '..', '..');
const leer = (r) => readFileSync(join(aqui, r), 'utf8');

// Logo de Ecognia con colores por clase, para que cambie solo entre claro y oscuro. Las cifras se acortan a 1 decimal.
let logo = readFileSync(join(raiz, 'apps/web/public/marca/logo-ecognia.svg'), 'utf8')
  .replace(/<\?xml[^>]*>/, '')
  .replace(/(\d+\.\d)\d+/g, '$1')
  .replace('<svg ', '<svg class="logo" role="img" aria-label="Ecognia" ')
  .replace('stop-color="#0D9488"', 'class="lg1"')
  .replace('stop-color="#4F46E5"', 'class="lg2"')
  .replace('fill="#0F1D3A"', 'class="lt"')
  .replace(/<circle([^>]*)r="4\.3" fill="#0EA5A4" opacity="\.28"\/>/, '<circle$1r="4.3" class="lh"/>')
  .replace(/<circle([^>]*)r="2\.6" fill="#0EA5A4"\/>/, '<circle$1r="2.6" class="lp"/>')
  .trim();
if (/#0F1D3A|#0EA5A4|stop-color/.test(logo)) throw new Error('El logo cambió: revisa los reemplazos de armar.mjs');

// Fuera del ASCII todo va escapado: así se lee bien aunque el servidor no diga que es UTF-8.
const htmlSeguro = (s) => s.replace(/[^\x00-\x7F]/gu, (c) => `&#x${c.codePointAt(0).toString(16).toUpperCase()};`);
const jsSeguro = (s) => s.replace(/[^\x00-\x7F]/gu, (c) => {
  const cp = c.codePointAt(0);
  return cp > 0xffff ? `\\u{${cp.toString(16)}}` : `\\u${cp.toString(16).padStart(4, '0')}`;
});
const js = jsSeguro(['eco.js', 'juego.js', 'pagina.js'].map(leer).join('\n'))
  .replace(/^\s*\/\*\s*(global|exported)[^*]*\*\/\s*$/gm, '');
if (js.includes('</script')) throw new Error('El código no puede contener </script');

const pagina = htmlSeguro(leer('pagina.html').replace('<!--LOGO-->', logo)).replace('/*JS*/', () => js);
const salida = join(aqui, 'pausa-ecognia.html');
writeFileSync(salida, pagina);
console.log(`✓ tools/pausa/pausa-ecognia.html (${(Buffer.byteLength(pagina) / 1024).toFixed(1)} KB)`);
