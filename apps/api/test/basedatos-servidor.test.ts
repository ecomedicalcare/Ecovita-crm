import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/pg', () => ({ pgConfigurado: () => false, q: vi.fn() }));
import { estadoBase } from '../src/modulos/basedatos/estado';

afterEach(() => vi.clearAllMocks());

describe('Base de datos: servidor', () => {
  it('dice la versión de Node y la carpeta aunque PostgreSQL no esté configurado', async () => {
    const r = await estadoBase();
    expect(r.configurado).toBe(false);
    expect(r.servidor).toEqual({ node: process.versions.node, programa: process.execPath, carpeta: process.cwd() });
  });
});
