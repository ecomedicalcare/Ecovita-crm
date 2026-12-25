/** hon-4a2 · constancia anual de retención: permiso, vacío, correo y enlace del médico. Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ filas: [] as unknown[], correo: 'marta@ejemplo.test' as string | null, enlace: null as unknown, log: [] as unknown[][] }));
vi.mock('@/lib/pg', () => ({
  sel: vi.fn(async (sql: string) => (sql.includes('AS fecha_pago') ? db.filas : [])),
  uno: vi.fn(async (sql: string) => (sql.includes('honorario_enlaces') ? db.enlace
    : sql.includes('AS emite') ? { medico: 'Marta Prueba Ficticia', cedula: '001-0000001-1', emite: 'Ana Admin' } : { correo: db.correo })),
  ej: vi.fn(async () => 1), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async (...a: unknown[]) => { db.log.push(a); }) }));
vi.mock('../src/modulos/acceso/correo', () => ({ enviarCorreo: vi.fn(async () => true), urlApp: (r: string) => `https://app.test${r}` }));
vi.mock('../src/modulos/honorarios/liq-leer', () => ({
  gestiona: (q: { claims: { permisos: string[] } }) => q.claims.permisos.includes('puede_gestionar_honorarios'),
  clinicaDoc: async () => ({ nombre: 'Clínica Ficticia', rnc: '', direccion: '', telefono: '', logo: null }),
  fotoLiquidacion: vi.fn(),
}));

const { imprimirConstancia, enviarConstancia } = await import('../src/modulos/honorarios/constancia');
const { abrirDocHonorario } = await import('../src/modulos/honorarios/liq-envio');
const quien = (permisos: string[]) => ({ uid: 5, claims: { rol: 'admin', permisos } }) as never;
const G = quien(['puede_gestionar_honorarios']), P = {} as never;
const fila = { id: 1, mes: '2026-11', fecha_pago: '2026-12-16', ncf: 'B1100000001', bruto: 10000, retencion: 1500, neto: 8500, persona: 'fisica', rnc: null };
beforeEach(() => { db.filas = []; db.correo = 'marta@ejemplo.test'; db.enlace = null; db.log = []; });

describe('hon-4a2: constancia anual', () => {
  it('la emite solo quien gestiona los honorarios', async () => {
    await expect(imprimirConstancia(quien(['puede_ver_honorarios']), new URLSearchParams('medico=9001&anio=2026'), P)).rejects.toMatchObject({ status: 403 });
  });
  it('sin liquidaciones pagadas en el año no hay constancia', async () => {
    await expect(imprimirConstancia(G, new URLSearchParams('medico=9001&anio=2026'), P)).rejects.toMatchObject({ status: 409, codigo: 'vacio' });
  });
  it('imprime con totales y bitácora estricta', async () => {
    db.filas = [fila, { ...fila, id: 2 }];
    const d = await imprimirConstancia(G, new URLSearchParams('medico=9001&anio=2026'), P);
    expect(d.totales.retencion).toBe(3000);
    expect(d.emite).toBe('Ana Admin');
    expect(db.log[0]?.[5]).toMatchObject({ estricto: true });
  });
  it('no se envía sin correo del médico', async () => {
    db.filas = [fila]; db.correo = null;
    await expect(enviarConstancia(G, { medico_id: 9001, anio: 2026 }, P)).rejects.toMatchObject({ status: 409, codigo: 'correo' });
  });
  it('el enlace del correo abre la constancia una sola vez', async () => {
    db.filas = [fila];
    db.enlace = { id: 1, liq: null, doc: 'constancia', medico: 9001, anio: 2026, por: 5, usado: false, vencido: false };
    await expect(abrirDocHonorario('a'.repeat(43), P)).resolves.toMatchObject({ doc: 'constancia', datos: { anio: 2026, medico: 'Marta Prueba Ficticia' } });
    db.enlace = { id: 1, liq: null, doc: 'constancia', medico: 9001, anio: 2026, por: 5, usado: true, vencido: false };
    await expect(abrirDocHonorario('a'.repeat(43), P)).rejects.toMatchObject({ status: 410 });
  });
});
