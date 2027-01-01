/** Inicio M3 (FRM-001): el período personalizado del panel, con el mismo tope que la API. */
import { describe, expect, it } from 'vitest';
import { rangoPersonalizadoSchema } from '../src/dashboard-rango';

const error = (desde: string, hasta: string) => {
  const r = rangoPersonalizadoSchema.safeParse({ desde, hasta });
  return r.success ? null : r.error.issues[0]!.message;
};

describe('rangoPersonalizadoSchema', () => {
  it('acepta un período en orden', () => expect(error('2026-12-01', '2026-12-24')).toBeNull());
  it('acepta un solo día', () => expect(error('2026-12-24', '2026-12-24')).toBeNull());
  it('pide las dos fechas', () => {
    expect(error('', '2026-12-24')).toBe('Elige la fecha de inicio.');
    expect(error('2026-12-01', '')).toBe('Elige la fecha de fin.');
  });
  it('no deja «Hasta» antes de «Desde»', () => expect(error('2026-12-24', '2026-12-01')).toBe('«Hasta» no puede ser antes de «Desde».'));
  it('acepta hasta 1,100 días y rechaza más', () => {
    expect(error('2024-01-01', '2027-01-05')).toBeNull();
    expect(error('2024-01-01', '2027-01-06')).toMatch(/1,100 días/);
  });
});
