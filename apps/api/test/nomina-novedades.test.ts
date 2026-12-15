/** nom-2 (§3.2, D5) · novedades: quien registra no revisa, nadie registra ni revisa lo suyo, solo conceptos manuales,
 * cantidad × tarifa la calcula la API, topes del art. 201, quincenas pasadas y lo ya revisado no se cambia. Ficticio. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  emp: null as Record<string, unknown> | null,
  con: null as Record<string, unknown> | null,
  doc: true, quincenaAprobada: false, propias: 0, cambiadas: 1,
  ej: [] as [string, Record<string, unknown>][],
}));
const log = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('@/lib/pg', () => ({
  tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
  sel: vi.fn(async () => []),
  ej: vi.fn(async (s: string, p: Record<string, unknown>) => {
    db.ej.push([s, p]);
    return s.includes('UPDATE nomina.novedades SET estado') || s.includes('SET deleted_at') || s.includes('SET empleado_id') ? db.cambiadas : 1;
  }),
  uno: vi.fn(async (s: string) => {
    if (s.includes('FROM nomina.empleados e WHERE e.id')) return db.emp;
    if (s.includes('FROM nomina.conceptos')) return db.con;
    if (s.includes('FROM nomina.documentos')) return db.doc ? { x: 1 } : null;
    if (s.includes('AS de FROM nomina.novedades')) return { de: '2026-11-16' };
    if (s.includes('max(quincena)')) return db.quincenaAprobada ? { x: 1 } : null;
    if (s.includes('count(*)::int AS n')) return { n: db.propias };
    return null;
  }),
}));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } },
}));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: log }));
vi.mock('../src/modulos/nomina/quincenas-escribir', () => ({ candadoQuincenas: vi.fn(async () => 0) }));
vi.mock('../src/modulos/nomina/empleados-leer', () => ({ SALARIO_HOY: '0' }));
vi.mock('../src/modulos/nomina/comun', async () => {
  const real = await vi.importActual<typeof import('../src/modulos/nomina/comun')>('../src/modulos/nomina/comun');
  return { ...real, hoyRD: () => '2026-12-15' };
});
import { guardarNovedad, quitarNovedad, revisarNovedades } from '../src/modulos/nomina/novedades';

const quien = (uid: number, ...permisos: string[]) => ({ uid, claims: { rol: 'recepcion', permisos: ['puede_ver_nomina', ...permisos] } as never });
const CALCULA = quien(5, 'puede_calcular_nomina'), APRUEBA = quien(6, 'puede_aprobar_nomina');
const P = { ip: '127.0.0.1', ua: 'prueba' } as never;
const base = { empleado_id: 3, concepto_id: 2, repeticion: 'unica', desde: '2026-12-16', monto: 1000, motivo: 'Prueba' };
const sqls = () => db.ej.map(([s]) => s);

beforeEach(() => {
  db.emp = { nombre: 'Ana Prueba', estado: 'activo', usuario: 30, salario: '30000' };
  db.con = { nombre: 'Horas extra', tipo: 'ingreso', forma: 'monto', base_legal: null, manual: true, activo: true };
  db.doc = true; db.quincenaAprobada = false; db.propias = 0; db.cambiadas = 1; db.ej = [];
  vi.clearAllMocks();
});

describe('registrar novedad', () => {
  it('sin puede_calcular_nomina no se registra (403)', async () => {
    await expect(guardarNovedad(APRUEBA, base, P)).rejects.toMatchObject({ status: 403, codigo: 'sin_permiso' });
  });

  it('nadie registra una novedad a su propio nombre (403)', async () => {
    db.emp = { ...db.emp!, usuario: 5 };
    await expect(guardarNovedad(CALCULA, base, P)).rejects.toMatchObject({ status: 403, codigo: 'propia' });
  });

  it('el empleado de baja no lleva novedades nuevas', async () => {
    db.emp = { ...db.emp!, estado: 'baja' };
    await expect(guardarNovedad(CALCULA, base, P)).rejects.toMatchObject({ status: 400, codigo: 'empleado_id' });
  });

  it('un concepto desactivado o que calcula la nómina no se registra a mano', async () => {
    db.con = { ...db.con!, activo: false };
    await expect(guardarNovedad(CALCULA, base, P)).rejects.toMatchObject({ status: 400, codigo: 'concepto_id' });
    db.con = { ...db.con!, activo: true, manual: false };
    await expect(guardarNovedad(CALCULA, base, P)).rejects.toMatchObject({ status: 400, message: /lo calcula la nómina/ });
  });

  it('cantidad × tarifa: el monto lo calcula la API, no la pantalla', async () => {
    db.con = { ...db.con!, forma: 'cantidad' };
    await guardarNovedad(CALCULA, { ...base, cantidad: 3, tarifa: 333.33, monto: 1 }, P);
    expect(db.ej.find(([s]) => s.includes('INSERT INTO nomina.novedades'))?.[1]).toMatchObject({ m: 999.99, ca: 3, ta: 333.33 });
  });

  it('por cantidad sin tarifa pide los dos datos', async () => {
    db.con = { ...db.con!, forma: 'cantidad' };
    await expect(guardarNovedad(CALCULA, { ...base, cantidad: 3 }, P)).rejects.toMatchObject({ status: 400, codigo: 'cantidad' });
  });

  it('un descuento fuera del art. 201 no se registra', async () => {
    db.con = { ...db.con!, tipo: 'descuento', base_legal: null };
    await expect(guardarNovedad(CALCULA, base, P)).rejects.toMatchObject({ status: 400, message: /art\. 201/ });
  });

  it('el crédito bancario no pasa de 1/6 del salario (la fija cuenta dos veces al mes)', async () => {
    db.con = { ...db.con!, tipo: 'descuento', base_legal: 'credito_bancario' };
    await expect(guardarNovedad(CALCULA, { ...base, monto: 5000 }, P)).resolves.toMatchObject({ mensaje: /registrada/ });
    await expect(guardarNovedad(CALCULA, { ...base, repeticion: 'fija', monto: 2600 }, P)).rejects.toMatchObject({ status: 400, codigo: 'monto' });
  });

  it('la cuota sindical pide la autorización escrita', async () => {
    db.con = { ...db.con!, tipo: 'descuento', base_legal: 'sindical' };
    await expect(guardarNovedad(CALCULA, base, P)).rejects.toMatchObject({ message: /autorización/ });
    await expect(guardarNovedad(CALCULA, { ...base, autorizacion: true }, P)).resolves.toBeTruthy();
  });

  it('una quincena que ya pasó no se elige para una novedad nueva', async () => {
    await expect(guardarNovedad(CALCULA, { ...base, desde: '2026-11-16' }, P)).rejects.toMatchObject({ status: 400, codigo: 'desde' });
  });

  it('al editar se conserva la quincena que ya tenía aunque haya pasado', async () => {
    await expect(guardarNovedad(CALCULA, { ...base, id: 40, desde: '2026-11-16' }, P)).resolves.toMatchObject({ mensaje: 'Novedad guardada.' });
  });

  it('el documento debe ser del mismo empleado', async () => {
    db.doc = false;
    await expect(guardarNovedad(CALCULA, { ...base, documento_id: 8 }, P)).rejects.toMatchObject({ status: 400, codigo: 'documento_id' });
  });

  it('una novedad ya revisada no se cambia (409)', async () => {
    db.cambiadas = 0;
    await expect(guardarNovedad(CALCULA, { ...base, id: 40 }, P)).rejects.toMatchObject({ status: 409, codigo: 'estado' });
  });

  it('la nueva queda por aprobar con quien la registró', async () => {
    const r = await guardarNovedad(CALCULA, base, P);
    expect(r.mensaje).toMatch(/Queda por aprobar/);
    expect(db.ej.find(([s]) => s.includes('INSERT INTO nomina.novedades'))?.[1]).toMatchObject({ u: 5, m: 1000, ha: null });
    expect(log).toHaveBeenCalledTimes(1);
  });
});

describe('aprobar o rechazar novedades', () => {
  it('sin puede_aprobar_nomina no se revisa (403), aunque prepare la nómina', async () => {
    await expect(revisarNovedades(CALCULA, { ids: [1], decision: 'aprobar' }, P)).rejects.toMatchObject({ status: 403, codigo: 'sin_permiso' });
  });

  it('pide al menos una novedad válida', async () => {
    await expect(revisarNovedades(APRUEBA, { ids: ['x', -1], decision: 'aprobar' }, P)).rejects.toMatchObject({ status: 400, codigo: 'ids' });
  });

  it('rechazar pide el motivo', async () => {
    await expect(revisarNovedades(APRUEBA, { ids: [1], decision: 'rechazar', nota: '  ' }, P)).rejects.toMatchObject({ status: 400, codigo: 'nota' });
  });

  it('no se aprueba una única de una quincena ya aprobada (409)', async () => {
    db.quincenaAprobada = true;
    await expect(revisarNovedades(APRUEBA, { ids: [1], decision: 'aprobar' }, P)).rejects.toMatchObject({ status: 409, codigo: 'quincena' });
    expect(sqls().some((s) => s.includes('SET estado = :est'))).toBe(false);
  });

  it('si todas son propias no revisa ninguna (403)', async () => {
    db.propias = 2; db.cambiadas = 0;
    await expect(revisarNovedades(APRUEBA, { ids: [1, 2], decision: 'aprobar' }, P)).rejects.toMatchObject({ status: 403, codigo: 'propia' });
  });

  it('la actualización excluye las propias y avisa cuántas se saltaron', async () => {
    db.propias = 1; db.cambiadas = 2;
    const r = await revisarNovedades(APRUEBA, { ids: [1, 2, 3, 3], decision: 'aprobar' }, P);
    const [sql, p] = db.ej.find(([s]) => s.includes('SET estado = :est'))!;
    expect(sql).toMatch(/NOT \(coalesce\(registrado_por = :u, false\) OR empleado_id IN/);
    expect(p).toMatchObject({ ids: [1, 2, 3], u: 6, est: 'aprobada' });
    expect(r.mensaje).toMatch(/2 novedad\(es\) aprobada\(s\)\. 1 tuya\(s\) se saltó/);
  });

  it('el rechazo guarda la nota', async () => {
    await revisarNovedades(APRUEBA, { ids: [1], decision: 'rechazar', nota: 'Monto sin soporte' }, P);
    expect(db.ej.find(([s]) => s.includes('SET estado = :est'))?.[1]).toMatchObject({ est: 'rechazada', nota: 'Monto sin soporte' });
  });
});

describe('quitar novedad', () => {
  it('sin puede_calcular_nomina no se quita (403)', async () => {
    await expect(quitarNovedad(APRUEBA, { id: 1 }, P)).rejects.toMatchObject({ status: 403 });
  });
  it('solo se quita la que está por aprobar, con borrado suave', async () => {
    await expect(quitarNovedad(CALCULA, { id: 1 }, P)).resolves.toMatchObject({ mensaje: 'Novedad quitada.' });
    expect(sqls()[0]).toMatch(/deleted_at = now\(\).*estado = 'pendiente'/s);
    db.cambiadas = 0;
    await expect(quitarNovedad(CALCULA, { id: 1 }, P)).rejects.toMatchObject({ status: 409 });
  });
});
