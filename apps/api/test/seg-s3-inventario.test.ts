/** seg-s3 (LAT-010): las pestañas de Inventario se cuentan en una consulta; cada vista usa la misma condición que la lista. */
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/http', () => ({ HttpError: class extends Error {} }));
vi.mock('../src/modulos/acceso/config', () => ({ cfg: vi.fn(), cfgNum: vi.fn() }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
import { FILTROS_INV0 } from '@ecovita/shared';
import { condVista, whereBase, whereLista } from '../src/modulos/inventario/comun';

const aj = { factor: 1, dias_vencer: 30 } as Parameters<typeof whereLista>[1];

describe('whereLista', () => {
  it('es la base más la condición de la vista', () => {
    for (const vista of ['todos', 'reponer', 'agotados', 'vencer', 'sin_registro', 'inactivos'] as const) {
      const f = { ...FILTROS_INV0, vista, q: 'gasa', categoria: 'Insumos' };
      expect(whereLista(f, aj).where).toBe(`${whereBase(f, aj).where} AND ${condVista(vista)}`);
    }
  });
  it('inactivos excluye los activos y las demás vistas solo cuentan activos', () => {
    expect(condVista('inactivos')).toContain("<> 'activo'");
    expect(condVista('agotados')).toContain("= 'activo'");
  });
});
