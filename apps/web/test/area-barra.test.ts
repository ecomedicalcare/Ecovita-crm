import { describe, expect, it } from 'vitest';
import { MODULOS_MENU_ECOGNIA, SECCIONES_MENU_ECOGNIA } from '@ecovita/shared';
import { areaDe } from '../src/marco/apps/areaDe';

// map-3: la barra del módulo de la vista aplicaciones sale del mismo catálogo que el menú lateral
const porClave = new Map(MODULOS_MENU_ECOGNIA.filter((m) => !m.oculto).map((m) => [m.k, m]));
const fuente = (ver: (k: string) => boolean) => ({ secciones: SECCIONES_MENU_ECOGNIA, porClave, ver: (m: { k: string }) => ver(m.k), verSub: () => true });
const todo = fuente(() => true);
const claves = (a: ReturnType<typeof areaDe>) => a?.entradas.flatMap((e) => (e.tipo === 'modulo' ? [e.m.k] : e.mods.map((m) => m.k))) ?? [];

describe('areaDe', () => {
  it('Pacientes trae a sus hermanos de Módulos clínicos', () => {
    const a = areaDe('pacientes', todo);
    expect(a?.t).toBe('Módulos clínicos');
    expect(claves(a)).toEqual(expect.arrayContaining(['pacientes', 'medicos']));
  });
  it('no lista los «próximamente» ni la vista aplicaciones', () => {
    for (const k of ['pacientes', 'configuracion', 'contabilidad']) {
      const ks = claves(areaDe(k, todo));
      expect(ks).not.toContain('apps');
      expect(ks).not.toContain('laboratorio');
    }
  });
  it('lo que no se puede ver no sale; con un solo módulo no hay barra', () => {
    expect(claves(areaDe('pacientes', fuente((k) => k !== 'medicos')))).not.toContain('medicos');
    expect(areaDe('pacientes', fuente((k) => k === 'pacientes'))).toBeNull();
  });
  it('un módulo fuera del menú no tiene barra', () => {
    expect(areaDe('no-existe', todo)).toBeNull();
  });
});
