import { describe, expect, it } from 'vitest';
import { quincenaAnterior, reglaDePrueba, simularHonorarios, type DatosSimulacion, type ReglaHonorario } from '../src/index';

const regla = (p: Partial<ReglaHonorario>): ReglaHonorario => ({
  id: 1, medico_id: null, alcance: 'todo', especialidad_id: null, categoria_id: null, item_id: null, rol: 'realiza',
  modelo: 'porcentaje', porcentaje: 50, fijo: null, descontar_insumos: false, desde: '2026-12-01', hasta: null, ...p,
});
const est = (id: string, fecha: string, base: number, categoria_id: number | null = 9, cantidad = 1) =>
  ({ id, fecha, servicio: 'Sonografía', item_id: 23, categoria_id, cantidad, base });
const datos = (x: Partial<DatosSimulacion> = {}): DatosSimulacion => ({
  medico_id: 7, nombre: 'Marta Prueba Ficticia', especialidad_id: 1, cobra: true, tramos: [], desde: '2026-12-01', hasta: '2026-12-15',
  reglas: [regla({})], estudios: [est('a', '2026-12-02', 1000), est('b', '2026-12-03', 2000)], ...x,
});

describe('simularHonorarios (hon-1b, H10)', () => {
  it('suma lo actual con la regla vigente', () => {
    const s = simularHonorarios(datos(), null);
    expect(s).toMatchObject({ base: 3000, actual: 1500, prueba: null, diferencia: null, estudios: 2 });
    expect(s.filas[0]!.motivo).toBe('Regla general de la clínica');
  });
  it('la prueba por familia gana como excepción del médico y da la diferencia', () => {
    const { regla: p } = reglaDePrueba({ alcance: 'familia', categoria_id: 9, porcentaje: 60 }, 7, '2026-12-16');
    const s = simularHonorarios(datos({ estudios: [est('a', '2026-12-02', 1000), est('b', '2026-12-03', 2000, 10)] }), p);
    expect(s.filas.map((f) => f.prueba)).toEqual([600, 1000]);
    expect(s.filas.map((f) => f.motivo_prueba)).toEqual(['Regla de prueba', 'Regla general de la clínica']);
    expect(s.diferencia).toBe(100);
  });
  it('el escalonado sube desde el estudio N y una anulación resta', () => {
    const s = simularHonorarios(datos({ tramos: [{ desde: 2, puntos: 10 }], estudios: [est('a', '2026-12-02', 1000), est('b', '2026-12-03', 1000), est('c', '2026-12-04', -1000)] }), null);
    expect(s.filas.map((f) => f.actual)).toEqual([500, 600, -600]);
    expect(s.estudios).toBe(2);
  });
  it('el fijo se multiplica por la cantidad y con signo', () => {
    const fijo = regla({ modelo: 'fijo', porcentaje: null, fijo: 300 });
    const s = simularHonorarios(datos({ reglas: [fijo], estudios: [est('a', '2026-12-02', 900, 9, 2), est('b', '2026-12-03', -450)] }), null);
    expect(s.filas.map((f) => f.actual)).toEqual([600, -300]);
  });
  it('quien no cobra queda en 0, pero la prueba sí se calcula', () => {
    const { regla: p } = reglaDePrueba({ porcentaje: 40 }, 7, '2026-12-16');
    const s = simularHonorarios(datos({ cobra: false }), p);
    expect(s.actual).toBe(0);
    expect(s.prueba).toBe(1200);
    expect(s.filas[0]!.motivo).toBe('No cobra honorarios');
  });
  it('una prueba incompleta devuelve el mensaje', () => {
    expect(reglaDePrueba({ alcance: 'familia', porcentaje: 40 }, 7, '2026-12-16')).toEqual({ regla: null, error: 'Elige la familia.' });
  });
});

describe('quincenaAnterior', () => {
  it('en la segunda quincena da la primera del mes', () => expect(quincenaAnterior('2026-12-16')).toEqual({ desde: '2026-12-01', hasta: '2026-12-15' }));
  it('en la primera da la segunda del mes anterior, también en enero', () => {
    expect(quincenaAnterior('2026-03-10')).toEqual({ desde: '2026-02-16', hasta: '2026-02-28' });
    expect(quincenaAnterior('2027-01-05')).toEqual({ desde: '2026-12-16', hasta: '2026-12-31' });
  });
});
