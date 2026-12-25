/** fin-14b · Idempotencia: la misma clave no registra dos veces; con otros datos o en curso, se rechaza. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

// La tabla seguridad.idempotencia en memoria: se distingue cada consulta del helper por su verbo
const filas = new Map<string, Record<string, unknown>>();
const llave = (p: Record<string, unknown>) => `${String(p.u)}:${String(p.k)}`;
vi.mock('../src/lib/pg', () => ({
  uno: vi.fn(async (sql: string, p: Record<string, unknown>) => {
    if (sql.includes('INSERT')) {
      if (filas.has(llave(p))) return null;
      filas.set(llave(p), { accion: p.a, huella: p.h, estado: 'en_curso', respuesta: null });
      return { ok: 1 };
    }
    return filas.get(llave(p)) ?? null;
  }),
  ej: vi.fn(async (sql: string, p: Record<string, unknown> = {}) => {
    if (sql.includes('DELETE') && p.k) filas.delete(llave(p));
    if (sql.includes('UPDATE')) Object.assign(filas.get(llave(p))!, { estado: 'hecho', respuesta: p.r === null ? null : JSON.parse(String(p.r)) });
    return 1;
  }),
}));
vi.mock('../src/lib/http', () => ({
  HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } },
}));
import { idempotente } from '../src/lib/idempotencia';

const CLAVE = '6f1c2a4e-8b1d-4c3e-9f2a-1b2c3d4e5f60';
const pedido = (clave?: string) => new Request('http://x/api/ventas/cobrar', { method: 'POST', headers: clave ? { 'Idempotency-Key': clave } : {} });

describe('idempotente', () => {
  beforeEach(() => filas.clear());

  it('la segunda vez con la misma clave devuelve la misma respuesta sin repetir la acción', async () => {
    const hacer = vi.fn(async () => ({ ok: true, numero: 'COB-1' }));
    const a = await idempotente(pedido(CLAVE), 1, 'ventas.cobrar', { monto: 500 }, hacer);
    const b = await idempotente(pedido(CLAVE), 1, 'ventas.cobrar', { monto: 500 }, hacer);
    expect(hacer).toHaveBeenCalledTimes(1);
    expect(b).toEqual(a);
  });

  it('sin clave se hace como antes, cada vez', async () => {
    const hacer = vi.fn(async () => ({ ok: true }));
    await idempotente(pedido(), 1, 'ventas.cobrar', {}, hacer);
    await idempotente(pedido(), 1, 'ventas.cobrar', {}, hacer);
    expect(hacer).toHaveBeenCalledTimes(2);
  });

  it('la misma clave con otros datos o para otra acción se rechaza (422)', async () => {
    await idempotente(pedido(CLAVE), 1, 'ventas.cobrar', { monto: 500 }, async () => ({ ok: true }));
    await expect(idempotente(pedido(CLAVE), 1, 'ventas.cobrar', { monto: 900 }, async () => ({}))).rejects.toMatchObject({ status: 422 });
    await expect(idempotente(pedido(CLAVE), 1, 'compras.pagar', { monto: 500 }, async () => ({}))).rejects.toMatchObject({ status: 422 });
  });

  it('mientras la primera sigue en curso, la segunda espera fuera (409)', async () => {
    let soltar!: () => void;
    const lenta = idempotente(pedido(CLAVE), 1, 'ventas.cobrar', {}, () => new Promise((ok) => { soltar = () => ok({ ok: true }); }));
    await Promise.resolve();
    await expect(idempotente(pedido(CLAVE), 1, 'ventas.cobrar', {}, async () => ({}))).rejects.toMatchObject({ status: 409 });
    soltar();
    await lenta;
  });

  it('si la acción falla, la clave se libera y se puede reintentar', async () => {
    await expect(idempotente(pedido(CLAVE), 1, 'ventas.cobrar', {}, async () => { throw new Error('caja cerrada'); })).rejects.toThrow('caja cerrada');
    const hacer = vi.fn(async () => ({ ok: true }));
    await idempotente(pedido(CLAVE), 1, 'ventas.cobrar', {}, hacer);
    expect(hacer).toHaveBeenCalledTimes(1);
  });

  it('cada usuario tiene sus claves y una clave mal formada se rechaza (400)', async () => {
    const hacer = vi.fn(async () => ({ ok: true }));
    await idempotente(pedido(CLAVE), 1, 'ventas.cobrar', {}, hacer);
    await idempotente(pedido(CLAVE), 2, 'ventas.cobrar', {}, hacer);
    expect(hacer).toHaveBeenCalledTimes(2);
    await expect(idempotente(pedido('no-es-uuid'), 1, 'ventas.cobrar', {}, hacer)).rejects.toMatchObject({ status: 400 });
  });
});
