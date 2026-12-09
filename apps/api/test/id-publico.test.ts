/** fin-14c · IDOR: el id público se resuelve con el alcance del usuario; si no le toca, el mismo 404 y queda anotado. */
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Base en memoria: dos facturas (la 2 borrada) y un asiento. El alcance del SQL se imita con `deleted`.
const UU = { f1: '0b6e7c1a-1d2e-4f3a-8b4c-5d6e7f8a9b01', f2: '0b6e7c1a-1d2e-4f3a-8b4c-5d6e7f8a9b02', a1: '0b6e7c1a-1d2e-4f3a-8b4c-5d6e7f8a9b03' };
const filas: Record<string, { id: number; u: string; deleted?: boolean }[]> = {
  'ventas.documentos': [{ id: 1, u: UU.f1 }, { id: 2, u: UU.f2, deleted: true }],
  'contabilidad.asientos': [{ id: 7, u: UU.a1 }],
};
const consultas: string[] = [];
vi.mock('../src/lib/pg', () => ({
  uno: vi.fn(async (sql: string, p: { u: string | null; n: string | null }) => {
    consultas.push(sql);
    const tabla = Object.keys(filas).find((t) => sql.includes(`FROM ${t} x`));
    const f = (filas[tabla ?? ''] ?? []).find((x) => (p.u ? x.u === p.u : String(x.id) === p.n));
    return f && !(f.deleted && sql.includes('deleted_at IS NULL')) ? { id: f.id } : null;
  }),
}));
const anotados: string[] = [];
vi.mock('../src/modulos/acceso/registro', () => ({ segLog: vi.fn(async (accion: string) => { anotados.push(accion); }) }));
vi.mock('../src/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
import { buscarId, esUuid, forma, idInterno, POLITICAS, resolverIds } from '../src/lib/idPublico';

const caja = { uid: 5, claims: { permisos: ['puede_ver_facturas'], rol: 'usuario' } } as never;
const contador = { uid: 6, claims: { permisos: ['puede_ver_contabilidad'], rol: 'usuario' } } as never;
const p = { ip: '127.0.0.1', ua: 'vitest' };

describe('idPublico', () => {
  beforeEach(() => { consultas.length = 0; anotados.length = 0; });

  it('reconoce el UUID v4 y el entero de transición; lo demás no se consulta', () => {
    expect(esUuid(UU.f1)).toBe(true);
    expect(forma(UU.f1.toUpperCase())).toEqual({ u: UU.f1, n: null });
    expect(forma('15')).toEqual({ u: null, n: '15' });
    for (const malo of ['1 OR 1=1', '-1', '0', '', null, '1e3', 'abc', `${UU.f1}x`]) expect(forma(malo)).toBeNull();
  });

  it('el dueño del permiso lo ve por UUID y por número, con el alcance en la misma consulta', async () => {
    expect(await buscarId(caja, 'venta', UU.f1)).toBe(1);
    expect(await buscarId(caja, 'venta', 1)).toBe(1);
    expect(consultas.every((s) => s.includes('deleted_at IS NULL'))).toBe(true);
  });

  it('lo borrado no se resuelve aunque el id exista', async () => {
    expect(await buscarId(caja, 'venta', UU.f2)).toBeNull();
  });

  it('sin el permiso del recurso: null sin tocar la base', async () => {
    expect(await buscarId(contador, 'venta', UU.f1)).toBeNull();
    expect(await buscarId(caja, 'asiento', UU.a1)).toBeNull();
    expect(consultas).toHaveLength(0);
  });

  it('denegar por defecto: un recurso sin política no se resuelve', async () => {
    expect(await buscarId(caja, 'paciente' as never, '1')).toBeNull();
    expect(Object.keys(POLITICAS).sort()).toEqual(['asiento', 'cobro', 'compra', 'lote_ars', 'reclamo_ars', 'venta']);
  });

  it('no existe y no le toca dan el mismo 404, y el intento queda anotado', async () => {
    const a = await idInterno(caja, 'venta', UU.f2, p).catch((e) => e);
    const b = await idInterno(contador, 'venta', UU.f1, p).catch((e) => e);
    expect([a.status, b.status]).toEqual([404, 404]);
    expect(a.message).toBe(b.message);
    expect(anotados).toEqual(['acceso_denegado', 'acceso_denegado']);
  });

  it('resolverIds cambia los campos por el id interno y deja los vacíos', async () => {
    expect(await resolverIds(caja, { id: UU.f1, motivo: 'x' }, { id: 'venta' }, p)).toEqual({ id: 1, motivo: 'x' });
    expect(await resolverIds(caja, { motivo: 'x' }, { id: 'venta' }, p)).toEqual({ motivo: 'x' });
    await expect(resolverIds(caja, { id: UU.f2 }, { id: 'venta' }, p)).rejects.toMatchObject({ status: 404 });
  });
});

// Inventario (guía IDOR, «prueba de inventario en CI»): ninguna ruta financiera lee una factura, un cobro, un asiento, una
// compra o un lote ARS con el número tal cual de la URL; todo pasa por idPublico.
describe('rutas financieras', () => {
  const ruta = (m: string) => readFileSync(new URL(`../src/app/api/${m}/[accion]/route.ts`, import.meta.url), 'utf8');
  it.each([
    ['ventas', /(leerVenta|pdfVenta|xmlEcfDoc)\(q, Number\(/],
    ['compras', /leerCompra\(q, Number\(/],
    ['contabilidad', /leerAsiento\(q, Number\(/],
    ['seguros', /lote: Number\(sp\.get\('lote'\)\)/],
  ])('%s resuelve los ids con idPublico', (m, crudo) => {
    const s = ruta(m);
    expect(s).toMatch(/from '@\/lib\/idPublico'/);
    expect(s).not.toMatch(crudo);
  });
});
