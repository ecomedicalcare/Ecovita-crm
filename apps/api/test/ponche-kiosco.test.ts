/** pon-2b · kiosco de ponche: permiso propio, PIN con bcrypt, bloqueo a los 5 errados, foto obligatoria. Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ ej: [] as [string, Record<string, unknown>][], uno: [] as [string, unknown][], log: vi.fn(async () => undefined) }));
// av-3 y av-5: los avisos al celular no se prueban aquí
vi.mock('../src/modulos/avisos/eventos', () => ({ despacharLuego: vi.fn(), avisarCobro: vi.fn(), avisarCobroAnulado: vi.fn(), avisarVentaAnulada: vi.fn(), avisarNotaCredito: vi.fn(), avisarDescuento: vi.fn() }));
vi.mock('../src/modulos/avisos/eventos-ponche', () => ({ avisarMarca: vi.fn(), avisarCorreccion: vi.fn() }));
vi.mock('@/lib/pg', () => ({
  tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
  ej: vi.fn(async (s: string, p: Record<string, unknown>) => { db.ej.push([s, p]); return 1; }),
  uno: vi.fn(async (s: string) => { for (const [k, v] of db.uno) if (s.includes(k)) return v; return null; }),
  sel: vi.fn(async () => []),
}));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } },
}));
vi.mock('@/lib/auth/password', () => ({
  verificarPassword: vi.fn(async (pin: string, h: string) => h === `hash:${pin}`),
  hashPassword: vi.fn(async (pin: string) => `hash:${pin}`),
}));
vi.mock('@/lib/archivos', () => ({ guardarArchivo: vi.fn(async () => ({ ruta: 'ponche/fotos/x.jpg' })) }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: db.log }));

const { borrarPin, estadoKiosco, marcarKiosco, ponerPin } = await import('../src/modulos/ponche/kiosco');
const kiosco = { uid: 20, claims: { rol: 'recepcion', permisos: ['puede_usar_kiosco_ponche'] } } as never;
const otro = { uid: 21, claims: { rol: 'recepcion', permisos: ['puede_ver_nomina'] } } as never;
const p = { ip: '127.0.0.1', ua: 'prueba' } as never;
const ANA: [string, unknown] = ['AS nombre, pin_hash', { nombre: 'Ana Ficticia', pin_hash: 'hash:482915' }];
/** El intento que descuenta la base: n = 0 es el quinto (deja el bloqueo) y null, que ya estaba bloqueada. */
const INTENTO = (n: number | null): [string, unknown] => ['RETURNING pin_intentos', n === null ? null : { n }];
const FOTO = 'x'.repeat(200);

describe('pon-2b: kiosco de ponche', () => {
  beforeEach(() => { db.ej = []; db.uno = [ANA, INTENTO(1), ['FROM finanzas.sucursales WHERE id', { '?column?': 1 }]]; db.log.mockClear(); });

  it('sin «Kiosco de ponche» no se usa', async () => {
    await expect(estadoKiosco(otro, { empleado_id: 1, pin: '482915' }, p)).rejects.toMatchObject({ status: 403 });
  });

  it('con el PIN correcto dice qué toca marcar', async () => {
    expect(await estadoKiosco(kiosco, { empleado_id: 1, pin: '482915' }, p)).toEqual({ nombre: 'Ana Ficticia', permitidas: ['entrada'] });
  });

  it('un PIN errado cuenta el intento y queda en la bitácora; el quinto bloquea', async () => {
    await expect(estadoKiosco(kiosco, { empleado_id: 1, pin: '000001' }, p)).rejects.toMatchObject({ status: 403, codigo: 'pin' });
    await expect(estadoKiosco(kiosco, { empleado_id: 1, pin: '000001' }, p)).rejects.toThrow('Te quedan 4 intentos');
    db.uno = [ANA, INTENTO(0)];
    await expect(estadoKiosco(kiosco, { empleado_id: 1, pin: '000001' }, p)).rejects.toThrow(/Se bloqueó/);
    expect(db.ej).toHaveLength(0); // errar no devuelve el intento
    expect(db.log).toHaveBeenCalledTimes(3);
  });

  it('bloqueado no deja intentar ni con el PIN correcto', async () => {
    db.uno = [ANA, INTENTO(null), ['greatest(1', { min: 12 }]];
    await expect(estadoKiosco(kiosco, { empleado_id: 1, pin: '482915' }, p)).rejects.toMatchObject({ status: 429, message: expect.stringContaining('12 min') });
  });

  it('marca con origen kiosco, la sede elegida y la foto obligatoria', async () => {
    await expect(marcarKiosco(kiosco, { empleado_id: 1, pin: '482915', tipo: 'entrada', sucursal_id: 1, foto: '' }, p)).rejects.toMatchObject({ status: 400 });
    const r = await marcarKiosco(kiosco, { empleado_id: 1, pin: '482915', tipo: 'entrada', sucursal_id: 1, foto: FOTO }, p);
    expect(r.mensaje).toBe('Ana Ficticia: entrada marcada.');
    const [, v] = db.ej.find(([s]) => s.includes('INSERT INTO nomina.marcas'))!;
    expect(v).toMatchObject({ e: 1, t: 'entrada', o: 'kiosco', s: 1, d: null, f: 'ponche/fotos/x.jpg', u: 20 });
  });

  it('el PIN propio se guarda con hash y no acepta uno fácil; RR. HH. lo borra', async () => {
    db.uno = [['FROM nomina.empleados\n    WHERE usuario_id', { id: 1, nombre: 'Ana Ficticia' }]];
    await expect(ponerPin(otro, { pin: '111111', repetir: '111111' }, p)).rejects.toMatchObject({ status: 400 });
    await ponerPin(otro, { pin: '482915', repetir: '482915' }, p);
    expect(db.ej[0]![1]).toMatchObject({ h: 'hash:482915', e: 1 });
    await expect(borrarPin(kiosco, { id: 1 }, p)).rejects.toMatchObject({ status: 403 });
  });
});
