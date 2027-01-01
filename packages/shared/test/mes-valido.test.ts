import { describe, expect, it } from 'vitest';
import { calcularMesSchema } from '../src';

describe('el mes que se pide', () => {
  // «2026-13» llegaba a la base y respondía con un error interno en cuanto empezó 2027
  it('solo acepta meses del 01 al 12', () => {
    for (const mes of ['2026-01', '2026-12']) expect(calcularMesSchema.safeParse({ mes }).success).toBe(true);
    for (const mes of ['2026-13', '2026-00', '2026-1']) expect(calcularMesSchema.safeParse({ mes }).success).toBe(false);
  });
});
