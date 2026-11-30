/** A1 (docs/plan-pruebas.md): el dinero de Ventas y el POS. Si una de estas falla, una factura sale mal. */
import { describe, expect, it } from 'vitest';
import { calcularLinea, calcularTotales, redondear2, type LineaVenta } from '../src/ventas';

const linea = (p: Partial<LineaVenta>): LineaVenta => ({ item_id: null, descripcion: 'Consulta', cantidad: 1, precio: 0, descuento_pct: 0, impuesto_id: null, impuesto_tasa: 0, ...p });

describe('redondear2 (redondeo único a centavos)', () => {
  it.each([[1.005, 1.01], [0.285, 0.29], [-2.675, -2.68], [2.5, 2.5], [10.004, 10], [10.005, 10.01], [1234567.895, 1234567.9], [0, 0], [-0.001, 0]])('%d → %d', (n, r) => {
    expect(redondear2(n)).toBe(r);
  });
  it('no deja pasar NaN ni infinito', () => {
    expect(redondear2(Number.NaN)).toBe(0);
    expect(redondear2(Number.POSITIVE_INFINITY)).toBe(0);
  });
  it('nunca devuelve −0', () => expect(Object.is(redondear2(-0.004), 0)).toBe(true));
  it('montos diminutos en notación científica', () => expect(redondear2(1e-7)).toBe(0));
});

describe('calcularLinea', () => {
  it('ITBIS 18 % sobre la base después del descuento', () => {
    const l = calcularLinea(linea({ cantidad: 2, precio: 1500, descuento_pct: 10, impuesto_tasa: 18 }));
    expect(l).toMatchObject({ subtotal: 3000, descuento: 300, impuesto: 486, total: 3186 });
  });
  it('exento: sin impuesto', () => {
    expect(calcularLinea(linea({ precio: 2500 }))).toMatchObject({ subtotal: 2500, impuesto: 0, total: 2500 });
  });
  it('ITBIS reducido 16 % y precios con centavos', () => {
    expect(calcularLinea(linea({ cantidad: 3, precio: 33.33, impuesto_tasa: 16 }))).toMatchObject({ subtotal: 99.99, impuesto: 16, total: 115.99 });
  });
  it('el descuento se limita entre 0 % y 100 %', () => {
    expect(calcularLinea(linea({ precio: 100, descuento_pct: 150, impuesto_tasa: 18 }))).toMatchObject({ descuento: 100, impuesto: 0, total: 0 });
    expect(calcularLinea(linea({ precio: 100, descuento_pct: -20 }))).toMatchObject({ descuento: 0, total: 100 });
  });
  it('cantidad fraccionada (servicio por horas)', () => {
    expect(calcularLinea(linea({ cantidad: 1.5, precio: 1000, impuesto_tasa: 18 }))).toMatchObject({ subtotal: 1500, impuesto: 270, total: 1770 });
  });
});

describe('calcularTotales', () => {
  const lineas = [
    linea({ cantidad: 2, precio: 1500, descuento_pct: 10, impuesto_tasa: 18 }),
    linea({ precio: 2500 }),
    linea({ cantidad: 3, precio: 33.33, impuesto_tasa: 18 }),
    linea({ precio: 200, impuesto_tasa: 16 }),
  ];
  const { lineas: ls, totales: t } = calcularTotales(lineas);

  it('suma las líneas', () => {
    expect(t).toMatchObject({ subtotal: 5799.99, descuento: 300, impuestos: 536, total: 6035.99 });
  });
  it('el total cuadra: subtotal − descuento + impuestos', () => {
    expect(redondear2(t.subtotal - t.descuento + t.impuestos)).toBe(t.total);
  });
  it('el total es la suma de los totales de cada línea (lo que se imprime)', () => {
    expect(redondear2(ls.reduce((a, l) => a + l.total, 0))).toBe(t.total);
  });
  it('desglose por tasa, de mayor a menor, que cuadra con los impuestos', () => {
    expect(t.porTasa).toEqual([
      { tasa: 18, base: 2799.99, impuesto: 504 },
      { tasa: 16, base: 200, impuesto: 32 },
      { tasa: 0, base: 2500, impuesto: 0 },
    ]);
    expect(redondear2(t.porTasa.reduce((a, x) => a + x.impuesto, 0))).toBe(t.impuestos);
    expect(redondear2(t.porTasa.reduce((a, x) => a + x.base, 0))).toBe(redondear2(t.subtotal - t.descuento));
  });
  it('sin líneas: todo en cero', () => {
    expect(calcularTotales([]).totales).toEqual({ subtotal: 0, descuento: 0, impuestos: 0, total: 0, porTasa: [] });
  });
  it('muchas líneas de centavos no acumulan error de coma flotante', () => {
    const r = calcularTotales(Array.from({ length: 1000 }, () => linea({ precio: 0.1, impuesto_tasa: 18 }))).totales;
    expect(r).toMatchObject({ subtotal: 100, impuestos: 20, total: 120 });
  });
});
