/** BTN-004 · «Quitar turno»: borra el que viene y reabre el de hoy, o termina hoy el vigente. Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Fila = { e: number; desde: string; hasta: string | null; borrado: boolean };
const db = vi.hoisted(() => ({ filas: [] as { e: number; desde: string; hasta: string | null; borrado: boolean }[] }));
const antes = (f: string) => new Date(Date.parse(`${f}T12:00:00Z`) - 864e5).toISOString().slice(0, 10);
const vivas = (e: number) => db.filas.filter((x) => x.e === e && !x.borrado);
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (s: string, o: { e: number; h: string }) => {
    if (s.includes('min(desde)')) return { desde: vivas(o.e).map((x) => x.desde).filter((d) => d > o.h).sort()[0] ?? null };
    return undefined;
  }),
  ej: vi.fn(async (s: string, o: { e: number; h: string; f?: string }) => {
    let n = 0;
    const cada = (si: (x: Fila) => boolean, haz: (x: Fila) => void) => vivas(o.e).filter(si).forEach((x) => { haz(x); n++; });
    if (s.includes('deleted_at = now()') && s.includes('desde > :h')) cada((x) => x.desde > o.h, (x) => { x.borrado = true; });
    else if (s.includes('deleted_at = now()') && s.includes('desde >= :h')) cada((x) => x.desde >= o.h, (x) => { x.borrado = true; });
    else if (s.includes('SET hasta = NULL')) cada((x) => x.hasta === antes(o.f!), (x) => { x.hasta = null; });
    else if (s.includes('SET hasta = :h')) cada((x) => x.hasta === null || x.hasta > o.h, (x) => { x.hasta = o.h; });
    return n;
  }),
  tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
  sel: vi.fn(async () => []),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string) { super(m); } } }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async () => undefined) }));
vi.mock('../src/modulos/ponche/comun', () => ({ ahoraRD: () => ({ fecha: '2026-12-16', min: 600 }) }));

const { quitarTurno } = await import('../src/modulos/ponche/horarios-escribir');
const q = { uid: 1, claims: { rol: 'superadmin', permisos: [] } } as never;
const pet = { ip: '127.0.0.1', ua: 'prueba' } as never;

describe('quitarTurno (BTN-004)', () => {
  beforeEach(() => { db.filas = []; });

  it('borra el turno que empieza después de hoy y el de hoy vuelve a quedar abierto', async () => {
    db.filas = [{ e: 1, desde: '2026-11-01', hasta: '2026-12-19', borrado: false }, { e: 1, desde: '2026-12-20', hasta: null, borrado: false }];
    const r = await quitarTurno(q, { empleado_id: 1 }, pet);
    expect(r.mensaje).toMatch(/iba a empezar/);
    expect(db.filas).toEqual([{ e: 1, desde: '2026-11-01', hasta: null, borrado: false }, { e: 1, desde: '2026-12-20', hasta: null, borrado: true }]);
  });

  it('sin turno futuro, el vigente termina hoy y conserva las marcas de hoy', async () => {
    db.filas = [{ e: 2, desde: '2026-11-01', hasta: null, borrado: false }];
    expect((await quitarTurno(q, { empleado_id: 2 }, pet)).mensaje).toMatch(/termina hoy/);
    expect(db.filas[0]).toMatchObject({ hasta: '2026-12-16', borrado: false });
  });

  it('un turno que empieza hoy se borra', async () => {
    db.filas = [{ e: 3, desde: '2026-12-16', hasta: null, borrado: false }];
    expect((await quitarTurno(q, { empleado_id: 3 }, pet)).mensaje).toBe('Turno quitado.');
    expect(db.filas[0]!.borrado).toBe(true);
  });

  it('sin turno que quitar responde 404', async () => {
    await expect(quitarTurno(q, { empleado_id: 4 }, pet)).rejects.toMatchObject({ status: 404 });
  });
});
