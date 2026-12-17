/** hon-3b2 · Configuraciones › Honorarios, envío y comprobante de pago (L11, L12). Datos ficticios. */
import { describe, expect, it } from 'vitest';
import { configHonorariosSchema, cuerpoPagoLiq, enviarLiqSchema, pagoLiqHtml, type ComprobantePagoLiq } from '../src/index.js';

const base = {
  numero: 'HL-00035', medico: 'Marta Prueba Ficticia', mes: '2026-11', persona: 'fisica', rnc: '00100000011', cedula: '001-0000001-1',
  ncf: 'B1100000001', bruto: 10000, retencion_pct: 15, retencion: 1500, neto: 8500,
  clinica: { nombre: 'Clínica Ficticia', rnc: '100000000', direccion: '', telefono: '' },
  pagos: [{ fecha: '2026-12-05', monto: 5000, origen: 'Banco Ficticio', forma: '02', referencia: 'T-1' }],
} as unknown as ComprobantePagoLiq;

describe('hon-3b2: Configuraciones › Honorarios (L11)', () => {
  it('acepta el día 0 (sin vencimiento) a 31 y cuentas vacías', () => {
    expect(configHonorariosSchema.safeParse({ cuenta_id: null, concepto_id: null, dia_pago: 0 }).success).toBe(true);
    expect(configHonorariosSchema.safeParse({ cuenta_id: 4, concepto_id: 2, dia_pago: 31 }).success).toBe(true);
  });
  it('rechaza un día fuera de rango con un mensaje claro', () => {
    const r = configHonorariosSchema.safeParse({ cuenta_id: null, concepto_id: null, dia_pago: 40 });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/del 0 al 31/);
  });
  it('solo se envía la liquidación o el comprobante de pago', () => {
    expect(enviarLiqSchema.safeParse({ id: 1, doc: 'pago' }).success).toBe(true);
    expect(enviarLiqSchema.safeParse({ id: 1, doc: 'volante' }).success).toBe(false);
  });
});

describe('hon-3b2: comprobante de pago con constancia de retención (L12)', () => {
  it('muestra NCF, retención, pagos y el saldo pendiente', () => {
    const h = cuerpoPagoLiq(base);
    expect(h).toContain('B1100000001');
    expect(h).toContain('Constancia de retención');
    expect(h).toContain('RD$ 1,500.00');
    expect(h).toContain('Cheque o transferencia');
    expect(h).toContain('Saldo pendiente');
    expect(h).toContain('RD$ 3,500.00');
  });
  it('pagado completo no muestra saldo; a una sociedad no se le retiene', () => {
    const soc = { ...base, persona: 'sociedad', retencion: 0, retencion_pct: 0, neto: 10000, pagos: [{ ...base.pagos[0]!, monto: 10000 }] } as ComprobantePagoLiq;
    const h = cuerpoPagoLiq(soc);
    expect(h).not.toContain('Saldo pendiente');
    expect(h).toContain('Sin retención de ISR');
    expect(h).toContain('RNC 00100000011');
  });
  it('escapa el texto y arma un documento completo', () => {
    const h = pagoLiqHtml({ ...base, medico: '<script>x</script>' });
    expect(h).not.toContain('<script>x');
    expect(h.startsWith('<!doctype html>')).toBe(true);
  });
});
