/** fin-13a: firmar y entregar según el cobro (docs/auditoria/flujo-6-clinico.md §4, docs/legal/fin-13-retencion-por-pago.md). */
import { describe, expect, it } from 'vitest';
import { decidirCobro, saldoFactura, type DatosCobro } from '../src/cobro-clinico';

const factura = (p: Partial<NonNullable<DatosCobro['factura']>> = {}) => ({ estado: 'emitida', total: 1000, pagado: 0, acreditado: 0, cortesia: false, ...p });
const datos = (p: Partial<DatosCobro> = {}): DatosCobro => ({
  ordenEstado: 'solicitado', legado: false, porFacturar: false, urgente: false, factura: factura(), lineaAcreditada: false,
  cubiertoArs: false, creditoAprobado: false, ...p,
});

describe('saldoFactura', () => {
  it('resta pagado y acreditado al centavo', () => expect(saldoFactura({ total: 1000, pagado: 333.33, acreditado: 0.01 })).toBe(666.66));
  it('nunca es negativo', () => expect(saldoFactura({ total: 100, pagado: 150, acreditado: 0 })).toBe(0));
  it('sin error de coma flotante', () => expect(saldoFactura({ total: 0.3, pagado: 0.1, acreditado: 0.2 })).toBe(0));
});

describe('decidirCobro', () => {
  it('pagada: firma y entrega', () => {
    expect(decidirCobro(datos({ factura: factura({ pagado: 1000, estado: 'pagada' }) }))).toMatchObject({ estado: 'pagado', firmar: true, entregar: true, alMedico: true, saldo: 0 });
  });
  it('particular que debe: firma y va al médico, pero retiene la entrega al paciente', () => {
    expect(decidirCobro(datos({ factura: factura({ pagado: 400 }) }))).toMatchObject({ estado: 'pendiente', firmar: true, entregar: false, alMedico: true, saldo: 600 });
  });
  it('lo urgente o crítico nunca se retiene', () => {
    expect(decidirCobro(datos({ urgente: true, factura: factura({ pagado: 0 }) }))).toMatchObject({ estado: 'pendiente', entregar: true });
  });
  it('urgencia sin factura: se firma (nunca se bloquea la firma) y se retiene la entrega', () => {
    expect(decidirCobro(datos({ porFacturar: true, factura: null }))).toMatchObject({ estado: 'por_facturar', firmar: false, entregar: false, alMedico: false });
    // D1: la urgencia o lo crítico se firma y se entrega aunque falte la factura
    expect(decidirCobro(datos({ porFacturar: true, factura: null, urgente: true }))).toMatchObject({ estado: 'por_facturar', firmar: true, entregar: true });
  });
  it('urgencia sin factura marcada urgente: se entrega', () => {
    expect(decidirCobro(datos({ porFacturar: true, urgente: true, factura: null })).entregar).toBe(true);
  });
  it('factura anulada: ni firma ni entrega, aunque sea urgente', () => {
    expect(decidirCobro(datos({ urgente: true, factura: factura({ estado: 'anulada' }) }))).toMatchObject({ estado: 'anulado', firmar: false, entregar: false, alMedico: false });
  });
  it('orden anulada o línea acreditada completa: anulado', () => {
    expect(decidirCobro(datos({ ordenEstado: 'anulada' })).estado).toBe('anulado');
    expect(decidirCobro(datos({ lineaAcreditada: true })).estado).toBe('anulado');
  });
  it('cubierto por la ARS: firma y entrega', () => {
    expect(decidirCobro(datos({ cubiertoArs: true, factura: null }))).toMatchObject({ estado: 'cubierto_ars', entregar: true });
  });
  it('crédito aprobado con saldo: cubierto', () => {
    expect(decidirCobro(datos({ creditoAprobado: true }))).toMatchObject({ estado: 'credito', entregar: true, saldo: 1000 });
  });
  it('cortesía con motivo: cubierta', () => {
    expect(decidirCobro(datos({ factura: factura({ total: 0, cortesia: true }) }))).toMatchObject({ estado: 'cortesia', entregar: true });
  });
  it('anterior a la fecha de corte: legado, no se retiene', () => {
    expect(decidirCobro(datos({ legado: true, factura: null, ordenEstado: null }))).toMatchObject({ estado: 'legado', entregar: true });
  });
  it('borrador en 0 no cuenta como pagado', () => {
    expect(decidirCobro(datos({ factura: factura({ estado: 'borrador', total: 0 }) })).estado).toBe('pendiente');
  });
  it('sin factura ni urgencia: por facturar, se retiene', () => {
    expect(decidirCobro(datos({ factura: null }))).toMatchObject({ estado: 'por_facturar', entregar: false });
  });
});
