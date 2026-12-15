/** nom-8v · ausencias: nadie aprueba lo suyo (D7), el saldo de vacaciones no se pasa, la ausencia del médico se crea al
 * aprobar y se quita al anular (D8), el pago va en la quincena anterior (D4) y las líneas llegan a la quincena. Ficticio. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Fn = (sql: string, p: Record<string, unknown>) => unknown;
const db = vi.hoisted(() => ({ uno: (() => null) as Fn, sel: (() => []) as Fn, ej: [] as [string, Record<string, unknown>][], log: [] as unknown[] }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (s: string, p: Record<string, unknown>) => db.uno(s, p)),
  sel: vi.fn(async (s: string, p: Record<string, unknown>) => db.sel(s, p)),
  ej: vi.fn(async (s: string, p: Record<string, unknown>) => { db.ej.push([s, p]); return 1; }),
  tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } },
}));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async (...a: unknown[]) => { db.log.push(a); }) }));
vi.mock('../src/modulos/nomina/quincenas-escribir', () => ({ candadoQuincenas: vi.fn(async () => 0) }));
vi.mock('../src/modulos/nomina/leer', () => ({ parametros: async () => ({ parametros: [], isr: [], categoria: null }) }));
vi.mock('../src/modulos/nomina/comun', async () => {
  const { HttpError } = await import('@/lib/http');
  return {
    exigir: () => undefined, exigirEditar: () => undefined, hoyRD: () => '2026-12-15', idDe: (v: unknown) => Number(v),
    validar: (s: { parse: (d: unknown) => unknown }, d: unknown) => { try { return s.parse(d); } catch (e) { throw new HttpError(400, String(e), 'x'); } },
  };
});
import { anularAusencia, guardarAusencia, revisarAusencias } from '../src/modulos/nomina/ausencias-escribir';
import { ausenciasQuincena } from '../src/modulos/nomina/ausencias-datos';

const q = { uid: 5, claims: {} as never }, P = { ip: '127.0.0.1', ua: 'prueba' };
const FILA = { id: 7, empleado_id: 3, tipo: 'vacaciones', desde: '2027-01-11', hasta: '2027-01-15', horas: null, dias: '5', con_goce: true,
  estado: 'pendiente', medico: 40, usuario: null, registrado_por: 9, nombre: 'Ana Prueba', quincena_pago: null, medico_ausencia_id: null };
let fila: Record<string, unknown>, ultima: string | null, ingreso: string, tomados: number;
beforeEach(() => {
  fila = { ...FILA }; ultima = '2026-12-01'; ingreso = '2020-01-01'; tomados = 0; db.ej = []; db.log = [];
  db.sel = () => [];
  db.uno = (s) => {
    if (s.includes('FOR UPDATE OF a')) return fila;
    if (s.includes('max(quincena)')) return { q: ultima };
    if (s.includes('AS tomados')) return { ingreso, tomados, pendientes: 0 };
    if (s.includes('INSERT INTO clinico.medico_ausencias')) return { id: 99 };
    if (s.includes('AS salario')) return { nombre: 'Ana Prueba', estado: 'activo', usuario: null, salario: '30000' };
    if (s.includes('horarios_atencion')) return { activo: false };
    return null;
  };
});
const sqls = () => db.ej.map(([s]) => s);

describe('aprobar (D7, D8, D4)', () => {
  it('nadie aprueba lo que registró', async () => {
    fila.registrado_por = 5;
    await expect(revisarAusencias(q, { ids: [7], decision: 'aprobar' }, P)).rejects.toMatchObject({ status: 403 });
  });
  it('crea la ausencia del médico y fija el pago en la quincena anterior', async () => {
    await revisarAusencias(q, { ids: [7], decision: 'aprobar' }, P);
    const up = db.ej.find(([s]) => s.includes("estado = 'aprobada'"))!;
    expect(up[1]).toMatchObject({ qp: '2026-12-16', ma: 99 });
  });
  it('si la quincena anterior ya está aprobada, se paga en la que empieza', async () => {
    ultima = '2026-12-16';
    const r = await revisarAusencias(q, { ids: [7], decision: 'aprobar' }, P);
    expect(db.ej.find(([s]) => s.includes("estado = 'aprobada'"))![1]).toMatchObject({ qp: '2027-01-01' });
    expect(r.mensaje).toMatch(/se pagan en la quincena en que empiezan/);
  });
  it('no aprueba vacaciones sin saldo', async () => {
    ingreso = '2026-09-01';
    await expect(revisarAusencias(q, { ids: [7], decision: 'aprobar' }, P)).rejects.toMatchObject({ status: 409 });
  });
});

describe('registrar y anular', () => {
  it('el saldo no se pasa: avisa cuántos días le quedan', async () => {
    tomados = 96; // 7 períodos (4 × 14 + 3 × 18 = 110) − 96 = 14
    await expect(guardarAusencia(q, { empleado_id: 3, tipo: 'vacaciones', desde: '2027-01-04', hasta: '2027-01-29' }, P))
      .rejects.toMatchObject({ status: 400, message: expect.stringMatching(/Le quedan 14/) });
  });
  it('anular quita la ausencia de la Agenda', async () => {
    Object.assign(fila, { estado: 'aprobada', quincena_pago: '2027-01-01', medico_ausencia_id: 99 });
    await anularAusencia(q, { id: 7, nota: 'Cambió de fechas' }, P);
    expect(sqls().some((s) => s.includes('UPDATE clinico.medico_ausencias SET deleted_at'))).toBe(true);
    expect(sqls().some((s) => s.includes("estado = 'anulada'"))).toBe(true);
  });
  it('no anula lo que ya entró en una quincena aprobada', async () => {
    Object.assign(fila, { estado: 'aprobada', quincena_pago: '2026-12-01' });
    await expect(anularAusencia(q, { id: 7, nota: 'Cambió de fechas' }, P)).rejects.toMatchObject({ status: 409 });
  });
});

describe('las líneas llegan a la quincena', () => {
  it('vacaciones: pago en su quincena y descanso en la siguiente; permiso sin goce por horas', async () => {
    db.sel = (s) => (s.includes('FROM nomina.ausencias') ? [
      { id: 7, empleado_id: 3, tipo: 'vacaciones', desde: '2027-01-11', hasta: '2027-01-15', horas: null, dias_pago: '5', con_goce: true, quincena_pago: '2026-12-16' },
      { id: 8, empleado_id: 4, tipo: 'permiso', desde: '2026-12-18', hasta: '2026-12-18', horas: '3', dias_pago: '0', con_goce: false, quincena_pago: null },
    ] : []);
    const m = await ausenciasQuincena('2026-12-16');
    expect(m.get(3)).toEqual([expect.objectContaining({ modo: 'vac_pago', dias: 5 })]);
    expect(m.get(4)).toEqual([expect.objectContaining({ modo: 'sin_goce', horas: 3 })]);
    const enero = await ausenciasQuincena('2027-01-01');
    expect(enero.get(3)).toEqual([expect.objectContaining({ modo: 'vac_descanso', dias: 5 })]);
  });
});
