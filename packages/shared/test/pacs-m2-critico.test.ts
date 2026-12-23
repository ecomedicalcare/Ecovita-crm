import { describe, expect, it } from 'vitest';
import { adendaSchema, avisoCriticoSchema, hallazgoCriticoSchema, mensajeCritico } from '../src/pacs/critico';

/** pacs-m2: hallazgo crítico (F1) y adenda (F5). */
describe('pacs-m2 · hallazgo crítico', () => {
  it('el hallazgo va en una línea, sin etiquetas y con largo razonable', () => {
    expect(hallazgoCriticoSchema.safeParse('  <b>Neumotórax</b> a tensión ').data).toBe('Neumotórax a tensión');
    expect(hallazgoCriticoSchema.safeParse('ab').success).toBe(false);
    expect(hallazgoCriticoSchema.safeParse('x'.repeat(301)).success).toBe(false);
  });
  it('registrar el aviso pide a quién y un medio válido; rechaza campos de más', () => {
    expect(avisoCriticoSchema.safeParse({ estudio_id: 3, avisado_a: 'Dra. Pérez', medio: 'telefono' }).success).toBe(true);
    expect(avisoCriticoSchema.safeParse({ estudio_id: 3, avisado_a: 'Dra. Pérez', medio: 'paloma' }).error?.issues[0]?.message).toBe('Elija por qué medio se avisó.');
    expect(avisoCriticoSchema.safeParse({ estudio_id: 3, avisado_a: ' ', medio: 'correo' }).success).toBe(false);
    expect(avisoCriticoSchema.safeParse({ estudio_id: 3, avisado_a: 'Dr. Ruiz', medio: 'correo', extra: 1 }).success).toBe(false);
  });
  it('el mensaje identifica el estudio y pide confirmar', () => {
    const m = mensajeCritico({ centro: 'Centro X', numero: 'PX-1', paciente: 'Ana Ficticia', hallazgo: 'Neumotórax', medico: 'Dra. Pérez' });
    expect(m).toContain('Dra. Pérez: Hallazgo crítico — Centro X.');
    expect(m).toContain('Estudio PX-1 de Ana Ficticia: Neumotórax');
    expect(m).toMatch(/confirmar que recibió/);
  });
});

describe('pacs-m2 · adenda', () => {
  it('pide texto y médico; quita etiquetas', () => {
    expect(adendaSchema.safeParse({ estudio_id: 1, texto: '<i>Sin cambios</i> respecto al previo', medico_id: 2 }).data?.texto).toBe('Sin cambios respecto al previo');
    expect(adendaSchema.safeParse({ estudio_id: 1, texto: 'ok', medico_id: 2 }).success).toBe(false);
    expect(adendaSchema.safeParse({ estudio_id: 1, texto: 'Texto válido', medico_id: 0 }).error?.issues[0]?.message).toBe('Elija el médico que firma la adenda.');
  });
});
