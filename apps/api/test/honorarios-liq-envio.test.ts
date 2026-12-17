/** hon-3b2 · envío al médico y enlace privado de un solo uso. Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ enlace: null as Record<string, unknown> | null, correo: 'marta@ejemplo.test' as string | null, borrados: 0 }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (sql: string) => (sql.includes('honorario_enlaces') ? db.enlace : { correo: db.correo, v: null })),
  ej: vi.fn(async (sql: string) => { if (sql.startsWith('DELETE')) db.borrados++; return 1; }),
  sel: vi.fn(async () => []), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
const correo = vi.hoisted(() => ({ ok: true }));
vi.mock('../src/modulos/acceso/correo', () => ({ enviarCorreo: vi.fn(async () => correo.ok), urlApp: (r: string) => `https://app.test${r}` }));
vi.mock('../src/modulos/honorarios/liq-leer', () => ({
  gestiona: (q: { claims: { permisos: string[] } }) => q.claims.permisos.includes('puede_gestionar_honorarios'),
  fotoLiquidacion: vi.fn(async () => ({ id: 35, medico_id: 9001, medico: 'Marta Prueba Ficticia', numero: 'HL-00035', mes: '2026-11', estado: 'pagada', compra_id: null })),
}));

const { enviarLiquidacion, abrirDocHonorario } = await import('../src/modulos/honorarios/liq-envio');
const quien = (permisos: string[]) => ({ uid: 5, claims: { rol: 'admin', permisos } }) as never;
const P = {} as never;
beforeEach(() => { db.correo = 'marta@ejemplo.test'; db.borrados = 0; correo.ok = true; });

describe('hon-3b2: enviar al médico', () => {
  it('la liquidación pide gestionar los honorarios', async () => {
    await expect(enviarLiquidacion(quien(['puede_pagar_nomina']), { id: 35, doc: 'liquidacion' }, P)).rejects.toMatchObject({ status: 403 });
  });
  it('el comprobante de pago pide pagos registrados', async () => {
    await expect(enviarLiquidacion(quien(['puede_pagar_nomina']), { id: 35, doc: 'pago' }, P)).rejects.toMatchObject({ status: 409, codigo: 'pagos' });
  });
  it('sin correo válido del médico no se envía', async () => {
    db.correo = null;
    await expect(enviarLiquidacion(quien(['puede_gestionar_honorarios']), { id: 35, doc: 'liquidacion' }, P)).rejects.toMatchObject({ status: 409, codigo: 'correo' });
  });
  it('envía y, si el correo falla, borra el enlace', async () => {
    await expect(enviarLiquidacion(quien(['puede_gestionar_honorarios']), { id: 35, doc: 'liquidacion' }, P)).resolves.toMatchObject({ mensaje: expect.stringMatching(/7 días/) });
    correo.ok = false;
    await expect(enviarLiquidacion(quien(['puede_gestionar_honorarios']), { id: 35, doc: 'liquidacion' }, P)).rejects.toMatchObject({ status: 502 });
    expect(db.borrados).toBe(1);
  });
});

describe('hon-3b2: enlace del médico', () => {
  const T = 'a'.repeat(43);
  it('rechaza un enlace mal formado o desconocido', async () => {
    await expect(abrirDocHonorario('corto', P)).rejects.toMatchObject({ status: 404 });
    db.enlace = null;
    await expect(abrirDocHonorario(T, P)).rejects.toMatchObject({ status: 404 });
  });
  it('un enlace usado o vencido ya no abre', async () => {
    db.enlace = { id: 1, liq: 35, doc: 'pago', usado: true, vencido: false };
    await expect(abrirDocHonorario(T, P)).rejects.toMatchObject({ status: 410, codigo: 'usado' });
    db.enlace = { id: 1, liq: 35, doc: 'pago', usado: false, vencido: true };
    await expect(abrirDocHonorario(T, P)).rejects.toMatchObject({ status: 410, codigo: 'vencido' });
  });
  it('un enlace vigente abre el documento que se envió', async () => {
    db.enlace = { id: 1, liq: 35, doc: 'pago', usado: false, vencido: false };
    await expect(abrirDocHonorario(T, P)).resolves.toMatchObject({ doc: 'pago', datos: { numero: 'HL-00035' } });
  });
});
