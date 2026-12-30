/** pon-2a · marcar y revisar: el empleado de la sesión, un solo teléfono, la geocerca, el orden y nadie revisa lo suyo.
 * Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ ej: [] as [string, Record<string, unknown>][], uno: [] as [string, unknown][], sel: [] as [string, unknown][], log: vi.fn(async () => undefined) }));
const buscar = (t: [string, unknown][], s: string, vacio: unknown) => { for (const [k, v] of t) if (s.includes(k)) return v; return vacio; };
// av-3 y av-5: los avisos al celular no se prueban aquí
vi.mock('../src/modulos/avisos/eventos', () => ({ despacharLuego: vi.fn(), avisarCobro: vi.fn(), avisarCobroAnulado: vi.fn(), avisarVentaAnulada: vi.fn(), avisarNotaCredito: vi.fn(), avisarDescuento: vi.fn() }));
vi.mock('../src/modulos/avisos/eventos-ponche', () => ({ avisarMarca: vi.fn(), avisarCorreccion: vi.fn() }));
vi.mock('@/lib/pg', () => ({
  tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
  ej: vi.fn(async (s: string, p: Record<string, unknown>) => { db.ej.push([s, p]); return 1; }),
  uno: vi.fn(async (s: string) => buscar(db.uno, s, null)),
  sel: vi.fn(async (s: string) => buscar(db.sel, s, [])),
}));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } },
}));
vi.mock('@/lib/archivos', () => ({ guardarArchivo: vi.fn(async () => ({ ruta: 'ponche/fotos/x.jpg' })) }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: db.log }));

const { marcar, miPonche } = await import('../src/modulos/ponche/marcar');
const { revisarAjuste, revisarDispositivo } = await import('../src/modulos/ponche/ajustes');
const yo = { uid: 5, claims: { rol: 'recepcion', permisos: [] } } as never;
const rrhh = { uid: 9, claims: { rol: 'rrhh', permisos: ['puede_ver_nomina', 'puede_gestionar_ponche'] } } as never;
const p = { ip: '127.0.0.1', ua: 'prueba' } as never;
const LLAVE = 'A'.repeat(40);
const enSede = { tipo: 'entrada', lat: 18.4861, lng: -69.9312, precision_m: 15, dispositivo: LLAVE };
const EMPLEADO: [string, unknown] = ['FROM nomina.empleados\n    WHERE usuario_id', { id: 1, nombre: 'Ana Ficticia' }];
const TELEFONO: [string, unknown] = ['FROM nomina.dispositivos_ponche WHERE empleado_id = :e AND huella', { id: 3, estado: 'aprobado' }];
const SEDE: [string, unknown] = ['FROM finanzas.sucursales WHERE deleted_at IS NULL', [{ id: 1, nombre: 'Sede Demo', lat: 18.4861, lng: -69.9312, radio_m: 150 }]];
const insertadas = () => db.ej.filter(([s]) => s.includes('INSERT INTO nomina.marcas'));

describe('pon-2a: marcar desde el teléfono', () => {
  beforeEach(() => { db.ej = []; db.uno = [EMPLEADO, TELEFONO]; db.sel = [SEDE]; db.log.mockClear(); });

  it('sin empleado unido al usuario no se marca', async () => {
    db.uno = [];
    await expect(marcar(yo, enSede, p)).rejects.toMatchObject({ status: 403, codigo: 'sin_empleado' });
  });

  it('marca la entrada con la hora del servidor, la sede y la distancia', async () => {
    expect(await marcar(yo, enSede, p)).toEqual({ mensaje: 'Entrada marcada.', repetida: false });
    const [, v] = insertadas()[0]!;
    expect(v).toMatchObject({ e: 1, t: 'entrada', s: 1, d: 3, di: 0, fl: false, u: 5 });
  });

  it('fuera del radio de la sede no marca', async () => {
    await expect(marcar(yo, { ...enSede, lat: 18.5 }, p)).rejects.toMatchObject({ status: 403, codigo: 'geocerca' });
    expect(insertadas()).toHaveLength(0);
  });

  it('una ubicación imprecisa pide intentarlo otra vez', async () => {
    await expect(marcar(yo, { ...enSede, precision_m: 250 }, p)).rejects.toMatchObject({ status: 422 });
  });

  it('un segundo teléfono queda pendiente y no marca', async () => {
    db.uno = [EMPLEADO, ["WHERE empleado_id = :e AND estado = 'aprobado'", { '?column?': 1 }], ['INSERT INTO nomina.dispositivos_ponche', { id: 4 }]];
    await expect(marcar(yo, enSede, p)).rejects.toMatchObject({ status: 403, codigo: 'dispositivo' });
    expect(insertadas()).toHaveLength(0);
  });

  it('respeta el orden de la jornada y no duplica un toque repetido', async () => {
    db.uno = [EMPLEADO, TELEFONO, ['SELECT tipo, extract(epoch', { tipo: 'entrada', hace: 30 }]];
    expect(await marcar(yo, enSede, p)).toMatchObject({ repetida: true });
    await expect(marcar(yo, { ...enSede, tipo: 'regreso' }, p)).rejects.toMatchObject({ status: 409 });
    expect(insertadas()).toHaveLength(0);
  });

  it('sin internet: más de 72 horas pide corrección y la hora adelantada se rechaza', async () => {
    const vieja = new Date(Date.now() - 80 * 3_600_000).toISOString();
    const futura = new Date(Date.now() + 3_600_000).toISOString();
    await expect(marcar(yo, { ...enSede, fuera_linea: true, hora_equipo: vieja }, p)).rejects.toMatchObject({ status: 400 });
    await expect(marcar(yo, { ...enSede, fuera_linea: true, hora_equipo: futura }, p)).rejects.toMatchObject({ status: 400 });
  });
});

describe('hon-4c2b (BTN-007): Ponchar avisa si la sede no tiene ubicación', () => {
  beforeEach(() => { db.ej = []; db.uno = [EMPLEADO]; db.sel = []; db.log.mockClear(); });
  it('sin sede con ubicación, sin_ubicacion viene en true; con sede, en false', async () => {
    expect((await miPonche(yo, LLAVE)).sin_ubicacion).toBe(true);
    db.sel = [SEDE];
    expect((await miPonche(yo, LLAVE)).sin_ubicacion).toBe(false);
  });
});

describe('pon-2a: revisiones', () => {
  beforeEach(() => { db.ej = []; db.uno = []; db.sel = []; db.log.mockClear(); });

  it('sin puede_gestionar_ponche no se revisa', async () => {
    await expect(revisarAjuste(yo, { id: 1, aprobar: true }, p)).rejects.toMatchObject({ status: 403 });
  });

  it('nadie aprueba su propia corrección', async () => {
    db.uno = [['FROM nomina.ajustes_marca a JOIN', { empleado_id: 1, tipo: 'salida', estado: 'pendiente', pedido_por: 9, nombre: 'Ana', usuario_id: 9 }]];
    await expect(revisarAjuste(rrhh, { id: 1, aprobar: true }, p)).rejects.toMatchObject({ status: 403 });
  });

  it('aprobar agrega una marca «ajuste» que reemplaza la original; rechazar pide nota', async () => {
    db.uno = [['FROM nomina.ajustes_marca a JOIN', { empleado_id: 1, marca_id: 7, tipo: 'salida', estado: 'pendiente', pedido_por: 5, nombre: 'Ana', usuario_id: 5 }]];
    await revisarAjuste(rrhh, { id: 1, aprobar: true }, p);
    expect(db.ej.some(([s]) => s.includes("'ajuste', id, marca_id"))).toBe(true);
    await expect(revisarAjuste(rrhh, { id: 1, aprobar: false }, p)).rejects.toMatchObject({ status: 400 });
  });

  it('aprobar un teléfono nuevo revoca el anterior', async () => {
    db.uno = [['FROM nomina.dispositivos_ponche d JOIN', { empleado_id: 1, estado: 'pendiente', nombre: 'Ana', usuario_id: 5 }]];
    await revisarDispositivo(rrhh, { id: 4, aprobar: true }, p);
    expect(db.ej[0]![0]).toContain("SET estado = 'revocado'");
    expect(db.ej[1]![1]).toMatchObject({ s: 'aprobado', id: 4 });
  });
});
