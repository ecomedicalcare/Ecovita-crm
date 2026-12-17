/** hon-4b · portal «Mis honorarios»: iniciales del paciente y cuándo el médico puede objetar o marcar conforme. Datos ficticios. */
import { describe, expect, it } from 'vitest';
import { inicialesPaciente, motivoNoConforme, motivoNoObjetarMia, objetarMiaSchema } from '../src/honorarios-portal';

describe('hon-4b: portal del médico', () => {
  it('del paciente solo salen las iniciales', () => {
    expect(inicialesPaciente('ana lucía', 'Ficticia Gómez')).toBe('A. L. F. G.');
    expect(inicialesPaciente('Ana  Lucía María', 'Ficticia Gómez')).toBe('A. L. M. F.');
    expect(inicialesPaciente(null, null)).toBe('—');
  });
  it('objeta solo antes de aprobar', () => {
    expect(motivoNoObjetarMia('calculada')).toBeNull();
    expect(motivoNoObjetarMia('aprobada')).toMatch(/aprobada/);
    expect(motivoNoObjetarMia('anulada')).toMatch(/anulada/);
  });
  it('conforme: no si ya lo marcó, si está anulada o con objeciones suyas pendientes', () => {
    const base = { estado: 'calculada' as const, conforme_en: null, mias_pendientes: 0 };
    expect(motivoNoConforme(base)).toBeNull();
    expect(motivoNoConforme({ ...base, estado: 'pagada' })).toBeNull();
    expect(motivoNoConforme({ ...base, conforme_en: '17/12/2026' })).toMatch(/Ya/);
    expect(motivoNoConforme({ ...base, mias_pendientes: 1 })).toMatch(/objeciones/);
    expect(motivoNoConforme({ ...base, estado: 'anulada' })).toMatch(/anulada/);
  });
  it('la objeción pide qué no cuadra', () => {
    expect(objetarMiaSchema.safeParse({ liquidacion_id: 1, motivo: 'no' }).success).toBe(false);
    expect(objetarMiaSchema.parse({ liquidacion_id: 1, motivo: 'Lo hice una vez' }).parte_id).toBeNull();
  });
});
