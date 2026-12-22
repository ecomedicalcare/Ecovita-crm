import { describe, expect, it } from 'vitest';
import { BIBLIOTECA_IA, buscarBiblioteca } from '../src/pacs';

describe('ia-inf-3 · biblioteca', () => {
  it('encuentra la guía por las palabras del estudio y respeta la modalidad', () => {
    expect(buscarBiblioteca('Ecografía de tiroides: nódulo sólido hipoecoico', 'ECO')[0]?.id).toBe('tirads');
    expect(buscarBiblioteca('Doppler carotídeo, estenosis de la ACI', 'ECO')[0]?.id).toBe('sru-carotida');
    expect(buscarBiblioteca('nódulo pulmonar de 7 mm', 'TAC')[0]?.id).toBe('fleischner');
    expect(buscarBiblioteca('nódulo pulmonar de 7 mm', 'ECO').map((g) => g.id)).not.toContain('fleischner');
    expect(buscarBiblioteca('rodilla normal', 'RX')).toEqual([]);
  });
  it('cada guía tiene id único, fuente y nada de «radiológico»', () => {
    expect(new Set(BIBLIOTECA_IA.map((g) => g.id)).size).toBe(BIBLIOTECA_IA.length);
    for (const g of BIBLIOTECA_IA) { expect(g.fuente).not.toBe(''); expect(`${g.titulo} ${g.texto}`).not.toMatch(/radiol[oó]gic/i); }
  });
});
