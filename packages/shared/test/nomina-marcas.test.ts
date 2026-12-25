/** pon-2a · reglas de la marca: orden de la jornada, distancia, estado del día y validación de la entrada. */
import { describe, expect, it } from 'vitest';
import { ajusteSchema, distanciaM, estadoDia, jornadaDe, marcarSchema, permitidas } from '../src/index.js';

const j = jornadaDe({ trabaja: true, entrada: '08:00', duracion_min: 540, almuerzo_min: 60 });
const base = { jornada: j, ultima: null, llegoMin: null, tolerancia: 10 };

describe('pon-2a: marcas', () => {
  it('el orden de la jornada', () => {
    expect(permitidas(null)).toEqual(['entrada']);
    expect(permitidas('entrada')).toEqual(['almuerzo', 'salida']);
    expect(permitidas('almuerzo')).toEqual(['regreso']);
    expect(permitidas('regreso')).toEqual(['salida']);
    expect(permitidas('salida')).toEqual(['entrada']);
  });

  it('distancia en metros', () => {
    expect(distanciaM({ lat: 18.4861, lng: -69.9312 }, { lat: 18.4861, lng: -69.9312 })).toBe(0);
    const d = distanciaM({ lat: 18.4861, lng: -69.9312 }, { lat: 18.4961, lng: -69.9312 });
    expect(d).toBeGreaterThan(1100); expect(d).toBeLessThan(1120);
  });

  it('estado del día con la tolerancia', () => {
    expect(estadoDia({ ...base, ahoraMin: 7 * 60 }).estado).toBe('por_llegar');
    expect(estadoDia({ ...base, ahoraMin: 8 * 60 + 5 }).estado).toBe('por_llegar');
    expect(estadoDia({ ...base, ahoraMin: 9 * 60 })).toEqual({ estado: 'ausente', tarde_min: 50 });
    expect(estadoDia({ ...base, ultima: 'entrada', llegoMin: 8 * 60 + 25, ahoraMin: 10 * 60 })).toEqual({ estado: 'tarde', tarde_min: 15 });
    expect(estadoDia({ ...base, jornada: null, ahoraMin: 600 }).estado).toBe('sin_turno');
  });

  it('la marca sin internet necesita la hora del teléfono', () => {
    const m = { tipo: 'entrada', lat: 18.48, lng: -69.93, precision_m: 10, dispositivo: 'A'.repeat(32) };
    expect(marcarSchema.safeParse(m).success).toBe(true);
    expect(marcarSchema.safeParse({ ...m, fuera_linea: true }).success).toBe(false);
    expect(marcarSchema.safeParse({ ...m, dispositivo: 'corta' }).success).toBe(false);
  });

  it('la corrección pide motivo', () => {
    expect(ajusteSchema.safeParse({ tipo: 'salida', hora: '2026-12-14T17:00', motivo: 'no' }).success).toBe(false);
    expect(ajusteSchema.safeParse({ tipo: 'salida', hora: '2026-12-14T17:00', motivo: 'Olvidé marcar' }).success).toBe(true);
  });
});

describe('pon-2b: PIN del kiosco', () => {
  it('rechaza los PIN fáciles', async () => {
    const { pinDebil } = await import('../src/index.js');
    for (const x of ['111111', '123456', '654321', '345678']) expect(pinDebil(x)).toBe(true);
    for (const x of ['482915', '112233', '135790']) expect(pinDebil(x)).toBe(false);
  });
});
