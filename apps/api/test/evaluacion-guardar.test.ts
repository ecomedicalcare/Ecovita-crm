import { describe, expect, it } from 'vitest';
import { extraVacio } from '@ecovita/shared';
import { clasificar } from '../src/modulos/evaluaciones/clasificar';
import { casillasDeListas } from '../src/modulos/evaluaciones/casillas';

const alergia = { tipo: 'medicamento', agente: 'Penicilina', reaccion: 'Urticaria', severidad: 'moderada' };
const cirugia = { procedimiento: 'Apendicectomía', anio: '2015', obs: '' };

describe('evaluación: casillas de cirugías y alergias', () => {
  it('quitar la última alergia y cirugía las vacía (antes seguían en el PDF)', () => {
    const v: Record<string, unknown> = { ant_negados: '', ant_cirugias: true, ant_cirugias_desc: 'Apendicectomía (2015)', ant_alergias_med: true, ant_alergias_med_desc: 'Penicilina: Urticaria' };
    casillasDeListas(v, extraVacio(), { quirurgicos: { ninguno: false, lista: [cirugia] }, alergias: { ninguna: false, lista: [alergia] } });
    expect(v).toEqual({ ant_negados: '', ant_cirugias: false, ant_cirugias_desc: '', ant_alergias_med: false, ant_alergias_med_desc: '' });
  });
  it('desmarcar «Niega alergias» quita la negación', () => {
    const v: Record<string, unknown> = { ant_negados: 'ant_diabetes,ant_alergias_med' };
    casillasDeListas(v, extraVacio(), { quirurgicos: {}, alergias: { ninguna: true, lista: [] } });
    expect(v.ant_negados).toBe('ant_diabetes');
  });
  it('lo anotado antes como texto, sin lista, se conserva', () => {
    const v: Record<string, unknown> = { ant_negados: '', ant_alergias_med: true, ant_alergias_med_desc: 'Sulfas' };
    casillasDeListas(v, extraVacio(), { quirurgicos: null, alergias: { ninguna: false, lista: [] } });
    expect(v).toMatchObject({ ant_alergias_med: true, ant_alergias_med_desc: 'Sulfas' });
  });
});

describe('evaluación: clasificación de la lista', () => {
  const con = (sis: number, dia: number, mas: object = {}) => clasificar({ sv_presion_sistolica: sis, sv_presion_diastolica: dia, ...mas });
  it('desde 140/90 sale «Referido», como pide el formulario; por debajo no cambia', () => {
    expect(con(139, 89)).toBe('sano');
    expect(con(140, 80)).toBe('referido');
    expect(con(120, 90)).toBe('referido');
    expect(con(150, 95)).toBe('referido');
    expect(con(130, 80, { ant_hipertension: true, medicamentos_actuales: 'Losartán' })).toBe('tratado');
  });
  it('sigue el umbral que la clínica configuró', () => {
    expect(clasificar({ sv_presion_sistolica: 145, sv_presion_diastolica: 85 }, { pa_e1: [150, 95] })).toBe('sano');
  });
});
