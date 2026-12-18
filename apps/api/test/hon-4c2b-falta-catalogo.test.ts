/** hon-4c2b · BTN-008: antes de Aprobar se sabe qué falta del catálogo, solo con las cuentas que el asiento va a usar. Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ totales: null as Record<string, number> | null, diario: { id: 1, codigo: 'DN' } as unknown }));
const cfg = vi.hoisted(() => ({ valores: {} as Record<string, number>, cfgNum: vi.fn() }));
vi.mock('@/lib/pg', () => ({ uno: vi.fn(async (s: string) => (s.includes('FROM nomina.recibos') ? db.totales : db.diario)) }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string) { super(m); } } }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: cfg.cfgNum }));
vi.mock('../src/modulos/agenda/contab', () => ({ nuevoAsiento: vi.fn(), periodoDe: vi.fn(), revertirAsiento: vi.fn(), siguienteNumero: vi.fn() }));
const { faltaCatalogo } = await import('../src/modulos/nomina/quincenas-asiento');

const T = { n: 2, bruto: 90000, aportes: 13000, infotep: 900, isr: 0, neto: 84000, tss: 18000, cuota: 0, novedad: 0, ib: 0, regalia: 0, prest: 0 };
const todas = ['sueldos', 'aportes', 'infotep_gasto', 'tss', 'isr', 'infotep', 'cxc_empleados', 'otros', 'por_pagar', 'regalia', 'bonificacion', 'prestaciones'];

describe('BTN-008: catálogo de la nómina antes de aprobar', () => {
  beforeEach(() => {
    db.totales = { ...T }; db.diario = { id: 1, codigo: 'DN' };
    cfg.valores = Object.fromEntries([['nom_diario_id', 1], ...todas.map((r) => [`nom_cuenta_${r}_id`, 10])]);
    cfg.cfgNum.mockImplementation(async (k: string) => cfg.valores[k] ?? 0);
  });

  it('con todo cargado no hay motivo', async () => {
    expect(await faltaCatalogo(1, 'quincena')).toBeNull();
  });
  it('nombra la cuenta que falta y el diario', async () => {
    cfg.valores.nom_cuenta_por_pagar_id = 0; db.diario = null;
    expect(await faltaCatalogo(1, 'quincena')).toBe('Falta en Contabilidad › Catálogo base: el diario de la nómina, «Sueldos por pagar».');
  });
  it('no pide cuentas que el asiento no usa (sin ISR ni préstamos)', async () => {
    cfg.valores.nom_cuenta_isr_id = 0; cfg.valores.nom_cuenta_cxc_empleados_id = 0;
    expect(await faltaCatalogo(1, 'quincena')).toBeNull();
    db.totales = { ...T, isr: 1200 };
    expect(await faltaCatalogo(1, 'quincena')).toContain('«Retenciones de empleados (IR-3)»');
  });
  it('la regalía usa su propia cuenta de gasto', async () => {
    cfg.valores.nom_cuenta_regalia_id = 0;
    expect(await faltaCatalogo(1, 'regalia')).toContain('«Regalía pascual»');
    expect(await faltaCatalogo(1, 'quincena')).toBeNull();
  });
  it('sin recibos guardados no hay nada que revisar', async () => {
    db.totales = { ...T, n: 0 };
    expect(await faltaCatalogo(1, 'quincena')).toBeNull();
  });
});
