import { describe, expect, it } from 'vitest';
import {
  PESTANAS_PAPELERA, TIPOS_PAPELERA, filtrosPapeleraSchema, pestanasVisiblesPapelera, puedeBorrarTipoPapelera,
  puedeRestaurarTipoPapelera, tipoPapelera, tiposDePestana,
} from '../src/papelera';

describe('Papelera general: registro TIPOS_PAPELERA (pap-1)', () => {
  it('cada una de las 16 pestañas tiene al menos un tipo y no hay claves repetidas', () => {
    expect(PESTANAS_PAPELERA).toHaveLength(16);
    for (const p of PESTANAS_PAPELERA) expect(tiposDePestana(p).length, p).toBeGreaterThan(0);
    expect(new Set(TIPOS_PAPELERA.map((x) => x.clave)).size).toBe(TIPOS_PAPELERA.length);
  });

  it('la papelera general abre todas las pestañas; el permiso de un módulo, solo la suya', () => {
    expect(pestanasVisiblesPapelera(['puede_ver_papelera'], 'recepcion')).toEqual([...PESTANAS_PAPELERA]);
    expect(pestanasVisiblesPapelera(['puede_ver_papelera_pacientes'], 'recepcion')).toEqual(['pacientes']);
    expect(pestanasVisiblesPapelera(['puede_eliminar_historia_clinica'], 'medico')).toEqual(['consultorio', 'historia']);
    expect(pestanasVisiblesPapelera([], 'recepcion')).toEqual([]);
    expect(pestanasVisiblesPapelera([], 'superadmin')).toEqual([...PESTANAS_PAPELERA]);
  });

  it('Usuarios y Empresas solo con la papelera general o siendo superadministrador', () => {
    const todos = TIPOS_PAPELERA.flatMap((x) => x.ver).filter((p) => p !== 'puede_gestionar_usuarios');
    const vis = pestanasVisiblesPapelera(todos, 'admin');
    expect(vis).not.toContain('usuarios');
    expect(vis).not.toContain('empresas');
  });

  it('restaurar y borrar para siempre usan los permisos generales o los del módulo', () => {
    const pacs = tipoPapelera('estudio_pacs')!;
    expect(puedeRestaurarTipoPapelera(['puede_restaurar_citas'], 'x', pacs)).toBe(true);
    expect(puedeRestaurarTipoPapelera(['puede_restaurar_pacs'], 'x', pacs)).toBe(true);
    expect(puedeRestaurarTipoPapelera(['puede_eliminar_pacs'], 'x', pacs)).toBe(false);
    expect(puedeBorrarTipoPapelera(['puede_eliminar_perm_pacs'], 'x', pacs)).toBe(true);
    expect(puedeBorrarTipoPapelera(['puede_restaurar_pacs'], 'x', pacs)).toBe(false);
  });

  it('los filtros: pestaña válida, «vence pronto» como texto y páginas con límites', () => {
    expect(filtrosPapeleraSchema.parse({}).pestana).toBe('todo');
    expect(filtrosPapeleraSchema.parse({ vence_pronto: 'false' }).vence_pronto).toBe(false);
    expect(filtrosPapeleraSchema.parse({ vence_pronto: '1' }).vence_pronto).toBe(true);
    expect(filtrosPapeleraSchema.safeParse({ pestana: 'facturas' }).success).toBe(false);
    expect(filtrosPapeleraSchema.safeParse({ por_pagina: '500' }).success).toBe(false);
  });
});
