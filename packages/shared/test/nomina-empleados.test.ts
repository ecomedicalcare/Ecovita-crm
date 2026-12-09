import { describe, expect, it } from 'vitest';
import {
  antiguedad, cargoSchema, cuentaVisible, empleadoSchema, fueraDeEscala, salarioVigente, textoAntiguedad,
} from '../src/nomina-empleados.js';

describe('nom-1 · salario vigente en una fecha', () => {
  const h = [{ monto: 25000, vigenteDesde: '2025-03-01' }, { monto: 30000, vigenteDesde: '2026-01-01' }, { monto: 32000, vigenteDesde: '2026-07-01' }];
  it('toma el último que ya regía', () => {
    expect(salarioVigente(h, '2026-06-30')).toBe(30000);
    expect(salarioVigente(h, '2026-07-01')).toBe(32000);
  });
  it('null antes del primero', () => expect(salarioVigente(h, '2025-02-28')).toBeNull());
  it('no depende del orden del historial', () => expect(salarioVigente([...h].reverse(), '2026-12-09')).toBe(32000));
});

describe('nom-1 · escala salarial', () => {
  const n = { minimo: 20000, maximo: 30000 };
  it('dentro, abajo y arriba', () => {
    expect(fueraDeEscala(20000, n)).toBeNull();
    expect(fueraDeEscala(30000, n)).toBeNull();
    expect(fueraDeEscala(19999.99, n)).toBe('bajo');
    expect(fueraDeEscala(30000.01, n)).toBe('alto');
  });
  it('sin nivel no se juzga', () => expect(fueraDeEscala(1, null)).toBeNull());
  it('el cargo rechaza un nivel con máximo menor que el mínimo', () => {
    expect(cargoSchema.safeParse({ nombre: 'Recepción', niveles: [{ nivel: 'I', minimo: 30000, maximo: 20000 }] }).success).toBe(false);
  });
});

describe('nom-1 · antigüedad', () => {
  it('cuenta meses cumplidos', () => {
    expect(antiguedad('2024-09-15', '2026-12-09')).toEqual({ anios: 2, meses: 2 });
    expect(antiguedad('2024-09-15', '2026-12-15')).toEqual({ anios: 2, meses: 3 });
    expect(antiguedad('2026-12-01', '2026-12-09')).toEqual({ anios: 0, meses: 0 });
  });
  it('nunca negativa', () => expect(antiguedad('2027-01-01', '2026-12-09')).toEqual({ anios: 0, meses: 0 }));
  it('texto', () => {
    expect(textoAntiguedad({ anios: 0, meses: 0 })).toBe('Menos de un mes');
    expect(textoAntiguedad({ anios: 1, meses: 0 })).toBe('1 año');
    expect(textoAntiguedad({ anios: 2, meses: 1 })).toBe('2 años y 1 mes');
  });
});

describe('nom-1 · ficha del empleado', () => {
  const base = { nombres: 'Ana', apellidos: 'Prueba', documento: '00000000000', ingreso: '2026-01-02' };
  it('acepta lo mínimo y limpia vacíos', () => {
    const r = empleadoSchema.parse({ ...base, sexo: '', nacimiento: '', tipo_cuenta: '' });
    expect(r.sexo).toBeNull();
    expect(r.nacimiento).toBeNull();
    expect(r.tipo).toBe('fijo');
  });
  it('pide nombres, documento e ingreso', () => {
    expect(empleadoSchema.safeParse({ ...base, nombres: ' ' }).success).toBe(false);
    expect(empleadoSchema.safeParse({ ...base, documento: '12' }).success).toBe(false);
    expect(empleadoSchema.safeParse({ ...base, ingreso: '02/01/2026' }).success).toBe(false);
  });
  it('la cuenta solo lleva números y guiones', () => {
    expect(empleadoSchema.safeParse({ ...base, cuenta: '123-456' }).success).toBe(true);
    expect(empleadoSchema.safeParse({ ...base, cuenta: '12a' }).success).toBe(false);
  });
  it('la cuenta se ve enmascarada', () => {
    expect(cuentaVisible('4321')).toBe('•••• 4321');
    expect(cuentaVisible(null)).toBeNull();
  });
});
