/** hon-3a · liquidaciones: quién calcula, corrige, aprueba y anula, y la bitácora. Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ liq: null as Record<string, unknown> | null, ej: [] as string[], log: vi.fn(async () => undefined) }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (s: string) => (s.includes('JOIN clinico.medicos m') ? db.liq : s.includes('sum(monto)') ? { m: -500 } : null)),
  ej: vi.fn(async (s: string) => { db.ej.push(s); return 1; }), sel: vi.fn(async () => []), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: db.log }));
vi.mock('../src/modulos/tesoreria/comun', () => ({ dinero: (n: number) => `RD$ ${n}` }));
vi.mock('../src/modulos/honorarios/partes', () => ({ partesCobradas: vi.fn(async () => []) }));
vi.mock('../src/modulos/honorarios/produccion', () => ({ reglasYAcuerdos: vi.fn(async () => ({ reglas: [], acuerdos: [], medicos: [] })) }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn(async () => '') }));
// hon-3b: el comprobante y la compra tienen su propia prueba (honorarios-liq-pago.test.ts)
vi.mock('../src/modulos/honorarios/liq-compra', () => ({
  fijarComprobante: vi.fn(async () => ({ ncf: 'B1100000001', origen: 'clinica', tipo: 11, sec: 2, rnc: '00100000001' })),
  crearCompraLiq: vi.fn(async () => ({ id: 40, numero: 'CP-00040', asiento: 'GA-1', aviso: null })),
  anularCompraLiq: vi.fn(async () => undefined), compraDeLiq: vi.fn(async () => null),
}));

const { agregarAjuste, anularLiquidacion, aprobarLiquidacion } = await import('../src/modulos/honorarios/liq-escribir');
const { calcularMesHonorarios } = await import('../src/modulos/honorarios/liq-calcular');
const quien = (uid: number, permisos: string[]) => ({ uid, claims: { rol: 'admin', permisos: ['puede_ver_honorarios', ...permisos] } }) as never;
const gestiona = quien(9, ['puede_gestionar_honorarios']), aprueba = quien(8, ['puede_aprobar_nomina']), soloVer = quien(7, []);
const p = {} as never;
const liq = (o: object) => ({ id: 1, medico_id: 3, medico: 'Ana Ficticia', mes: '2026-11', hasta: '2026-11-30', estado: 'calculada', persona: 'fisica',
  rnc: null, emite_comprobante: false, produccion: 10000, ajustes_previos: 0, minimo: null, complemento: 0, manuales: 0, bruto: 10000,
  retencion_pct: 15, retencion: 1500, neto: 8500, calculada_por: 9, objeciones: 0, calculo: '', aprobacion: null, anulacion: null, ...o });

describe('hon-3a: liquidaciones de honorarios', () => {
  beforeEach(() => { db.liq = liq({}); db.ej = []; db.log.mockClear(); });

  it('calcular y corregir es de quien gestiona los honorarios', async () => {
    await expect(calcularMesHonorarios(soloVer, { mes: '2026-11' }, p)).rejects.toMatchObject({ status: 403 });
    await expect(agregarAjuste(soloVer, { liquidacion_id: 1, monto: 100, motivo: 'Prueba' }, p)).rejects.toMatchObject({ status: 403 });
  });
  it('el ajuste rehace los totales con la retención', async () => {
    await agregarAjuste(gestiona, { liquidacion_id: 1, monto: -500, motivo: 'Cita ficticia repetida' }, p);
    expect(db.ej.some((s) => s.includes("'ajuste'"))).toBe(true);
    expect(db.ej.some((s) => s.includes('SET complemento'))).toBe(true);
    expect(db.log).toHaveBeenCalledWith(9, 'ajuste_liquidacion_honorarios', 'honorarios', expect.any(String), p,
      expect.objectContaining({ antes: { bruto: 10000 }, nuevos: { bruto: 9500 } }));
  });
  it('no se corrige una aprobada', async () => {
    db.liq = liq({ estado: 'aprobada' });
    await expect(agregarAjuste(gestiona, { liquidacion_id: 1, monto: 100, motivo: 'Prueba' }, p)).rejects.toMatchObject({ status: 409 });
  });
  it('la aprueba otra persona con «Aprobar nómina»', async () => {
    await expect(aprobarLiquidacion(gestiona, { id: 1 }, p)).rejects.toMatchObject({ status: 403 });
    await expect(aprobarLiquidacion(quien(9, ['puede_aprobar_nomina']), { id: 1 }, p)).rejects.toMatchObject({ status: 409 });
    const r = await aprobarLiquidacion(aprueba, { id: 1 }, p);
    expect(db.ej.some((s) => s.includes("estado = 'aprobada'") && s.includes('compra_id = :cid'))).toBe(true);
    expect(r.mensaje).toContain('B1100000001');
    expect(r.mensaje).toContain('CP-00040');
  });
  it('anular libera las partes; una pagada no se anula', async () => {
    await anularLiquidacion(gestiona, { id: 1, motivo: 'Se calculó mal' }, p);
    expect(db.ej.some((s) => s.includes('liberada = true'))).toBe(true);
    db.liq = liq({ estado: 'aprobada' });
    await expect(anularLiquidacion(gestiona, { id: 1, motivo: 'Prueba' }, p)).rejects.toMatchObject({ status: 403 });
    db.liq = liq({ estado: 'pagada' });
    await expect(anularLiquidacion(aprueba, { id: 1, motivo: 'Prueba' }, p)).rejects.toMatchObject({ status: 409 });
  });
});
