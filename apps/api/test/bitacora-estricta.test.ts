/** SEG-7 · una exportación privada (nómina, pacientes) no sale si la bitácora no la pudo anotar. */
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/pg', () => ({
  ej: vi.fn(async () => {
    throw new Error('sin conexión');
  }),
}));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error {
    constructor(
      public status: number,
      m: string,
      public codigo?: string,
    ) {
      super(m);
    }
  },
}));
import { registrarLog } from '../src/modulos/perfil/registro';

const P = { ip: '127.0.0.1', ua: 'prueba' };

describe('registrarLog estricto', () => {
  it('sin `estricto`, un fallo de la bitácora no corta la acción', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(registrarLog(1, 'ver', 'nomina', 'prueba', P)).resolves.toBeUndefined();
  });
  it('con `estricto`, el fallo detiene la exportación con un 503', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(registrarLog(1, 'exportar_quincena', 'nomina', 'prueba', P, { estricto: true })).rejects.toMatchObject(
      { status: 503, codigo: 'bitacora' },
    );
  });
});
