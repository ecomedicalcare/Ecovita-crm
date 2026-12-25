/** con-5 · la frase del panel del médico y su CSV, que nunca lleva nombres de pacientes. Datos FICTICIOS. */
import { describe, expect, it, vi } from 'vitest';
import { PERFILES_DASH, SECCIONES_DASH, TARJETAS_MEDICO, sanearMiPanel, type FilaConsultorio, type MedicoDash } from '@ecovita/shared';

vi.mock('@/lib/api', () => ({ api: vi.fn(), ErrorApi: class extends Error {} }));
const { fraseMedico } = await import('../src/modulos/inicio/medico/frase');
const { filasMedico } = await import('../src/modulos/inicio/csv');
const lista = (total: number, destacadas = 0) => ({ ok: true as const, ms: 1, d: { total, destacadas, filas: total ? [{ nombre: 'Marina Ejemplo' } as FilaConsultorio] : [] } });
const m = (x: Partial<MedicoDash> = {}): MedicoDash => ({ id: 9002, ficha: true, sin_ficha: false, puede: { atender: true, agendar: true }, siguiente: null, atender: lista(0), consulta: lista(0), seguimiento: lista(0),
  firmar: { ok: true, ms: 1, d: { total: 0, filas: [] } }, agenda: null, cifras: null, ...x });

describe('frase del médico', () => {
  it('concuerda en singular y plural', () => {
    expect(fraseMedico(m())).toEqual({ que: 'No quedan pacientes por atender hoy.', mas: '' });
    expect(fraseMedico(m({ atender: lista(1, 1), consulta: lista(1), seguimiento: lista(3, 1) }))).toEqual({ que: 'Queda 1 paciente por atender hoy y 1 ya espera en la sala.', mas: 'Hay 1 consulta sin finalizar y 1 control vencido.' });
    expect(fraseMedico(m({ atender: lista(5, 2), consulta: lista(2) }))?.que).toBe('Quedan 5 pacientes por atender hoy y 2 ya esperan en la sala.');
  });
  it('sin la tarjeta «Por atender» no inventa cifras', () => {
    expect(fraseMedico(m({ atender: null }))).toBeNull();
    expect(fraseMedico(m({ atender: { ok: false, error: 'x', ms: 1 } }))).toBeNull();
  });
});

it('el CSV lleva totales y diagnósticos, sin nombres', () => {
  const f = filasMedico(m({ atender: lista(4, 1), agenda: { ok: true, ms: 1, d: [{ dia: '2026-12-26', citas: 2, sin_confirmar: 1, desde: '08:00', hasta: '11:30', nota: null }] },
    cifras: { ok: true, ms: 1, d: { semana: 3, semana_prev: 1, mes: 4, mes_prev: 2, dx: [{ codigo: 'I10', nombre: 'Hipertensión', n: 2 }] } } }));
  expect(f).toContainEqual(['Por atender hoy', 4]);
  expect(f).toContainEqual(['26/12/2026', 2, 1, null]);
  expect(f).toContainEqual(['Hipertensión', 'I10', 2]);
  expect(JSON.stringify(f)).not.toContain('Marina');
});

it('el perfil del médico solo tiene sus tarjetas, todas con nombre, y «Mi panel» viejo no trae secciones del centro', () => {
  expect(PERFILES_DASH.medico.secciones).toEqual(TARJETAS_MEDICO.map(([k]) => k));
  expect(PERFILES_DASH.medico.secciones.every((s) => SECCIONES_DASH.some(([k]) => k === s))).toBe(true);
  expect(sanearMiPanel({ orden: ['med_cifras', 'inventada'] }).orden).toEqual(['med_cifras']);
});
