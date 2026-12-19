/** pacs-m1 · PAC-7: el aviso del lado antes de firmar (informe del lado equivocado). */
import { describe, expect, it } from 'vitest';
import { esLadoPacs, ladoDiscrepa } from '../src';

describe('pacs-m1 · ladoDiscrepa', () => {
  it('sin lado no avisa', () => {
    expect(ladoDiscrepa(null, 'Riñón izquierdo normal')).toBeNull();
  });
  it('derecho con texto solo del izquierdo: avisa', () => {
    expect(ladoDiscrepa('derecho', '<p>Mama <b>izquierda</b> sin lesiones.</p>')).toMatch(/DERECHO/);
  });
  it('derecho con texto de ambos lados o sin lado: no avisa', () => {
    expect(ladoDiscrepa('derecho', 'Rodilla derecha; comparativa con la izquierda.')).toBeNull();
    expect(ladoDiscrepa('derecho', 'Sin alteraciones.')).toBeNull();
  });
  it('ignora tildes, mayúsculas y plurales', () => {
    expect(ladoDiscrepa('izquierdo', 'MIEMBROS INFERIORES DERECHOS')).toMatch(/IZQUIERDO/);
  });
  it('no confunde palabras que contienen la raíz', () => {
    expect(ladoDiscrepa('izquierdo', 'Paciente diestro; derechohabiente.')).toBeNull();
  });
  it('bilateral con un solo lado: avisa; con los dos, no', () => {
    expect(ladoDiscrepa('bilateral', 'Carótida derecha permeable.')).toMatch(/BILATERAL/);
    expect(ladoDiscrepa('bilateral', 'Carótidas derecha e izquierda permeables.')).toBeNull();
  });
  it('esLadoPacs solo acepta los tres lados', () => {
    expect(esLadoPacs('derecho')).toBe(true);
    expect(esLadoPacs('ambos')).toBe(false);
    expect(esLadoPacs(null)).toBe(false);
  });
});
