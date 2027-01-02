/** pap-5: «Deshacer» de cada módulo. Va por la Papelera general; en lote dice la verdad aunque se corte a la mitad. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HORA_OCUPADA_PAPELERA } from '@ecovita/shared';

const m = vi.hoisted(() => {
  class ErrorApi extends Error { constructor(msg: string, public codigo?: string) { super(msg); } }
  return { ErrorApi, toast: vi.fn(), confirmar: vi.fn(), restaurar: vi.fn() };
});
vi.mock('@/kit', () => ({ toast: m.toast, confirmar: m.confirmar }));
vi.mock('@/lib/api', () => ({ ErrorApi: m.ErrorApi }));
vi.mock('../src/modulos/papelera/api', () => ({ restaurar: m.restaurar }));
const { avisarPapelera, deshacer } = await import('../src/modulos/papelera/deshacer');

const bien = (msg = 'Volvió.') => ({ ok: true, restaurados: [], fallidos: [], msg });
const ids = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const dicho = () => m.toast.mock.calls.at(-1)!.slice(0, 2);
beforeEach(() => { vi.resetAllMocks(); });

describe('el aviso', () => {
  it('ofrece «Deshacer» solo si se borró algo', () => {
    avisarPapelera('Listo', 'item', [1]);
    expect(m.toast.mock.calls[0]![2].accion.txt).toBe('Deshacer');
    avisarPapelera('Nada', 'item', []);
    expect(m.toast.mock.calls[1]![2]).toEqual({});
  });
});

describe('deshacer', () => {
  it('uno: lo restaura y avisa a la pantalla', async () => {
    m.restaurar.mockResolvedValue(bien()); const volver = vi.fn();
    await deshacer('consulta', [7], volver);
    expect(m.restaurar).toHaveBeenCalledWith([{ tipo: 'consulta', id: 7 }]);
    expect(dicho()).toEqual(['ok', 'Volvió.']); expect(volver).toHaveBeenCalledOnce();
  });
  it('una cita con la hora tomada pregunta; sin el sí, no vuelve', async () => {
    m.restaurar.mockRejectedValueOnce(new m.ErrorApi('Su hora ya la tiene otra cita.', HORA_OCUPADA_PAPELERA)); m.confirmar.mockResolvedValue({ isConfirmed: false });
    await deshacer('cita', [1]);
    expect(m.restaurar).toHaveBeenCalledTimes(1); expect(m.toast).not.toHaveBeenCalled();
  });
  it('con el sí, vuelve como sobrecupo', async () => {
    m.restaurar.mockRejectedValueOnce(new m.ErrorApi('Ocupada.', HORA_OCUPADA_PAPELERA)).mockResolvedValue(bien()); m.confirmar.mockResolvedValue({ isConfirmed: true });
    await deshacer('cita', [1]);
    expect(m.restaurar).toHaveBeenLastCalledWith([{ tipo: 'cita', id: 1 }], true);
  });
  it('250: va de 100 en 100', async () => {
    m.restaurar.mockResolvedValue(bien());
    await deshacer('item', ids(250));
    expect(m.restaurar.mock.calls.map(([x]) => x.length)).toEqual([100, 100, 50]); expect(dicho()).toEqual(['ok', '250 elementos restaurados.']);
  });
  it('si se corta a la mitad, dice cuántos volvieron y cuántos siguen', async () => {
    m.restaurar.mockResolvedValueOnce(bien()).mockRejectedValueOnce(new Error('Sin conexión.')); const volver = vi.fn();
    await deshacer('item', ids(250), volver);
    expect(m.restaurar).toHaveBeenCalledTimes(2);
    expect(dicho()).toEqual(['warn', 'Volvieron 100. 150 siguen en la Papelera: Sin conexión.']); expect(volver).toHaveBeenCalledOnce();
  });
  it('si falla desde el principio, da el error', async () => {
    m.restaurar.mockRejectedValue(new Error('Sin conexión.')); await deshacer('item', ids(150));
    expect(dicho()).toEqual(['error', 'Sin conexión.']);
  });
});
