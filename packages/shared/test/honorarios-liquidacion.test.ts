import { describe, expect, it } from 'vitest';
import {
  armarPartesMes, finDeMes, mesAnterior, motivoNoAprobarLiq, produccionMedico, totalesLiqHonorario, type EstudioCobrado, type ReglaHonorario,
} from '../src/index';

/** hon-3a: qué entra en la liquidación del mes (L2, L3), los totales (L4, L7, L8) y quién la aprueba (L5). Datos ficticios. */
const parte = (p: Partial<EstudioCobrado>): EstudioCobrado =>
  ({ id: 'x', fecha: '2026-12-02', servicio: 'Sonografía', item_id: 23, categoria_id: 9, cantidad: 1, base: 1000, ...p });
const regla = (p: Partial<ReglaHonorario>): ReglaHonorario => ({
  id: 1, medico_id: null, alcance: 'todo', especialidad_id: null, categoria_id: null, item_id: null, rol: 'realiza',
  modelo: 'porcentaje', porcentaje: 50, fijo: null, descontar_insumos: false, desde: '2026-01-01', hasta: null, ...p,
});

describe('armarPartesMes (L2, L3)', () => {
  it('entra lo del mes que no está liquidado y lo tarde solo de meses ya liquidados', () => {
    const r = armarPartesMes('2026-12', [parte({ id: 'a' }), parte({ id: 'b', fecha: '2026-11-20' }), parte({ id: 'c', fecha: '2026-10-05' })],
      [], new Set(['2026-11']));
    expect(r.map((x) => [x.id, !!x.ajuste])).toEqual([['a', false], ['b', true]]);
  });
  it('lo ya liquidado no vuelve, salvo por la diferencia de monto (glosa)', () => {
    const r = armarPartesMes('2026-12', [parte({ id: 'n1', fecha: '2026-11-10', base: 700, clave: 'k' }), parte({ id: 'n2', fecha: '2026-11-11', clave: 'q' })],
      [{ parte: 'n1', clave: 'k', base: 1000, insumos: 0 }, { parte: 'n2', clave: 'q', base: 1000, insumos: 0 }], new Set(['2026-11']));
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ id: 'n1', base: -300, cantidad: 0, ajuste: true });
  });
  it('el estudio ya contado no suma otra vez el fijo ni los insumos ya descontados', () => {
    const d = armarPartesMes('2026-12', [parte({ id: 'ars', clave: 'k', origen: 'ars', insumos: 100, base: 2000 })],
      [{ parte: 'pac', clave: 'k', base: 500, insumos: 60 }], new Set(['2026-11']));
    expect(d[0]).toMatchObject({ contado: true, insumos: 40 });
    const fijo = regla({ modelo: 'fijo', porcentaje: null, fijo: 300, descontar_insumos: true });
    const m = produccionMedico({ medico_id: 7, nombre: 'Ana Ficticia', especialidad_id: null, estudios: d }, { reglas: [fijo], acuerdos: [] });
    expect(m.filas[0]).toMatchObject({ actual: 0, descontado: 40 });
  });
});

describe('totalesLiqHonorario (L4, L7, L8)', () => {
  it('completa el mínimo con lo del mes y retiene a la persona física', () => {
    expect(totalesLiqHonorario({ produccion: 8000, ajustes_previos: 500, minimo: 10000, manuales: -200, persona: 'fisica', tasa: 15 }))
      .toEqual({ produccion: 8000, ajustes_previos: 500, minimo: 10000, complemento: 2000, manuales: -200, bruto: 10300, retencion_pct: 15, retencion: 1545, neto: 8755 });
  });
  it('a la sociedad no se le retiene y sin mínimo no hay complemento', () => {
    expect(totalesLiqHonorario({ produccion: 8000, ajustes_previos: 0, minimo: null, manuales: 0, persona: 'sociedad', tasa: 15 }))
      .toMatchObject({ complemento: 0, bruto: 8000, retencion: 0, neto: 8000 });
  });
});

describe('motivoNoAprobarLiq (L5)', () => {
  const l = { estado: 'calculada' as const, calculada_por: 1, objeciones: 0, bruto: 100 };
  it('la aprueba otra persona, con permiso, sin objeciones y con el mes terminado', () => {
    expect(motivoNoAprobarLiq(l, 2, true)).toBeNull();
    expect(motivoNoAprobarLiq(l, 1, true)).toContain('otra persona');
    expect(motivoNoAprobarLiq(l, 2, false)).toContain('permiso');
    expect(motivoNoAprobarLiq({ ...l, objeciones: 1 }, 2, true)).toContain('objeciones');
    expect(motivoNoAprobarLiq({ ...l, estado: 'borrador' }, 2, true)).toContain('no ha terminado');
    expect(motivoNoAprobarLiq({ ...l, bruto: 0 }, 2, true)).toContain('no es positivo');
  });
  it('meses', () => {
    expect(mesAnterior('2027-01-10')).toBe('2026-12');
    expect(finDeMes('2028-02')).toBe('2028-02-29');
  });
});
