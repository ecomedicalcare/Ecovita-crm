import { describe, expect, it } from 'vitest';
import { GRUPO_OTROS, agruparCosto, mesesEntre, provisionEmpleado, reporteNomSchema, totalProvisiones, type ReciboCosto } from '../src/index.js';

// nom-9: reportes de Nómina (docs/propuesta-nom-reportes.md, aprobada por Carlos el 15-dic-2026). Datos ficticios.
const rec = (x: Partial<ReciboCosto>): ReciboCosto => ({
  empleadoId: 1, nombre: 'Ana Ficticia', departamento: 'Imágenes', centro: 'CC-1', medico: false, mes: '2026-11',
  bruto: 15000, salario: 15000, especiales: 0, prestaciones: 0, afp: 1065, sfs: 1063.5, srl: 165, infotep: 150, ...x,
});
const PL = { divisor: 23.83, plazoDias: 10, preaviso: [7, 14, 28] as [number, number, number], cesantia: { m3: 6, m6: 13, anio: 21, anio5: 23 } };

describe('costo de la nómina (D2, D3)', () => {
  it('costo = bruto + aportes de la clínica, por grupo y mes, de mayor a menor', () => {
    const r = agruparCosto([rec({}), rec({ mes: '2026-12' }), rec({ empleadoId: 2, nombre: 'Luis Ficticio', departamento: null, bruto: 40000, salario: 30000, especiales: 10000 })],
      'departamento', '2026-11', '2026-12');
    expect(r.filas.map((f) => f.nombre)).toEqual(['Sin departamento', 'Imágenes']);
    const img = r.filas[1]!;
    expect(img).toMatchObject({ personas: 1, bruto: 30000, aportes: 4887, costo: 34887 });
    expect(img.meses).toEqual([{ mes: '2026-11', costo: 17443.5, bruto: 15000, aportes: 2443.5 }, { mes: '2026-12', costo: 17443.5, bruto: 15000, aportes: 2443.5 }]);
    expect(r.filas[0]!.especiales).toBe(10000);
    expect(r.total.personas).toBe(2);
    expect(r.filas.reduce((s, f) => s + f.parte, 0)).toBeCloseTo(100, 1);
  });
  it('por médico: cada médico aparte y el resto del personal junto', () => {
    const r = agruparCosto([rec({ medico: true, nombre: 'Dra. Ficticia', empleadoId: 7 }), rec({}), rec({ empleadoId: 3 })], 'medico', '2026-11', '2026-11');
    expect(r.filas.map((f) => [f.nombre, f.personas])).toEqual([['Personal que no es médico', 2], ['Dra. Ficticia', 1]]);
  });
  it('meses del rango y validación del filtro', () => {
    expect(mesesEntre('2025-11', '2026-02')).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
    expect(reporteNomSchema.safeParse({ desde: '2026-05', hasta: '2026-01' }).success).toBe(false);
    expect(reporteNomSchema.safeParse({ desde: '2023-01', hasta: '2026-01' }).success).toBe(false);
  });
});

describe('provisiones (D4, solo reporte)', () => {
  const base = { empleadoId: 1, nombre: 'Ana Ficticia', ingreso: '2024-12-01', corte: '2026-11-30', salario: 23830, divisor: 23.83,
    devengadoAnio: 262130, regaliaPagada: false, topeRegalia: null, vacDisponibles: 10, pl: PL };
  it('regalía = devengado ÷ 12; vacaciones y prestaciones con el salario diario', () => {
    const p = provisionEmpleado(base);
    expect(p).toMatchObject({ diario: 1000, regalia: 21844.17, vacDias: 10, vacaciones: 10000, preDias: 28, preaviso: 28000, cesDias: 42, cesantia: 42000 }); // 2 años × 21 días
  });
  it('con la regalía ya pagada no se provisiona; respeta el tope', () => {
    expect(provisionEmpleado({ ...base, regaliaPagada: true }).regalia).toBe(0);
    expect(provisionEmpleado({ ...base, topeRegalia: 20000 }).regalia).toBe(20000);
  });
  it('suma los totales', () => {
    const t = totalProvisiones('2026-11-30', [provisionEmpleado(base), provisionEmpleado({ ...base, empleadoId: 2 })]);
    expect(t.total).toMatchObject({ regalia: 43688.34, vacaciones: 20000, vacDias: 20 });
  });
});

describe('SEG-4: grupos chicos juntos para quien solo ve', () => {
  it('los departamentos de menos de 3 personas van a «Otros»; el total no cambia', () => {
    const recs = [1, 2, 3].map((id) => rec({ empleadoId: id })).concat(rec({ empleadoId: 9, departamento: 'Dirección', bruto: 90000, salario: 90000 }));
    const sin = agruparCosto(recs, 'departamento', '2026-11', '2026-11'), con = agruparCosto(recs, 'departamento', '2026-11', '2026-11', 3);
    expect(sin.filas.map((f) => f.nombre)).toContain('Dirección');
    expect(con.filas.map((f) => [f.nombre, f.personas])).toEqual([[GRUPO_OTROS, 1], ['Imágenes', 3]]);
    expect(con.total.costo).toBe(sin.total.costo);
  });
});
