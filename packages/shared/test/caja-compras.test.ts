/** A1 (docs/plan-pruebas.md): cuadre de caja y compras con retenciones (ITBIS e ISR). */
import { describe, expect, it } from 'vitest';
import { calcularCompra } from '../src/compras-facturas';
import { contarEfectivo, diferenciaCaja, esperadoCaja, type TotalesCaja } from '../src/ventas';

const tot = (p: Partial<TotalesCaja>): TotalesCaja => ({ efectivo: 0, tarjeta: 0, transferencia: 0, cheque: 0, seguro: 0, otro: 0, total: 0, cobros: 0, ...p });

describe('esperadoCaja (lo que debe haber en la gaveta)', () => {
  it('fondo + efectivo cobrado', () => expect(esperadoCaja(2000, tot({ efectivo: 8450.5 }))).toBe(10450.5));
  it('suma las entradas y resta las salidas de la caja física', () => {
    expect(esperadoCaja(2000, tot({ efectivo: 5000, entradas: 1000, salidas: 1750.25 }))).toBe(6249.75);
  });
  it('tarjeta, transferencia, cheque y seguro no están en la gaveta', () => {
    expect(esperadoCaja(1000, tot({ efectivo: 500, tarjeta: 9000, transferencia: 3000, cheque: 1200, seguro: 4000, total: 17700 }))).toBe(1500);
  });
  it('las devoluciones ya vienen restadas del efectivo (no se restan dos veces)', () => {
    expect(esperadoCaja(1000, tot({ efectivo: 300, devoluciones: 200 }))).toBe(1300);
  });
});

describe('contarEfectivo (conteo billete por billete)', () => {
  it('suma cada denominación por su cantidad', () => {
    expect(contarEfectivo({ 2000: 2, 1000: 1, 500: 3, 100: 4, 25: 2, 5: 1, 1: 3 })).toBe(6958);
  });
  it('acepta las cantidades como texto (lo que llega del formulario)', () => {
    expect(contarEfectivo({ 1000: '2', 50: '3' })).toBe(2150);
  });
  it('ignora cantidades negativas, decimales y vacías', () => {
    expect(contarEfectivo({ 1000: -2, 500: 1.9, 200: '', 100: 'abc', 10: 1 })).toBe(510);
  });
  it('ignora denominaciones que no existen', () => {
    expect(contarEfectivo({ 3: 10, 20: 5, 1000: 1 })).toBe(1000);
  });
  it('sin conteo: cero', () => expect(contarEfectivo({})).toBe(0));
});

describe('diferenciaCaja (cuadre del cierre)', () => {
  it('cuadra exacto', () => expect(diferenciaCaja(10450.5, esperadoCaja(2000, tot({ efectivo: 8450.5 })))).toBe(0));
  it('falta dinero: negativa', () => expect(diferenciaCaja(10400, 10450.5)).toBe(-50.5));
  it('sobra dinero: positiva', () => expect(diferenciaCaja(10500, 10450.5)).toBe(49.5));
  it('sin ruido de coma flotante', () => expect(diferenciaCaja(0.3, 0.1 + 0.2)).toBe(0));
});

describe('calcularCompra (factura de proveedor, Formato 606)', () => {
  const base = { servicios: 0, bienes: 0, itbis: 0, ret_itbis_pct: 0, ret_isr_pct: 0, isc: 0, otros: 0, propina: 0 };
  it('sin retenciones: a pagar = total', () => {
    expect(calcularCompra({ ...base, bienes: 10000, itbis: 1800 })).toEqual({ total: 11800, itbis_retenido: 0, isr_retenido: 0, a_pagar: 11800 });
  });
  it('servicios profesionales a persona física: retiene 100 % del ITBIS y 10 % de ISR', () => {
    expect(calcularCompra({ ...base, servicios: 50000, itbis: 9000, ret_itbis_pct: 100, ret_isr_pct: 10 }))
      .toEqual({ total: 59000, itbis_retenido: 9000, isr_retenido: 5000, a_pagar: 45000 });
  });
  it('retención del 30 % del ITBIS y 2 % de ISR sobre servicios y bienes', () => {
    expect(calcularCompra({ ...base, servicios: 1000, bienes: 2000, itbis: 540, ret_itbis_pct: 30, ret_isr_pct: 2 }))
      .toEqual({ total: 3540, itbis_retenido: 162, isr_retenido: 60, a_pagar: 3318 });
  });
  it('ISC, otros impuestos y propina legal suman al total pero no a la base del ISR', () => {
    expect(calcularCompra({ ...base, servicios: 1000, itbis: 180, isc: 50, otros: 20, propina: 100, ret_isr_pct: 10 }))
      .toEqual({ total: 1350, itbis_retenido: 0, isr_retenido: 100, a_pagar: 1250 });
  });
  it('usa el redondeo único (1.005 → 1.01, como en Ventas)', () => {
    expect(calcularCompra({ ...base, servicios: 1.005 }).total).toBe(1.01);
    expect(calcularCompra({ ...base, itbis: 20.1, ret_itbis_pct: 5 }).itbis_retenido).toBe(1.01);
  });
});
