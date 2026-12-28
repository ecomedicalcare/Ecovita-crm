/** eco-15 · Las frases de memoria: el nombre se escribe y nunca se dice, y cada saludo corresponde a la hora. */
import { describe, expect, it } from 'vitest';
import { CLAVES_FRASE, FRASES_ECO, alTocarEco, fraseDicha, fraseEscrita, respuestaOpinion, saludoEco } from '../src';

describe('frases de Eco', () => {
  it('ninguna deja la marca del nombre, ni escrita ni dicha, con nombre o sin él', () => {
    for (const k of CLAVES_FRASE) for (const t of [fraseDicha(k), fraseEscrita(k, 'Ana'), fraseEscrita(k, '')]) {
      expect(t).not.toMatch(/[{}]|\s{2}|\s[,.!?]|^\s|\s$/);
    }
    expect(fraseEscrita('dia', 'Ana')).toContain('Ana');
    for (const k of CLAVES_FRASE) expect(fraseDicha(k)).toBe(fraseEscrita(k, ''));
  });
  it('la primera vez saluda según la hora y después varía sin repetir la anterior', () => {
    expect([8, 15, 21].map((h) => saludoEco(h, 0))).toEqual(['dia', 'tarde', 'noche']);
    for (let v = 1; v < 9; v++) expect(saludoEco(9, v)).not.toBe(saludoEco(9, v + 1));
    for (const v of [0, 1, 2, 3, 4]) expect(FRASES_ECO[saludoEco(9, v)]).toContain('?');
  });
  it('al tocarla pregunta en qué ayuda, sin repetirse y sin cifras', () => {
    const k = [0, 1, 2, 3].map(alTocarEco);
    expect(new Set(k).size).toBe(3);
    for (const x of k) expect(FRASES_ECO[x]).not.toMatch(/\d|peso/);
  });
  it('al «No» promete el aviso al administrador; al «Sí», dónde repetirlo', () => {
    expect(FRASES_ECO[respuestaOpinion(false)]).toContain('administrador');
    expect(FRASES_ECO[respuestaOpinion(true)]).toContain('Recorridos');
  });
});
