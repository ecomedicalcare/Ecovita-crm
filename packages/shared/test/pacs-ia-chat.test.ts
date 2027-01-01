import { describe, expect, it } from 'vitest';
import { ideasIa, preferenciasIa, repartirIa, seccionProbable } from '../src/index.js';

describe('ideas según el estudio', () => {
  it('una mamografía no pregunta lo mismo que un Doppler, y siempre son cuatro', () => {
    const mama = ideasIa({ modalidad: 'RX', tipo: 'Mamografía bilateral' }, false), dop = ideasIa({ modalidad: 'ECO', tipo: 'Doppler venoso de miembros inferiores' }, false);
    expect(mama.join()).toContain('BI-RADS');
    expect(dop.join()).toContain('reflujos');
    for (const t of ['Mamografía', 'Ecografía de tiroides', 'Doppler carotídeo', 'Estudio raro']) expect(ideasIa({ modalidad: 'TAC', tipo: t }, true)).toHaveLength(4);
  });
  it('con el informe escrito no ofrece redactarlo', () => {
    expect(ideasIa({ modalidad: 'TAC', tipo: 'Tórax' }, true)[0]).toMatch(/^Revisa/);
    expect(ideasIa({ modalidad: 'TAC', tipo: 'Tórax' }, false)[0]).toMatch(/^Redacta/);
  });
});

describe('sección más probable', () => {
  it('primero lo que se pidió, después cómo empieza la respuesta', () => {
    expect(seccionProbable('¿Qué estudio adicional pedirías?', '<p>Resonancia.</p>')).toBe('recomendaciones');
    expect(seccionProbable('¿Qué TI-RADS corresponde?', '<p>TR4.</p>')).toBe('conclusion');
    expect(seccionProbable('hazlo más corto', '<p>Se sugiere control en 6 meses.</p>')).toBe('recomendaciones');
    expect(seccionProbable('hazlo más corto', '<p>Hígado de tamaño normal.</p>')).toBe('hallazgos');
  });
});

describe('repartir un informe entero', () => {
  it('con el título solo, dentro del párrafo o numerado', () => {
    const r = repartirIa('<p>Aquí va:</p><p><strong>1. Técnica empleada</strong></p><p>Transductor lineal.</p><p><strong>Hallazgos:</strong> Nódulo de 12 mm.</p><ul><li>Otro</li></ul><h3><strong>Impresión diagnóstica</strong></h3><p>TI-RADS 4.</p>')!;
    expect(r).toEqual({ tecnica: '<p>Transductor lineal.</p>', hallazgos: '<p>Nódulo de 12 mm.</p><ul><li>Otro</li></ul>', conclusion: '<p>TI-RADS 4.</p>', recomendaciones: '' });
  });
  it('una respuesta con un solo título, o con negritas, no es un informe', () => {
    expect(repartirIa('<p><strong>Hallazgos:</strong> normal</p>')).toBeNull();
    expect(repartirIa('<p>Un nódulo <strong>sólido</strong> de <strong>12 mm</strong></p>')).toBeNull();
  });
});

it('útil propone seguir igual; no útil, lo contrario de como vino', () => {
  expect(preferenciasIa('<p>Corto</p>', true).map((p) => p.k)).toEqual(['corta', 'parrafo']);
  expect(preferenciasIa(`<ul><li>${'largo '.repeat(200)}</li></ul>`, false).map((p) => p.k)).toEqual(['corta', 'parrafo', 'pegar']);
});
