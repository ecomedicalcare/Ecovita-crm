import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/pg', () => ({ ej: vi.fn(), sel: vi.fn(), uno: vi.fn() }));
const { soapDeConsulta } = await import('../src/modulos/historia/nota-control');

describe('fcu-4: el control como nota de evolución (SOAP)', () => {
  const c = {
    motivo_consulta: 'Control de <TA>', enfermedad_actual: 'Sin cefalea.\nDuerme bien.', examen_fisico: 'Ruidos cardíacos rítmicos.',
    examen_sistemas: JSON.stringify({ cardio: 'Sin soplos' }), diagnostico_cie10: 'I10', diagnostico_nombre: 'Hipertensión esencial', tipo_diagnostico: 'definitivo',
    diagnosticos_otros: JSON.stringify([{ cie10: 'E78.5', nombre: 'Dislipidemia' }]), plan_tratamiento: 'Dieta hiposódica.', indicaciones: 'Volver en un mes.',
  };
  const r = soapDeConsulta(c, [{ medicamento: 'Losartán', dosis: '50 mg', frecuencia: 'cada 24 h' }]);

  it('S: motivo y evolución, escapados y por párrafos', () => {
    expect(r.subjetivo).toContain('<strong>Motivo:</strong> Control de &lt;TA&gt;');
    expect(r.subjetivo).toContain('<p>Duerme bien.</p>');
  });
  it('O: examen físico y por sistemas', () => {
    expect(r.objetivo).toContain('Ruidos cardíacos');
    expect(r.objetivo).toContain('Sin soplos');
  });
  it('A: diagnóstico principal con su tipo y los otros', () => {
    expect(r.analisis).toBe('<ul><li>I10 · Hipertensión esencial (definitivo)</li><li>E78.5 · Dislipidemia</li></ul>');
  });
  it('P: plan, medicamentos e indicaciones', () => {
    expect(r.plan).toContain('Dieta hiposódica.');
    expect(r.plan).toContain('<li>Losartán · 50 mg · cada 24 h</li>');
    expect(r.plan).toContain('Volver en un mes.');
  });
  it('lo vacío no deja rótulos sueltos', () => {
    expect(soapDeConsulta({}, [])).toEqual({ subjetivo: '', objetivo: '', analisis: '', plan: '' });
  });
});
