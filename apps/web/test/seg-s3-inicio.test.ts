/** seg-s3 (LAT-008): la precarga de Inicio y el panel usan la misma clave, si no la precarga no sirve. */
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api', () => ({ api: vi.fn() }));
import { FILTRO_PANEL0, clavePanel } from '../src/modulos/inicio/datos';

describe('clavePanel', () => {
  it('el filtro por defecto da la clave del mes', () => {
    expect(clavePanel(FILTRO_PANEL0)).toBe('/api/dashboard/datos?rango=mes');
  });
  it('lleva el rango personalizado, la vista y «Todas»', () => {
    expect(clavePanel({ rango: 'custom', desde: '2026-12-01', hasta: '2026-12-15', vista: '', mios: '0' })).toBe('/api/dashboard/datos?rango=custom&desde=2026-12-01&hasta=2026-12-15&mios=0');
  });
});
