/**
 * FIN-3 (nom-3) · armarQuincena avisa `parametro_falta` (bloquea) si falta una tasa o un tope de ley, y
 * `parametro_por_confirmar` (sin bloquear) si un valor usado viene de la prensa. La categoría se lee a la fecha de la
 * quincena. Sin base: datos ficticios.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ParametroNomina, ParametrosNomina } from '@ecovita/shared';

vi.mock('@/lib/pg', () => ({ sel: vi.fn(async () => []), uno: vi.fn(async () => null) }));
const leer = vi.hoisted(() => ({ parametros: vi.fn() }));
vi.mock('../src/modulos/nomina/leer', () => leer);
import { armarQuincena } from '../src/modulos/nomina/quincenas-datos';

const par = (clave: string, valor: number, verificacion: 'oficial' | 'prensa' = 'oficial'): ParametroNomina => ({
  clave,
  valor,
  unidad: 'pct',
  vigenteDesde: '2026-01-01',
  fuente: 'Ficticia',
  verificacion,
  nota: null,
});
const TODOS = [
  'afp_empleado',
  'sfs_empleado',
  'afp_empleador',
  'sfs_empleador',
  'srl_empleador',
  'infotep_empleador',
  'tss_salario_referencia',
  'tss_tope_afp_salarios',
  'tss_tope_sfs_salarios',
  'tss_tope_srl_salarios',
];
const datos = (lista: ParametroNomina[]): ParametrosNomina => ({ parametros: lista, isr: [], categoria: null });

describe('FIN-3: avisos de los parámetros de la quincena', () => {
  beforeEach(() => leer.parametros.mockReset());
  it('si falta una tasa obligatoria, bloquea y la nombra', async () => {
    leer.parametros.mockResolvedValue(datos(TODOS.filter((k) => k !== 'sfs_empleado').map((k) => par(k, 1))));
    const { avisos } = await armarQuincena('2026-12-01');
    const a = avisos.find((x) => x.clave === 'parametro_falta');
    expect(a?.bloquea).toBe(true);
    expect(a?.texto).toContain('sfs_empleado');
  });
  it('con todo oficial no avisa; con valores de prensa avisa sin bloquear', async () => {
    leer.parametros.mockResolvedValue(datos(TODOS.map((k) => par(k, 1))));
    expect((await armarQuincena('2026-12-01')).avisos.map((x) => x.clave)).not.toContain('parametro_por_confirmar');
    leer.parametros.mockResolvedValue(datos(TODOS.map((k) => par(k, 1, k === 'srl_empleador' ? 'prensa' : 'oficial'))));
    const a = (await armarQuincena('2026-12-01')).avisos.find((x) => x.clave === 'parametro_por_confirmar');
    expect(a?.bloquea).toBe(false);
    expect(a?.texto).toContain('srl_empleador');
  });
  it('lee la categoría de la empresa al cierre de la quincena', async () => {
    leer.parametros.mockResolvedValue(datos(TODOS.map((k) => par(k, 1))));
    await armarQuincena('2026-12-01');
    expect(leer.parametros).toHaveBeenCalledWith('2026-12-15');
  });
});
