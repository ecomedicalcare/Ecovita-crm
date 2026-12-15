/** nom-8 · salidas y liquidación: las reglas de registrar, anular y avisar (docs/propuesta-nom-salidas.md). Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Fila = Record<string, unknown> | null;
const db = vi.hoisted(() => ({ respuestas: [] as Fila[], sql: [] as string[], lista: [] as Record<string, unknown>[] }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (q: string) => { db.sql.push(q); return db.respuestas.shift() ?? null; }),
  sel: vi.fn(async () => db.lista),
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
  exigirEditar: () => undefined, hoyRD: () => '2026-12-15',
  validar: (s: { parse: (i: unknown) => unknown }, i: unknown) => s.parse(i),
}));
vi.mock('../src/modulos/nomina/liquidacion-datos', () => ({
  armarLiquidacion: vi.fn(async () => ({ recibos: [{ r: { neto: 1000 } }], detalle: {}, desde: '2026-12-16' })),
}));
vi.mock('../src/modulos/nomina/quincenas-escribir', () => ({ candadoQuincenas: vi.fn(), guardar: vi.fn() }));

const { anularLiquidacion, avisosLiquidaciones, guardarSalida } = await import('../src/modulos/nomina/liquidacion-escribir');
const q = { uid: 7, claims: {} } as never, P = {} as never;
const salida = { empleado: 2, causa: 'desahucio', aviso: '2026-12-01', salida: '2026-12-15', motivo: 'Cierre del área ficticia' };
const empleado = (x: Record<string, unknown> = {}) => ({ nombre: 'Luis Ficticio', ingreso: '2025-03-01', estado: 'activo', tipo: 'fijo', ...x });

describe('nom-8: registrar la salida', () => {
  beforeEach(() => { db.respuestas = []; db.sql = []; db.lista = []; });
  it('los médicos por honorarios no se liquidan por nómina', async () => {
    db.respuestas = [empleado({ tipo: 'honorarios' })];
    await expect(guardarSalida(q, salida, P)).rejects.toMatchObject({ status: 400, codigo: 'empleado' });
  });
  it('no deja una segunda liquidación abierta del mismo empleado', async () => {
    db.respuestas = [empleado(), { id: 1, periodo: 6, estado: 'calculada' }];
    await expect(guardarSalida(q, salida, P)).rejects.toMatchObject({ status: 409, codigo: 'liquidacion' });
  });
  it('una liquidación aprobada no se corrige: se reabre con nota', async () => {
    db.respuestas = [empleado({ estado: 'baja' }), { id: 1, periodo: 6, estado: 'aprobada' }];
    await expect(guardarSalida(q, { ...salida, id: 6 }, P)).rejects.toMatchObject({ status: 409, codigo: 'estado' });
  });
  it('el último día no puede ser antes del ingreso ni pasar de 90 días', async () => {
    db.respuestas = [empleado({ ingreso: '2026-12-20' })];
    await expect(guardarSalida(q, salida, P)).rejects.toMatchObject({ codigo: 'salida' });
    await expect(guardarSalida(q, { ...salida, salida: '2027-06-01' }, P)).rejects.toMatchObject({ codigo: 'salida' });
  });
  it('si ya cobró una quincena posterior, pide reabrirla', async () => {
    db.respuestas = [empleado(), null, { q: '2026-12-16' }];
    await expect(guardarSalida(q, salida, P)).rejects.toMatchObject({ status: 409, codigo: 'salida' });
  });
  it('crea la corrida de liquidación y la calcula', async () => {
    db.respuestas = [empleado(), null, null, { id: 9 }];
    await expect(guardarSalida(q, salida, P)).resolves.toMatchObject({ id: 9 });
    expect(db.sql.some((s) => s.includes("'liquidacion'"))).toBe(true);
    expect(db.sql.some((s) => s.includes('INSERT INTO nomina.liquidaciones'))).toBe(true);
  });
});

describe('nom-8 (D9): anular', () => {
  beforeEach(() => { db.respuestas = []; db.sql = []; });
  it('solo antes de aprobar', async () => {
    db.respuestas = [{ estado: 'aprobada', etiqueta: 'Luis Ficticio' }];
    await expect(anularLiquidacion(q, { id: 6, nota: 'Se registró por error' }, P)).rejects.toMatchObject({ status: 409 });
  });
  it('el empleado vuelve a activo y se borra la salida', async () => {
    db.respuestas = [{ estado: 'calculada', etiqueta: 'Luis Ficticio' }, { e: 2 }];
    await anularLiquidacion(q, { id: 6, nota: 'Se registró por error' }, P);
    expect(db.sql.some((s) => s.includes("estado = 'activo', salida = NULL"))).toBe(true);
    expect(db.sql.some((s) => s.includes('DELETE FROM nomina.periodos'))).toBe(true);
  });
});

describe('nom-8: avisos de plazo', () => {
  it('pago (art. 86 solo en desahucio y dimisión) y comunicación a Trabajo', async () => {
    db.lista = [
      { etiqueta: 'Luis Ficticio', causa: 'desahucio', aviso: '2026-12-01', salida: '2026-12-01', estado: 'aprobada', dgt: null, plazo: 10 },
      { etiqueta: 'Ana Ficticia', causa: 'renuncia', aviso: '2026-12-01', salida: '2026-12-01', estado: 'calculada', dgt: null, plazo: 10 },
    ];
    const a = await avisosLiquidaciones('2026-12-15');
    expect(a).toHaveLength(3);
    expect(a[0]).toContain('art. 86');
    expect(a[1]).toContain('a más tardar el 2026-12-04');
    expect(a[2]).not.toContain('art. 86');
  });
});
