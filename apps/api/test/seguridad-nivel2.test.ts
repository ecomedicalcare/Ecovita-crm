/** Auditoría de seguridad, Nivel 2 (1-ene-2027): límite por documento en el pase y bloqueo que empieza de cero al vencer. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ cuenta: new Map<string, number>(), sql: [] as string[], intentosBd: 1 }));
vi.mock('@/lib/limites', () => ({
  intentos: async (k: string) => h.cuenta.get(k) ?? 0,
  permitir: async (k: string, max: number) => {
    const n = h.cuenta.get(k) ?? 0;
    if (n >= max) return false;
    h.cuenta.set(k, n + 1);
    return true;
  },
}));
vi.mock('@/lib/pg', () => ({
  ej: async () => 1, num: async () => 0, sel: async () => [],
  uno: async (q: string) => {
    h.sql.push(q);
    if (q.includes('UPDATE seguridad.usuarios')) return { intentos: h.intentosBd };
    return q.includes('EXISTS') ? { si: false } : { f: '1990-05-04' };
  },
}));
vi.mock('@/lib/env', () => ({ env: () => ({ JWT_ACCESS_SECRET: 'x'.repeat(40) }) }));
vi.mock('@/lib/http', () => import('../src/lib/http'));
vi.mock('@/lib/validacion', () => ({ anotarValidacion: async () => undefined, crearPase: () => ({ pase: 'ok', vence: '' }) }));
vi.mock('../src/modulos/acceso/politica', () => ({ politica: async () => ({ maxIntentos: 5, bloqueoSeg: 900 }) }));
vi.mock('../src/modulos/acceso/correo', () => ({ avisarUsuario: async () => undefined }));
vi.mock('../src/modulos/acceso/registro', () => ({ segLog: async () => undefined }));

const { pedirPase } = await import('../src/modulos/validacion/pase');
const { sumarFallo } = await import('../src/modulos/acceso/bloqueo');
const pedir = (token: string, nacimiento: string, ip: string) => pedirPase({ codigo: `IN-${token}`, nacimiento }, ip);

describe('pase de descarga: límite por documento', () => {
  beforeEach(() => h.cuenta.clear());
  it('tras 10 fechas erradas, ni desde otra conexión ni con la fecha buena; otro documento sigue igual', async () => {
    const a = 'a'.repeat(32);
    for (let i = 0; i < 10; i++) await expect(pedir(a, '1980-01-01', `203.0.113.${i}`)).rejects.toMatchObject({ status: 403 });
    await expect(pedir(a, '1990-05-04', '203.0.113.99')).rejects.toMatchObject({ status: 429, codigo: 'limite' });
    await expect(pedir('b'.repeat(32), '1990-05-04', '203.0.113.99')).resolves.toMatchObject({ pase: 'ok' });
  });
  it('descargar bien no gasta intentos del documento', async () => {
    for (let i = 0; i < 12; i++) await pedir('c'.repeat(32), '1990-05-04', `198.51.100.${i}`);
  });
});

describe('bloqueo de la cuenta', () => {
  const p = { ip: '203.0.113.1', ua: '' } as never;
  it('los fallos de un bloqueo vencido no cuentan', async () => {
    h.sql.length = 0; h.intentosBd = 1;
    expect(await sumarFallo(1, 5, p)).toBe(false);
    expect(h.sql[0]).toContain('WHEN bloqueado_hasta <= now() THEN 0 ELSE intentos_fallidos END');
  });
  it('al llegar al máximo, bloquea', async () => {
    h.intentosBd = 5;
    expect(await sumarFallo(1, 4, p)).toBe(true);
  });
});
