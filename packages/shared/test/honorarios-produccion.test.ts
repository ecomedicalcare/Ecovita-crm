import { describe, expect, it } from 'vitest';
import { produccionHonorarios, type DatosProduccion, type EstudioCobrado, type ReglaHonorario } from '../src/index';

/** hon-2b (A3): producción con partes del paciente y de la ARS, insumos una sola vez y reglas vigentes el día del cobro. */
const regla = (p: Partial<ReglaHonorario>): ReglaHonorario => ({
  id: 1, medico_id: null, alcance: 'todo', especialidad_id: null, categoria_id: null, item_id: null, rol: 'realiza',
  modelo: 'porcentaje', porcentaje: 50, fijo: null, descontar_insumos: false, desde: '2026-12-01', hasta: null, ...p,
});
const parte = (p: Partial<EstudioCobrado>): EstudioCobrado =>
  ({ id: 'x', fecha: '2026-12-02', servicio: 'Sonografía', item_id: 23, categoria_id: 9, cantidad: 1, base: 1000, ...p });
const datos = (estudios: EstudioCobrado[], x: Partial<DatosProduccion> = {}): DatosProduccion => ({
  desde: '2026-12-01', hasta: '2026-12-15', reglas: [regla({})], acuerdos: [],
  medicos: [{ medico_id: 7, nombre: 'Marta Prueba Ficticia', especialidad_id: 1, estudios }], ...x,
});

describe('produccionHonorarios (hon-2b)', () => {
  it('suma lo del paciente y lo de la ARS por separado', () => {
    const r = produccionHonorarios(datos([parte({ id: 'a', clave: 'c1' }), parte({ id: 'b', clave: 'c1', origen: 'ars', ars: 'ARS Ficticia', base: 2000, fecha: '2026-12-10' })]));
    expect(r.medicos[0]).toMatchObject({ paciente: 1000, ars: 2000, honorario: 1500, estudios: 1 });
  });
  it('descuenta los insumos una sola vez entre las partes del mismo estudio', () => {
    const d = datos([parte({ id: 'a', clave: 'c1', insumos: 100, base: 50 }), parte({ id: 'b', clave: 'c1', insumos: 100, origen: 'ars', base: 1000 })],
      { reglas: [regla({ descontar_insumos: true })] });
    const m = produccionHonorarios(d).medicos[0]!;
    expect(m.insumos).toBe(100);
    expect(m.filas.map((f) => f.descontado)).toEqual([50, 50]);
    expect(m.honorario).toBe(475);
  });
  it('no descuenta insumos si la regla no lo pide', () => {
    const m = produccionHonorarios(datos([parte({ insumos: 100 })])).medicos[0]!;
    expect(m).toMatchObject({ insumos: 0, honorario: 500 });
  });
  it('la ARS que factura el médico queda fuera con su motivo', () => {
    const m = produccionHonorarios(datos([parte({ origen: 'ars', ars: 'ARS Ficticia', excluida: 'Le factura él mismo a ARS Ficticia: no se le liquida' })])).medicos[0]!;
    expect(m).toMatchObject({ ars: 0, excluido: 1000, honorario: 0, estudios: 0 });
    expect(m.filas[0]!.motivo).toContain('Le factura él mismo');
  });
  it('usa la regla y el acuerdo vigentes el día de cada cobro', () => {
    const reglas = [regla({ id: 1, hasta: '2026-12-05' }), regla({ id: 2, porcentaje: 40, desde: '2026-12-06' })];
    const acuerdos = [{ medico_id: 7, cobra: false, tramos: [], desde: '2026-12-08', hasta: null }];
    const m = produccionHonorarios(datos([parte({ id: 'a', clave: 'a' }), parte({ id: 'b', clave: 'b', fecha: '2026-12-07' }), parte({ id: 'c', clave: 'c', fecha: '2026-12-09' })], { reglas, acuerdos })).medicos[0]!;
    expect(m.filas.map((f) => f.actual)).toEqual([500, 400, 0]);
  });
  it('ordena del que más se le debe y da el total', () => {
    const d = datos([], { medicos: [
      { medico_id: 7, nombre: 'Marta Prueba Ficticia', especialidad_id: 1, estudios: [parte({})] },
      { medico_id: 8, nombre: 'Pedro Prueba Ficticio', especialidad_id: 1, estudios: [parte({ base: 3000 })] },
    ] });
    const r = produccionHonorarios(d);
    expect(r.medicos.map((m) => m.medico_id)).toEqual([8, 7]);
    expect(r.total).toMatchObject({ paciente: 4000, honorario: 2000, estudios: 2 });
  });
});
