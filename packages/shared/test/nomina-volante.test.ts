/** nom-4 (D2) · volante de pago: media carta, línea por línea, neto y forma de pago, con el texto escapado. */
import { describe, expect, it } from 'vitest';
import { volanteHtml, type VolanteDatos } from '../src/nomina-volante';

const D: VolanteDatos = {
  clinica: {
    nombre: 'Clínica Ficticia',
    rnc: '101000001',
    direccion: 'Calle Uno 1',
    telefono: '809-555-0000',
    logo: null,
  },
  empleado: { nombre: 'Ana <b>Prueba</b>', codigo: 'E-1', documento: '001-0000001-1', cargo: 'Recepción' },
  quincena: '2026-12-01',
  dias: null,
  salarioMensual: 40000,
  bruto: 20000,
  descuentos: 1800,
  neto: 18200,
  lineas: [
    { nombre: 'Salario', tipo: 'ingreso', monto: 20000, explica: '' },
    { nombre: 'AFP', tipo: 'descuento', monto: 574, explica: '2.87 %' },
    { nombre: 'SFS', tipo: 'descuento', monto: 1226, explica: '' },
  ],
  pago: { forma: 'transferencia', fecha: '2026-12-16', referencia: 'TR-9', origen: '', pagadoPor: '' },
};

describe('volante de pago', () => {
  it('es media carta y trae ingresos, descuentos, neto y el pago', () => {
    const h = volanteHtml(D);
    expect(h).toContain('size: 139.7mm 215.9mm');
    expect(h).toContain('RD$ 18,200.00');
    expect(h).toContain('Pagado el 16/12/2026 por transferencia (ref. TR-9)');
    expect(h.indexOf('AFP')).toBeGreaterThan(h.indexOf('Total de ingresos'));
  });
  it('escapa lo que escribió una persona', () => {
    expect(volanteHtml(D)).not.toContain('<b>Prueba</b>');
    expect(volanteHtml(D)).toContain('Ana &lt;b&gt;Prueba&lt;/b&gt;');
  });
  it('sin pago dice que está pendiente', () => {
    expect(volanteHtml({ ...D, pago: null })).toContain('Pendiente de pago.');
  });
});
