/** hon-4c2b · CON-007 y CON-009: las revisiones de Nómina validan con esquema y el salario es mayor que cero. Datos ficticios. */
import { describe, expect, it } from 'vitest';
import {
  anularPrestamoSchema, eliminarEstructuraSchema, quitarFilaSchema, revisarDispositivoSchema, revisarNovedadesSchema,
  revisarPrestamoSchema, salarioSchema,
} from '../src/index';

describe('CON-007: revisar, anular y quitar', () => {
  it('decision solo acepta aprobar o rechazar', () => {
    expect(revisarPrestamoSchema.safeParse({ id: 1, decision: 'tal-vez' }).success).toBe(false);
    expect(revisarPrestamoSchema.parse({ id: 1, decision: 'aprobar' })).toEqual({ id: 1, decision: 'aprobar', nota: null });
  });
  it('rechazar pide la nota y la nota larga se avisa en vez de cortarse', () => {
    expect(revisarPrestamoSchema.safeParse({ id: 1, decision: 'rechazar', nota: '  ' }).error?.issues[0]?.message).toBe('Escribe por qué se rechaza.');
    expect(revisarNovedadesSchema.safeParse({ ids: [1], decision: 'rechazar', nota: 'x'.repeat(301) }).success).toBe(false);
  });
  it('las novedades: al menos una, sin repetidas y máximo 200', () => {
    expect(revisarNovedadesSchema.parse({ ids: [3, 3, 4], decision: 'aprobar', nota: '' }).ids).toEqual([3, 4]);
    expect(revisarNovedadesSchema.safeParse({ ids: [], decision: 'aprobar' }).success).toBe(false);
    expect(revisarNovedadesSchema.safeParse({ ids: Array.from({ length: 201 }, (_, i) => i + 1), decision: 'aprobar' }).success).toBe(false);
  });
  it('anular un préstamo pide el motivo', () => {
    expect(anularPrestamoSchema.safeParse({ id: 2, nota: '' }).success).toBe(false);
    expect(anularPrestamoSchema.parse({ id: 2, nota: ' Error de captura ' }).nota).toBe('Error de captura');
  });
  it('dispositivo, fila y estructura: tipos cerrados', () => {
    expect(revisarDispositivoSchema.safeParse({ id: 4, aprobar: 'si' }).success).toBe(false);
    expect(quitarFilaSchema.safeParse({ id: 1, tipo: 'salario' }).success).toBe(false);
    expect(eliminarEstructuraSchema.parse({ id: '7', tipo: 'cargo' })).toEqual({ id: 7, tipo: 'cargo' });
  });
});

describe('CON-009: cambio de salario', () => {
  const base = { empleado_id: 1, vigente_desde: '2026-12-16', motivo: 'Aumento anual' };
  it('el salario debe ser mayor que cero, igual que en la pantalla', () => {
    expect(salarioSchema.safeParse({ ...base, monto: 0 }).success).toBe(false);
    expect(salarioSchema.safeParse({ ...base, monto: 45000 }).success).toBe(true);
  });
});
