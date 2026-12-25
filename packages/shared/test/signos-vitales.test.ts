/** Signos vitales con una sola tabla (fcu-1): la misma cifra se califica igual en todo Ecognia. Datos ficticios. */
import { describe, expect, it } from 'vitest';
import { resumenAlergias, bandaNormalSv, evaluarSv, fueraDeLoPosibleSv, imcSv, leerSv, peorTaSv, sentidoSv, svDe } from '../src/index';

describe('signos vitales · clasificación única', () => {
  it('presión según ACC/AHA 2017: 125 es «Elevada», no normal', () => {
    expect(evaluarSv('ta_sistolica', 118)?.texto).toBe('Normal');
    expect(evaluarSv('ta_sistolica', 125)?.texto).toBe('Elevada');
    expect(evaluarSv('ta_sistolica', 135)?.texto).toBe('Hipertensión grado 1');
    expect(evaluarSv('ta_sistolica', 180)?.texto).toBe('Hipertensión grado 2');
    expect(evaluarSv('ta_sistolica', 181)?.estado).toBe('critico');
  });
  it('la peor de las dos da el chip de la presión', () => {
    expect(peorTaSv(118, 92)?.texto).toBe('Hipertensión grado 2');
    expect(peorTaSv(null, null)).toBeNull();
  });
  it('sin dato no se califica, y peso o talla no tienen reglas', () => {
    expect(evaluarSv('fc', '')).toBeNull();
    expect(evaluarSv('peso', 80)).toBeNull();
  });
  it('lo imposible se rechaza con el nombre; vacío no es error', () => {
    expect(fueraDeLoPosibleSv('spo2', 980)).toMatch(/Saturación de oxígeno: 980/);
    expect(fueraDeLoPosibleSv('spo2', '')).toBeNull();
    expect(fueraDeLoPosibleSv('temperatura', '37,5')).toBeNull();
  });
  it('banda normal para las gráficas', () => {
    expect(bandaNormalSv('fc')).toEqual([60, 101]);
    expect(bandaNormalSv('spo2')).toEqual([95, 100]);
    expect(bandaNormalSv('peso')).toBeNull();
  });
  it('sentido: la saturación al 100 % es normal y lo crítico bajo es «bajo»', () => {
    expect(sentidoSv('spo2', 100)).toBe('ok');
    expect(sentidoSv('ta_sistolica', 60)).toBe('bajo');
    expect(sentidoSv('ta_sistolica', 200)).toBe('alto');
    expect(sentidoSv('peso', 80)).toBe('');
  });
  it('IMC con un decimal', () => {
    expect(imcSv(70, 175)).toBe(22.9);
    expect(imcSv(70, null)).toBeNull();
  });
});

describe('signos vitales · las cuatro tablas leen igual', () => {
  it('Historia, Evaluación, Nota y Certificado dan las mismas claves', () => {
    const esperado = { ta_sistolica: 130, ta_diastolica: 85, fc: 72 };
    expect(svDe('historia', { presion_sistolica: 130, presion_diastolica: 85, frecuencia_cardiaca: 72 })).toMatchObject(esperado);
    expect(svDe('evaluacion', { sv_presion_sistolica: 130, sv_presion_diastolica: 85, sv_fc: 72 })).toMatchObject(esperado);
    expect(svDe('nota', { ta_sistolica: 130, ta_diastolica: 85, fc: 72 })).toMatchObject(esperado);
    expect(svDe('certificado', { sv_ta_sistolica: 130, sv_ta_diastolica: 85, sv_fc: 72 })).toMatchObject(esperado);
  });
  it('el certificado en libras pasa a kg y el IMC se calcula si falta', () => {
    expect(svDe('certificado', { sv_peso: 154.3, sv_peso_unidad: 'lbs', sv_talla: 175 })).toEqual({ peso: 70, talla: 175, imc: 22.9 });
  });
});

describe('signos vitales · lectura para mostrar', () => {
  it('la presión va junta y calificada; luego el resto en un solo orden', () => {
    const l = leerSv({ fc: 72, ta_sistolica: 150, ta_diastolica: 85, temperatura: 37.25 });
    expect(l.map((x) => x.clave)).toEqual(['ta', 'fc', 'temperatura']);
    expect(l[0]).toMatchObject({ valor: '150/85', texto: 'Hipertensión grado 2', estado: 'alto' });
    expect(l[2]?.decimales).toBe(1);
  });
  it('sin signos no hay nada que mostrar', () => {
    expect(leerSv({})).toEqual([]);
  });
});

describe('resumen clínico · alergias', () => {
  it('registradas, negadas o sin preguntar; las graves primero', () => {
    const r = resumenAlergias([{ agente: 'Polen', severidad: 'leve' }, { agente: 'Penicilina', severidad: 'anafilaxia' }]);
    expect(r.estado).toBe('registradas');
    expect(r.graves).toBe(true);
    expect(r.ordenadas.map((a) => a.agente)).toEqual(['Penicilina', 'Polen']);
    expect(resumenAlergias([], ['alergias'])).toMatchObject({ estado: 'niega', texto: 'Niega alergias', graves: false });
    expect(resumenAlergias([])).toMatchObject({ estado: 'sin_registrar', texto: 'Alergias sin registrar' });
  });
});
