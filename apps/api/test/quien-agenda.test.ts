/** Quién agenda (Carlos, 30-dic-2026): canales del Resumen y lo de cada persona solo con «Ver estadísticas». Sin base. */
import { describe, expect, it, vi } from 'vitest';
const sel = vi.fn();
vi.mock('@/lib/pg', () => ({ sel, ej: vi.fn(), tx: vi.fn(), uno: vi.fn() }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error {} }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(), cfgBool: vi.fn(), cfgTexto: vi.fn(async () => ''), recargarConfig: vi.fn() }));
const { quienAgenda } = await import('../src/modulos/agenda/resumenQuien');

const quien = (rol: string, permisos: string[]) => ({ uid: 7, claims: { rol, permisos } }) as never;
const filas = () => {
  sel.mockReset();
  sel.mockResolvedValueOnce([{ canal: 'web', n: 4 }, { canal: 'recepcionista', n: 2 }, { canal: 'raro', n: 1 }]);
  sel.mockResolvedValueOnce([{ id: 3, nombre: 'Ana', rol: 'editor', n: 5 }]);
};

describe('quién agenda', () => {
  it('cuenta por canal y deja fuera lo que no es un canal conocido', async () => {
    filas();
    const r = await quienAgenda('2026-12-01', '2026-12-31', '', 0, quien('superadmin', []));
    expect(r.canales).toEqual([{ canal: 'web', n: 4 }, { canal: 'recepcionista', n: 2 }]);
    expect(r.personas).toEqual([{ id: 3, nombre: 'Ana', rol: 'editor', n: 5 }]);
  });
  it('sin «Ver estadísticas» no dice cuántas agendó cada persona', async () => {
    filas();
    const r = await quienAgenda('2026-12-01', '2026-12-31', '', 0, quien('editor', ['puede_ver_citas']));
    expect(r.personas).toBeNull();
    expect(sel).toHaveBeenCalledTimes(1);
  });
});
