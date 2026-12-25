/**
 * hon-4c2 · «Mis honorarios» (hon-4b, P7) solo ve lo del médico vinculado al usuario conectado: cada consulta del portal
 * filtra por ese médico, nunca por uno que venga en la petición, y la ruta no le pasa al servicio nada más que el usuario.
 * Complementa honorarios-portal.test.ts. Médico ficticio 9001 «Marta Prueba Ficticia».
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ consultas: [] as { sql: string; p: Record<string, unknown> }[], constancia: vi.fn(), partes: vi.fn() }));
vi.mock('@/lib/pg', () => ({
  sel: vi.fn(async (sql: string, p: Record<string, unknown> = {}) => { db.consultas.push({ sql, p }); return []; }),
  uno: vi.fn(async (sql: string, p: Record<string, unknown> = {}) => {
    db.consultas.push({ sql, p });
    return sql.includes('FROM clinico.medicos') ? { id: 9001, nombre: 'Marta Prueba Ficticia' } : null;
  }),
  ej: vi.fn(async () => 1), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
vi.mock('../src/modulos/honorarios/liq-leer', () => ({ fotoLiquidacion: vi.fn(), partesYLineas: vi.fn(), clinicaDoc: vi.fn(), gestiona: () => false }));
vi.mock('../src/modulos/honorarios/liq-envio', () => ({ datosPagoLiq: vi.fn(async () => ({ pagos: [] })) }));
vi.mock('../src/modulos/honorarios/constancia', () => ({ datosConstancia: db.constancia }));
vi.mock('../src/modulos/honorarios/produccion', () => ({ reglasYAcuerdos: vi.fn(async () => ({ reglas: [], acuerdos: [], medicos: [] })) }));
vi.mock('../src/modulos/honorarios/partes', () => ({ partesCobradas: db.partes }));

const portal = await import('../src/modulos/honorarios/portal');
const Q = { uid: 1 }, P = {} as never;
beforeEach(() => {
  db.consultas = [];
  db.constancia.mockReset().mockResolvedValue({ filas: [{ mes: '2026-09' }], total: { retenido: 0 } });
  db.partes.mockReset().mockResolvedValue([]);
});
/** Las consultas a las tablas de honorarios: todas llevan el médico vinculado en `m`. */
const deHonorarios = () => db.consultas.filter((c) => c.sql.includes('honorario_liq'));

describe('hon-4c2: el portal filtra por el médico vinculado', () => {
  it('sus liquidaciones y sus constancias se buscan con el médico 9001', async () => {
    await portal.misLiquidaciones(Q);
    await portal.misConstancias(Q);
    expect(deHonorarios().length).toBeGreaterThanOrEqual(2);
    for (const c of deHonorarios()) { expect(c.sql).toMatch(/medico_id = :m/); expect(c.p.m).toBe(9001); }
  });

  it('el detalle de una liquidación se busca por id Y por su médico: la de otro no existe', async () => {
    await expect(portal.miLiquidacion(Q, 555)).rejects.toMatchObject({ status: 404 });
    const c = deHonorarios()[0]!;
    expect(c.sql).toMatch(/l\.id = :id AND l\.medico_id = :m/);
    expect(c.p).toMatchObject({ id: 555, m: 9001 });
  });

  it('la constancia y el estimado del mes salen solo con el médico vinculado', async () => {
    await portal.imprimirMiConstancia(Q, 2026, P).catch(() => undefined);
    expect(db.constancia).toHaveBeenCalled();
    expect(db.constancia.mock.calls.every((a) => a[0] === 9001)).toBe(true);
    await portal.miEstimado(Q);
    expect(db.partes).toHaveBeenCalled();
    expect(db.partes.mock.calls.every((a) => a[2] === 9001)).toBe(true);
  });

  it('la ruta solo le pasa al servicio el usuario de la sesión (ni claims ni un médico de la petición)', () => {
    const src = readFileSync(fileURLToPath(new URL('../src/app/api/mis-honorarios/[accion]/route.ts', import.meta.url)), 'utf8');
    expect(src.match(/const q = \{[^}]*\}/g)).toEqual(['const q = { uid: ctx.usuarioId }', 'const q = { uid: ctx.usuarioId }']);
    expect(src).not.toMatch(/s\.get\('medico'\)|i\.medico/);
  });
});
