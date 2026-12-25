import { beforeEach, describe, expect, it } from 'vitest';
import { ACCIONES_CREAR, accionesCrear, masUsadas } from '../src/marco/crear';

/** Lista única de la hoja «Crear» (app-3): solo lo que el permiso deja y las 4 más usadas arriba. */
describe('accionesCrear', () => {
  it('sin permisos no ofrece nada', () => {
    expect(accionesCrear({ permisos: [], rol: 'usuario' })).toEqual([]);
  });
  it('con un permiso ofrece solo sus acciones', () => {
    const k = accionesCrear({ permisos: ['puede_crear_facturas'], rol: 'usuario' }).map((x) => x.k);
    expect(k).toEqual(['factura', 'cotizacion']);
  });
  it('sin el permiso de ver la ruta, la acción no sale', () => {
    expect(accionesCrear({ permisos: ['puede_crear_indicaciones'], rol: 'usuario' })).toEqual([]);
    const k = accionesCrear({ permisos: ['puede_crear_indicaciones', 'puede_ver_indicaciones'], rol: 'usuario' }).map(
      (x) => x.k,
    );
    expect(k).toEqual(['receta', 'orden']);
  });
  it('Nueva empresa solo para el superadmin', () => {
    expect(accionesCrear({ permisos: ['puede_ver_empresas'], rol: 'admin' }).some((x) => x.k === 'empresa')).toBe(
      false,
    );
    expect(accionesCrear({ permisos: [], rol: 'superadmin' })).toHaveLength(ACCIONES_CREAR.length);
  });
});

describe('masUsadas', () => {
  // Las pruebas corren en Node: un localStorage mínimo en memoria
  beforeEach(() => {
    const m = new Map<string, string>();
    globalThis.localStorage = {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      clear: () => m.clear(),
    } as unknown as Storage;
  });
  it('sin uso guardado, las primeras de la lista', () => {
    expect(masUsadas(ACCIONES_CREAR).map((x) => x.k)).toEqual(['cita', 'paciente', 'evaluacion', 'nota']);
  });
  it('al empezar, las del perfil', () => {
    expect(masUsadas(ACCIONES_CREAR, 4, 'medico').map((x) => x.k)).toEqual(['evaluacion', 'nota', 'receta', 'orden']);
    expect(masUsadas(ACCIONES_CREAR, 4, 'asistente').map((x) => x.k)).toEqual(['cita', 'paciente', 'factura', 'tarea']);
    expect(masUsadas(ACCIONES_CREAR, 4, 'admin').map((x) => x.k)).toEqual(['cita', 'paciente', 'evaluacion', 'nota']);
  });
  it('lo más usado sube', () => {
    localStorage.setItem('eco_crear_uso:0', JSON.stringify({ factura: 3, receta: 1 }));
    expect(masUsadas(ACCIONES_CREAR).map((x) => x.k)).toEqual(['factura', 'receta', 'cita', 'paciente']);
  });
});
