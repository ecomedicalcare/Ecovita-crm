import { describe, expect, it } from 'vitest';
import { acuerdoHonorarioSchema, empleadoSchema } from '../src/index.js';

/** M3 de Nómina: reglas que antes solo revisaba la API (FRM-006/007/008); datos ficticios. */
const base = { nombres: 'Rosa', apellidos: 'Ficticia', documento: 'PAS123456', ingreso: '2026-12-01' };
const msg = (r: { success: boolean; error?: { issues: { message: string }[] } }) => r.error?.issues[0]?.message;

describe('formularios de Nómina', () => {
  it('cédula de 11 dígitos con su dígito verificador; un pasaporte pasa', () => {
    expect(empleadoSchema.safeParse(base).success).toBe(true);
    expect(msg(empleadoSchema.safeParse({ ...base, documento: '001-0000000-2' }))).toBe('El dígito verificador de la cédula no coincide.');
  });
  it('el correo, si se escribe, tiene que ser válido', () => {
    expect(empleadoSchema.safeParse({ ...base, correo: 'rosa@ejemplo.do' }).success).toBe(true);
    expect(msg(empleadoSchema.safeParse({ ...base, correo: 'rosa@' }))).toMatch(/correo válido/);
  });
  it('el RNC de la sociedad se revisa con su dígito verificador', () => {
    const a = { medico_id: 1, persona: 'sociedad' as const, desde: '2026-12-01' };
    expect(msg(acuerdoHonorarioSchema.safeParse({ ...a, rnc: '123' }))).toBe('Un RNC tiene 9 dígitos y una cédula 11.');
    expect(acuerdoHonorarioSchema.safeParse({ ...a, rnc: null }).success).toBe(false);
  });
});
