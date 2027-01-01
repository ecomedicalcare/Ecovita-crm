import { describe, expect, it } from 'vitest';
import { choqueArs, filaQuienFactura, sugerirQuien, textoAvisoHonorario } from '../src/honorarios-ars';
import { medicoArsSchema } from '../src/honorarios-ars-esquema';

describe('hon-2a: quién le factura a la ARS', () => {
  it('sugiere solo con datos claros (≥ 3 citas y 80 % hacia un lado)', () => {
    expect(sugerirQuien(2, 0)).toBeNull();
    expect(sugerirQuien(9, 1)).toBe('clinica');
    expect(sugerirQuien(1, 9)).toBe('medico');
    expect(sugerirQuien(5, 5)).toBeNull();
  });
  it('choque: cobro doble si factura el médico y la clínica envió; sin enviar si factura la clínica', () => {
    expect(choqueArs('medico', 1, 0)).toBe('doble');
    expect(choqueArs('medico', 0, 4)).toBeNull();
    expect(choqueArs('clinica', 3, 0)).toBeNull();
    expect(choqueArs('clinica', 3, 2)).toBe('sin_enviar');
  });
  it('sin fila cuenta como «la clínica»', () => {
    const f = filaQuienFactura({ medico_id: 1, medico: 'Ana Ficticia', ars_id: 2, ars: 'ARS Prueba', citas: 5, enviadas: 0, sin_enviar: 5, recientes: 0, anotado: null, codigo: null });
    expect(f).toMatchObject({ sugerida: 'medico', choque: 'sin_enviar' });
  });
  it('valida el código y limpia el vacío', () => {
    expect(medicoArsSchema.parse({ medico_id: 1, ars_id: 2, codigo: '  ', factura: 'medico' }).codigo).toBeNull();
    expect(medicoArsSchema.safeParse({ medico_id: 1, ars_id: 2, codigo: 'x'.repeat(31), factura: 'medico' }).success).toBe(false);
  });
  it('el aviso dice qué pasa y con quién', () => {
    expect(textoAvisoHonorario({ id: 'x', tipo: 'doble', medico_id: 1, medico: 'Ana', ars: 'ARS Prueba', citas: 2 })).toContain('posible cobro doble');
    expect(textoAvisoHonorario({ id: 'x', tipo: 'sin_enviar', medico_id: 1, medico: 'Ana', ars: 'ARS Prueba', citas: 1 })).toContain('1 cita con ARS Prueba');
  });
});
