/** Cierre del Consultorio · lo que un certificado exige antes de guardarse, igual en la ventana y en la API. Datos FICTICIOS. */
import { describe, expect, it } from 'vitest';
import { afirmaApto, motivoCert, porLlenarCert, rangoCert, type RevisarCert } from '../src/index.js';

const c = (x: Partial<RevisarCert> = {}): RevisarCert => ({ tipo: 'laboral', medico: 9001, apto: true, texto: 'Texto ficticio.', signos: {}, ...x });

describe('motivoCert', () => {
  it('uno completo pasa, y sin médico no', () => {
    expect(motivoCert(c())).toBeNull();
    for (const medico of [null, '', 0]) expect(motivoCert(c({ medico }))).toBe('Elige el médico emisor.');
  });
  it('un viaje «No apto» no puede decir que está apto ni ir vacío', () => {
    const v = (texto: string, apto = false) => motivoCert(c({ tipo: 'viaje', apto, texto }));
    expect(v('Se encuentra apta para viajar. Buen viaje.')).toMatch(/No apto/);
    expect(v('[NO_PAC_TABLE]')).toMatch(/No apto/);
    expect(v('No está apto para viajar en avión.')).toBeNull();
    expect(v('Se encuentra apto para viajar.', true)).toBeNull();
  });
  it('no sale con datos de la plantilla sin llenar; las marcas que resuelve el PDF sí valen', () => {
    expect(motivoCert(c({ texto: 'Desde [FECHA_INICIO] por [DIAGNÓSTICO] y [DIAGNÓSTICO].' }))).toBe('Falta completar en el texto: [FECHA_INICIO], [DIAGNÓSTICO].');
    expect(porLlenarCert('[NO_PAC_TABLE] [NOMBRE] es [ARTÍCULO] paciente')).toEqual([]);
  });
  it('el reposo va de 1 a 365 y los signos no se recortan', () => {
    for (const reposo of ['0', '366', '2.5', 'x']) expect(motivoCert(c({ reposo }))).toBe('Los días de reposo van de 1 a 365.');
    for (const reposo of ['', null, undefined, '1', 365]) expect(motivoCert(c({ reposo }))).toBeNull();
    expect(motivoCert(c({ signos: { sv_ta_sistolica: '500' } }))).toMatch(/fuera de lo posible/);
    expect(motivoCert(c({ signos: { sv_ta_sistolica: '120', sv_fc: '', sv_peso: '70,5' } }))).toBeNull();
    expect(motivoCert(c({ signos: { sv_ta_sistolica: 'abc' } }))).toMatch(/solo el número/);
  });
});

it('afirmaApto entiende la negación en español y en inglés', () => {
  expect(afirmaApto('is fit to travel under current conditions')).toBe(true);
  expect(afirmaApto('is not fit to travel')).toBe(false);
  expect(afirmaApto('is unfit to travel')).toBe(false);
  for (const t of ['El paciente no presenta síntomas y está apto para viajar.', 'The patient shows no symptoms and is fit to travel.', 'No está apto para volar, pero está apto para viajar.']) expect(afirmaApto(t), t).toBe(true);
  for (const t of ['La paciente no se encuentra médicamente apta para viajar', 'No apto para viajar', 'is not yet medically fit to travel', 'Debe guardar reposo; estará apto para viajar después del 10 de enero.']) expect(afirmaApto(t), t).toBe(false);
});
it('el límite del peso va en la unidad elegida', () => {
  expect(rangoCert('peso')).toEqual([0.3, 500]);
  expect(rangoCert('peso', 'lbs')).toEqual([0.7, 1102]);
  expect(rangoCert('talla', 'lbs')).toEqual([30, 250]);
});
