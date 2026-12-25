/** fcu-2 · N2: la evaluación nueva llega llena con lo que la historia clínica ya sabe. Datos FICTICIOS. */
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/pg', () => ({ sel: vi.fn(), uno: vi.fn() }));
const { evalDesdeHistoria } = await import('../src/modulos/evaluaciones/hc/desde-historia');
const base = { personales: null, familiares: null, alergias: [], niegaAlergias: false, medicamentos: [], vacunas: [], sexo: 'M' };

describe('evaluación desde la historia', () => {
  it('lo marcado se marca; lo que la historia no marcó no se da por negado', () => {
    const r = evalDesdeHistoria({ ...base, personales: { hipertension: true, diabetes: false, fuma: false, cardiopatia: null }, familiares: { cancer: true, diabetes: false } });
    expect(r.valores).toEqual({ ant_hipertension: true, antfam_cancer: true });
    expect(r.campos).toBe(2);
  });
  it('trae alergias, medicación activa y vacunas por su nombre', () => {
    const r = evalDesdeHistoria({ ...base, alergias: [{ tipo: 'medicamento', agente: 'Penicilina', reaccion: 'Urticaria', severidad: 'severa' }],
      medicamentos: ['Losartán 50 mg', 'Metformina'], vacunas: ['Tétanos (Td)', 'COVID-19 Pfizer', 'Influenza'] });
    expect(r.alergias).toHaveLength(1);
    expect(r.valores).toMatchObject({ medicamentos_actuales: 'Losartán 50 mg, Metformina', vac_tetanos: true, vac_covid19: true });
    expect(r.valores.vac_hepatitis_b).toBeUndefined();
    expect(r.niegaAlergias).toBe(false);
  });
  it('«niega alergias» solo si no hay ninguna registrada; lo gineco-obstétrico solo en mujeres', () => {
    expect(evalDesdeHistoria({ ...base, niegaAlergias: true }).niegaAlergias).toBe(true);
    const p = { num_embarazos: 2, num_partos: 1, fecha_ultima_regla: '2026-12-01' };
    expect(evalDesdeHistoria({ ...base, personales: p }).valores.gineco_gestas).toBeUndefined();
    expect(evalDesdeHistoria({ ...base, sexo: 'F', personales: p }).valores).toMatchObject({ gineco_aplica: true, gineco_gestas: 2, gineco_partos: 1, gineco_fum: '2026-12-01' });
  });
  it('sin historia útil no aporta nada', () => expect(evalDesdeHistoria(base).campos).toBe(0));
});
