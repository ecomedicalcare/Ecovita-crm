/** nom-7 · corridas especiales: validaciones de calcular, la utilidad a mano pide nota y la aprobación sigue la regla de la quincena. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ contable: null as number | null, sql: [] as string[], suyo: false }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (q: string) => { db.sql.push(q); return q.includes('e.usuario_id = :u') && db.suyo ? { x: 1 } : null; }),
  sel: vi.fn(async () => []),
  ej: vi.fn(async (q: string) => { db.sql.push(q); return 1; }),
  tx: vi.fn(async (fn: (c: unknown) => unknown) => fn({})),
}));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error {
    constructor(public status: number, m: string, public codigo?: string) { super(m); }
  },
}));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async () => undefined) }));
vi.mock('../src/modulos/nomina/comun', () => ({
  exigir: () => undefined, exigirEditar: () => undefined, hoyRD: () => '2026-12-15', puede: () => true,
  validar: (s: { parse: (i: unknown) => unknown }, i: unknown) => s.parse(i),
}));
vi.mock('../src/modulos/nomina/especiales-datos', () => ({
  utilidadContable: vi.fn(async () => db.contable), armarRegalia: vi.fn(), armarEspecial: vi.fn(),
}));
vi.mock('../src/modulos/nomina/quincenas-datos', () => ({ armarQuincena: vi.fn() }));
vi.mock('../src/modulos/nomina/quincenas-asiento', () => ({ asentarQuincena: vi.fn(), desasentarQuincena: vi.fn() }));
vi.mock('../src/modulos/nomina/prestamos-escribir', () => ({ alFinal: vi.fn() }));

const { calcularEspecial } = await import('../src/modulos/nomina/especiales-escribir');
const { motivoNoAprobar } = await import('../src/modulos/nomina/quincenas-escribir');
const q = { uid: 7, claims: {} } as never, P = {} as never;

describe('nom-7: calcular una corrida especial', () => {
  beforeEach(() => { db.contable = null; db.sql = []; db.suyo = false; });
  it('la regalía no se calcula para un año futuro', async () => {
    await expect(calcularEspecial(q, { tipo: 'regalia', anio: 2027 }, P)).rejects.toMatchObject({ status: 400, codigo: 'anio' });
  });
  it('sin asientos en Contabilidad, la bonificación pide la utilidad', async () => {
    await expect(calcularEspecial(q, { tipo: 'bonificacion', anio: 2025 }, P)).rejects.toMatchObject({ codigo: 'utilidad' });
  });
  it('una utilidad distinta a la de Contabilidad pide nota', async () => {
    db.contable = 500000;
    await expect(calcularEspecial(q, { tipo: 'bonificacion', anio: 2025, utilidad: 900000 }, P)).rejects.toMatchObject({ codigo: 'nota' });
  });
  it('sin utilidad no se reparte', async () => {
    db.contable = -1000;
    await expect(calcularEspecial(q, { tipo: 'bonificacion', anio: 2025 }, P)).rejects.toMatchObject({ status: 409, codigo: 'utilidad' });
  });
  it('una sola corrida por tipo y año: el alta no duplica', async () => {
    await calcularEspecial(q, { tipo: 'regalia', anio: 2026 }, P).catch(() => undefined);
    expect(db.sql.some((s) => s.includes("ON CONFLICT (tipo, anio) WHERE tipo IN ('regalia', 'bonificacion') DO NOTHING"))).toBe(true);
    // hon-4c2 (BTN-001): el predicado tiene que ser el del índice de la migración 109, si no PostgreSQL responde 42P10
  });
});

describe('nom-7: aprobar una corrida especial', () => {
  const per = { id: 3, quincena: '2026-12-01', estado: 'calculada', calculado_por: 1, tipo: 'regalia' as const, anio: 2026 };
  it('quien la calculó no la aprueba', async () => {
    expect(await motivoNoAprobar({ uid: 1 } as never, per)).toMatch(/otra persona/);
  });
  it('quien cobra en ella no la aprueba', async () => {
    db.suyo = true;
    expect(await motivoNoAprobar({ uid: 9 } as never, per)).toMatch(/Cobras en la regalía pascual 2026/);
  });
  it('no depende de la quincena anterior', async () => {
    db.suyo = false;
    expect(await motivoNoAprobar({ uid: 9 } as never, per)).toBeNull();
  });
});
