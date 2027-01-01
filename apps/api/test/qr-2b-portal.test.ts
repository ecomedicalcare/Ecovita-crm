import { beforeEach, describe, expect, it, vi } from 'vitest';

// qr-2b: portal del paciente (V3–V4) con la base, la bitácora y el límite simulados. Solo datos ficticios.
const { filas, anotadas, intentosHechos, pg } = vi.hoisted(() => {
  const filas = [] as unknown[], anotadas = [] as string[], intentosHechos = { n: 0 };
  return { filas, anotadas, intentosHechos, pg: () => ({
    uno: vi.fn(async () => filas.shift() ?? null), sel: vi.fn(async () => []), ej: vi.fn(async () => 1) }) };
});
vi.mock('@/lib/pg', pg); vi.mock('../src/lib/pg', pg);
vi.mock('@/lib/http', () => import('../src/lib/http'));
vi.mock('@/lib/claves', () => import('../src/lib/claves'));
const ENV = vi.hoisted(() => () => ({ env: () => ({ JWT_ACCESS_SECRET: 'x'.repeat(40) }) }));
vi.mock('@/lib/env', ENV); vi.mock('../src/lib/env', ENV);
const LIM = vi.hoisted(() => () => ({ intentos: async () => intentosHechos.n, permitir: async () => { intentosHechos.n++; return true; } }));
vi.mock('@/lib/limites', LIM); vi.mock('../src/lib/limites', LIM);
const VAL = vi.hoisted(() => () => ({
  anotarValidacion: async (_t: string, r: string) => { anotadas.push(r); },
  crearPase: () => ({ pase: '1800000000.' + 'a'.repeat(32), vence: '' }),
}));
vi.mock('@/lib/validacion', VAL); vi.mock('../src/lib/validacion', VAL);
const { retenido } = vi.hoisted(() => ({ retenido: { si: false } }));
vi.mock('../src/modulos/clinico/barrera', async () => {
  const { HttpError } = await import('../src/lib/http');
  return { exigirEntregaPublica: async () => { if (retenido.si) throw new HttpError(403, 'retenido', 'entrega_retenida'); } };
});
vi.mock('../src/modulos/certificados/validar', () => ({ centroVal: async () => ({ nombre: 'Clínica Ficticia', logo: '', telefono: '', whatsapp: '' }) }));
vi.mock('../src/modulos/visitas/visita', () => ({ docsVisita: async () => [
  { tipo: 'indicacion', titulo: 'Receta Médica', numero: 'REC-2026-0001', estado: 'listo', token: 'ab'.repeat(16), orden: null, entregado: false },
  { tipo: 'pacs', titulo: 'Sonografía', numero: 'US-2026-0001', estado: 'listo', token: 'cd'.repeat(16), orden: 9, entregado: false },
  { tipo: 'evaluacion', titulo: 'Evaluación médica', numero: 'EV-1', estado: 'listo', token: 'ef'.repeat(16), orden: null, entregado: false },
  { tipo: 'certificado', titulo: 'Certificado médico', numero: 'CM-1', estado: 'anulado', token: null, orden: null, entregado: false },
] }));

const { huellaClave } = await import('../src/modulos/visitas/clave');
const { entrarPortal, leerPortal } = await import('../src/modulos/visitas/portal');
const HUELLA = huellaClave('K7MP4XQ9');
const visita = (x: Record<string, unknown> = {}) => ({ id: 1, numero: 'V-2026-000001', paciente_id: 3, dia: '2026-12-17', cita_id: null,
  huella: HUELLA, vencida: false, vence: '2027-03-17', nac: '1990-05-14', nombre: 'María Ficticia', ...x });
const entrada = { numero: 'v-2026-000001', clave: 'k7mp-4xq9', nacimiento: '1990-05-14' };

describe('qr-2b · portal del paciente', () => {
  beforeEach(() => { filas.length = 0; anotadas.length = 0; intentosHechos.n = 0; retenido.si = false; });

  it('entra con número, clave (guion y minúsculas) y fecha; los listos traen enlace a /validar con el pase', async () => {
    filas.push(visita());
    const s = await entrarPortal(entrada, '203.0.113.4');
    expect(s.sesion).toMatch(/^\d{10}\.1\.[a-f0-9]{32}$/);
    expect(s.visita).toMatchObject({ numero: 'V-2026-000001', fecha: '17/12/2026', paciente: 'María', clave_vence: '17/03/2027' });
    expect(s.docs[0]!.enlace).toBe(`/validar/IN-${'ab'.repeat(16)}#pase=${encodeURIComponent('1800000000.' + 'a'.repeat(32))}`);
    expect(s.docs[1]!.enlace).toMatch(/^\/validar\/PA-/);
    expect(s.docs[2]).toMatchObject({ enlace: null, aviso: 'Se entrega en el centro médico.' });
    expect(s.docs[3]).toMatchObject({ enlace: null, aviso: 'Este documento fue anulado.' });
    expect(anotadas).toEqual(['ok']);
    expect(JSON.stringify(s)).not.toContain('K7MP4XQ9');
  });

  it('clave o fecha equivocadas: el mismo mensaje y cuenta el intento', async () => {
    filas.push(visita());
    await expect(entrarPortal({ ...entrada, clave: 'ZZZZZZZZ' }, 'ip')).rejects.toMatchObject({ status: 403, codigo: 'no_coincide' });
    filas.push(visita());
    await expect(entrarPortal({ ...entrada, nacimiento: '1991-01-01' }, 'ip')).rejects.toMatchObject({ status: 403, codigo: 'no_coincide' });
    expect(intentosHechos.n).toBeGreaterThan(0);
  });

  it('con 5 intentos fallidos se pausa (429); la clave vencida pide un ticket nuevo (410)', async () => {
    intentosHechos.n = 5;
    await expect(entrarPortal(entrada, 'ip')).rejects.toMatchObject({ status: 429, codigo: 'limite' });
    intentosHechos.n = 0;
    filas.push(visita({ vencida: true }));
    await expect(entrarPortal(entrada, 'ip')).rejects.toMatchObject({ status: 410, codigo: 'vencida' });
  });

  it('fin-13: el estudio retenido por cobro no trae enlace', async () => {
    retenido.si = true;
    filas.push(visita());
    const s = await entrarPortal(entrada, 'ip');
    expect(s.docs[1]).toMatchObject({ enlace: null });
    expect(s.docs[1]!.aviso).toContain('pase por el centro');
  });

  it('la sesión sirve para volver a leer; reimprimir el ticket (otra huella) la cierra', async () => {
    filas.push(visita());
    const { sesion } = await entrarPortal(entrada, 'ip');
    filas.push(visita());
    expect((await leerPortal(sesion, 'ip')).visita.numero).toBe('V-2026-000001');
    filas.push(visita({ huella: huellaClave('ABCDEFGH') }));
    await expect(leerPortal(sesion, 'ip')).rejects.toMatchObject({ status: 401, codigo: 'sesion' });
    await expect(leerPortal('basura', 'ip')).rejects.toMatchObject({ status: 401 });
  });
});
