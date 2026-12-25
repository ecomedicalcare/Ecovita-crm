import { describe, expect, it } from 'vitest';
import { KPIS_APPS, PERMISOS, tienePermiso } from '../src/index.js';

// Las 8 cifras de la vista aplicaciones (Carlos, 12-dic-2026): cada una con un permiso real y sin repetirse
describe('KPIS_APPS', () => {
  it('son 8, sin claves repetidas', () => {
    expect(KPIS_APPS).toHaveLength(8);
    expect(new Set(KPIS_APPS.map((k) => k.clave)).size).toBe(8);
  });
  it('cada permiso existe en el catálogo', () => {
    for (const k of KPIS_APPS) expect(PERMISOS as readonly string[]).toContain(k.permiso);
  });
  it('quien solo ve la agenda ve sus citas y no el dinero', () => {
    const ver = KPIS_APPS.filter((k) => tienePermiso(['puede_ver_citas'], 'asistente', k.permiso)).map((k) => k.clave);
    expect(ver).toContain('citas_hoy');
    expect(ver).not.toContain('ventas_mes');
    expect(ver).not.toContain('utilidad_mes');
  });
  it('el superadmin ve las 8', () => {
    expect(KPIS_APPS.filter((k) => tienePermiso([], 'superadmin', k.permiso))).toHaveLength(8);
  });
});
