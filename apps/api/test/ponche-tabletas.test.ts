/** pon-5 · enlace propio de la tablet: llave por sede, sin usuario, con PIN y foto. Datos ficticios. */
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ ej: [] as [string, Record<string, unknown>][], uno: [] as [string, unknown][], log: vi.fn(async () => undefined) }));
// av-3 y av-5: los avisos al celular no se prueban aquí
vi.mock('../src/modulos/avisos/eventos', () => ({ despacharLuego: vi.fn(), avisarCobro: vi.fn(), avisarCobroAnulado: vi.fn(), avisarVentaAnulada: vi.fn(), avisarNotaCredito: vi.fn(), avisarDescuento: vi.fn() }));
vi.mock('../src/modulos/avisos/eventos-ponche', () => ({ avisarMarca: vi.fn(), avisarCorreccion: vi.fn() }));
vi.mock('@/lib/pg', () => ({
  tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
  ej: vi.fn(async (s: string, p: Record<string, unknown>) => { db.ej.push([s, p]); return 1; }),
  uno: vi.fn(async (s: string) => { for (const [k, v] of db.uno) if (s.includes(k)) return v; return null; }),
  sel: vi.fn(async (s: string) => (s.includes('FROM nomina.empleados') ? [{ id: 1, nombre: 'Ana Ficticia' }] : [])),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('@/lib/limites', () => ({ permitir: vi.fn(async () => true) }));
vi.mock('@/lib/auth/password', () => ({ verificarPassword: vi.fn(async (pin: string, h: string) => h === `hash:${pin}`), hashPassword: vi.fn() }));
vi.mock('@/lib/archivos', () => ({ guardarArchivo: vi.fn(async () => ({ ruta: 'ponche/fotos/x.jpg' })) }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: db.log }));

const { crearTableta, datosTableta, marcarTableta, verTabletas } = await import('../src/modulos/ponche/tabletas');
const { huellaDe } = await import('../src/modulos/ponche/comun');
const rrhh = { uid: 5, claims: { rol: 'personal', permisos: ['puede_ver_nomina', 'puede_gestionar_ponche'] } } as never;
const mira = { uid: 6, claims: { rol: 'personal', permisos: ['puede_ver_nomina'] } } as never;
const p = { ip: '127.0.0.1', ua: 'prueba' } as never;
const LLAVE = 'llave-ficticia-de-tableta-0001';
const SEDE: [string, unknown] = ['t.llave_huella = :h', { t: 9, id: 3, nombre: 'Sede Ficticia' }];

describe('pon-5: enlace propio de la tablet', () => {
  beforeEach(() => {
    db.ej = []; db.log.mockClear();
    db.uno = [SEDE, ['AS nombre, pin_hash', { nombre: 'Ana Ficticia', pin_hash: 'hash:482915' }], ['RETURNING pin_intentos', { n: 1 }],
      ['FROM finanzas.sucursales WHERE id', { nombre: 'Sede Ficticia' }]];
  });

  it('solo quien gestiona el ponche ve o crea enlaces', async () => {
    await expect(verTabletas(mira)).rejects.toMatchObject({ status: 403 });
    await expect(crearTableta(mira, { sucursal_id: 3 }, p)).rejects.toMatchObject({ status: 403 });
  });

  it('crear guarda solo la huella y quita el enlace anterior de la sede', async () => {
    const r = await crearTableta(rrhh, { sucursal_id: 3 }, p);
    expect(db.ej[0]![0]).toContain('SET deleted_at = now()');
    expect(db.ej[1]![1]).toMatchObject({ s: 3, h: huellaDe(r.llave) });
    expect(JSON.stringify([db.ej, db.log.mock.calls])).not.toContain(r.llave);
  });

  it('con la llave se ve solo su sede; sin ella, 403 «enlace»', async () => {
    expect(await datosTableta(LLAVE, p)).toEqual({ personas: [{ id: 1, nombre: 'Ana Ficticia' }], sedes: [{ id: 3, nombre: 'Sede Ficticia' }] });
    db.uno = [];
    await expect(datosTableta(LLAVE, p)).rejects.toMatchObject({ status: 403, codigo: 'enlace' });
    await expect(datosTableta('', p)).rejects.toMatchObject({ status: 403, codigo: 'enlace' });
  });

  it('marca en la sede del enlace aunque pidan otra, sin usuario, y exige el PIN y la foto', async () => {
    const m = { empleado_id: 1, pin: '482915', tipo: 'entrada', sucursal_id: 99, foto: 'x'.repeat(200) };
    await expect(marcarTableta(LLAVE, { ...m, foto: '' }, p)).rejects.toMatchObject({ status: 400 });
    await expect(marcarTableta(LLAVE, { ...m, pin: '111112' }, p)).rejects.toMatchObject({ status: 403, codigo: 'pin' });
    await marcarTableta(LLAVE, m, p);
    expect(db.ej.find(([s]) => s.includes('INSERT INTO nomina.marcas'))![1]).toMatchObject({ s: 3, o: 'kiosco', u: null });
  });

  it('el sitio deja leer la ubicación: sin ella no se poncha desde el teléfono', () => {
    const cfg = readFileSync(new URL('../next.config.ts', import.meta.url), 'utf8');
    expect(cfg).toContain('geolocation=(self)');
  });
});
