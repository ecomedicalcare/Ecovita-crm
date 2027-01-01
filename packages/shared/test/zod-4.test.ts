/** Zod 4 (N1-03 de la auditoría): lo que cambió de la 3 a la 4 y Ecognia necesita que siga igual. */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { avisoCriticoSchema, favZ, hcMasivoSchema, noLlego } from '../src/index.js';

const error = (e: z.ZodTypeAny, x: unknown) => e.safeParse(x).error!.issues[0]!;

describe('noLlego', () => {
  const e = z.object({ nombre: z.string(), filas: z.array(z.object({ n: z.number() })) });
  it('reconoce el campo que no llegó, también dentro de una lista', () => {
    const a = { filas: [] }, b = { nombre: 'x', filas: [{ n: 1 }, {}] };
    expect(noLlego(error(e, a), a)).toBe(true);
    expect(noLlego(error(e, b), b)).toBe(true);
  });
  it('un campo con otro tipo o en null sí llegó', () => {
    for (const nombre of [5, null]) expect(noLlego(error(e, { nombre, filas: [] }), { nombre, filas: [] })).toBe(false);
  });
  it('no se rompe sin cuerpo ni sin error', () => {
    expect(noLlego(error(e, undefined), undefined)).toBe(true);
    expect(noLlego(undefined, {})).toBe(false);
  });
});

describe('esquemas que cambiaban con Zod 4', () => {
  it('un mapa por claves fijas admite que falten claves (partialRecord)', () => {
    expect(favZ.safeParse({ D: { puntos: {} } }).error?.issues ?? []).not.toContainEqual(expect.objectContaining({ path: ['D', 'puntos', expect.anything()] }));
  });
  it('el medio del aviso crítico conserva su mensaje en español', () => {
    const r = avisoCriticoSchema.safeParse({ medio: 'paloma' });
    expect(r.error!.issues.map((i) => i.message)).toContain('Elija por qué medio se avisó.');
  });
  it('los filtros de historias en lote aceptan solo algunos', () => {
    expect(hcMasivoSchema.parse({ filtros: { chip: 'cert' } }).filtros).toMatchObject({ chip: 'cert' });
    expect(hcMasivoSchema.parse({}).filtros).toBeNull();
  });
});
