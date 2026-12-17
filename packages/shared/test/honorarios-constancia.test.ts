/** hon-4a2 · constancia anual de retención (P6). Datos ficticios. */
import { describe, expect, it } from 'vitest';
import { anioConstancias, constanciaHtml, constanciaSchema, esMesConstancias, totalesConstancia, type ConstanciaRetencion } from '../src/index.js';

const filas = [
  { numero: 'HL-00001', mes: '2026-10', fecha_pago: '2026-11-15', ncf: 'B1100000001', bruto: 10000, retencion: 1000, neto: 9000 },
  { numero: 'HL-00002', mes: '2026-11', fecha_pago: '2026-12-16', ncf: 'B1100000002', bruto: 10000.05, retencion: 1500.01, neto: 8500.04 },
];
const d: ConstanciaRetencion = {
  medico_id: 9001, medico: 'Marta Prueba Ficticia', persona: 'fisica', rnc: null, cedula: '001-0000001-1', anio: 2026, filas,
  totales: totalesConstancia(filas), clinica: { nombre: 'Clínica Ficticia', rnc: '100000000', direccion: '', telefono: '', logo: null },
  emite: 'Ana Admin Ficticia', emitida: '2027-01-10',
};

describe('hon-4a2: constancia anual', () => {
  it('suma el año al centavo', () => {
    expect(d.totales).toEqual({ bruto: 20000.05, retencion: 2500.01, neto: 17500.04 });
  });
  it('en enero toca emitir las del año anterior', () => {
    expect(esMesConstancias('2027-01-05')).toBe(true);
    expect(esMesConstancias('2027-02-01')).toBe(false);
    expect(anioConstancias('2027-01-05')).toBe(2026);
  });
  it('lleva cédula, cada liquidación con su NCF, lo retenido y la firma de quien emite', () => {
    const h = constanciaHtml(d);
    expect(h).toContain('Constancia de retención de ISR · Año 2026');
    expect(h).toContain('Cédula 001-0000001-1');
    expect(h).toContain('NCF B1100000002');
    expect(h).toContain('RD$ 2,500.01');
    expect(h).toContain('Ana Admin Ficticia');
  });
  it('a una sociedad no se le retiene', () => {
    const h = constanciaHtml({ ...d, persona: 'sociedad', rnc: '130000001', filas: [{ ...filas[0]!, retencion: 0, neto: 10000 }],
      totales: { bruto: 10000, retencion: 0, neto: 10000 } });
    expect(h).toContain('RNC 130000001');
    expect(h).toContain('no se le retuvo');
  });
  it('rechaza años fuera de rango', () => {
    expect(constanciaSchema.safeParse({ medico_id: 1, anio: 2019 }).success).toBe(false);
    expect(constanciaSchema.safeParse({ medico_id: 1, anio: 2026 }).success).toBe(true);
  });
});
