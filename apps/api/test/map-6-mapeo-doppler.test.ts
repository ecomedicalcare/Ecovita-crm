/** map-6 · al emitir la factura, cada mapeo se pega a su Doppler; sin él no se emite (salvo el mapeo «Por facturar»). */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type L = { id: number; nombre: string; mapeo: string | null; doppler: string | null; sistema: string | null; cant: number };
const st = vi.hoisted(() => ({ lineas: [] as L[], porFacturar: false, pegadas: [] as unknown[] }));
vi.mock('@/lib/pg', () => ({
  sel: vi.fn(async () => st.lineas),
  uno: vi.fn(async () => (st.porFacturar ? { x: 1 } : null)),
  ej: vi.fn(async (_s: string, p: unknown) => { st.pegadas.push(p); return 1; }),
}));
vi.mock('../src/modulos/ventas/comun', () => ({ err: (m: string, st = 400, codigo = 'validacion') => Object.assign(new Error(m), { status: st, codigo }) }));
const { emparejarMapeosFactura } = await import('../src/modulos/ventas/mapeoLineas');
const t = {} as never;
const dop = (id: number, sistema: string): L => ({ id, nombre: `Doppler ${sistema} MI`, mapeo: null, doppler: 'mi', sistema, cant: 1 });
const map = (id: number, sistema: string): L => ({ id, nombre: `Mapeo ${sistema} MI`, mapeo: 'mi', doppler: null, sistema, cant: 1 });

beforeEach(() => { st.lineas = []; st.porFacturar = false; st.pegadas = []; });

describe('map-6 · el mapeo va con su Doppler en la factura', () => {
  it('los cuatro servicios: cada mapeo queda pegado a su Doppler', async () => {
    st.lineas = [dop(1, 'arterial'), dop(2, 'venoso'), map(3, 'arterial'), map(4, 'venoso')];
    await emparejarMapeosFactura(t, 9);
    expect(st.pegadas).toEqual([{ d: 1, m: 3 }, { d: 2, m: 4 }]);
  });
  it('un mapeo sin su Doppler no se emite', async () => {
    st.lineas = [dop(1, 'venoso'), map(3, 'arterial')];
    await expect(emparejarMapeosFactura(t, 9)).rejects.toMatchObject({ codigo: 'mapeo_sin_doppler' });
  });
  it('el mapeo agregado «Por facturar» se cobra solo', async () => {
    st.lineas = [map(3, 'venoso')]; st.porFacturar = true;
    await expect(emparejarMapeosFactura(t, 9)).resolves.toBeUndefined();
  });
  it('sin mapeos no toca nada', async () => {
    st.lineas = [dop(1, 'venoso')];
    await emparejarMapeosFactura(t, 9);
    expect(st.pegadas).toEqual([]);
  });
});
