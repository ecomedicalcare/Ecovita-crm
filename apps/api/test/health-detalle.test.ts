import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/env', () => ({ env: () => ({}) }));
vi.mock('@/lib/pg', () => ({ q: async () => [], pg: () => ({ totalCount: 1, idleCount: 1, waitingCount: 0 }) }));
vi.mock('../src/lib/alerta', () => ({ avisarError: vi.fn() }));
// La ruta importa con «@/»: se le dan los archivos reales
vi.mock('@/lib/http', async () => await import('../src/lib/http'));
vi.mock('@/lib/medicion', () => ({ resumenTiempos: () => [] }));

const { GET } = await import('../src/app/api/health/route');

const CLAVE = 'clave-ficticia-de-prueba';
const pedir = async (cabeceras: Record<string, string> = {}) =>
  (await GET(new Request('http://localhost/api/health', { headers: cabeceras }))).json() as Promise<Record<string, unknown>>;

describe('/api/health: el detalle es solo para el servidor o con la clave', () => {
  beforeEach(() => { vi.stubEnv('NODE_ENV', 'production'); vi.stubEnv('CRON_SECRET', CLAVE); });
  afterEach(() => vi.unstubAllEnvs());

  it('sin IP conocida, en producción no da el detalle', async () => {
    expect(await pedir()).toEqual({ ok: true, db: 'ok' });
  });
  it('a un visitante no le da el detalle', async () => {
    expect(await pedir({ 'x-forwarded-for': '127.0.0.1, 203.0.113.9' })).toEqual({ ok: true, db: 'ok' });
  });
  it('desde el propio servidor sí', async () => {
    expect(await pedir({ 'x-forwarded-for': '127.0.0.1' })).toHaveProperty('tiempos');
  });
  it('con la clave sí, y con una equivocada no', async () => {
    expect(await pedir({ 'x-forwarded-for': '203.0.113.9', 'x-cron-key': CLAVE })).toHaveProperty('tiempos');
    expect(await pedir({ 'x-forwarded-for': '203.0.113.9', 'x-cron-key': 'x'.repeat(CLAVE.length) })).toEqual({ ok: true, db: 'ok' });
  });
});
