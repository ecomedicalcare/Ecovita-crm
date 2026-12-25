import { describe, expect, it } from 'vitest';
import { anonimizarIa } from '../src/pacs';

describe('ia-inf-4 · casos parecidos sin datos del paciente', () => {
  it('quita nombre, apellidos, cédula, teléfono y fechas', () => {
    const t = anonimizarIa('María Pérez Gómez (001-1234567-8), tel. 809-555-1234, estudio del 12/03/2026. Control de la paciente PÉREZ en 2026-03-12.', ['María', 'Pérez Gómez']);
    expect(t).toBe('[paciente] [paciente] [paciente] ([documento]), tel. [teléfono], estudio del [fecha]. Control de la paciente [paciente] en [fecha].');
  });
  it('no toca palabras médicas que contienen el nombre ni las medidas', () => {
    expect(anonimizarIa('Ana: lóbulo derecho de 1,2 cm; ecografía anal normal. Tiroides de 45 x 18 mm.', ['Ana'])).toBe('[paciente]: lóbulo derecho de 1,2 cm; ecografía anal normal. Tiroides de 45 x 18 mm.');
    expect(anonimizarIa('Pasaporte AB123456 vigente', [], ['AB123456'])).toBe('Pasaporte [documento] vigente');
  });
});
