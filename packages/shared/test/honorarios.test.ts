import { describe, expect, it } from 'vitest';
import {
  acuerdoHonorarioSchema, montoHonorario, puntosTramo, reglaAplicable, reglaHonorarioSchema, textoRegla,
  type ReglaHonorario,
} from '../src/honorarios';

let n = 0;
const regla = (p: Partial<ReglaHonorario>): ReglaHonorario => ({
  id: ++n, medico_id: null, alcance: 'todo', especialidad_id: null, categoria_id: null, item_id: null, rol: 'realiza',
  modelo: 'porcentaje', porcentaje: 50, fijo: null, descontar_insumos: false, desde: '2026-12-01', hasta: null, ...p,
});
const servicio = { medico_id: 7, especialidad_id: 1, item_id: 23, categoria_id: 9, rol: 'realiza' as const };

describe('reglaAplicable (H2: gana la más precisa)', () => {
  const clinica = regla({});
  const esp = regla({ alcance: 'especialidad', especialidad_id: 1, porcentaje: 45 });
  const fam = regla({ alcance: 'familia', categoria_id: 9, porcentaje: 40 });
  const serv = regla({ alcance: 'servicio', item_id: 23, porcentaje: 35 });
  const medTodo = regla({ medico_id: 7, porcentaje: 60 });
  const medFam = regla({ medico_id: 7, alcance: 'familia', categoria_id: 9, porcentaje: 55 });
  const medServ = regla({ medico_id: 7, alcance: 'servicio', item_id: 23, modelo: 'mixto', porcentaje: 30, fijo: 200 });
  const todas = [clinica, esp, fam, serv, medTodo, medFam, medServ];

  it('recorre los 7 niveles en orden', () => {
    const quedan = [...todas];
    const esperado = [medServ, medFam, medTodo, serv, fam, esp, clinica];
    esperado.forEach((r, i) => {
      const a = reglaAplicable(quedan, servicio);
      expect(a?.regla).toBe(r);
      expect(a?.nivel).toBe(i + 1);
      quedan.splice(quedan.indexOf(r), 1);
    });
    expect(reglaAplicable(quedan, servicio)).toBeNull();
  });
  it('no toma la excepción de otro médico', () => {
    expect(reglaAplicable([medServ, clinica], { ...servicio, medico_id: 8 })?.regla).toBe(clinica);
  });
  it('sin regla para ese rol no cobra (H4)', () => {
    expect(reglaAplicable(todas, { ...servicio, rol: 'informa' })).toBeNull();
  });
  it('sin especialidad, familia o servicio salta esos niveles', () => {
    const s = { medico_id: 9, especialidad_id: null, item_id: null, categoria_id: null, rol: 'realiza' as const };
    expect(reglaAplicable([esp, fam, serv, clinica], s)?.motivo).toBe('Regla general de la clínica');
  });
});

describe('montoHonorario y tramos', () => {
  it('porcentaje, fijo por cantidad y mixto', () => {
    expect(montoHonorario({ modelo: 'porcentaje', porcentaje: 40, fijo: null }, 1500)).toBe(600);
    expect(montoHonorario({ modelo: 'fijo', porcentaje: null, fijo: 300 }, 1500, 2)).toBe(600);
    expect(montoHonorario({ modelo: 'mixto', porcentaje: 30, fijo: 200 }, 1000)).toBe(500);
  });
  it('los puntos del tramo suben el porcentaje sin pasar de 100', () => {
    expect(montoHonorario({ modelo: 'porcentaje', porcentaje: 40, fijo: null }, 1000, 1, 5)).toBe(450);
    expect(montoHonorario({ modelo: 'porcentaje', porcentaje: 98, fijo: null }, 1000, 1, 5)).toBe(1000);
    expect(montoHonorario({ modelo: 'fijo', porcentaje: null, fijo: 300 }, 1000, 1, 5)).toBe(300);
  });
  it('redondea a centavos', () => {
    expect(montoHonorario({ modelo: 'porcentaje', porcentaje: 33.33, fijo: null }, 999.99)).toBe(333.3);
  });
  it('puntosTramo toma el tramo más alto alcanzado', () => {
    const t = [{ desde: 101, puntos: 5 }, { desde: 201, puntos: 8 }];
    expect(puntosTramo(t, 100)).toBe(0);
    expect(puntosTramo(t, 101)).toBe(5);
    expect(puntosTramo(t, 500)).toBe(8);
  });
  it('textoRegla', () => {
    expect(textoRegla({ modelo: 'porcentaje', porcentaje: 40, fijo: null })).toContain('40');
    expect(textoRegla({ modelo: 'mixto', porcentaje: 10, fijo: 300 })).toMatch(/300.*10/);
  });
});

describe('esquemas', () => {
  it('la regla limpia los campos que su alcance y modelo no usan', () => {
    const r = reglaHonorarioSchema.parse({ alcance: 'familia', categoria_id: 9, item_id: 4, modelo: 'porcentaje', porcentaje: 40, fijo: 10, desde: '2026-12-16' });
    expect(r).toMatchObject({ item_id: null, fijo: null, categoria_id: 9 });
  });
  it('la especialidad es solo de la tabla de la clínica', () => {
    const r = reglaHonorarioSchema.safeParse({ medico_id: 7, alcance: 'especialidad', especialidad_id: 1, porcentaje: 40, desde: '2026-12-16' });
    expect(r.success).toBe(false);
  });
  it('pide el monto según el modelo', () => {
    expect(reglaHonorarioSchema.safeParse({ alcance: 'todo', modelo: 'mixto', porcentaje: 10, desde: '2026-12-16' }).success).toBe(false);
  });
  it('la sociedad lleva RNC y los tramos no se repiten', () => {
    expect(acuerdoHonorarioSchema.safeParse({ medico_id: 7, persona: 'sociedad', desde: '2026-12-16' }).success).toBe(false);
    const dos = [{ desde: 101, puntos: 5 }, { desde: 101, puntos: 6 }];
    expect(acuerdoHonorarioSchema.safeParse({ medico_id: 7, tramos: dos, desde: '2026-12-16' }).success).toBe(false);
    expect(acuerdoHonorarioSchema.parse({ medico_id: 7, rnc: '', desde: '2026-12-16' }).rnc).toBeNull();
  });
});
