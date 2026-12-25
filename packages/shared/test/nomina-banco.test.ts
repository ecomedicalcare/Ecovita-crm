/** nom-6 · archivo de la nómina para el banco: separado, ancho fijo, cabecera, totales y formato propio. */
import { describe, expect, it } from 'vitest';
import {
  FORMATOS_FABRICA,
  archivoBanco,
  configBancoSchema,
  formatoBancoSchema,
  formatoDe,
  type FilaBanco,
} from '../src';

const FILAS: FilaBanco[] = [
  {
    documento: '001-0000001-1',
    nombre: 'José Peña',
    cuenta: '123-456789-0',
    tipoCuenta: 'ahorro',
    monto: 18200,
    correo: 'jose@ejemplo.test',
    codigo: 'E-1',
  },
  {
    documento: '001-0000002-2',
    nombre: 'Ana, Prueba',
    cuenta: '987654',
    tipoCuenta: 'corriente',
    monto: 1500.5,
    correo: '',
    codigo: 'E-2',
  },
];
const LOTE = { fecha: '2026-12-15', referencia: 'Nomina 2026-12-01', rnc: '1-01-00000-7', empresa: 'Clínica Ficticia' };
const lineas = (t: string) => t.split('\r\n').slice(0, -1);

describe('archivo de la nómina para el banco', () => {
  it('Banreservas: separado por comas, cabecera con cuenta, fecha, cantidad y total', () => {
    const t = lineas(archivoBanco({ ...FORMATOS_FABRICA.banreservas, cuentaEmpresa: '200-0001' }, FILAS, LOTE));
    expect(t[0]).toBe('H,2000001,15122026,2,19700.50');
    expect(t[1]).toBe('D,1234567890,AH,00100000011,Jose Pena,18200.00,Nomina 2026-12-01');
    expect(t[2]).toContain('Ana  Prueba'); // la coma del nombre no rompe las columnas
  });

  it('Popular: ancho fijo, montos en centavos con ceros a la izquierda y todas las líneas del mismo largo', () => {
    const t = lineas(archivoBanco(FORMATOS_FABRICA.popular, FILAS, LOTE));
    expect(t[1]).toContain('0000001820000');
    expect(t[1]?.length).toBe(t[2]?.length);
    expect(t[1]?.slice(0, 7)).toBe('D000001');
  });

  it('BHD León: «;», títulos en la primera línea y fecha con barras', () => {
    const t = lineas(archivoBanco(FORMATOS_FABRICA.bhd, FILAS, LOTE));
    expect(t[0]).toBe('Cedula;Nombre;Cuenta;Tipo;Monto;Correo;Concepto');
    expect(t[1]).toBe('001-0000001-1;Jose Pena;1234567890;CA;18200.00;jose@ejemplo.test;Nomina 2026-12-01');
  });

  it('formato propio: coma decimal, texto fijo y pie con totales', () => {
    const f = formatoBancoSchema.parse({
      nombre: 'Banco X',
      tipo: 'separado',
      separador: '|',
      decimal: 'coma',
      sinTildes: false,
      columnas: [{ campo: 'texto', valor: '02' }, { campo: 'nombre' }, { campo: 'monto' }],
      pie: [{ campo: 'cantidad' }, { campo: 'total' }],
    });
    expect(lineas(archivoBanco(f, FILAS, LOTE))).toEqual([
      '02|José Peña|18200,00',
      '02|Ana, Prueba|1500,50',
      '2|19700,50',
    ]);
  });

  it('elegir «Personalizado» exige haberlo confeccionado; la cuenta de la empresa se aplica al formato', () => {
    expect(configBancoSchema.safeParse({ banco: 'propio', propio: null }).success).toBe(false);
    expect(formatoDe({ banco: 'popular', propio: null, cuentaEmpresa: '777' }).cuentaEmpresa).toBe('777');
  });
});
