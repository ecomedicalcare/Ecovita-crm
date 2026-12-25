import { describe, expect, it } from 'vitest';
import { aptitudSugerida, autoVigentes, claveHallazgo, decisionDe, extraVacio, faltaParaFirmar, filasIncompletas, fueraDeLoPosible, hallazgosAuto, limpiarExtraEval, limpiarUmbrales, quitarEtiquetas, revisarEval, umbralMalo, UMBRALES_EVAL, type ExtraEval, type ValoresEval } from '../src/index';

const auto = (v: ValoresEval, ex: ExtraEval = extraVacio()) => hallazgosAuto(v, ex, 'M', null);
const pa = (s: number, d: number) => ({ sv_presion_sistolica: s, sv_presion_diastolica: d });
const conLab = (valores: Record<string, number>) => { const ex = extraVacio(); Object.assign(ex.pruebas.lab.valores, valores); return ex; };

describe('evaluación: la decisión del médico vale para lo que vio', () => {
  it('descartar 150/95 no descarta la crisis de 195/125', () => {
    const dec = { [claveHallazgo(auto(pa(150, 95))[0]!)]: 'descartado' as const };
    expect(autoVigentes(auto(pa(150, 95)), dec)).toHaveLength(0);
    const crisis = autoVigentes(auto(pa(195, 125)), dec);
    expect(crisis.map((h) => h.texto)).toEqual(['Crisis hipertensiva (195/125 mmHg)']);
    expect(aptitudSugerida(crisis, []).valor).toBe('no_apto');
  });
  it('descartar la dislipidemia no descarta la diabetes que aparece después', () => {
    const lip = auto({}, conLab({ colesterol: 260 }))[0]!;
    const dec = { [claveHallazgo(lip)]: 'descartado' as const };
    const despues = auto({}, conLab({ colesterol: 260, glicemia: 300 }));
    expect(autoVigentes(despues, dec).map((h) => h.cie10)).toEqual(['E11.9']);
  });
  it('la clave de antes («h:pa») vuelve a sin verificar y la nueva sobrevive al guardado', () => {
    const h = auto(pa(150, 95))[0]!;
    expect(decisionDe(h, { 'h:pa': 'descartado' })).toBeUndefined();
    expect(decisionDe(h, limpiarExtraEval({ decisiones: { [claveHallazgo(h)]: 'confirmado' } }).decisiones)).toBe('confirmado');
  });
});

describe('evaluación: el motor ve lo mismo que el semáforo', () => {
  it.each([[{ sv_fr: 32 }, 'Taquipnea (32 rpm)', 'severa'], [{ sv_fr: 11 }, 'Bradipnea (11 rpm)', 'moderada'], [{ sv_temperatura: 34 }, 'Hipotermia (34 °C)', 'severa'], [{ sv_temperatura: 37.5 }, 'Febrícula (37.5 °C)', 'leve']] as const)('%o', (v, texto, severidad) => {
    expect(auto(v)).toMatchObject([{ texto, severidad }]);
  });
  it('lo normal no da hallazgos', () => expect(auto({ sv_fr: 16, sv_temperatura: 36.5, sv_spo2: 98, sv_fc: 72, ...pa(115, 75) })).toEqual([]));
});

describe('evaluación: nada se recorta ni se borra en silencio', () => {
  it('los signos «<» y «>» del médico se conservan; las etiquetas no', () => {
    expect(quitarEtiquetas('PA <140/90 y Hb >12, plaquetas normales')).toBe('PA <140/90 y Hb >12, plaquetas normales');
    expect(quitarEtiquetas('<b>Bien</b><img src=x onerror=alert(1)><!-- x -->')).toBe('Bien');
  });
  it('rechaza lo que está fuera de lo posible y dice cuál es', () => {
    const g = (valores: ValoresEval, extra = extraVacio(), peso_unidad: 'kg' | 'lbs' = 'kg') => fueraDeLoPosible({ valores, extra, peso_unidad }).map((e) => e.campo);
    expect(g({ sv_spo2: 980 })).toEqual(['sv_spo2']);
    expect(fueraDeLoPosible({ valores: { sv_talla: '1.70' }, extra: extraVacio(), peso_unidad: 'kg' })[0]!.mensaje).toBe('Talla: 1.7 está fuera de lo posible (40 a 250 cm).');
    expect(g({ sv_peso: 500 }, extraVacio(), 'lbs')).toEqual([]);
    expect(g({ sv_fc: '', sv_fr: 0, sv_temperatura: null })).toEqual([]);
    expect(g({}, conLab({ glicemia: 1200 }))).toEqual(['lab.glicemia']);
  });
  it('avisa de la alergia sin agente y deja pasar la fila vacía', () => {
    const f = (l: object[]) => filasIncompletas({ alergias: { lista: l } });
    expect(f([{ tipo: 'medicamento', agente: '', reaccion: 'anafilaxia', severidad: 'severa' }])).toHaveLength(1);
    expect(f([{ tipo: 'medicamento', agente: '', reaccion: '', severidad: '' }])).toEqual([]);
  });
});

describe('evaluación: lo escrito no cambia solo', () => {
  it('un umbral de 33 dB se guarda como 33, no como 35', () => {
    expect(limpiarExtraEval({ pruebas: { audio: { hecha: true, od: { 2000: 33 } } } }).pruebas.audio.od['2000']).toBe(33);
  });
  it('un correo mal escrito se rechaza con su sección', () => {
    const r = revisarEval({ valores: { aut_correo: 'rrhh@', lab_correo: 'rrhh@empresa.test' }, extra: extraVacio(), peso_unidad: 'kg' });
    expect(r.map((x) => [x.campo, x.seccion])).toEqual([['aut_correo', 'obs']]);
  });
  it('un umbral imposible o vacío se rechaza en vez de volver al de fábrica', () => {
    expect(umbralMalo(UMBRALES_EVAL)).toBeNull();
    expect(umbralMalo({ ...UMBRALES_EVAL, pa_elevada: [999, 80] })?.clave).toBe('pa_elevada.0');
    expect(umbralMalo({ ...UMBRALES_EVAL, fc_alta: '' })?.clave).toBe('fc_alta');
    expect(limpiarUmbrales({ ...UMBRALES_EVAL, pa_elevada: [130, 50] }).pa_elevada).toEqual([130, 50]);
  });
});

describe('evaluación: qué exige la firma (Carlos, 25-dic-2026)', () => {
  const campos = (laboral: boolean, aptitud: string, firma: string) => faltaParaFirmar({ laboral, aptitud, firma }).map((x) => x.campo);
  it('la firma del paciente siempre, y la aptitud solo en las laborales', () => {
    expect(campos(false, '', '')).toEqual(['firma_paciente_img']);
    expect(campos(false, '', 'data:image/png;base64,AA')).toEqual([]);
    expect(campos(true, '', '')).toEqual(['aptitud', 'firma_paciente_img']);
    expect(campos(true, 'no_apto', 'data:image/png;base64,AA')).toEqual([]);
  });
});
