/** inf-1 (plan-informe-pacs): el saneador del informe deja pasar solo campos válidos y quita lo peligroso. Ficticio. */
import { describe, expect, it } from 'vitest';
import { aplanarCampos, camposDe, htmlCampo, type CampoPacs } from '@ecovita/shared';
import { htmlSeguro } from '../src/modulos/pacs/informe/html';

const c: CampoPacs = { id: 'ld', t: 'medida3d', u: ['cm', 'mm'], un: 'cm', v: [4.5, 1.5, 1.4], vol: true };

describe('inf-1 · htmlSeguro con campos', () => {
  it('conserva un campo válido con su JSON intacto', () => {
    const limpio = htmlSeguro(`<p>Lóbulo ${htmlCampo(c)}</p>`);
    expect(camposDe(limpio)).toEqual([c]);
    expect(aplanarCampos(limpio)).toBe('<p>Lóbulo 4.5 × 1.5 × 1.4 cm (volumen 4.9 ml)</p>');
  });
  it('quita el data-campo inválido y deja el texto', () => {
    const limpio = htmlSeguro('<p><span data-campo="{&quot;t&quot;:&quot;malo&quot;}">texto</span></p>');
    expect(limpio).not.toContain('data-campo');
    expect(limpio).toContain('texto');
  });
  it('no deja pasar atributos peligrosos junto al campo', () => {
    const limpio = htmlSeguro(`<p><span data-campo="${htmlCampo(c).match(/data-campo="([^"]*)"/)?.[1]}" onclick="alert(1)">x</span><script>alert(2)</script></p>`);
    expect(limpio).not.toMatch(/onclick|script|alert/);
    expect(camposDe(limpio)).toHaveLength(1);
  });
});
