import { describe, expect, it } from 'vitest';
import { extraVacio, type ValoresEval } from '@ecovita/shared';
import { avance, estadoSec } from '../src/modulos/evaluaciones/form/avance';
import { etiquetaCampo } from '../src/modulos/evaluaciones/form/etiquetas';

const de = (v: ValoresEval, sexo = 'F', ex = extraVacio()) => avance(v, ex, { cat: [], op: [], txt: {} }, false, null, 0, sexo).sec;

describe('evaluación: el avance no da por hecho lo que falta', () => {
  it('gineco: pendiente en la mujer hasta elegir, no aplica en el hombre', () => {
    expect(de({}).gineco).toEqual([0, 1]);
    expect(de({}, 'M').gineco).toBeNull();
    expect(de({ gineco_aplica: false }).gineco).toBeNull();
    expect(de({ gineco_aplica: true, gineco_fum: '2026-12-01' }).gineco).toEqual([1, 1]);
  });
  it('escribir el nombre no cuenta como firma', () => {
    expect(de({ firma_paciente: 'Ana' }).obs).toEqual([0, 2]);
    expect(de({ firma_paciente_img: 'data:image/png;base64,AA' }).obs).toEqual([1, 2]);
  });
  it('una alergia sin agente no completa la sección', () => {
    const ex = extraVacio(); ex.alergias.lista.push({ tipo: 'medicamento', agente: '', reaccion: 'Anafilaxia', severidad: '' });
    expect(de({}, 'F', ex).quirurgicos).toEqual([0, 2]);
  });
  it('en solo lectura dice «Sin datos»', () => expect(estadoSec([0, 1], 'signos', true)[1]).toBe('Sin datos'));
});

describe('evaluación: el historial nombra los campos como el formulario', () => {
  it('columnas, detalles y pruebas', () => {
    expect(etiquetaCampo('sv_fc')).toBe('Frecuencia cardíaca');
    expect(etiquetaCampo('ant_hipertension_desc')).toMatch(/\(detalle\)$/);
    expect(etiquetaCampo('pruebas.audio')).toBe('Audiometría');
  });
});
