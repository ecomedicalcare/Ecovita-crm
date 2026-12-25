/** nom-2 (§3.3, D3–D6) · préstamos: control interno (quien registra no aprueba, quien aprueba no desembolsa, nadie maneja
 * lo suyo), el tope del 30 % del neto, fechas y estados, y el dinero (desembolso, abono y anulación). Ficticio. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  emp: null as Record<string, unknown> | null,
  pr: null as Record<string, unknown> | null,
  registro: 9, carga: [] as { q: string; m: number }[], uso: 0, desembolso: null as Record<string, unknown> | null,
  primeraCuota: '2027-01-01', cuotas: [] as { numero: number; falta: number }[],
  ej: [] as [string, Record<string, unknown>][],
}));
const otros = vi.hoisted(() => ({
  tope: vi.fn(async () => ({ salario: 40000, neto: 17000, cuota_max: 5100, saldo_activo: 0 })),
  mover: vi.fn(async () => undefined), revertir: vi.fn(async () => undefined), nuevoAsiento: vi.fn(async () => 800),
  log: vi.fn(async () => undefined),
}));
vi.mock('@/lib/pg', () => ({
  tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
  sel: vi.fn(async (s: string) => (s.includes('GROUP BY k.quincena') ? db.carga : s.includes('ORDER BY quincena DESC') ? db.cuotas : [])),
  ej: vi.fn(async (s: string, p: Record<string, unknown>) => { db.ej.push([s, p]); return 1; }),
  uno: vi.fn(async (s: string) => {
    if (s.includes('FROM nomina.empleados WHERE id = :id AND deleted_at')) return db.emp;
    if (s.includes('FOR UPDATE OF p')) return db.pr;
    if (s.includes('INSERT INTO nomina.prestamos')) return { id: 50 };
    if (s.includes('registrado_por::int AS u')) return { u: db.registro };
    if (s.includes("tipo IN ('abono', 'cuota')")) return { n: db.uso };
    if (s.includes("tipo = 'desembolso'")) return db.desembolso;
    if (s.includes('min(quincena)')) return { q: db.primeraCuota };
    if (s.includes('saldo_actual')) return { nombre: 'Banco Ficticio', saldo: 1e6, cta: 44 };
    if (s.includes('contabilidad.diarios')) return { id: 2, codigo: 'CB' };
    return null;
  }),
}));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } },
}));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: otros.log }));
vi.mock('../src/modulos/nomina/prestamos-leer', () => ({ topeEmpleado: otros.tope }));
vi.mock('../src/modulos/tesoreria/gastoContab', () => ({ mover: otros.mover }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(async () => 9) }));
vi.mock('../src/modulos/agenda/contab', () => ({
  revertirAsiento: otros.revertir, nuevoAsiento: otros.nuevoAsiento,
  periodoDe: async () => ({ id: 1, nombre: 'Dic', cerrado: false }), siguienteNumero: async () => 'CB-1',
}));
vi.mock('../src/modulos/nomina/comun', async () => {
  const real = await vi.importActual<typeof import('../src/modulos/nomina/comun')>('../src/modulos/nomina/comun');
  return { ...real, hoyRD: () => '2026-12-15' };
});
import { anularPrestamo, crearPrestamo, revisarPrestamo } from '../src/modulos/nomina/prestamos-escribir';
import { abonar, desembolsar } from '../src/modulos/nomina/prestamos-dinero';

const quien = (uid: number, ...permisos: string[]) => ({ uid, claims: { rol: 'recepcion', permisos: ['puede_ver_nomina', ...permisos] } as never });
const CALCULA = quien(5, 'puede_calcular_nomina'), APRUEBA = quien(6, 'puede_aprobar_nomina'), PAGA = quien(7, 'puede_pagar_nomina');
const P = { ip: '127.0.0.1', ua: 'prueba' } as never;
const nuevo = { empleado_id: 3, tipo: 'prestamo', monto: 12000, cuotas: 4, primera: '2027-01-01', motivo: 'Prueba' };
const PR = { id: 50, empleado_id: 3, empleado: 'Ana Prueba', tipo: 'prestamo', monto: 12000, saldo: 12000, estado: 'registrado', deudor: 30, aprobo: null };
const sqls = () => db.ej.map(([s]) => s);

beforeEach(() => {
  db.emp = { nombre: 'Ana Prueba', estado: 'activo', tipo: 'fijo', usuario: 30 };
  db.pr = { ...PR }; db.registro = 9; db.carga = []; db.uso = 0; db.desembolso = null; db.primeraCuota = '2027-01-01';
  db.cuotas = []; db.ej = [];
  vi.clearAllMocks();
});

describe('registrar préstamo', () => {
  it('sin puede_calcular_nomina no se registra (403)', async () => {
    await expect(crearPrestamo(PAGA, nuevo, P)).rejects.toMatchObject({ status: 403, codigo: 'sin_permiso' });
  });
  it('nadie se registra un préstamo a sí mismo (403)', async () => {
    db.emp = { ...db.emp!, usuario: 5 };
    await expect(crearPrestamo(CALCULA, nuevo, P)).rejects.toMatchObject({ status: 403, codigo: 'propia' });
  });
  it('al empleado de baja no se le presta', async () => {
    db.emp = { ...db.emp!, estado: 'baja' };
    await expect(crearPrestamo(CALCULA, nuevo, P)).rejects.toMatchObject({ status: 400, codigo: 'empleado_id' });
  });
  it('la primera cuota no cae en una quincena pasada', async () => {
    await expect(crearPrestamo(CALCULA, { ...nuevo, primera: '2026-11-16' }, P)).rejects.toMatchObject({ status: 400, codigo: 'primera' });
  });
  it('sin salario registrado no se presta', async () => {
    otros.tope.mockResolvedValueOnce({ salario: null, neto: 0, cuota_max: 0, saldo_activo: 0 } as never);
    await expect(crearPrestamo(CALCULA, nuevo, P)).rejects.toMatchObject({ status: 400, message: /salario registrado/ });
  });
  it('la cuota no pasa del 30 % del neto y propone cuántas cuotas sí caben', async () => {
    await expect(crearPrestamo(CALCULA, { ...nuevo, cuotas: 2 }, P)).rejects.toMatchObject({ status: 400, codigo: 'cuotas', message: /Con 3 cuotas/ });
  });
  it('cuenta lo que ya se descuenta por otros préstamos en la misma quincena', async () => {
    db.carga = [{ q: '2027-01-16', m: 3000 }];
    await expect(crearPrestamo(CALCULA, nuevo, P)).rejects.toMatchObject({ status: 400, message: /le quedan RD\$/ });
  });
  it('registra el préstamo y su tabla de cuotas, por aprobar', async () => {
    const r = await crearPrestamo(CALCULA, nuevo, P);
    expect(r).toMatchObject({ id: 50, mensaje: /Queda por aprobar/ });
    const cuotas = db.ej.filter(([s]) => s.includes('INSERT INTO nomina.prestamo_cuotas')).map(([, p]) => p.m);
    expect(cuotas).toEqual([3000, 3000, 3000, 3000]);
  });
  it('al médico por honorarios no se le revisa el tope: se descuenta en su liquidación', async () => {
    db.emp = { ...db.emp!, tipo: 'honorarios' };
    const r = await crearPrestamo(CALCULA, { ...nuevo, cuotas: 1 }, P);
    expect(otros.tope).not.toHaveBeenCalled();
    expect(r.mensaje).toMatch(/liquidación de honorarios/);
  });
});

describe('aprobar o rechazar préstamo', () => {
  it('sin puede_aprobar_nomina no se revisa (403)', async () => {
    await expect(revisarPrestamo(CALCULA, { id: 50, decision: 'aprobar' }, P)).rejects.toMatchObject({ status: 403 });
  });
  it('quien lo registró no lo aprueba (403)', async () => {
    db.registro = 6;
    await expect(revisarPrestamo(APRUEBA, { id: 50, decision: 'aprobar' }, P)).rejects.toMatchObject({ status: 403, codigo: 'propia' });
  });
  it('el dueño del préstamo no lo aprueba (403)', async () => {
    db.pr = { ...PR, deudor: 6 };
    await expect(revisarPrestamo(APRUEBA, { id: 50, decision: 'aprobar' }, P)).rejects.toMatchObject({ status: 403, codigo: 'propia' });
  });
  it('rechazar pide el motivo y lo ya revisado no se revisa otra vez', async () => {
    await expect(revisarPrestamo(APRUEBA, { id: 50, decision: 'rechazar' }, P)).rejects.toMatchObject({ status: 400, codigo: 'nota' });
    db.pr = { ...PR, estado: 'aprobado' };
    await expect(revisarPrestamo(APRUEBA, { id: 50, decision: 'aprobar' }, P)).rejects.toMatchObject({ status: 409 });
  });
  it('aprueba y deja quién lo aprobó', async () => {
    await expect(revisarPrestamo(APRUEBA, { id: 50, decision: 'aprobar' }, P)).resolves.toMatchObject({ mensaje: /Falta desembolsarlo/ });
    expect(db.ej[0]![1]).toMatchObject({ e: 'aprobado', u: 6, id: 50 });
  });
});

describe('desembolsar y abonar', () => {
  const des = { id: 50, origen: 'banco:3', fecha: '2026-12-15' };
  beforeEach(() => { db.pr = { ...PR, estado: 'aprobado', aprobo: 6 }; });

  it('sin puede_pagar_nomina no se desembolsa (403)', async () => {
    await expect(desembolsar(APRUEBA, des, P)).rejects.toMatchObject({ status: 403, codigo: 'sin_permiso' });
  });
  it('quien lo aprobó no lo desembolsa (403)', async () => {
    db.pr = { ...db.pr!, aprobo: 7 };
    await expect(desembolsar(PAGA, des, P)).rejects.toMatchObject({ status: 403, codigo: 'propia' });
    expect(otros.mover).not.toHaveBeenCalled();
  });
  it('solo se desembolsa uno aprobado y nunca con fecha futura', async () => {
    await expect(desembolsar(PAGA, { ...des, fecha: '2026-12-16' }, P)).rejects.toMatchObject({ status: 400, codigo: 'fecha' });
    db.pr = { ...db.pr!, estado: 'registrado' };
    await expect(desembolsar(PAGA, des, P)).rejects.toMatchObject({ status: 409 });
  });
  it('mueve el dinero, asienta y lo deja activo', async () => {
    await desembolsar(PAGA, des, P);
    expect(otros.mover).toHaveBeenCalledWith({}, 'banco', 3, -12000, '2026-12-15', expect.any(String), null, 7, 800);
    expect(sqls().some((s) => s.includes("SET estado = 'activo'"))).toBe(true);
  });
  it('desembolsado tarde, la tabla se corre: nunca se cobra hacia atrás', async () => {
    db.primeraCuota = '2026-12-01';
    await desembolsar(PAGA, des, P);
    expect(sqls().some((s) => s.includes('SET primera = (SELECT min(quincena)'))).toBe(true);
  });
  it('el abono no pasa del saldo y solo va a un préstamo activo', async () => {
    const ab = { id: 50, origen: 'banco:3', fecha: '2026-12-15', monto: 13000 };
    await expect(abonar(PAGA, ab, P)).rejects.toMatchObject({ status: 409 });
    db.pr = { ...db.pr!, estado: 'activo' };
    await expect(abonar(PAGA, ab, P)).rejects.toMatchObject({ status: 400, codigo: 'monto' });
  });
  it('abonar el saldo completo lo deja saldado y quita las cuotas de atrás hacia adelante', async () => {
    db.pr = { ...db.pr!, estado: 'activo', saldo: 6000 };
    db.cuotas = [{ numero: 4, falta: 3000 }, { numero: 3, falta: 3000 }];
    const r = await abonar(PAGA, { id: 50, origen: 'banco:3', fecha: '2026-12-15', monto: 6000 }, P);
    expect(r.mensaje).toMatch(/quedó saldado/);
    expect(db.ej.filter(([s]) => s.includes('DELETE FROM nomina.prestamo_cuotas')).map(([, p]) => p.n)).toEqual([4, 3]);
    expect(db.ej.find(([s]) => s.includes('SET saldo = :s'))?.[1]).toMatchObject({ s: 0 });
  });
});

describe('anular préstamo', () => {
  it('pide el motivo', async () => {
    await expect(anularPrestamo(CALCULA, { id: 50 }, P)).rejects.toMatchObject({ status: 400, codigo: 'nota' });
  });
  it('desembolsado solo lo anula quien paga la nómina', async () => {
    db.pr = { ...PR, estado: 'activo' };
    await expect(anularPrestamo(CALCULA, { id: 50, nota: 'Error de registro' }, P)).rejects.toMatchObject({ status: 403 });
  });
  it('con cuotas cobradas o abonos no se anula (409)', async () => {
    db.pr = { ...PR, estado: 'activo' }; db.uso = 1;
    const ambos = quien(7, 'puede_calcular_nomina', 'puede_pagar_nomina');
    await expect(anularPrestamo(ambos, { id: 50, nota: 'Error de registro' }, P)).rejects.toMatchObject({ status: 409 });
  });
  it('desembolsado sin uso: revierte el asiento y devuelve el dinero', async () => {
    db.pr = { ...PR, estado: 'activo' };
    db.desembolso = { ot: 'banco', oi: 3, a: 800, monto: 12000 };
    const ambos = quien(7, 'puede_calcular_nomina', 'puede_pagar_nomina');
    await anularPrestamo(ambos, { id: 50, nota: 'Error de registro' }, P);
    expect(otros.revertir).toHaveBeenCalledWith({}, 800, expect.stringContaining('Error de registro'), 7);
    expect(otros.mover).toHaveBeenCalledWith({}, 'banco', 3, 12000, '2026-12-15', expect.any(String), null, 7, 800);
    expect(sqls().some((s) => s.includes("estado = 'anulado'"))).toBe(true);
  });
  it('el dueño del préstamo no lo anula (403)', async () => {
    db.pr = { ...PR, deudor: 5 };
    await expect(anularPrestamo(CALCULA, { id: 50, nota: 'Error de registro' }, P)).rejects.toMatchObject({ status: 403, codigo: 'propia' });
  });
});
