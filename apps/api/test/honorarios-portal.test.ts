/** hon-4b · portal «Mis honorarios»: solo lo suyo, objetar antes de aprobar, conforme y bitácora. Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ medico: { id: 9001, nombre: 'Marta Prueba Ficticia' } as unknown, liq: null as unknown, parte: null as unknown,
  sqls: [] as string[], log: [] as unknown[][] }));
vi.mock('@/lib/pg', () => ({
  sel: vi.fn(async () => []),
  uno: vi.fn(async (sql: string, p: Record<string, unknown>) => {
    db.sqls.push(sql);
    if (sql.includes('FROM clinico.medicos')) return db.medico;
    if (sql.includes('FROM nomina.honorario_liq_partes')) return db.parte;
    if (sql.includes('FROM nomina.honorario_liquidaciones')) return p.m === 9001 ? db.liq : null;
    return null;
  }),
  ej: vi.fn(async (sql: string) => { db.sqls.push(sql); return 1; }), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async (...a: unknown[]) => { db.log.push(a); }) }));
vi.mock('../src/modulos/honorarios/liq-leer', () => ({ fotoLiquidacion: vi.fn(async () => ({ numero: 'LH-00037' })), partesYLineas: vi.fn(), clinicaDoc: vi.fn(), gestiona: () => false }));
vi.mock('../src/modulos/honorarios/liq-envio', () => ({ datosPagoLiq: vi.fn(async () => ({ pagos: [] })) }));
vi.mock('../src/modulos/honorarios/constancia', () => ({ datosConstancia: vi.fn() }));
vi.mock('../src/modulos/honorarios/produccion', () => ({ reglasYAcuerdos: vi.fn() }));
vi.mock('../src/modulos/honorarios/partes', () => ({ partesCobradas: vi.fn() }));

const { imprimirMiLiquidacion, imprimirMiPago, misLiquidaciones } = await import('../src/modulos/honorarios/portal');
const { marcarConforme, objetarMia } = await import('../src/modulos/honorarios/portal-escribir');
const Q = { uid: 7 }, P = {} as never;
const liq = (x = {}) => ({ id: 37, mes: '2026-09', estado: 'calculada', conforme_en: null, mias: 0, mias_pendientes: 0, pagado: 0, ...x });
beforeEach(() => { db.medico = { id: 9001, nombre: 'Marta Prueba Ficticia' }; db.liq = liq(); db.parte = null; db.sqls = []; db.log = []; });

describe('hon-4b: portal del médico', () => {
  it('sin médico vinculado no ve nada y no puede escribir', async () => {
    db.medico = null;
    expect(await misLiquidaciones(Q)).toEqual({ medico: null, filas: [] });
    await expect(objetarMia(Q, { liquidacion_id: 37, motivo: 'No cuadra' }, P)).rejects.toMatchObject({ status: 403 });
  });
  it('la liquidación de otro médico responde «no existe»', async () => {
    db.medico = { id: 1234, nombre: 'Otro' };
    await expect(imprimirMiLiquidacion(Q, 37, P)).rejects.toMatchObject({ status: 404 });
  });
  it('imprimir su liquidación queda en la bitácora estricta', async () => {
    await imprimirMiLiquidacion(Q, 37, P);
    expect(db.log[0]?.[5]).toMatchObject({ estricto: true });
  });
  it('sin pagos no hay comprobante', async () => {
    await expect(imprimirMiPago(Q, 37, P)).rejects.toMatchObject({ status: 409 });
  });
  it('objeta una línea suya antes de aprobar y se borra el conforme', async () => {
    db.parte = { e: 'Sonografía ficticia · 10/09/2026' };
    await objetarMia(Q, { liquidacion_id: 37, parte_id: 40, motivo: 'Lo hice una vez' }, P);
    expect(db.sqls.some((s) => s.includes("'objecion'") && s.includes('por_medico'))).toBe(true);
    expect(db.sqls.some((s) => s.includes('conforme_en = NULL'))).toBe(true);
  });
  it('no objeta una línea de otra liquidación ni una ya aprobada', async () => {
    await expect(objetarMia(Q, { liquidacion_id: 37, parte_id: 1, motivo: 'Ajena' }, P)).rejects.toMatchObject({ status: 404, codigo: 'parte' });
    db.liq = liq({ estado: 'aprobada' });
    await expect(objetarMia(Q, { liquidacion_id: 37, motivo: 'Tarde' }, P)).rejects.toMatchObject({ status: 409 });
  });
  it('conforme: bloqueado con objeciones suyas pendientes; si no, queda marcado', async () => {
    db.liq = liq({ mias: 1 });
    await expect(marcarConforme(Q, { id: 37 }, P)).rejects.toMatchObject({ status: 409 });
    db.liq = liq();
    await marcarConforme(Q, { id: 37 }, P);
    expect(db.sqls.some((s) => s.includes('conforme_en = now()'))).toBe(true);
  });
});
