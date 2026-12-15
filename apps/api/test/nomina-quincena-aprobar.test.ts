/** nom-3 (D1–D8) · aprobar una quincena: permiso por acción, quien calcula no aprueba, quien cobra no aprueba, el orden de
 * las quincenas, la firma del cálculo, los avisos duros y con nota, y lo que deja hecho (cuotas, novedades, asiento). Ficticio. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Fila = Record<string, unknown> | null;
const db = vi.hoisted(() => ({
  per: null as Record<string, unknown> | null,
  posterior: false, suyo: false, anterior: null as Fila, firma: 'F1', cuota: true as boolean, saldo: true as boolean, resto: '0',
  ej: [] as [string, Record<string, unknown>][],
}));
const arm = vi.hoisted(() => ({ recibos: [] as unknown[], avisos: [] as unknown[], firma: 'F1' }));
const otros = vi.hoisted(() => ({
  asentar: vi.fn(async () => 500), alFinal: vi.fn(async () => undefined), log: vi.fn(async () => undefined),
}));
vi.mock('@/lib/pg', () => ({
  tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
  sel: vi.fn(async () => []),
  ej: vi.fn(async (s: string, p: Record<string, unknown>) => { db.ej.push([s, p]); return 1; }),
  uno: vi.fn(async (s: string) => {
    if (s.includes('WHERE id = :id FOR UPDATE')) return db.per;
    if (s.includes('quincena > :q::date')) return db.posterior ? { x: 1 } : null;
    if (s.includes('e.usuario_id = :u')) return db.suyo ? { x: 1 } : null;
    if (s.includes('quincena < :q::date')) return db.anterior;
    if (s.includes('SELECT firma')) return { firma: db.firma };
    if (s.includes('UPDATE nomina.prestamo_cuotas')) return db.cuota ? { id: 91 } : null;
    if (s.includes('UPDATE nomina.prestamos')) return db.saldo ? { id: 4 } : null;
    if (s.includes('AS resto')) return { resto: db.resto };
    return null;
  }),
}));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } },
}));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: otros.log }));
vi.mock('../src/modulos/nomina/prestamos-escribir', () => ({ alFinal: otros.alFinal }));
vi.mock('../src/modulos/nomina/quincenas-datos', () => ({ armarQuincena: vi.fn(async () => arm) }));
vi.mock('../src/modulos/nomina/quincenas-asiento', () => ({ asentarQuincena: otros.asentar, desasentarQuincena: vi.fn() }));
vi.mock('../src/modulos/nomina/especiales-datos', () => ({ armarEspecial: vi.fn(async () => arm) }));
vi.mock('../src/modulos/nomina/liquidacion-datos', () => ({ armarLiquidacion: vi.fn(async () => arm), bajaPorLiquidacion: vi.fn() }));
vi.mock('../src/modulos/nomina/comun', async () => {
  const real = await vi.importActual<typeof import('../src/modulos/nomina/comun')>('../src/modulos/nomina/comun');
  return { ...real, hoyRD: () => '2026-12-15' };
});
import { aprobarQuincena } from '../src/modulos/nomina/quincenas-escribir';

const APRUEBA = { uid: 5, claims: { rol: 'recepcion', permisos: ['puede_ver_nomina', 'puede_aprobar_nomina'] } as never };
const CALCULA = { uid: 5, claims: { rol: 'recepcion', permisos: ['puede_ver_nomina', 'puede_calcular_nomina'] } as never };
const P = { ip: '127.0.0.1', ua: 'prueba' } as never;
const recibo = (extra: Record<string, unknown> = {}) => ({
  empleadoId: 3, nombre: 'Ana Prueba', salario: 40000, usuarioId: null,
  r: { avisos: [], cuotasCobradas: [], cuotasCorridas: [], lineas: [], aplicadas: [], ...extra },
});
const sqls = () => db.ej.map(([s]) => s);

beforeEach(() => {
  db.per = { id: 7, quincena: '2026-12-01', estado: 'calculada', calculado_por: 2, tipo: 'quincena', anio: null };
  db.posterior = false; db.suyo = false; db.anterior = { estado: 'aprobada', q: '2026-11-16' };
  db.firma = 'F1'; db.cuota = true; db.saldo = true; db.resto = '0'; db.ej = [];
  arm.recibos = [recibo()]; arm.avisos = []; arm.firma = 'F1';
  vi.clearAllMocks();
});

describe('aprobar quincena: permisos y separación de funciones', () => {
  it('sin puede_aprobar_nomina no se aprueba (403), aunque calcule la nómina', async () => {
    await expect(aprobarQuincena(CALCULA, { id: 7 }, P)).rejects.toMatchObject({ status: 403, codigo: 'sin_permiso' });
    expect(db.ej).toHaveLength(0);
  });

  it('quien calculó la quincena no la aprueba (403)', async () => {
    db.per = { ...db.per!, calculado_por: 5 };
    await expect(aprobarQuincena(APRUEBA, { id: 7 }, P)).rejects.toMatchObject({ status: 403, message: /La calculaste tú/ });
    expect(otros.asentar).not.toHaveBeenCalled();
  });

  it('quien cobra en la quincena no la aprueba (403)', async () => {
    db.suyo = true;
    await expect(aprobarQuincena(APRUEBA, { id: 7 }, P)).rejects.toMatchObject({ status: 403, message: /Cobras en la/ });
  });

  it('una quincena ya aprobada no se vuelve a aprobar (409)', async () => {
    db.per = { ...db.per!, estado: 'aprobada' };
    await expect(aprobarQuincena(APRUEBA, { id: 7 }, P)).rejects.toMatchObject({ status: 409 });
  });

  it('la quincena que no existe da 404', async () => {
    db.per = null;
    await expect(aprobarQuincena(APRUEBA, { id: 70 }, P)).rejects.toMatchObject({ status: 404 });
  });

  it('el id inválido da 400 antes de tocar la base', async () => {
    await expect(aprobarQuincena(APRUEBA, { id: 0 }, P)).rejects.toMatchObject({ status: 400 });
    expect(db.ej).toHaveLength(0);
  });
});

describe('aprobar quincena: orden y firma', () => {
  it('con la anterior sin aprobar pide aprobarla primero', async () => {
    db.anterior = { estado: 'calculada', q: '2026-11-16' };
    await expect(aprobarQuincena(APRUEBA, { id: 7 }, P)).rejects.toMatchObject({ status: 403, message: /Aprueba primero/ });
  });

  it('con una posterior aprobada no se aprueba una anterior (409)', async () => {
    db.posterior = true;
    await expect(aprobarQuincena(APRUEBA, { id: 7 }, P)).rejects.toMatchObject({ status: 409, codigo: 'orden' });
  });

  it('si algo cambió desde el cálculo pide recalcular (409)', async () => {
    arm.firma = 'F2';
    await expect(aprobarQuincena(APRUEBA, { id: 7 }, P)).rejects.toMatchObject({ status: 409, codigo: 'recalcular' });
    expect(sqls().some((s) => s.includes("estado = 'aprobada'"))).toBe(false);
  });
});

describe('aprobar quincena: avisos', () => {
  it.each(['escala', 'negativo', 'primera', 'parametro_falta'])('el aviso «%s» bloquea aun con nota', async (clave) => {
    arm.avisos = [{ clave, texto: `Bloquea ${clave}`, bloquea: true }];
    await expect(aprobarQuincena(APRUEBA, { id: 7, nota: 'Nota larga de prueba' }, P)).rejects.toMatchObject({ status: 409, codigo: clave });
  });

  it('el aviso de un recibo también bloquea', async () => {
    arm.recibos = [recibo({ avisos: [{ clave: 'negativo', texto: 'Neto negativo', bloquea: true }] })];
    await expect(aprobarQuincena(APRUEBA, { id: 7, nota: 'Nota larga de prueba' }, P)).rejects.toMatchObject({ codigo: 'negativo' });
  });

  it('un salario bajo el mínimo pide una nota de 10 letras o más', async () => {
    arm.avisos = [{ clave: 'minimo', texto: 'Bajo el mínimo', bloquea: false }];
    await expect(aprobarQuincena(APRUEBA, { id: 7, nota: 'corta' }, P)).rejects.toMatchObject({ status: 400, codigo: 'nota' });
    await expect(aprobarQuincena(APRUEBA, { id: 7, nota: 'Aprobado por gerencia' }, P)).resolves.toMatchObject({ mensaje: /aprobada/ });
  });

  it('un aviso informativo no pide nota', async () => {
    arm.avisos = [{ clave: 'pendientes', texto: '2 novedades pendientes', bloquea: false }];
    await expect(aprobarQuincena(APRUEBA, { id: 7 }, P)).resolves.toMatchObject({ mensaje: /aprobada/ });
  });
});

describe('aprobar quincena: lo que deja hecho', () => {
  it('cobra la cuota, baja el saldo, asienta y deja la quincena aprobada con quien la aprobó', async () => {
    arm.recibos = [recibo({ cuotasCobradas: [{ prestamo_id: 4, numero: 2, monto: 1500 }] })];
    const r = await aprobarQuincena(APRUEBA, { id: 7 }, P);
    expect(r.mensaje).toMatch(/aprobada/);
    const mov = db.ej.find(([s]) => s.includes('INSERT INTO nomina.prestamo_movimientos'));
    expect(mov?.[1]).toMatchObject({ pr: 4, m: 1500, fin: '2026-12-15', u: 5, per: 7, cuota: 91 });
    expect(otros.asentar).toHaveBeenCalledTimes(1);
    const fin = db.ej.find(([s]) => s.includes("estado = 'aprobada'"));
    expect(fin?.[1]).toMatchObject({ u: 5, id: 7, as: 500 });
    expect(otros.log).toHaveBeenCalledWith(5, 'aprobar_quincena', 'nomina', expect.stringContaining('Aprobó'), P, { referencia: 7 });
  });

  it('si la cuota cambió desde el cálculo no aprueba (409) ni asienta', async () => {
    db.cuota = false;
    arm.recibos = [recibo({ cuotasCobradas: [{ prestamo_id: 4, numero: 2, monto: 1500 }] })];
    await expect(aprobarQuincena(APRUEBA, { id: 7 }, P)).rejects.toMatchObject({ status: 409, codigo: 'recalcular' });
    expect(otros.asentar).not.toHaveBeenCalled();
  });

  it('FIN-7: si el saldo del préstamo no alcanza no se recorta en silencio (409)', async () => {
    db.saldo = false;
    arm.recibos = [recibo({ cuotasCobradas: [{ prestamo_id: 4, numero: 2, monto: 1500 }] })];
    await expect(aprobarQuincena(APRUEBA, { id: 7 }, P)).rejects.toMatchObject({ status: 409, codigo: 'recalcular' });
  });

  it('las cuotas que no cupieron pasan al final de mayor a menor', async () => {
    arm.recibos = [recibo({ cuotasCorridas: [{ prestamo_id: 4, numero: 1 }, { prestamo_id: 4, numero: 3 }] })];
    await aprobarQuincena(APRUEBA, { id: 7 }, P);
    expect(otros.alFinal.mock.calls.map((c) => (c as unknown[])[2])).toEqual([3, 1]);
    expect(otros.alFinal.mock.calls.map((c) => (c as unknown[])[3])).toEqual([7, 7]); // FIN-6: guarda la corrida que la movió
  });

  it('marca las novedades únicas aplicadas y deja el resto de un descuento parcial para la siguiente', async () => {
    db.resto = '250.00';
    arm.recibos = [recibo({
      lineas: [{ clave: 'nov', origen: { tipo: 'novedad', id: 31, numero: null } }],
      aplicadas: [{ id: 31, monto: 750 }],
    })];
    await aprobarQuincena(APRUEBA, { id: 7 }, P);
    expect(db.ej.find(([s]) => s.includes('aplicada_periodo_id = :per'))?.[1]).toMatchObject({ per: 7, ids: [31] });
    const resto = db.ej.find(([s]) => s.includes('INSERT INTO nomina.novedades'));
    expect(resto?.[1]).toMatchObject({ sig: '2026-12-16', resto: '250.00', id: 31 });
  });

  it('sin resto no crea otra novedad', async () => {
    arm.recibos = [recibo({ aplicadas: [{ id: 31, monto: 750 }] })];
    await aprobarQuincena(APRUEBA, { id: 7 }, P);
    expect(sqls().some((s) => s.includes('INSERT INTO nomina.novedades'))).toBe(false);
  });
});
