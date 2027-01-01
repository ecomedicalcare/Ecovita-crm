import { describe, expect, it } from 'vitest';
import { calcularMesSchema } from '../src/honorarios-liquidacion';

// El 1-ene-2027 «2026-13» dejó de ser futuro, pasó la validación y PostgreSQL respondió con error 500.
describe('el mes tiene que existir', () => {
  it.each(['2026-13', '2026-00', '2026-99', '2026-1', ''])('rechaza %s', (mes) => {
    expect(calcularMesSchema.safeParse({ mes }).success).toBe(false);
  });
  it.each(['2026-01', '2026-09', '2026-10', '2026-12'])('acepta %s', (mes) => {
    expect(calcularMesSchema.safeParse({ mes }).success).toBe(true);
  });
});
