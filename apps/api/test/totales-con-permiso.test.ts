import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccessClaims } from '@ecovita/shared';

/**
 * Los totales del centro (facturado, cobrado, por cobrar) solo con permiso (Carlos, 25-dic-2026): quien trabaja con facturas
 * las ve una por una, pero no recibe cuánto suman, ni en Ventas ni en la vista de aplicaciones. Datos FICTICIOS.
 */
const sqls: string[] = [];
vi.mock('@/lib/http', () => ({ anotar: () => () => [], HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
vi.mock('@/lib/pg', () => ({
  num: vi.fn(async () => 1), sel: vi.fn(async (s: string) => { sqls.push(s); return []; }),
  uno: vi.fn(async (s: string) => { sqls.push(s); return { v: 987654, n: 3, p: 1, facturadoMes: 987654, cobradoMes: 1, porCobrar: 1, vencido: 1, facturasMes: 3, hoy: 0, recibos: 0, pc_n: 0, venc_n: 0, cot_n: 0, cot: 0 }; }),
  ej: vi.fn(), tx: vi.fn(),
}));
vi.mock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn(async () => ''), cfgBool: vi.fn(), cfgNum: vi.fn() }));
vi.mock('../src/modulos/fiscal/ecf/documento', () => ({ envioDe: vi.fn() }));
vi.mock('../src/modulos/fiscal/padron', () => ({ buscarPadronSin: vi.fn(async () => []) }));

const { listarVentas } = await import('../src/modulos/ventas/leer');
const { kpisApps } = await import('../src/modulos/apps/kpis');
const q = (rol: string, ...permisos: string[]) => ({ uid: 7, claims: { rol, permisos } as unknown as AccessClaims });
const lista = (rol: string, ...p: string[]) => listarVentas(q(rol, ...p), new URLSearchParams());

beforeEach(() => { sqls.length = 0; });

describe('Ventas', () => {
  it('con solo «Ver facturas» la lista llega sin totales, y ni se consultan', async () => {
    const r = await lista('editor', 'puede_ver_facturas', 'puede_crear_facturas');
    expect(r.celdas).toBeNull();
    expect(JSON.stringify(r)).not.toContain('987654');
    expect(sqls.join()).not.toContain('sum(');
  });
  it.each(['puede_ver_finanzas', 'puede_ver_contabilidad', 'puede_ver_reportes'])('con «%s» salen las cuatro cifras', async (p) => {
    expect((await lista('editor', 'puede_ver_facturas', p)).celdas?.map((c) => c.clave)).toEqual(['facturado', 'cobrado', 'por_cobrar', 'vencido']);
  });
  it('el superadministrador siempre las ve, y sin «Ver facturas» no se entra', async () => {
    expect((await lista('superadmin')).celdas).toHaveLength(4);
    await expect(lista('editor', 'puede_ver_finanzas')).rejects.toMatchObject({ status: 403 });
  });
});

describe('la vista de aplicaciones', () => {
  const claves = async (...p: string[]) => (await kpisApps(7, q('editor', ...p).claims)).map((k) => k.clave);
  it('sin el permiso no sale ninguna cifra de dinero', async () => {
    expect(await claves('puede_ver_facturas', 'puede_ver_citas')).toEqual(['citas_hoy']);
  });
  it('con el permiso, las de siempre', async () => {
    expect(await claves('puede_ver_facturas', 'puede_ver_finanzas')).toEqual(['ventas_mes', 'utilidad_mes', 'cobrar_vencido']);
  });
});
