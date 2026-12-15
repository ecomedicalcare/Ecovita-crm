/** nom-4 (D3) · enlace del volante: un solo uso, vence a los 7 días y solo se busca por su huella. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ enlace: null as Record<string, unknown> | null, h: '', ej: [] as string[] }));
vi.mock('@/lib/pg', () => ({
  tx: async (fn: (c: unknown) => unknown) => fn({}),
  uno: vi.fn(async (q: string, v: { h?: string }) => {
    if (q.includes('volante_enlaces')) {
      db.h = v.h ?? '';
      return db.enlace;
    }
    return {
      quincena: '2026-12-01',
      estado: 'aprobada',
      dias: null,
      salario: 40000,
      bruto: 20000,
      descuentos: 0,
      neto: 20000,
      nombre: 'Ana Prueba',
      codigo: 'E-1',
      documento: '001',
      cargo: '',
      forma: null,
      fecha: null,
      referencia: null,
    };
  }),
  sel: vi.fn(async () => []),
  ej: vi.fn(async (q: string) => {
    db.ej.push(q);
    return 1;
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
vi.mock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn(async () => '') }));
vi.mock('../src/modulos/acceso/correo', () => ({ enviarCorreo: vi.fn(), urlApp: (r: string) => r }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async () => undefined) }));
vi.mock('../src/modulos/nomina/comun', () => ({ exigir: () => undefined, validar: (_: unknown, d: unknown) => d }));
import { abrirVolante } from '../src/modulos/nomina/quincenas-volante';

const T = 'a'.repeat(43),
  P = { ip: '127.0.0.1', ua: 'prueba' };
beforeEach(() => {
  db.enlace = { id: 1, recibo: 9, usado: false, vencido: false };
  db.ej = [];
});

describe('enlace del volante', () => {
  it('rechaza un código mal formado sin consultar', async () => {
    await expect(abrirVolante('x', P)).rejects.toMatchObject({ status: 404 });
  });
  it('busca por la huella sha256, no por el código', async () => {
    await abrirVolante(T, P);
    expect(db.h).toMatch(/^[0-9a-f]{64}$/);
    expect(db.h).not.toBe(T);
  });
  it('la primera vez lo abre y lo gasta', async () => {
    const d = await abrirVolante(T, P);
    expect(d.empleado.nombre).toBe('Ana Prueba');
    expect(db.ej.some((q) => q.includes('usado_en = now()'))).toBe(true);
  });
  it('usado o vencido ya no abre', async () => {
    db.enlace = { id: 1, recibo: 9, usado: true, vencido: false };
    await expect(abrirVolante(T, P)).rejects.toMatchObject({ status: 410, codigo: 'usado' });
    db.enlace = { id: 1, recibo: 9, usado: false, vencido: true };
    await expect(abrirVolante(T, P)).rejects.toMatchObject({ status: 410, codigo: 'vencido' });
  });
});
