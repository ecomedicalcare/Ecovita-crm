/** nom-7d · declaraciones: el mes sin aprobar no se declara, el archivo sale con su bitácora estricta, el IR-3 no lleva
 * archivo, no se presenta sin bajar el archivo y quien presentó no paga (D8). Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FABRICA_DECL } from '@ecovita/shared';

const db = vi.hoisted(() => ({
  qs: { n: 2, sin: 0 }, uno: null as unknown, ej: [] as unknown[], log: [] as unknown[],
}));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async () => db.uno),
  sel: vi.fn(async () => []),
  ej: vi.fn(async (...a: unknown[]) => { db.ej.push(a); return 1; }),
  tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error {
    constructor(public status: number, m: string, public codigo?: string) { super(m); }
  },
}));
vi.mock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn(async (k: string) => (k === 'clinic_rnc' ? '1-01-00000-1' : '')), cfgNum: vi.fn(async () => 1) }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async (...a: unknown[]) => { db.log.push(a); }) }));
vi.mock('../src/modulos/nomina/comun', () => ({
  exigir: () => undefined, hoyRD: () => '2026-12-15', puede: () => true,
  validar: (_: unknown, d: unknown) => d,
}));
vi.mock('../src/modulos/nomina/declaraciones-datos', () => ({
  configDecl: async () => ({ formatos: {}, vencimientos: {} }),
  plantillaDe: (_: unknown, t: keyof typeof FABRICA_DECL) => FABRICA_DECL[t],
  quincenasMes: async () => db.qs,
  motivoMes: (q: { n: number; sin: number }) => (q.sin ? 'Aprueba las quincenas del mes antes de declarar.' : null),
  resumenMes: async () => [{
    codigo: 'E-001', documento: '001-0000001-1', nss: null, nombres: 'Ana', apellidos: 'Prueba Ficticia', sexo: 'F',
    nacimiento: '1990-05-04', cotizable: 50_000, gravable: 47_000, bruto: 50_000, isr: 1_000, tss: 9_000, infotep: 500,
  }],
  totalesMes: () => ({ tss: 9_000, infotep: 500, isr: 1_000 }),
  excluidasMes: async () => [], novedadesMes: async () => [], planillaAnio: async () => [], resumenAnio: async () => [],
}));
vi.mock('../src/modulos/agenda/contab', () => ({ nuevoAsiento: vi.fn(), periodoDe: vi.fn(), siguienteNumero: vi.fn() }));
vi.mock('../src/modulos/tesoreria/gastoContab', () => ({ mover: vi.fn() }));
vi.mock('../src/modulos/nomina/prestamos-dinero', () => ({ origenDe: vi.fn() }));
vi.mock('../src/modulos/nomina/quincenas-pago', () => ({ montosPago: () => ({ total: 9_500, impuesto: 19 }), tasaTransferencias: async () => 0.2 }));
import { excluirNovedad, exportarDecl, presentarDecl } from '../src/modulos/nomina/declaraciones-escribir';
import { pagarDecl } from '../src/modulos/nomina/declaraciones-pago';

const q = { uid: 5, claims: {} as never }, P = { ip: '127.0.0.1', ua: 'prueba' };
const params = (o: Record<string, string>) => new URLSearchParams(o);
beforeEach(() => { db.qs = { n: 2, sin: 0 }; db.uno = null; db.ej = []; db.log = []; });

describe('bajar el archivo', () => {
  it('no sale si el mes tiene quincenas sin aprobar', async () => {
    db.qs = { n: 2, sin: 1 };
    await expect(exportarDecl(q, params({ tipo: 'tss_am', periodo: '2026-11-01' }), P)).rejects.toMatchObject({ status: 409 });
  });
  it('el IR-3 no lleva archivo', async () => {
    await expect(exportarDecl(q, params({ tipo: 'ir3', periodo: '2026-11-01' }), P)).rejects.toMatchObject({ status: 400 });
  });
  it('la autodeterminación sale E/D/S, con bitácora estricta y queda exportada', async () => {
    const r = (await exportarDecl(q, params({ tipo: 'tss_am', periodo: '2026-11-01' }), P)) as Response;
    const t = await r.text();
    expect(t.startsWith('EAM101000001  112026')).toBe(true); // RNC sin guiones
    expect(t.split('\r\n')[2]).toBe('S000003');
    expect(r.headers.get('Content-Disposition')).toContain('tss-am-2026-11.txt');
    expect(db.log[0]).toEqual(expect.arrayContaining([expect.objectContaining({ estricto: true })]));
    expect(JSON.stringify(db.ej[0])).toContain('9500'); // TSS + INFOTEP
  });
});

describe('presentar, quitar novedades y pagar', () => {
  it('no se presenta lo que no se bajó', async () => {
    await expect(presentarDecl(q, { tipo: 'tss_am', periodo: '2026-11-01', confirmacion: 'SUIR-123', fecha: '2026-12-02' }, P))
      .rejects.toMatchObject({ status: 409 });
  });
  it('quitar una novedad pide un motivo de verdad', async () => {
    await expect(excluirNovedad(q, { periodo: '2026-11-01', clave: 'ingreso:1', motivo: 'no' }, P)).rejects.toMatchObject({ status: 400 });
  });
  it('quien presentó no paga', async () => {
    db.uno = { id: 1, estado: 'presentada', monto: 9_500, presento: 5 };
    await expect(pagarDecl(q, { tipo: 'tss_am', periodo: '2026-11-01', origen: 'banco:1', fecha: '2026-12-03', referencia: '' }, P))
      .rejects.toMatchObject({ status: 403 });
  });
  it('solo se paga una declaración presentada', async () => {
    db.uno = { id: 1, estado: 'exportada', monto: 9_500, presento: null };
    await expect(pagarDecl(q, { tipo: 'ir3', periodo: '2026-11-01', origen: 'banco:1', fecha: '2026-12-03', referencia: '' }, P))
      .rejects.toMatchObject({ status: 409 });
  });
});
