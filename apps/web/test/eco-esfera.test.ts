/** eco-12 · Los colores de la esfera se ven sobre claro y sobre la noche de Eco, y todos los que se ofrecen existen. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COLORES_ESFERA } from '@ecovita/shared';
import { color } from '../src/marco/eco/color';

const css = readFileSync(new URL('../src/estilos/tokens-eco-esfera.css', import.meta.url), 'utf8');
const luz = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
const contraste = (a: string, b: string) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };

describe('colores de la esfera', () => {
  it('lee también los tonos que el compilador acorta', () => expect([color(' #fff'), color('#0d9488')]).toEqual([[255, 255, 255], [13, 148, 136]]));
  it.each(COLORES_ESFERA)('%s contrasta 3 a 1 o más en claro y en oscuro', (c) => {
    const bloque = css.split(`[data-eco-color='${c}'] {`)[1]!.split('}')[0]!, v = (k: string) => new RegExp(`--eco-${k}: (#[0-9a-f]{6});`).exec(bloque)![1]!;
    for (const k of ['hondo', 'hondo2']) expect(contraste(v(k), '#ffffff'), `${k} sobre blanco`).toBeGreaterThanOrEqual(3);
    for (const k of ['luz', 'luz2', 'pulso']) expect(contraste(v(k), '#0b1230'), `${k} sobre la noche`).toBeGreaterThanOrEqual(3);
  });
});
