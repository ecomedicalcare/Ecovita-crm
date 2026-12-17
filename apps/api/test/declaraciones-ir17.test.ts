/** hon-4a1 · IR-17: todas las retenciones de ISR de Compras del mes, se baja con bitácora estricta, se presenta sin
 * archivo y no lo paga quien aprobó una liquidación de honorarios de ese mes (P1–P4). Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ filas: [] as unknown[], aprobo: false, uno: null as unknown, log: [] as unknown[][], ej: [] as unknown[][] }));
vi.mock('@/lib/pg', () => ({
  sel: vi.fn(async (sql: string) => (sql.includes('aprobada_por') ? (db.aprobo ? [{ n: 1 }] : []) : sql.includes('isr_retenido > 0') ? db.filas : [])),
  uno: vi.fn(async () => db.uno),
  ej: vi.fn(async (...a: unknown[]) => { db.ej.push(a); return 1; }),
  tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn(async () => ''), cfgNum: vi.fn(async () => 1) }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async (...a: unknown[]) => { db.log.push(a); }) }));
vi.mock('../src/modulos/nomina/comun', () => ({ exigir: () => undefined, hoyRD: () => '2026-12-15', puede: () => true, validar: (_: unknown, d: unknown) => d }));
vi.mock('../src/modulos/nomina/declaraciones-datos', () => ({ resumenMes: async () => [], totalesMes: () => ({ tss: 0, infotep: 0, isr: 0 }) }));
vi.mock('../src/modulos/agenda/contab', () => ({ nuevoAsiento: vi.fn(), periodoDe: vi.fn(), siguienteNumero: vi.fn() }));
vi.mock('../src/modulos/tesoreria/gastoContab', () => ({ mover: vi.fn() }));
vi.mock('../src/modulos/nomina/prestamos-dinero', () => ({ origenDe: vi.fn() }));
vi.mock('../src/modulos/nomina/quincenas-pago', () => ({ montosPago: vi.fn(), tasaTransferencias: vi.fn() }));
vi.mock('../src/modulos/tesoreria/comun', () => ({ dinero: (n: number) => `RD$ ${n}`, r2: (n: number) => Math.round(n * 100) / 100 }));

const { exportarIr17 } = await import('../src/modulos/nomina/declaraciones-ir17');
const { pagarDecl } = await import('../src/modulos/nomina/declaraciones-pago');
const quien = { uid: 7, claims: { rol: 'admin', permisos: [] } } as never;
const fila = (o: object) => ({ compra_id: 1, numero: 'CP-1', proveedor: 'Proveedor Ficticio', rnc: '00100000011', ncf: 'B1100000001',
  fecha_pago: '2026-11-20', tipo: '02', base: 10000, retenido: 1500, honorarios: true, ...o });
beforeEach(() => { db.filas = []; db.aprobo = false; db.uno = null; db.log = []; db.ej = []; });

describe('hon-4a1: bajar el IR-17', () => {
  it('sin retenciones pagadas en el mes no hay nada que bajar', async () => {
    await expect(exportarIr17(quien, '2026-11-01', {} as never)).rejects.toMatchObject({ status: 409, codigo: 'vacio' });
  });
  it('suma honorarios y alquileres por tipo, con bitácora estricta', async () => {
    db.filas = [fila({}), fila({ compra_id: 2, tipo: '01', base: 20000, retenido: 2000, honorarios: false }), fila({ compra_id: 3, retenido: 500, base: 5000 })];
    const d = await exportarIr17(quien, '2026-11-01', {} as never);
    expect(d.total).toBe(4000);
    expect(d.conceptos.map((c) => [c.tipo, c.compras, c.retenido])).toEqual([['01', 1, 2000], ['02', 2, 2000]]);
    expect(db.log[0]?.[5]).toMatchObject({ estricto: true });
  });
});

describe('hon-4a1: pagar el IR-17 (P4)', () => {
  const pago = { tipo: 'ir17', periodo: '2026-11-01', origen: 'banco:1', fecha: '2026-12-10', referencia: '' };
  it('no se paga sin presentar', async () => {
    db.uno = { id: 1, estado: 'exportada', monto: 4000, presento: 3 };
    await expect(pagarDecl(quien, pago, {} as never)).rejects.toMatchObject({ status: 409, codigo: 'estado' });
  });
  it('quien aprobó una liquidación de ese mes no lo paga', async () => {
    db.uno = { id: 1, estado: 'presentada', monto: 4000, presento: 3 };
    db.aprobo = true;
    await expect(pagarDecl(quien, pago, {} as never)).rejects.toMatchObject({ status: 403, codigo: 'propia' });
  });
});
