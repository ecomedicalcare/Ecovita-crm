/** map-2b · el mapeo agregado sin estar en la orden retiene la entrega hasta cobrarlo (D3: «Por facturar»). */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const st = vi.hoisted(() => ({ orden: null as number | null, fin13: true, entrega: false, llamadas: [] as unknown[][] }));
vi.mock('@/lib/pg', () => ({ uno: vi.fn(async () => ({ o: st.orden })) }));
vi.mock('../src/modulos/pacs/comun', () => ({ err: (m: string) => new Error(m) }));
vi.mock('../src/modulos/clinico/ordenes', () => ({ fin13Activo: async () => st.fin13 }));
vi.mock('../src/modulos/clinico/barrera', () => ({
  ordenDe: async () => 7,
  puedeEntregar: async () => st.entrega,
  exigirEntregaPublica: async (o: number | null, ya: boolean) => { st.llamadas.push(['publica', o, ya]); },
  exigirCobro: async (...a: unknown[]) => { st.llamadas.push(a.slice(1, 4)); },
}));
const { exigirCobroPacs, mapaRetenido, exigirMapaPublico, QUE_MAPA } = await import('../src/modulos/pacs/mapa/cobro');
const q = { uid: 1 } as never, p = {} as never;

beforeEach(() => { st.orden = null; st.fin13 = true; st.entrega = false; st.llamadas = []; });

describe('map-2b · cobro del mapeo', () => {
  it('sin mapeo agregado solo se revisa el informe', async () => {
    await exigirCobroPacs(q, 5, p);
    expect(st.llamadas).toEqual([[7, 'entregar', 'El informe']]);
  });
  it('con el mapeo agregado se revisan el informe y la orden del mapeo', async () => {
    st.orden = 42;
    await exigirCobroPacs(q, 5, p);
    expect(st.llamadas).toEqual([[7, 'entregar', 'El informe'], [42, 'entregar', QUE_MAPA]]);
  });
  it('el PDF sale como vista previa mientras el mapeo no deje entregar (solo con fin-13)', async () => {
    expect(await mapaRetenido(5)).toBe(false);
    st.orden = 42;
    expect(await mapaRetenido(5)).toBe(true);
    st.entrega = true;
    expect(await mapaRetenido(5)).toBe(false);
    st.entrega = false; st.fin13 = false;
    expect(await mapaRetenido(5)).toBe(false);
  });
  it('lo público (QR y portal) pasa la orden del mapeo a la barrera', async () => {
    st.orden = 42;
    await exigirMapaPublico(5, false);
    expect(st.llamadas).toEqual([['publica', 42, false]]);
  });
});
