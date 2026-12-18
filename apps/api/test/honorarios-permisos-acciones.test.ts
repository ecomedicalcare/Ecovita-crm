/**
 * hon-4c2 · permiso por acción en Honorarios (H11, L5, L9): las acciones que faltaban en las pruebas de cada ronda. Quien
 * solo ve los honorarios, o quien tiene todos los permisos de Nómina pero no gestiona honorarios, no corrige, no objeta,
 * no resuelve, no cambia la configuración ni envía la constancia; y no se escribe nada en la base. Datos ficticios.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ liq: null as Record<string, unknown> | null, ej: [] as string[], log: vi.fn(async () => undefined) }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (s: string) => (s.includes('JOIN clinico.medicos m') ? db.liq : null)),
  ej: vi.fn(async (s: string) => { db.ej.push(s); return 1; }), sel: vi.fn(async () => []), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: db.log }));
vi.mock('../src/modulos/tesoreria/comun', () => ({ dinero: (n: number) => `RD$ ${n}` }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn(async () => ''), cfgNum: vi.fn(async () => 0), recargarConfig: vi.fn() }));
vi.mock('../src/modulos/acceso/correo', () => ({ enviarCorreo: vi.fn(async () => { db.ej.push('CORREO'); }), urlApp: () => 'http://local' }));
vi.mock('../src/modulos/honorarios/partes', () => ({ partesCobradas: vi.fn(async () => []) }));
vi.mock('../src/modulos/honorarios/produccion', () => ({ reglasYAcuerdos: vi.fn(async () => ({ reglas: [], acuerdos: [], medicos: [] })) }));
vi.mock('../src/modulos/honorarios/liq-compra', () => ({
  fijarComprobante: vi.fn(), crearCompraLiq: vi.fn(), anularCompraLiq: vi.fn(async () => { db.ej.push('ANULA_COMPRA'); }), compraDeLiq: vi.fn(async () => null),
}));

const { agregarObjecion, anularLiquidacion, quitarAjuste, resolverObjecion } = await import('../src/modulos/honorarios/liq-escribir');
const { guardarCfgHonorarios } = await import('../src/modulos/honorarios/cfg');
const { enviarConstancia } = await import('../src/modulos/honorarios/constancia');
const quien = (uid: number, permisos: string[]) => ({ uid, claims: { rol: 'admin', permisos: ['puede_ver_honorarios', ...permisos] } }) as never;
const soloVer = quien(7, []);
const todaNomina = quien(8, ['puede_ver_nomina', 'puede_calcular_nomina', 'puede_aprobar_nomina', 'puede_pagar_nomina']);
const p = {} as never;
const liq = (o: object) => ({ id: 1, medico_id: 3, medico: 'Ana Ficticia', mes: '2026-11', hasta: '2026-11-30', estado: 'calculada', persona: 'fisica',
  bruto: 10000, retencion: 1500, neto: 8500, calculada_por: 9, objeciones: 0, ...o });

describe('hon-4c2: acciones de Honorarios que piden gestionarlos', () => {
  beforeEach(() => { db.liq = liq({}); db.ej = []; db.log.mockClear(); });

  const ACCIONES: [string, (q: never) => Promise<unknown>][] = [
    ['quitar un ajuste', (q) => quitarAjuste(q, { id: 4 }, p)],
    ['anotar una objeción', (q) => agregarObjecion(q, { liquidacion_id: 1, motivo: 'Objeción ficticia de prueba' }, p)],
    ['resolver una objeción', (q) => resolverObjecion(q, { id: 4, estado: 'se_mantiene', nota: 'Se revisó con la agenda ficticia' }, p)],
    ['cambiar la configuración', (q) => guardarCfgHonorarios(q, { dia_pago: 10 }, p)],
    ['enviar la constancia anual', (q) => enviarConstancia(q, { medico_id: 9001, anio: 2026 }, p)],
    ['anular una calculada', (q) => anularLiquidacion(q, { id: 1, motivo: 'Motivo ficticio de prueba' }, p)],
  ];

  it.each(ACCIONES)('%s: quien solo ve los honorarios → 403 y no escribe', async (_n, f) => {
    await expect(f(soloVer)).rejects.toMatchObject({ status: 403 });
    expect(db.ej.filter((s) => !s.startsWith('SELECT 1'))).toEqual([]);
    expect(db.log).not.toHaveBeenCalled();
  });

  it.each(ACCIONES)('%s: tener toda Nómina (calcular, aprobar, pagar) no alcanza → 403', async (_n, f) => {
    await expect(f(todaNomina)).rejects.toMatchObject({ status: 403 });
    expect(db.ej.filter((s) => !s.startsWith('SELECT 1'))).toEqual([]);
  });

  it('anular una aprobada pide «Aprobar nómina» aunque gestione los honorarios, y no anula la compra', async () => {
    db.liq = liq({ estado: 'aprobada' });
    await expect(anularLiquidacion(quien(9, ['puede_gestionar_honorarios']), { id: 1, motivo: 'Motivo ficticio de prueba' }, p)).rejects.toMatchObject({ status: 403 });
    expect(db.ej).not.toContain('ANULA_COMPRA');
  });
});
