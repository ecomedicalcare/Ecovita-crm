import { describe, expect, it } from 'vitest';
import {
  FABRICA_DECL, CAMPOS_DECL, CAMPOS_LOTE_DECL, archivoPlantilla, diaHabil, habilDesde, valoresEmpleado, vencimiento,
  VENCIMIENTOS_DEF, type EmpleadoDecl,
} from '../src/index';

// Datos ficticios.
const ana: EmpleadoDecl = {
  codigo: 'E-001', documento: '001-0000001-1', nss: null, nombres: 'Ana', apellidos: 'Prueba Ficticia', sexo: 'F',
  nacimiento: '1990-05-04', cotizable: 50_000, gravable: 47_000, bruto: 52_500, isr: 1_234.56,
};
const luis: EmpleadoDecl = {
  codigo: 'E-002', documento: 'PA123456', nss: null, nombres: 'Luis', apellidos: 'Demo', sexo: 'M', nacimiento: null,
  cotizable: 30_000, gravable: 28_000, bruto: 30_000, isr: 0,
};
const lineas = (t: string) => t.split('\r\n').slice(0, -1);

describe('archivo de autodeterminación (fábrica, por confirmar)', () => {
  const p = FABRICA_DECL.tss_am;
  const filas = [ana, luis].map((e, i) => valoresEmpleado(e, p, i));
  const t = archivoPlantilla(p, CAMPOS_DECL.tss_am, CAMPOS_LOTE_DECL, filas, { rnc: '101000001', periodo: '2026-12-01', registros: 4 });
  const [e, d1, d2, s] = lineas(t);

  it('encabezado E con AM, RNC y período MMAAAA', () => {
    expect(e).toBe('EAM101000001  122026'); // la API manda el RNC sin guiones
  });
  it('cada detalle tiene el mismo ancho y los montos con ceros a la izquierda', () => {
    expect(d1!.length).toBe(d2!.length);
    expect(d1!.startsWith('D001C00100000011')).toBe(true);
    expect(d1).toContain('0000000050000.00');
    expect(d1).toContain('0000000002500.00'); // exento = bruto − cotizable
    expect(d2!.slice(4, 5)).toBe('P'); // pasaporte
  });
  it('separa los apellidos y quita tildes', () => {
    expect(d1).toContain('Prueba');
    expect(d1).toContain('Ficticia');
  });
  it('sumario S con la cantidad de líneas', () => {
    expect(s).toBe('S000004');
  });
});

describe('novedades y planillas', () => {
  it('la novedad lleva el código del formato', () => {
    const p = FABRICA_DECL.tss_nv;
    const v = valoresEmpleado({ ...ana, salario: 55_000, novedad: { tipo: 'salario', fecha: '2026-12-16' } }, p, 0);
    expect(v.tipo_novedad).toBe('AS');
    const t = archivoPlantilla(p, CAMPOS_DECL.tss_nv, CAMPOS_LOTE_DECL, [v], { rnc: '101000001', periodo: '2026-12-01', registros: 3 });
    expect(lineas(t)[1]!.slice(0, 11)).toBe('DAS16122026');
  });
  it('la DGT-3 va separada por «;» con títulos', () => {
    const p = FABRICA_DECL.dgt3;
    const t = archivoPlantilla(p, CAMPOS_DECL.dgt3, CAMPOS_LOTE_DECL, [valoresEmpleado({ ...ana, cargo: 'Recepción', ingreso: '2024-01-15', salario: 50_000, tipo: 'fijo' }, p, 0)], {});
    const [tit, fila] = lineas(t);
    expect(tit!.split(';')[0]).toBe('Cedula o pasaporte (con guiones)');
    expect(fila).toBe('001-0000001-1;Ana;Prueba Ficticia;F;04/05/1990;Recepcion;;15/01/2024;50000.00;Fijo');
  });
});

describe('vencimientos', () => {
  it('días hábiles saltan fines de semana y feriados', () => {
    expect(habilDesde('2027-01-09')).toBe('2027-01-11'); // sábado → lunes
    expect(diaHabil('2027-01', 1)).toBe('2027-01-05'); // 1-ene feriado, 2 y 3 fin de semana, Reyes pasa al lunes 4
  });
  it('TSS el 3.er día hábil, IR-3 el 10 y las anuales al año siguiente', () => {
    expect(vencimiento('tss_am', '2026-12-01')).toBe('2027-01-07');
    expect(vencimiento('ir3', '2026-11-01')).toBe('2026-12-10');
    expect(vencimiento('dgt3', '2026-01-01')).toBe('2027-01-15');
    expect(vencimiento('ir3', '2026-11-01', { ...VENCIMIENTOS_DEF, ir3Dia: 12 })).toBe('2026-12-14');
  });
});

describe('hon-4a1: IR-17', () => {
  it('vence el día 10 del mes siguiente, o el próximo hábil', async () => {
    const { vencimiento: v } = await import('../src/index.js');
    expect(v('ir17', '2026-11-01')).toBe('2026-12-10');
    expect(v('ir17', '2027-01-01')).toBe('2027-02-10');
  });
  it('agrupa por tipo de retención y pone el nombre del concepto', async () => {
    const { resumirIr17 } = await import('../src/index.js');
    const f = (tipo: string, retenido: number) => ({ compra_id: 1, numero: '', proveedor: '', rnc: '', ncf: '', fecha_pago: '2026-11-02', tipo, base: retenido * 10, retenido, honorarios: false });
    const r = resumirIr17([f('02', 150.1), f('', 10), f('01', 100), f('02', 0.1)]);
    expect(r.conceptos.map((c) => c.concepto)).toEqual(['Alquileres', 'Honorarios por servicios independientes', 'Sin tipo de retención']);
    expect(r.conceptos[1]).toMatchObject({ compras: 2, retenido: 150.2 });
    expect(r.total).toBe(260.2);
  });
});
