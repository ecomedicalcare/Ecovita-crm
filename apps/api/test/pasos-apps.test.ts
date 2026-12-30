import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccessClaims } from '@ecovita/shared';

/**
 * Primeros pasos de la vista aplicaciones (map-2, Carlos 30-dic-2026): solo los que faltan y solo a quien puede hacerlos.
 * Datos FICTICIOS.
 */
const estado = { nombre: '', rnc: '', paciente: false, factura: false, usuarios: 1 };
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (s: string) => {
    if (s.includes('seguridad.usuarios')) return { n: estado.usuarios };
    if (s.includes('clinico.pacientes')) return { si: estado.paciente };
    if (s.includes('ventas.documentos')) return { si: estado.factura };
    return null;
  }),
}));
vi.mock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn(async (k: string) => (k === 'clinic_name' ? estado.nombre : k === 'clinic_rnc' ? estado.rnc : '')) }));

const { pasosApps } = await import('../src/modulos/apps/pasos');
const c = (rol: string, ...permisos: string[]) => ({ rol, permisos }) as unknown as AccessClaims;

beforeEach(() => Object.assign(estado, { nombre: '', rnc: '', paciente: false, factura: false, usuarios: 1 }));

describe('pasosApps', () => {
  it('a una empresa nueva le faltan los cuatro (superadministrador)', async () => {
    expect(await pasosApps(c('superadmin'))).toEqual(['empresa', 'paciente', 'factura', 'equipo']);
  });
  it('lo hecho ya no sale', async () => {
    Object.assign(estado, { nombre: 'Clínica Ficticia', rnc: '101000007', paciente: true, usuarios: 3 });
    expect(await pasosApps(c('superadmin'))).toEqual(['factura']);
  });
  it('solo salen los pasos que la persona puede hacer', async () => {
    expect(await pasosApps(c('recepcion', 'puede_crear_pacientes'))).toEqual(['paciente']);
    expect(await pasosApps(c('recepcion'))).toEqual([]);
  });
});
