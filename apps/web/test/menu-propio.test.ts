import { describe, expect, it } from 'vitest';
import { CON_MENU_PROPIO } from '../src/marco/apps/conMenu';
import { MENUS_PROPIOS, esActual, menuDe } from '../src/marco/apps/menuPropio';

// map-4: menú propio de cada módulo en la vista aplicaciones (piloto Facturación)
describe('menuDe', () => {
  it('la lista corta del título coincide con los menús', () => {
    expect([...CON_MENU_PROPIO].sort()).toEqual(Object.keys(MENUS_PROPIOS).sort());
  });
  it('Facturación con todos los permisos: Documentos, Caja, Equipos, Clientes, Informes, Configuración y Nueva factura', () => {
    const m = menuDe('facturacion', () => true)!;
    expect(m.entradas.map((e) => e.l)).toEqual(['Documentos', 'Caja', 'Equipos', 'Clientes', 'Informes', 'Configuración']);
    expect(m.accion?.href).toBe('/ventas/nueva');
  });
  it('quita lo que no puede abrir y la acción sin permiso de crear', () => {
    const m = menuDe('facturacion', (p) => p === 'puede_ver_facturas' || (Array.isArray(p) && p.includes('puede_ver_facturas')))!;
    expect(m.entradas.map((e) => e.l)).toEqual(['Documentos', 'Caja', 'Equipos', 'Clientes']);
    expect(m.accion).toBeUndefined();
  });
  it('un módulo sin menú propio sigue con la barra de vecinos', () => {
    expect(menuDe('pacientes', () => true)).toBeNull();
  });
});

describe('esActual', () => {
  it('Facturas solo sin vista; Por cobrar con su vista', () => {
    expect(esActual('/ventas', '/ventas', '')).toBe(true);
    expect(esActual('/ventas', '/ventas', '?vista=por_cobrar')).toBe(false);
    expect(esActual('/ventas?vista=por_cobrar', '/ventas', '?vista=por_cobrar&p=2')).toBe(true);
    expect(esActual('/ventas/caja', '/ventas/caja/', '')).toBe(true);
  });
});
