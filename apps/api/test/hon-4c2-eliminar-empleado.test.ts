/** hon-4c2 (BTN-hon4c2-002): «Eliminar (registro por error)» solo borra a quien no tiene historia (recibos, marcas,
 * novedades, préstamos, ausencias o liquidaciones); con historia responde 409 y lleva a «Registrar salida». Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ historia: null as { motivo: string } | null, borrados: 0, log: vi.fn(async () => undefined) }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (s: string) => {
    if (s.includes('x(motivo, hay)')) return db.historia;
    if (s.includes('SET deleted_at')) { db.borrados++; return { nombre: 'Empleado Ficticio' }; }
    return null;
  }),
  ej: vi.fn(async () => 1), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('@/lib/cifrado', () => ({ cifrar: (x: string) => x }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: db.log }));

const { eliminarEmpleado } = await import('../src/modulos/nomina/empleados-escribir');
const prepara = { uid: 9, claims: { rol: 'rrhh', permisos: ['puede_ver_nomina', 'puede_calcular_nomina'] } } as never;
const p = {} as never;

describe('hon-4c2: eliminar un empleado', () => {
  beforeEach(() => { db.historia = null; db.borrados = 0; db.log.mockClear(); });

  it('con recibos de nómina no se borra: 409 y nada cambia', async () => {
    db.historia = { motivo: 'recibos de nómina' };
    await expect(eliminarEmpleado(prepara, { id: 5 }, p)).rejects.toMatchObject({ status: 409, message: expect.stringMatching(/Registrar salida/) });
    expect(db.borrados).toBe(0);
    expect(db.log).not.toHaveBeenCalled();
  });

  it('sin historia (registro por error) se borra y queda en la bitácora', async () => {
    expect(await eliminarEmpleado(prepara, { id: 5 }, p)).toEqual({ mensaje: 'Empleado eliminado.' });
    expect(db.borrados).toBe(1);
    expect(db.log).toHaveBeenCalledOnce();
  });
});
