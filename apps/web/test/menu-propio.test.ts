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
  it('Agenda: calendario, vistas, Tareas, Informes, Configuración y Nueva cita', () => {
    const m = menuDe('agenda', () => true)!;
    expect(m.entradas.map((e) => e.l)).toEqual(['Calendario', 'Lista', 'Médicos', 'Sala de espera', 'Tareas', 'Informes', 'Configuración']);
    expect(m.accion?.href).toBe('/agenda?nueva=1');
  });
  it('Configuración abre el área y la sección que existen', () => {
    for (const k of Object.keys(MENUS_PROPIOS)) {
      const cfg = menuDe(k, () => true)!.entradas.find((e) => e.l === 'Configuración');
      if (!cfg) continue;
      expect('href' in cfg ? cfg.href : '').toMatch(/^\/configuracion\/(empresa|documentos|servicios|maestros|seguridad|finanzas|nomina|inteligencia)\?s=\w+$/);
    }
  });
  it('Pacientes: listas, Incompletos, Con saldo y Nuevo paciente', () => {
    const m = menuDe('pacientes', () => true)!;
    expect(m.entradas.map((e) => e.l)).toEqual(['Lista', 'Incompletos', 'Con saldo', 'Formulario completo', 'Informes', 'Configuración']);
    expect(m.accion?.href).toBe('/pacientes?nuevo=1');
    expect(esActual('/pacientes', '/pacientes', '?chip=saldo')).toBe(false);
  });
  it('Historia clínica: Atender paciente con permiso de crear o editar historias', () => {
    const m = menuDe('historia_clinica', (p) => (Array.isArray(p) ? p.includes('puede_editar_historia_clinica') : p === 'puede_editar_historia_clinica'))!;
    expect(m.entradas.map((e) => e.l)).toEqual(['Expedientes', 'Mis pacientes', 'Control pendiente']);
    expect(m.accion?.href).toBe('/historia-clinica?atender=1');
  });
  it('Certificados y Médico-legales: listas por estado y su acción principal', () => {
    expect(menuDe('certificados', () => true)!.accion?.href).toBe('/certificados?nuevo=1');
    expect(menuDe('documentos_legales', () => true)!.entradas.map((e) => e.l)).toEqual(['Documentos', 'Por firmar', 'Configuración']);
    expect(esActual('/medico-legales', '/medico-legales', '?estado=pendiente')).toBe(false);
  });
  it('Recetas y Órdenes: tipos por ?pestana y su acción principal', () => {
    expect(menuDe('recetas', () => true)!.accion?.href).toBe('/recetas?nueva=receta');
    expect(menuDe('ordenes', () => true)!.entradas.map((e) => e.l)).toEqual(['Órdenes', 'Estudios', 'Laboratorio', 'Referimientos', 'Configuración']);
  });
  it('Contabilidad: Resumen sin ?tab, libros en un grupo y su configuración', () => {
    const m = menuDe('contabilidad', () => true)!;
    expect(m.entradas.map((e) => e.l)).toEqual(['Resumen', 'Libros', 'Períodos', 'Reportes', 'Catálogos', 'Configuración']);
    expect(m.entradas[0] && 'href' in m.entradas[0] ? m.entradas[0].href : '').toBe('/contabilidad');
    expect(esActual('/contabilidad?tab=mayor', '/contabilidad', '?tab=mayor')).toBe(true);
  });
  it('Contactos, Inventario y Reportes', () => {
    expect(menuDe('contactos', () => true)!.accion?.href).toBe('/contactos?nuevo=1');
    expect(menuDe('inventario', () => true)!.entradas.map((e) => e.l)).toEqual(['Artículos', 'Por reponer', 'Movimientos', 'Informes', 'Configuración']);
    expect(menuDe('reportes', () => false)!.entradas.map((e) => e.l)).toEqual(['Resumen', 'Clínicos', 'Dinero']);
  });
  it('PACS, Nómina y Tareas', () => {
    expect(menuDe('pacs', () => false)!.entradas.map((e) => e.l)).toEqual(['Estudios', 'Por informar']);
    expect(menuDe('nomina', () => true)!.entradas.map((e) => e.l)).toContain('Honorarios');
    expect(menuDe('tareas', () => true)!.accion?.href).toBe('/tareas?nueva=1');
    expect(esActual('/tareas?bandeja=hoy', '/tareas', '?bandeja=hoy')).toBe(true);
  });
  it('módulos chicos', () => {
    expect(menuDe('consultorio', () => true)!.entradas.map((e) => e.l)).toEqual(['Por atender', 'En consulta', 'Seguimiento', 'Finalizadas', 'Sala de espera']);
    expect(menuDe('usuarios', () => true)!.accion?.href).toBe('/gestionar-usuarios?nuevo=1');
    expect(menuDe('vademecum', () => false)!.accion).toBeUndefined();
    expect(menuDe('item', () => true)!.accion?.href).toBe('/item/nuevo');
    expect(menuDe('gasto_express', () => true)).toBeNull();
  });
  it('un módulo sin menú propio sigue con la barra de vecinos', () => {
    expect(menuDe('ayuda', () => true)).toBeNull();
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
